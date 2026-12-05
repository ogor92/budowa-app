import type { Otwor, Pokoj, Punkt, Sciana, TypSciany } from '../db/schema';
import { TYPY_SCIAN, nowyId, obrysSciany, poleWielokata, punktWWielokacie, zaokr } from './rzut';

/**
 * Rozpoznawanie rzutu z obrazu (bez AI).
 * Wejście: wycinek podkładu w odcieniach szarości (0 = czarny) i wymiary zewnętrzne budynku.
 * Kroki: progowanie → usunięcie cienkich linii (wymiary, tekst, meble) → obrys budynku →
 * próbkowanie na siatkę 2 cm → odcinki ścian poziome i pionowe → przerwy = okna/drzwi →
 * zamknięte obszary = pokoje → nazwy dopasowane po powierzchni.
 * Wynik w metrach, początek układu w lewym górnym narożniku obrysu zewnętrznego.
 */

export interface ObrazSzary { w: number; h: number; /** jasność 0–255, wiersz po wierszu */ lum: Uint8Array }
export interface OpcjeRozpoznania {
  /** Wymiary zewnętrzne budynku w metrach (kolejność dowolna – dopasowane do proporcji). */
  wymiary: [number, number];
  /** Pomieszczenia z karty projektu: [nazwa, powierzchnia m²]. */
  pokojeKarta?: [string, number][];
  /** Napisy z warstwy tekstu PDF (środek napisu w pikselach wejścia) – nazwy pokoi wg położenia. */
  napisy?: Napis[];
}
export interface Napis { t: string; x: number; y: number }
export interface WynikRozpoznania {
  sciany: Sciana[];
  otwory: Otwor[];
  pokoje: Pokoj[];
  /** Obrys budynku w pikselach wejścia (do dopasowania podkładu). */
  obrys: { x0: number; y0: number; x1: number; y1: number };
  /** Wymiary przypisane do osi: szerokość (x) i długość (y) w metrach. */
  szerM: number; wysM: number;
  ostrzezenia: string[];
}

const G = 0.02; // krok siatki: 2 cm
const MARGINES = 15; // komórek wokół obrysu (30 cm)
const GRUB_ZEWN = 0.44;

/* ───────────── Maski i morfologia ───────────── */

/**
 * RGBA → jasność. Ściany na rysunkach są czarne lub szare, więc piksele wyraźnie kolorowe
 * (rośliny, kominek, czerwone opisy pomieszczeń) traktujemy jak białe tło.
 */
export function jasnoscZRgba(rgba: Uint8ClampedArray | Uint8Array): Uint8Array {
  const n = rgba.length / 4, lum = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const r = rgba[4 * i], g = rgba[4 * i + 1], b = rgba[4 * i + 2];
    const kolor = Math.max(r, g, b) - Math.min(r, g, b);
    lum[i] = kolor > 45 ? 255 : Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }
  return lum;
}

/** Próg Otsu, ograniczony do rozsądnego zakresu (rysunki techniczne: ciemne kreski na jasnym tle). */
export function progOtsu(lum: Uint8Array): number {
  const hist = new Array<number>(256).fill(0);
  for (const v of lum) hist[v]++;
  const n = lum.length;
  let suma = 0;
  for (let i = 0; i < 256; i++) suma += i * hist[i];
  let sB = 0, wB = 0, best = 0, prog = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t]; if (!wB) continue;
    const wF = n - wB; if (!wF) break;
    sB += t * hist[t];
    const mB = sB / wB, mF = (suma - sB) / wF;
    const v = wB * wF * (mB - mF) ** 2;
    if (v > best) { best = v; prog = t; }
  }
  return Math.max(60, Math.min(190, prog));
}

function okno1D(src: Uint8Array, w: number, h: number, r: number, poziomo: boolean, erozja: boolean): Uint8Array {
  const out = new Uint8Array(w * h);
  const L = poziomo ? w : h, M = poziomo ? h : w;
  const pref = new Int32Array(L + 1);
  for (let m = 0; m < M; m++) {
    for (let l = 0; l < L; l++) pref[l + 1] = pref[l] + src[poziomo ? m * w + l : l * w + m];
    for (let l = 0; l < L; l++) {
      const a = Math.max(0, l - r), b = Math.min(L - 1, l + r);
      const s = pref[b + 1] - pref[a];
      const v = erozja ? (s === b - a + 1 && b - a === 2 * r ? 1 : 0) : s > 0 ? 1 : 0;
      out[poziomo ? m * w + l : l * w + m] = v;
    }
  }
  return out;
}
const eroduj = (m: Uint8Array, w: number, h: number, r: number) => okno1D(okno1D(m, w, h, r, true, true), w, h, r, false, true);
const dylatuj = (m: Uint8Array, w: number, h: number, r: number) => okno1D(okno1D(m, w, h, r, true, false), w, h, r, false, false);
/** Otwarcie: usuwa kreski cieńsze niż 2r+1 pikseli. */
export const otwarcie = (m: Uint8Array, w: number, h: number, r: number) => (r > 0 ? dylatuj(eroduj(m, w, h, r), w, h, r) : m);

type Ramka = { x0: number; y0: number; x1: number; y1: number; n: number };

/** Spójne grupy pikseli (4-sąsiedztwo) – prostokąt otaczający i liczba pikseli każdej. */
export function grupy(m: Uint8Array, w: number, h: number): Ramka[] {
  const lab = new Int32Array(w * h);
  const wynik: Ramka[] = [];
  const stos: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (!m[i] || lab[i]) continue;
    const nr = wynik.length + 1; lab[i] = nr; stos.push(i);
    let x0 = w, y0 = h, x1 = -1, y1 = -1, n = 0;
    while (stos.length) {
      const j = stos.pop()!, x = j % w, y = (j - x) / w;
      n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x > 0 && m[j - 1] && !lab[j - 1]) { lab[j - 1] = nr; stos.push(j - 1); }
      if (x < w - 1 && m[j + 1] && !lab[j + 1]) { lab[j + 1] = nr; stos.push(j + 1); }
      if (y > 0 && m[j - w] && !lab[j - w]) { lab[j - w] = nr; stos.push(j - w); }
      if (y < h - 1 && m[j + w] && !lab[j + w]) { lab[j + w] = nr; stos.push(j + w); }
    }
    wynik.push({ x0, y0, x1, y1, n });
  }
  return wynik;
}

/**
 * Obrys budynku: największa grupa grubych kresek plus duże grupy leżące przy niej
 * (okna i drzwi rozcinają ściany na kilka części). Odległe rysunki są pomijane.
 */
export function obrysBudynku(m: Uint8Array, w: number, h: number, zasieg: number): Ramka | null {
  const gr = grupy(m, w, h).sort((a, b) => b.n - a.n);
  if (!gr.length) return null;
  const r = { ...gr[0] };
  const reszta = gr.slice(1).filter((g) => g.n >= gr[0].n * 0.02);
  for (let zmiana = true; zmiana;) {
    zmiana = false;
    for (let i = reszta.length - 1; i >= 0; i--) {
      const g = reszta[i];
      if (g.x0 > r.x1 + zasieg || g.x1 < r.x0 - zasieg || g.y0 > r.y1 + zasieg || g.y1 < r.y0 - zasieg) continue;
      r.x0 = Math.min(r.x0, g.x0); r.y0 = Math.min(r.y0, g.y0); r.x1 = Math.max(r.x1, g.x1); r.y1 = Math.max(r.y1, g.y1); r.n += g.n;
      reszta.splice(i, 1); zmiana = true;
    }
  }
  return r;
}

/**
 * Ocieplenie bywa rysowane jaśniej niż mur. Wymiary z karty liczą się po ociepleniu, więc obrys
 * przesuwamy na zewnątrz, dopóki wzdłuż krawędzi ciągnie się nie-biały pas (do `max` pikseli).
 */
export function rozszerzOOcieplenie(lum: Uint8Array, w: number, h: number, r: Ramka, max: number): void {
  const pas = (poziomo: boolean, k: number) => {
    const [a, b] = poziomo ? [r.x0, r.x1] : [r.y0, r.y1];
    let n = 0;
    for (let i = a; i <= b; i++) if (lum[poziomo ? k * w + i : i * w + k] < 235) n++;
    return n / (b - a + 1);
  };
  for (let i = 0; i < max && r.y0 > 0 && pas(true, r.y0 - 1) >= 0.6; i++) r.y0--;
  for (let i = 0; i < max && r.y1 < h - 1 && pas(true, r.y1 + 1) >= 0.6; i++) r.y1++;
  for (let i = 0; i < max && r.x0 > 0 && pas(false, r.x0 - 1) >= 0.6; i++) r.x0--;
  for (let i = 0; i < max && r.x1 < w - 1 && pas(false, r.x1 + 1) >= 0.6; i++) r.x1++;
}

/* ───────────── Odcinki ścian ───────────── */

interface Odcinek { c: number; t: number; a0: number; a1: number; n: number }
interface Przerwa { g0: number; g1: number; /** Dodana przy domykaniu ściany (krok 4b), a nie widoczna na rysunku. */ domkniecie?: boolean }
interface SurowaSciana { poziom: boolean; c: number; t: number; a0: number; a1: number; przerwy: Przerwa[] }

/**
 * Plastry ścian: dla ścian poziomych (poziom=true) idziemy kolumnami i szukamy pionowych serii pikseli
 * o grubości ścian (8–60 cm). Długie serie to ściany prostopadłe – pomijane.
 */
function odcinki(m: Uint8Array, w: number, h: number, poziom: boolean): Odcinek[] {
  const A = poziom ? w : h, C = poziom ? h : w;
  const at = (a: number, c: number) => m[poziom ? c * w + a : a * w + c];
  const tMin = Math.round(0.08 / G), tMax = Math.round(0.7 / G);
  const otwarte: Odcinek[] = [], gotowe: Odcinek[] = [];
  for (let a = 0; a < A; a++) {
    const plastry: { c: number; t: number }[] = [];
    let c = 0;
    while (c < C) {
      if (!at(a, c)) { c++; continue; }
      const c0 = c; while (c < C && at(a, c)) c++;
      const t = c - c0;
      if (t >= tMin && t <= tMax) plastry.push({ c: c0 + t / 2, t });
    }
    const uzyte = new Set<Odcinek>();
    for (const p of plastry) {
      const o = otwarte.find((s) => !uzyte.has(s) && s.a1 === a - 1 && Math.abs(s.c - p.c) <= 2 && Math.abs(s.t - p.t) <= 3);
      if (o) { o.c = (o.c * o.n + p.c) / (o.n + 1); o.t = (o.t * o.n + p.t) / (o.n + 1); o.n++; o.a1 = a; uzyte.add(o); }
      else { const s = { c: p.c, t: p.t, a0: a, a1: a, n: 1 }; otwarte.push(s); uzyte.add(s); }
    }
    for (let i = otwarte.length - 1; i >= 0; i--) if (otwarte[i].a1 < a) gotowe.push(...otwarte.splice(i, 1));
  }
  gotowe.push(...otwarte);
  // krótki kawałek grubej ściany (≥ 30 cm, długość ≥ 70% grubości) też jest ścianą – np. ściana wnęki wejścia między dwoma narożnikami
  return gotowe.filter((s) => s.a1 - s.a0 + 1 >= (s.t >= 0.3 / G ? 0.7 * s.t : Math.max(3, s.t)));
}

/** Łączy współliniowe odcinki: przerwa zapełniona (skrzyżowanie) albo pusta 50–360 cm (otwór). */
function polacz(m: Uint8Array, w: number, ods: Odcinek[], poziom: boolean, czyZewn: (o: Odcinek) => boolean = () => false): SurowaSciana[] {
  const at = (a: number, c: number) => m[poziom ? c * w + a : a * w + c];
  const posort = [...ods].sort((p, q) => p.c - q.c || p.a0 - q.a0);
  const grupy: Odcinek[][] = [];
  for (const o of posort) {
    const g = grupy.find((gr) => Math.abs(gr[0].c - o.c) <= 3 && Math.abs(gr[0].t - o.t) <= 6);
    if (g) g.push(o); else grupy.push([o]);
  }
  const wynik: SurowaSciana[] = [];
  for (const g of grupy) {
    g.sort((p, q) => p.a0 - q.a0);
    let cur: SurowaSciana | null = null;
    for (const o of g) {
      if (!cur) { cur = { poziom, c: o.c, t: o.t, a0: o.a0, a1: o.a1, przerwy: [] }; continue; }
      const g0 = cur.a1 + 1, g1 = o.a0 - 1, dl = g1 - g0 + 1;
      if (dl <= 0) { cur.a1 = Math.max(cur.a1, o.a1); continue; }
      const cc = Math.round(cur.c - 0.5);
      let pelne = 0; for (let a = g0; a <= g1; a++) pelne += at(a, cc);
      if (pelne / dl >= 0.7) { cur.a1 = o.a1; continue; }
      // W ścianie zewnętrznej okna tarasowe bywają bardzo szerokie – każda pusta przerwa to otwór.
      const maxOtw = czyZewn(o) ? Infinity : 3.6;
      if (dl * G >= 0.5 && dl * G <= maxOtw && pelne / dl < 0.3) {
        // otwór = sam pusty odcinek (bez kawałka ściany prostopadłej przy krawędzi)
        let p0 = g0, p1 = g1; while (p0 < p1 && at(p0, cc)) p0++; while (p1 > p0 && at(p1, cc)) p1--;
        cur.przerwy.push({ g0: p0, g1: p1 }); cur.a1 = o.a1; continue;
      }
      wynik.push(cur); cur = { poziom, c: o.c, t: o.t, a0: o.a0, a1: o.a1, przerwy: [] };
    }
    if (cur) wynik.push(cur);
  }
  return wynik;
}

/** Łuk skrzydła drzwi na surowej masce (przed usunięciem cienkich linii) przy jednym z końców przerwy. */
function maLukDrzwi(surowa: Uint8Array, w: number, h: number, s: SurowaSciana, p: Przerwa, prog = 0.6): boolean {
  const r = p.g1 - p.g0 + 1;
  const ciemny = (x: number, y: number) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = Math.round(x) + dx, yy = Math.round(y) + dy;
      if (xx >= 0 && yy >= 0 && xx < w && yy < h && surowa[yy * w + xx]) return true;
    }
    return false;
  };
  // skrzydło bywa węższe niż otwór w murze (ościeżnica) – kilka promieni
  for (const rr of [r, 0.9 * r, 0.8 * r]) for (const zawias of [p.g0, p.g1 + 1]) {
    for (const strona of [-1, 1]) {
      const lico = s.c + strona * (s.t / 2);
      let traf = 0, n = 0;
      for (let k = 2; k <= 13; k++) {
        const fi = (k / 15) * (Math.PI / 2);
        const da = (zawias === p.g0 ? 1 : -1) * rr * Math.cos(fi), dc = strona * rr * Math.sin(fi);
        const a = zawias + da, c = lico + dc;
        n++; if (s.poziom ? ciemny(a, c) : ciemny(c, a)) traf++;
      }
      if (traf / n >= prog) return true;
    }
  }
  return false;
}

/* ───────────── Pokoje ───────────── */

/** Obrys (wielokąt prostokątny) obszaru komórek o etykiecie `nr`; wierzchołki w narożnikach komórek. */
export function obrysObszaru(lab: Int32Array, w: number, h: number, nr: number): Punkt[] {
  const jest = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && lab[y * w + x] === nr;
  const kraw = new Map<string, [number, number][]>();
  const dodaj = (x1: number, y1: number, x2: number, y2: number) => { const k = `${x1},${y1}`; const l = kraw.get(k); if (l) l.push([x2, y2]); else kraw.set(k, [[x2, y2]]); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!jest(x, y)) continue;
    if (!jest(x, y - 1)) dodaj(x + 1, y, x, y);
    if (!jest(x + 1, y)) dodaj(x + 1, y + 1, x + 1, y);
    if (!jest(x, y + 1)) dodaj(x, y + 1, x + 1, y + 1);
    if (!jest(x - 1, y)) dodaj(x, y, x, y + 1);
  }
  let najlepsza: Punkt[] = [];
  while (kraw.size) {
    const [start] = kraw.keys();
    const petla: Punkt[] = [];
    let k = start;
    for (let i = 0; i < 4 * w * h && kraw.has(k); i++) {
      const l = kraw.get(k)!; const [nx, ny] = l.pop()!; if (!l.length) kraw.delete(k);
      const [x, y] = k.split(',').map(Number); petla.push({ x, y });
      k = `${nx},${ny}`;
      if (k === start) break;
    }
    if (poleWielokata(petla) > poleWielokata(najlepsza)) najlepsza = petla;
  }
  // Usuń wierzchołki współliniowe.
  return najlepsza.filter((p, i, t) => {
    const a = t[(i - 1 + t.length) % t.length], b = t[(i + 1) % t.length];
    return !((a.x === p.x && p.x === b.x) || (a.y === p.y && p.y === b.y));
  });
}

/** Dopasowanie nazw po powierzchni: najpierw pary o najmniejszej różnicy względnej (do 25%). */
const KOMUNIKACJA = /koryt|hol|komunik|przedpok/i;
/** `jedneDrzwi[i]` – pokój ma tylko jedne drzwi, więc to nie korytarz ani hol. */
export function dopasujNazwy(pola: number[], karta: [string, number][], jedneDrzwi: boolean[] = []): (string | null)[] {
  const pary: { i: number; j: number; r: number }[] = [];
  pola.forEach((p, i) => karta.forEach(([n, k], j) => {
    if (jedneDrzwi[i] && KOMUNIKACJA.test(n)) return;
    const r = Math.abs(p - k) / k; if (r <= 0.25) pary.push({ i, j, r });
  }));
  pary.sort((a, b) => a.r - b.r);
  const wynik: (string | null)[] = pola.map(() => null);
  const zajete = new Set<number>();
  for (const p of pary) { if (wynik[p.i] !== null || zajete.has(p.j)) continue; wynik[p.i] = karta[p.j][0]; zajete.add(p.j); }
  return wynik;
}

/** Otwarta strefa (np. salon + kuchnia + korytarz bez ścian): 2–5 pozycji z karty, których suma najlepiej pasuje
 *  do powierzchni (do 15%; strefa bywa rozpoznana z kawałkiem sąsiedniego pomieszczenia) – tylko salon, jadalnia, kuchnia, korytarz, hol, schody. Nazwa: pozycje od największej, połączone „ + ”, bez powtórzeń. Zwraca też użyte indeksy. */
export function nazwaStrefy(pole: number, karta: [string, number][]): { nazwa: string; uzyte: number[] } | null {
  let best: { idx: number[]; r: number } | null = null;
  // Tylko pomieszczenia, które bywają otwarte (pokój, łazienka, wiatrołap… mają drzwi i ściany).
  const otwarte = karta.map((_, i) => i).filter((i) => /salon|jadal|kuch|aneks|koryt|hol|komunik|przedpok|schod/i.test(karta[i][0]));
  const szukaj = (od: number, idx: number[], suma: number) => {
    if (idx.length >= 2) { const r = Math.abs(suma - pole) / pole; if (r <= 0.15 && (!best || r < best.r - 1e-9)) best = { idx: [...idx], r }; }
    if (idx.length === 5 || suma > pole * 1.15) return;
    for (let k = od; k < otwarte.length; k++) { const i = otwarte[k]; idx.push(i); szukaj(k + 1, idx, suma + karta[i][1]); idx.pop(); }
  };
  szukaj(0, [], 0);
  if (!best) return null;
  const b = best as { idx: number[]; r: number };
  const slowa: string[] = [];
  for (const i of [...b.idx].sort((x, y) => karta[y][1] - karta[x][1])) {
    const nz = slowa.length ? karta[i][0].toLocaleLowerCase('pl') : karta[i][0];
    if (!slowa.some((w) => w.toLocaleLowerCase('pl') === nz.toLocaleLowerCase('pl'))) slowa.push(nz);
  }
  return { nazwa: slowa.join(' + '), uzyte: b.idx };
}

/** Słowa, które na rzutach oznaczają pomieszczenia (oprócz słów z nazw na karcie). */
const SLOWA_POKOI = ['salon', 'jadalnia', 'kuchnia', 'pokój', 'pokoj', 'sypialnia', 'gabinet', 'łazienka', 'wc', 'toaleta', 'kotłownia', 'wiatrołap', 'korytarz', 'hol', 'hall', 'spiżarnia', 'pralnia', 'garderoba', 'schody', 'garaż', 'pomieszczenie', 'techniczne', 'gospodarcze', 'antresola', 'strych', 'poddasze'];
const normuj = (t: string) => t.toLocaleLowerCase('pl').replace(/[^a-ząćęłńóśźż]/g, '');

/** Nazwy pokoi z napisów leżących w środku: słowa w kolejności czytania, połączone „ + ”. */
export function nazwyZNapisow(pokoje: Punkt[][], napisy: { t: string; x: number; y: number }[], karta: [string, number][] = []): (string | null)[] {
  const slowa = new Set([...SLOWA_POKOI, ...karta.flatMap(([n]) => n.split(/\s+/).map(normuj).filter((w) => w.length >= 2))]);
  return pokoje.map((p) => {
    const w = napisy.filter((n) => slowa.has(normuj(n.t)) && punktWWielokacie(n, p)).sort((a, b) => a.y - b.y || a.x - b.x);
    const unik = [...new Set(w.map((n) => normuj(n.t)))].map((k) => w.find((n) => normuj(n.t) === k)!.t.replace(/[,.;:]+$/, ''));
    return unik.length ? unik.map((t) => t.charAt(0).toLocaleUpperCase('pl') + t.slice(1).toLocaleLowerCase('pl')).join(' + ') : null;
  });
}

/* ───────────── Główna funkcja ───────────── */

/**
 * Próbuje dwóch progów: automatycznego (czarne ściany) i jasnego 200 (ściany zakreskowane lub szare)
 * i wybiera wynik, który lepiej pasuje: 4 ściany zewnętrzne, zgodne proporcje, więcej pomieszczeń.
 */
/** Rozsądne wymiary budynku (m) – poza nimi siatka 2 cm byłaby ogromna (np. 900 wpisane zamiast 9,00). */
export const WYMIAR_MIN = 3, WYMIAR_MAX = 40;

export function rozpoznajRzut(obraz: ObrazSzary, opcje: OpcjeRozpoznania): WynikRozpoznania {
  if (opcje.wymiary.some((v) => !(v >= WYMIAR_MIN && v <= WYMIAR_MAX))) {
    return { sciany: [], otwory: [], pokoje: [], obrys: { x0: 0, y0: 0, x1: obraz.w, y1: obraz.h }, szerM: opcje.wymiary[0], wysM: opcje.wymiary[1], ostrzezenia: [`Wymiary budynku wpisz w metrach, od ${WYMIAR_MIN} do ${WYMIAR_MAX} m (np. 9,00 i 12,00).`] };
  }
  const otsu = progOtsu(obraz.lum);
  const proby = [otsu, ...(otsu < 190 ? [200] : [])].map((p) => rozpoznajZProgiem(obraz, opcje, p));
  // Z kartą: liczy się, jaka część metrażu z karty trafiła do nazwanych pomieszczeń (meble wzięte za ściany
  // dają więcej „pokoi”, ale bez nazw).
  const karta = (opcje.pokojeKarta ?? []).reduce((a, [, p]) => a + p, 0);
  const nazwane = (r: WynikRozpoznania) => (karta ? Math.min(1, r.pokoje.filter((p) => !/^Pomieszczenie \d+$/.test(p.nazwa)).reduce((a, p) => a + poleWielokata(p.punkty), 0) / karta) : 0);
  const ocena = (r: WynikRozpoznania) => (r.sciany.filter((s) => s.typ === 'zewn').length >= 4 ? 10 : 0) - 3 * r.ostrzezenia.length + Math.min(r.pokoje.length, 15) * 0.5 + Math.min(r.sciany.length, 40) * 0.1 + 10 * nazwane(r);
  return proby.reduce((a, b) => (ocena(b) > ocena(a) ? b : a));
}

function rozpoznajZProgiem(obraz: ObrazSzary, opcje: OpcjeRozpoznania, prog: number): WynikRozpoznania {
  const { w, h, lum } = obraz;
  const ostrzezenia: string[] = [];
  const maska = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) maska[i] = lum[i] < prog ? 1 : 0;

  // 1. Obrys budynku: zgrubna skala z wycinka, usunięcie cienkich linii, największa grupa.
  const dMax = Math.max(...opcje.wymiary), dMin = Math.min(...opcje.wymiary);
  const pxNaMZgrubnie = Math.max(w, h) / dMax;
  // Zostają tylko najgrubsze plamy (ściany zewnętrzne ~44 cm): meble, tekst, rośliny i ściany działowe znikają.
  // Gdy ściany zewnętrzne są narysowane cieniej (np. sam mur 24 cm), próbujemy mniejszego filtra
  // i bierzemy obrys o proporcjach najbliższych wymiarom z karty.
  const proporcja = dMax / dMin;
  let grupa: Ramka | null = null, najlepszaOdch = Infinity;
  for (const grub of [0.11, 0.07, 0.04]) {
    const g = obrysBudynku(otwarcie(maska, w, h, Math.max(1, Math.round(grub * pxNaMZgrubnie))), w, h, Math.round(2 * pxNaMZgrubnie));
    if (!g || g.x1 - g.x0 < 20 || g.y1 - g.y0 < 20) continue;
    const pr = Math.max(g.x1 - g.x0, g.y1 - g.y0) / Math.min(g.x1 - g.x0, g.y1 - g.y0);
    const odch = Math.abs(pr / proporcja - 1);
    if (odch < najlepszaOdch - 0.01) { grupa = g; najlepszaOdch = odch; }
    if (odch <= 0.04) break;
  }
  if (!grupa || grupa.x1 - grupa.x0 < 20 || grupa.y1 - grupa.y0 < 20) {
    return { sciany: [], otwory: [], pokoje: [], obrys: { x0: 0, y0: 0, x1: w, y1: h }, szerM: opcje.wymiary[0], wysM: opcje.wymiary[1], ostrzezenia: ['Nie znalazłem ścian w zaznaczeniu. Zaznacz sam rzut parteru, razem ze ścianami zewnętrznymi.'] };
  }
  rozszerzOOcieplenie(lum, w, h, grupa, Math.round(0.3 * pxNaMZgrubnie));
  const bw = grupa.x1 - grupa.x0 + 1, bh = grupa.y1 - grupa.y0 + 1;
  const szerM = bw >= bh ? dMax : dMin, wysM = bw >= bh ? dMin : dMax;
  const odchylka = Math.abs(bw / bh / (szerM / wysM) - 1);
  if (odchylka > 0.05) ostrzezenia.push(`Proporcje znalezionego obrysu nie pasują do ${fmt(szerM)} × ${fmt(wysM)} m (różnica ${Math.round(odchylka * 100)}%). Sprawdź, czy zaznaczenie obejmuje cały parter i nic poza nim.`);

  // 2. Próbkowanie obrysu (z marginesem) na siatkę 2 cm – średnia jasność z obszaru piksela.
  const nx = Math.round(szerM / G), ny = Math.round(wysM / G);
  const gw = nx + 2 * MARGINES, gh = ny + 2 * MARGINES;
  const sx = bw / nx, sy = bh / ny; // piksele wejścia na komórkę
  const surowa = new Uint8Array(gw * gh);
  /** Cienkie linie (skrzydła i łuki drzwi) bywają jaśniejsze, zwłaszcza pod znakiem wodnym – osobny, jaśniejszy próg. */
  const linieSurowe = new Uint8Array(gw * gh);
  const progLinii = Math.max(prog, 222);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const xa = grupa.x0 + (i - MARGINES) * sx, ya = grupa.y0 + (j - MARGINES) * sy;
    const x0 = Math.max(0, Math.floor(xa)), x1 = Math.min(w - 1, Math.max(x0, Math.ceil(xa + sx) - 1));
    const y0 = Math.max(0, Math.floor(ya)), y1 = Math.min(h - 1, Math.max(y0, Math.ceil(ya + sy) - 1));
    if (xa + sx <= 0 || ya + sy <= 0 || xa >= w || ya >= h) continue;
    let s = 0, n = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { s += lum[y * w + x]; n++; }
    surowa[j * gw + i] = n && s / n < prog ? 1 : 0;
    linieSurowe[j * gw + i] = n && s / n < progLinii ? 1 : 0;
  }
  // Tylko wnętrze obrysu (+2 komórki) – rysunki obok i wymiary na zewnątrz nie przeszkadzają.
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    if (i < MARGINES - 2 || j < MARGINES - 2 || i > MARGINES + nx + 1 || j > MARGINES + ny + 1) { surowa[j * gw + i] = 0; linieSurowe[j * gw + i] = 0; }
  }
  const sc = otwarcie(surowa, gw, gh, 2); // usuwa kreski do ok. 8 cm

  // 3. Ściany.
  const przyLicu = (poziom: boolean) => (o: Odcinek) => {
    const lim = poziom ? ny : nx, c0 = o.c - o.t / 2 - MARGINES, c1 = o.c + o.t / 2 - MARGINES;
    return (c0 >= -4 && c0 <= 13) || (c1 <= lim + 4 && c1 >= lim - 13);
  };
  const surowe = [...polacz(sc, gw, odcinki(sc, gw, gh, true), true, przyLicu(true)), ...polacz(sc, gw, odcinki(sc, gw, gh, false), false, przyLicu(false))];
  const doM = (k: number) => (k - MARGINES) * G;
  type Robocza = { s: SurowaSciana; typ: TypSciany; os: number; od: number; do: number; grub: number; naObrysie: boolean; ro: number; rd: number };
  const robocze: Robocza[] = surowe.map((s) => {
    const lim = s.poziom ? ny : nx;
    const c0 = s.c - s.t / 2 - MARGINES, c1 = s.c + s.t / 2 - MARGINES;
    // Lico do 26 cm od obrysu = ściana zewnętrzna (ocieplenie może być narysowane jaśniej niż mur).
    const zewnPrzod = c0 >= -4 && c0 <= 13, zewnTyl = c1 <= lim + 4 && c1 >= lim - 13;
    const dlM = s.poziom ? szerM : wysM;
    let typ: TypSciany, os: number, grub: number;
    if (zewnPrzod || zewnTyl) { typ = 'zewn'; grub = GRUB_ZEWN; os = zewnPrzod ? GRUB_ZEWN / 2 : (s.poziom ? wysM : szerM) - GRUB_ZEWN / 2; }
    else { grub = s.t * G; typ = grub <= 0.17 ? 'dzialowa' : 'nosna'; os = doM(s.c); }
    return { s, typ, os, od: Math.max(0, doM(s.a0)), do: Math.min(dlM, doM(s.a1 + 1)), grub, naObrysie: typ === 'zewn', ro: 0, rd: 0 };
  });
  // Ściana w głębi obrysu, za którą jest dwór (wnęka wejścia, podcień) – też zewnętrzna.
  // Promienie prostopadle od lica: większość wychodzi poza obrys (do 3 m) bez trafienia w ścianę.
  for (const r of robocze) {
    if (r.typ === 'zewn' || r.grub < 0.2) continue;
    const s = r.s, lim = s.poziom ? ny : nx, dlug = s.a1 - s.a0 + 1;
    const at = (a: number, c: number) => (s.poziom ? sc[c * gw + a] : sc[a * gw + c]) ?? 0;
    for (const kier of [-1, 1]) {
      const lico = Math.round(kier < 0 ? s.c - s.t / 2 - 1 : s.c + s.t / 2);
      let wyszly = 0, n = 0;
      for (let a = s.a0 + 2; a <= s.a1 - 2; a += 3) {
        n++;
        for (let k = 0; k <= Math.round(3 / G); k++) {
          const c = lico + kier * k;
          if (c - MARGINES < -1 || c - MARGINES > lim + 1) { wyszly++; break; }
          if (at(a, c)) break;
        }
      }
      if (dlug * G >= 0.3 && n && wyszly / n >= 0.7) { r.typ = 'zewn'; break; }
    }
  }

  // 4. Końce ścian: dociągnij do osi ściany prostopadłej, wolne końce cofnij o pół grubości.
  const wolne: { r: Robocza; koniec: 'od' | 'do' }[] = [], niedociagniete: { r: Robocza; koniec: 'od' | 'do'; e: number; eDalej: number }[] = [];
  const TOL = 0.06;
  const dociagnij = (r: Robocza, e: number) => {
    const prost = robocze.filter((q) => q.s.poziom !== r.s.poziom && Math.min(q.od, q.ro) - r.grub / 2 - TOL <= r.os && Math.max(q.do, q.rd) + r.grub / 2 + TOL >= r.os);
    return prost.filter((p) => Math.abs(p.os - e) <= p.grub / 2 + TOL).sort((p, k) => Math.abs(p.os - e) - Math.abs(k.os - e))[0];
  };
  for (const r of robocze) { r.ro = r.od; r.rd = r.do; }
  for (const r of robocze) {
    for (const koniec of ['od', 'do'] as const) {
      const e = r[koniec];
      const q = dociagnij(r, e);
      r[koniec] = q ? q.os : e + (koniec === 'od' ? r.grub / 2 : -r.grub / 2);
      if (!q) niedociagniete.push({ r, koniec, e, eDalej: e });
      if (!q && !r.naObrysie) wolne.push({ r, koniec });
    }
  }
  // 4b. Przejścia w drzwiach: wolny koniec ściany działowej, a 60–120 cm dalej w tej samej linii inna ściana
  //     → ściana dociągnięta do niej, przerwa = drzwi (pokoje po obu stronach przestają się zlewać).
  for (const { r, koniec } of wolne) {
    const s = r.s, kier = koniec === 'od' ? -1 : 1, start = koniec === 'od' ? s.a0 : s.a1;
    const cc = Math.round(s.c - 0.5), pol = Math.max(1, Math.floor(s.t / 2) - 1);
    const at = (a: number, c: number) => (s.poziom ? sc[c * gw + a] : sc[a * gw + c]) ?? 0;
    // najpierw zejdź z rysunku tej samej ściany (koniec odcinka bywa przed końcem czarnej plamy)
    let k0 = 1;
    while (k0 < 30 && at(start + kier * k0, cc)) k0++;
    const max = k0 + Math.round(1.5 / G);
    for (let k = k0 + 1; k <= max; k++) {
      const a = start + kier * k;
      if (a < 0 || a >= (s.poziom ? gw : gh)) break;
      // trafienie: ściana (min. 3 komórki w głąb) w osi albo na jednym z lic – ściana prostopadła może kończyć się tuż obok osi
      if ([cc, cc - pol, cc + pol].some((c) => at(a, c) && at(a + kier, c) && at(a + kier * 2, c))) {
        const luka = k - k0;
        // Przerwa węższa niż 60 cm to nie przejście (np. skos ściany pod schodami) – ścianę tylko domykamy,
        // o ile to porządna ściana (≥ 50 cm), a nie kreska mebla.
        if (luka * G >= 0.6 || (luka >= 2 && (s.a1 - s.a0 + 1) * G >= 0.5)) {
          const g0 = kier > 0 ? start + k0 : a + 1, g1 = kier > 0 ? a - 1 : start - k0;
          if (luka * G >= 0.6) s.przerwy.push({ g0, g1, domkniecie: true });
          // koniec na trafionej ścianie; w 4c dociągnięcie do prostopadłej (albo dalej po czarnym, gdy to narożnik)
          const b = a, e = kier > 0 ? doM(b + 1) : doM(b);
          if (kier > 0) s.a1 = b; else s.a0 = b;
          const i = niedociagniete.findIndex((x) => x.r === r && x.koniec === koniec);
          if (i >= 0) niedociagniete[i].e = e;
          if (kier > 0) r.rd = e; else r.ro = e;
          r[koniec] = Math.min(s.poziom ? szerM : wysM, Math.max(0, e + (kier > 0 ? -r.grub / 2 : r.grub / 2)));
        }
        break;
      }
    }
  }

  // 4c. Drugie podejście do końców, które nie trafiły w ścianę prostopadłą (ta mogła się wydłużyć w 4b).
  //     Koniec odcinka bywa przed końcem czarnej plamy (narożnik grubszy niż ściana) – najpierw po czarnym w osi.
  for (const x of niedociagniete) {
    const s = x.r.s, kier = x.koniec === 'od' ? -1 : 1, cc = Math.round(s.c - 0.5);
    const at = (a: number) => (s.poziom ? sc[cc * gw + a] : sc[a * gw + cc]) ?? 0;
    let b = x.koniec === 'od' ? s.a0 : s.a1;
    for (let i = 0; i < 50 && at(b + kier); i++) b += kier;
    const e = kier > 0 ? Math.max(x.e, doM(b + 1)) : Math.min(x.e, doM(b));
    if (kier > 0) x.r.rd = Math.max(x.r.rd, e); else x.r.ro = Math.min(x.r.ro, e);
    x.eDalej = e;
  }
  for (const { r, koniec, e, eDalej } of niedociagniete) {
    const q = dociagnij(r, e) ?? dociagnij(r, eDalej);
    if (q) r[koniec] = q.os;
  }

  const sciany: Sciana[] = [], otwory: Otwor[] = [];
  for (const r of robocze) {
    const dl = r.do - r.od;
    if (dl < 0.1) continue;
    const pt = (v: number): Punkt => (r.s.poziom ? { x: zaokr(v, 3), y: zaokr(r.os, 3) } : { x: zaokr(r.os, 3), y: zaokr(v, 3) });
    const s: Sciana = { id: nowyId(), a: pt(r.od), b: pt(r.do), typ: r.typ };
    sciany.push(s);
    for (const p of r.s.przerwy) {
      const p0 = doM(p.g0), p1 = doM(p.g1 + 1), szer = zaokr(p1 - p0, 2);
      // łuk drzwi bywa jaśniejszy (znak wodny) – na jaśniejszym progu trzeba pewniejszego trafienia
      const luk = maLukDrzwi(surowa, gw, gh, r.s, p) || maLukDrzwi(linieSurowe, gw, gh, r.s, p, 0.7);
      // Przerwa dodana przy domykaniu ścian (4b) bez łuku skrzydła to nie drzwi – ściana zostaje pełna
      // (wcześniej każda taka przerwa dawała fałszywe drzwi, np. 11 zamiast ~8 na poddaszu).
      if (p.domkniecie && !luk) continue;
      const drzwi = r.typ !== 'zewn' || luk;
      otwory.push({ id: nowyId(), scianaId: s.id, t: zaokr(((p0 + p1) / 2 - r.od) / dl, 4), typ: drzwi ? 'drzwi' : 'okno', szer, wys: drzwi ? (r.typ === 'zewn' ? 2.1 : 2.0) : 1.5 });
    }
  }

  // 5. Pokoje: ściany z modelu na siatce, wolne obszary nie dotykające brzegu = pomieszczenia.
  const pw = nx + 2 * MARGINES, ph = ny + 2 * MARGINES;
  const zajete = new Uint8Array(pw * ph);
  for (const s of sciany) {
    const o = obrysSciany(s);
    const xs = o.map((p) => p.x), ys = o.map((p) => p.y);
    const i0 = Math.max(0, Math.round(Math.min(...xs) / G) + MARGINES), i1 = Math.min(pw, Math.round(Math.max(...xs) / G) + MARGINES);
    const j0 = Math.max(0, Math.round(Math.min(...ys) / G) + MARGINES), j1 = Math.min(ph, Math.round(Math.max(...ys) / G) + MARGINES);
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) zajete[j * pw + i] = 1;
  }
  // Ściany z rysunku też zamykają pokoje (gdy jakiś kawałek ściany nie został rozpoznany),
  // a linia obrysu odcina pokoje od zewnątrz (wnęki, wejście).
  // Surowy rysunek (pogrubiony o 1 komórkę): skrzydła i łuki drzwi domykają przejścia między pokojami.
  const linie = dylatuj(linieSurowe, gw, gh, 1);
  const model = new Uint8Array(zajete);
  const sciana = new Uint8Array(zajete); // same ściany (model + grube kreski rysunku + obrys) – granice pokoi
  for (let k = 0; k < pw * ph; k++) if (sc[k]) sciana[k] = 1;
  for (let k = 0; k < pw * ph; k++) if (sciana[k] || linie[k]) zajete[k] = 1;
  for (const m of [zajete, sciana]) {
    for (let i = MARGINES; i <= MARGINES + nx; i++) { m[MARGINES * pw + i] = 1; m[(MARGINES + ny) * pw + i] = 1; }
    for (let j = MARGINES; j <= MARGINES + ny; j++) { m[j * pw + MARGINES] = 1; m[j * pw + MARGINES + nx] = 1; }
  }
  const lab = new Int32Array(pw * ph);
  const obszary: { nr: number; n: number; brzeg: boolean; probka: Punkt }[] = [];
  for (let k = 0; k < pw * ph; k++) {
    if (zajete[k] || lab[k]) continue;
    const nr = obszary.length + 1; const st = [k]; lab[k] = nr;
    const probka = { x: zaokr((k % pw + 0.5 - MARGINES) * G, 3), y: zaokr((Math.floor(k / pw) + 0.5 - MARGINES) * G, 3) };
    let n = 0, brzeg = false;
    while (st.length) {
      const q = st.pop()!, x = q % pw, y = (q - x) / pw; n++;
      if (x === 0 || y === 0 || x === pw - 1 || y === ph - 1) brzeg = true;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= pw || yy >= ph) continue;
        const z = yy * pw + xx; if (!zajete[z] && !lab[z]) { lab[z] = nr; st.push(z); }
      }
    }
    obszary.push({ nr, n, brzeg, probka });
  }
  const naPunkty = (nr: number) => obrysObszaru(lab, pw, ph, nr).map((p) => ({ x: zaokr((p.x - MARGINES) * G, 3), y: zaokr((p.y - MARGINES) * G, 3) }));
  const kandydaci = obszary.filter((o) => !o.brzeg && o.n * G * G >= 0.8).map((o) => ({ o, w: naPunkty(o.nr) }));
  // Wnęka w obrysie bez ściany zewnętrznej (wejście, podcień) to dwór, nie pokój.
  const naObrysie = (k: number) => { const x = k % pw, y = (k - x) / pw; return ((x === MARGINES || x === MARGINES + nx) && y >= MARGINES && y <= MARGINES + ny) || ((y === MARGINES || y === MARGINES + ny) && x >= MARGINES && x <= MARGINES + nx); };
  const otwartych = new Map<number, number>();
  for (let k = 0; k < pw * ph; k++) {
    if (!naObrysie(k) || model[k] || sc[k]) continue;
    // Pierwszy obszar w głąb (do 8 cm) – przy obrysie bywa cienka kreska stopnia albo progu.
    for (const d of [-1, 1, -pw, pw]) {
      for (let r = 1; r <= 4; r++) { const z = k + d * r; if (z < 0 || z >= pw * ph || sciana[z]) break; if (lab[z]) { otwartych.set(lab[z], (otwartych.get(lab[z]) ?? 0) + 1); break; } }
    }
  }
  // Rozrost: obszary zajmują komórki mebli i cienkich linii aż do ścian (szafki przy ścianie nie zmniejszają podłogi).
  const zewnetrzne = new Set([...obszary.filter((o) => o.brzeg).map((o) => o.nr), ...kandydaci.filter((k) => (otwartych.get(k.o.nr) ?? 0) * G >= 0.5).map((k) => k.o.nr)]);
  const rozrost = (ziarna: Set<number>): Int32Array => {
    const l = new Int32Array(lab), kolejka: number[] = [];
    for (let k = 0; k < pw * ph; k++) if (ziarna.has(l[k])) kolejka.push(k);
    for (let q = 0; q < kolejka.length; q++) {
      const k = kolejka[q], x = k % pw;
      for (const z of [x > 0 ? k - 1 : -1, x < pw - 1 ? k + 1 : -1, k - pw, k + pw]) {
        if (z < 0 || z >= pw * ph || sciana[z] || ziarna.has(l[z]) || zewnetrzne.has(l[z])) continue;
        l[z] = l[k]; kolejka.push(z);
      }
    }
    return l;
  };
  const otwarteOk = kandydaci.filter((k) => (otwartych.get(k.o.nr) ?? 0) * G < 0.5);
  // Obszar leżący w środku innego (stół, kanapa, wyspa kuchenna narysowane konturem) to mebel, nie pokój.
  const bezWyspy = otwarteOk.filter((k) => !otwarteOk.some((inny) => inny !== k && poleWielokata(inny.w) > poleWielokata(k.w) && punktWWielokacie(k.o.probka, inny.w)));
  // Pokój po rozroście jest ograniczony głównie ścianami; obszar otoczony liniami to mebel (łóżko, szafa przy ścianie).
  const l1 = rozrost(new Set(bezWyspy.map((k) => k.o.nr)));
  const bs = new Map<number, number>(), bl = new Map<number, number>();
  for (let k = 0; k < pw * ph; k++) {
    const l = l1[k]; if (!l) continue;
    for (const z of [k - 1, k + 1, k - pw, k + pw]) {
      if (z < 0 || z >= pw * ph || l1[z] === l) continue;
      const m = sciana[z] ? bs : bl; m.set(l, (m.get(l) ?? 0) + 1);
    }
  }
  const udzialScian = (nr: number) => { const a = bs.get(nr) ?? 0, b = bl.get(nr) ?? 0; return a + b ? a / (a + b) : 0; };
  const pokojeNr = bezWyspy.filter((k) => udzialScian(k.o.nr) >= 0.6).map((k) => k.o.nr);
  lab.set(rozrost(new Set(pokojeNr)));
  // Pomieszczenia pocięte kreskami (szafy, łuki drzwi, schody) na kawałki mniejsze niż 0,8 m² nie dostały ziarna.
  // Wolne miejsce zamknięte ścianami, którego nikt nie zajął, to też pomieszczenie (np. wiatrołap z szafą).
  {
    const pokojeSet = new Set(pokojeNr), zewn = zewnetrzne;
    const wolne = (k: number) => !sciana[k] && !pokojeSet.has(lab[k]) && !zewn.has(lab[k]);
    const odw = new Uint8Array(pw * ph);
    let nowyNr = Math.max(...obszary.map((o) => o.nr)) + 1;
    for (let k0 = 0; k0 < pw * ph; k0++) {
      if (odw[k0] || !wolne(k0)) continue;
      const komp: number[] = [k0]; odw[k0] = 1; let brzeg = false, przySc = 0, przyInnych = 0;
      for (let q = 0; q < komp.length; q++) {
        const k = komp[q], x = k % pw, y = (k - x) / pw;
        if (x === 0 || y === 0 || x === pw - 1 || y === ph - 1) brzeg = true;
        for (const z of [x > 0 ? k - 1 : -1, x < pw - 1 ? k + 1 : -1, k - pw, k + pw]) {
          if (z < 0 || z >= pw * ph) continue;
          if (wolne(z)) { if (!odw[z]) { odw[z] = 1; komp.push(z); } } else if (sciana[z]) przySc++; else przyInnych++;
        }
      }
      if (brzeg || komp.length * G * G < 1.5 || przySc / Math.max(1, przySc + przyInnych) < 0.7) continue;
      for (const k of komp) lab[k] = nowyNr;
      pokojeNr.push(nowyNr++);
    }
  }
  // Ściana, za którą (po jednej stronie) jest dwór – wnęka wejścia, podcień – to ściana zewnętrzna.
  // Dwór: obszary zewnętrzne i to, co z nich dostępne bez przechodzenia przez ścianę albo pokój (schodek, kreska progu).
  const dwor = new Uint8Array(pw * ph);
  {
    const pokojeS = new Set(pokojeNr), kol: number[] = [];
    for (let k = 0; k < pw * ph; k++) if (lab[k] && zewnetrzne.has(lab[k]) && !sciana[k]) { dwor[k] = 1; kol.push(k); }
    for (let q = 0; q < kol.length; q++) {
      const k = kol[q], x = k % pw;
      for (const z of [x > 0 ? k - 1 : -1, x < pw - 1 ? k + 1 : -1, k - pw, k + pw]) {
        if (z < 0 || z >= pw * ph || dwor[z] || sciana[z] || pokojeS.has(lab[z])) continue;
        dwor[z] = 1; kol.push(z);
      }
    }
  }
  for (const s of sciany) {
    if (s.typ === 'zewn') continue;
    const poziom = Math.abs(s.a.y - s.b.y) < 1e-6, dl = poziom ? Math.abs(s.b.x - s.a.x) : Math.abs(s.b.y - s.a.y);
    if (dl < 0.3) continue;
    const t = TYPY_SCIAN[s.typ].grubosc / 2;
    for (const kier of [-1, 1]) {
      let dwor_ = 0, n = 0;
      for (let u = 0.1; u <= dl - 0.1; u += 0.1) {
        n++;
        const px = poziom ? Math.min(s.a.x, s.b.x) + u : s.a.x, py = poziom ? s.a.y : Math.min(s.a.y, s.b.y) + u;
        for (let d = t + G; d <= t + 0.3; d += G) {
          const x = Math.round((poziom ? px : px + kier * d) / G) + MARGINES, y = Math.round((poziom ? py + kier * d : py) / G) + MARGINES;
          if (x < 0 || y < 0 || x >= pw || y >= ph) { dwor_++; break; }
          const k = y * pw + x;
          if (sciana[k]) continue;
          if (dwor[k]) dwor_++;
          break;
        }
      }
      if (n && dwor_ / n >= 0.7) { s.typ = 'zewn'; break; }
    }
  }
  const wielokaty = pokojeNr.map(naPunkty);
  // Nazwy: najpierw napisy z PDF leżące w pokoju, potem dopasowanie po powierzchni do karty.
  const naM = (n: Napis): Napis => ({ t: n.t, x: ((n.x - grupa!.x0) / bw) * szerM, y: ((n.y - grupa!.y0) / bh) * wysM });
  const zNapisow = nazwyZNapisow(wielokaty, (opcje.napisy ?? []).map(naM), opcje.pokojeKarta);
  // Pokoje bez napisu: dopasowanie po powierzchni do pozycji z karty, których nie użyły już napisy.
  const kartaWolna = [...(opcje.pokojeKarta ?? [])];
  for (const n of zNapisow) {
    if (!n) continue;
    const i = kartaWolna.findIndex(([k]) => normuj(k.split(/\s+/)[0]) === normuj(n.split(' + ')[0]));
    if (i >= 0) kartaWolna.splice(i, 1);
  }
  const bezNapisu = wielokaty.map((_, i) => i).filter((i) => !zNapisow[i]);
  // Drzwi przy pokoju: środek otworu przesunięty prostopadle o pół grubości ściany + 10 cm wpada do wielokąta.
  const drzwiPokoju = wielokaty.map((w) => otwory.filter((o) => {
    if (o.typ !== 'drzwi') return false;
    const sc_ = sciany.find((x) => x.id === o.scianaId)!;
    const cx = sc_.a.x + (sc_.b.x - sc_.a.x) * o.t, cy = sc_.a.y + (sc_.b.y - sc_.a.y) * o.t;
    const poziom = Math.abs(sc_.a.y - sc_.b.y) < 1e-6, d = TYPY_SCIAN[sc_.typ].grubosc / 2 + 0.1;
    return [-1, 1].some((k) => punktWWielokacie(poziom ? { x: cx, y: cy + k * d } : { x: cx + k * d, y: cy }, w));
  }).length);
  const zPola = dopasujNazwy(bezNapisu.map((i) => poleWielokata(wielokaty[i])), kartaWolna, bezNapisu.map((i) => drzwiPokoju[i] <= 1));
  const nazwy = wielokaty.map((_, i) => zNapisow[i] ?? zPola[bezNapisu.indexOf(i)] ?? null);
  // Duże pomieszczenia bez nazwy = otwarta strefa: nazwa z sumy kilku pozycji karty, które zostały wolne.
  const wolneKarta = kartaWolna.filter(([k]) => !nazwy.includes(k));
  {
    for (const i of wielokaty.map((_, i) => i).filter((i) => !nazwy[i]).sort((a, b) => poleWielokata(wielokaty[b]) - poleWielokata(wielokaty[a]))) {
      const st = nazwaStrefy(poleWielokata(wielokaty[i]), wolneKarta);
      if (!st) continue;
      nazwy[i] = st.nazwa;
      for (const j of [...st.uzyte].sort((a, b) => b - a)) wolneKarta.splice(j, 1);
    }
  }
  // Ostatnie zamknięte pomieszczenie bez nazwy i jedna wolna pozycja z karty, która nie bywa otwarta
  // (spiżarnia, schowek – metraż pod schodami liczony z ograniczeniem wysokości) → ta nazwa.
  {
    const bez = wielokaty.map((_, i) => i).filter((i) => !nazwy[i]);
    const zamkniete = wolneKarta.filter(([k, a]) => a >= 1.5 && !/salon|jadal|kuch|aneks|koryt|hol|komunik|przedpok|schod/i.test(k));
    if (bez.length === 1 && zamkniete.length === 1) {
      nazwy[bez[0]] = zamkniete[0][0];
      wolneKarta.splice(wolneKarta.indexOf(zamkniete[0]), 1);
    }
  }
  let nrPokoju = 0;
  const pokoje: Pokoj[] = wielokaty.map((punkty, i) => ({ id: nowyId(), nazwa: nazwy[i] ?? `Pomieszczenie ${++nrPokoju}`, punkty }));

  const najwKarta = Math.max(0, ...(opcje.pokojeKarta ?? []).map(([, a]) => a));
  const sklejone = pokoje.filter((p) => najwKarta > 0 && poleWielokata(p.punkty) > 1.3 * najwKarta && !p.nazwa.includes(' + '));
  if (sklejone.length) ostrzezenia.push(`${sklejone.map((p) => p.nazwa).join(', ')} – większe niż jakiekolwiek pomieszczenie z karty. Pewnie kilka pomieszczeń bez ścian między nimi (otwarta strefa) – w razie potrzeby podziel ręcznie.`);
  const brakujace = [...new Set(wolneKarta.filter(([, a]) => a >= 1.5).map(([k]) => k))];
  if (brakujace.length && pokoje.length) ostrzezenia.push(`Nie znalazłem: ${brakujace.join(', ')} – dorysuj ${brakujace.length > 1 ? 'je' : 'to pomieszczenie'} narzędziem „Pokój” (np. gdy wejście nie ma ściany z drzwiami albo pomieszczenie jest pod schodami).`);
  if (!sciany.some((s) => s.typ === 'zewn')) ostrzezenia.push('Nie rozpoznałem ścian zewnętrznych – narysuj je ręcznie.');
  if (opcje.pokojeKarta?.length && nazwy.filter(Boolean).length < Math.min(pokoje.length, opcje.pokojeKarta.length) / 2) ostrzezenia.push('Większości pomieszczeń nie udało się dopasować do tabeli z karty – nazwy wpisz ręcznie.');

  return { sciany, otwory, pokoje, obrys: { x0: grupa.x0, y0: grupa.y0, x1: grupa.x1 + 1, y1: grupa.y1 + 1 }, szerM, wysM, ostrzezenia };
}

const fmt = (v: number) => v.toFixed(2).replace('.', ',');

/* ───────────── Podkład po rozpoznaniu ───────────── */

/**
 * Nowe położenie i skala podkładu, tak żeby rozpoznane ściany (początek w narożniku obrysu)
 * leżały dokładnie na rysunku. `wycinek` – lewy górny róg zaznaczenia w pikselach obrazu,
 * `f` – ile pikseli analizowanego obrazu przypada na piksel podkładu (zmniejszanie dużych wycinków).
 */
export function podkladPoRozpoznaniu<T extends { mNaPx: number; x: number; y: number }>(p: T, wycinek: { x: number; y: number }, f: number, w: Pick<WynikRozpoznania, 'obrys' | 'szerM' | 'wysM'>): T {
  const bw = (w.obrys.x1 - w.obrys.x0) / f, bh = (w.obrys.y1 - w.obrys.y0) / f;
  const mNaPx = (w.szerM / bw + w.wysM / bh) / 2;
  return { ...p, mNaPx, x: -(wycinek.x + w.obrys.x0 / f) * mNaPx, y: -(wycinek.y + w.obrys.y0 / f) * mNaPx };
}
