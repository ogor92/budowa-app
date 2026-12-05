/** Warstwa Meble: katalog, położenie na rzucie, przyciąganie do ścian i kontrole (przejścia, kolizje, drzwi, skosy). */
import type { Mebel, Pokoj, Punkt, RodzajMebla, Rzut } from '../db/schema';
import { okapy, punktWWielokacie, rzutNaOdcinek, wysokoscPoddasza } from './rzut';
import { pudelkoPunktow, skrzydloDrzwi, type Pudelko } from './rysunek';

export interface TypMebla {
  nazwa: string;
  /** Rozmiary do wyboru (m): szerokość × głębokość. Pierwszy z `domyslny` jest wstawiany. */
  rozmiary: [number, number][];
  domyslny: number;
  wys: number;
  /** Wymagane wolne miejsce (m) przed bokami: przód, boki (lewy i prawy), tył. `bokJeden` – wystarczy jeden bok. */
  przod?: number; boki?: number; bokJeden?: boolean; tyl?: number;
  /** Opis wymiaru w liście, np. „materac 160 × 200”. */
  opis: (szer: number, gl: number) => string;
}

const cm = (v: number) => Math.round(v * 100);
const zwykly = (s: number, g: number) => `${cm(s)} × ${cm(g)}`;

export const MEBLE: Record<RodzajMebla, TypMebla> = {
  lozko2: { nazwa: 'Łóżko podwójne', rozmiary: [[1.2, 2], [1.4, 2], [1.6, 2], [1.8, 2], [2, 2]], domyslny: 2, wys: 0.45, boki: 0.6, przod: 0.6, opis: (s, g) => `materac ${cm(s)} × ${cm(g)}` },
  lozko1: { nazwa: 'Łóżko pojedyncze', rozmiary: [[0.8, 2], [0.9, 2], [1, 2], [1.2, 2]], domyslny: 1, wys: 0.45, boki: 0.6, bokJeden: true, opis: (s, g) => `materac ${cm(s)} × ${cm(g)}` },
  szafa: { nazwa: 'Szafa', rozmiary: [[1, 0.6], [1.5, 0.6], [1.8, 0.6], [2, 0.6], [2.5, 0.6]], domyslny: 2, wys: 2.2, przod: 0.7, opis: zwykly },
  nocna: { nazwa: 'Szafka nocna', rozmiary: [[0.4, 0.4], [0.45, 0.4], [0.5, 0.4]], domyslny: 1, wys: 0.55, opis: zwykly },
  komoda: { nazwa: 'Komoda', rozmiary: [[0.8, 0.45], [1, 0.45], [1.2, 0.45], [1.6, 0.45]], domyslny: 2, wys: 0.85, przod: 0.7, opis: zwykly },
  biurko: { nazwa: 'Biurko', rozmiary: [[1, 0.6], [1.2, 0.6], [1.4, 0.7], [1.6, 0.8]], domyslny: 1, wys: 0.75, przod: 0.8, opis: zwykly },
  regal: { nazwa: 'Regał', rozmiary: [[0.8, 0.35], [1, 0.35], [1.2, 0.35]], domyslny: 1, wys: 2, przod: 0.6, opis: zwykly },
  sofa: { nazwa: 'Sofa', rozmiary: [[1.8, 0.9], [2.2, 0.95], [2.6, 0.95]], domyslny: 1, wys: 0.85, przod: 0.6, opis: zwykly },
  fotel: { nazwa: 'Fotel', rozmiary: [[0.8, 0.85]], domyslny: 0, wys: 0.9, opis: zwykly },
  stol: { nazwa: 'Stół', rozmiary: [[1.2, 0.8], [1.6, 0.9], [2, 1]], domyslny: 1, wys: 0.75, przod: 0.75, tyl: 0.75, opis: zwykly },
  rtv: { nazwa: 'Szafka RTV', rozmiary: [[1.6, 0.4], [1.8, 0.4], [2, 0.45]], domyslny: 1, wys: 0.5, opis: zwykly },
  // Kuchnia: wysokość z blatem 90 cm, głębokość 60; przed zabudową min. 90 cm (dwie osoby się miną, otwarta zmywarka/piekarnik).
  kSzafka: { nazwa: 'Szafka dolna', rozmiary: [[0.3, 0.6], [0.4, 0.6], [0.5, 0.6], [0.6, 0.6], [0.8, 0.6]], domyslny: 3, wys: 0.9, przod: 0.9, opis: zwykly },
  kSzuflady: { nazwa: 'Szafka z szufladami', rozmiary: [[0.4, 0.6], [0.6, 0.6], [0.8, 0.6]], domyslny: 1, wys: 0.9, przod: 0.9, opis: zwykly },
  kZlew: { nazwa: 'Zlew w szafce', rozmiary: [[0.6, 0.6], [0.8, 0.6], [1, 0.6]], domyslny: 1, wys: 0.9, przod: 0.9, opis: zwykly },
  kPlyta: { nazwa: 'Płyta z piekarnikiem', rozmiary: [[0.6, 0.6], [0.9, 0.6]], domyslny: 0, wys: 0.9, przod: 0.9, opis: zwykly },
  kLodowka: { nazwa: 'Lodówka', rozmiary: [[0.6, 0.65], [0.7, 0.7], [0.9, 0.7]], domyslny: 0, wys: 1.85, przod: 0.9, opis: zwykly },
  krzeslo: { nazwa: 'Krzesło', rozmiary: [[0.45, 0.5]], domyslny: 0, wys: 0.9, opis: zwykly },
};

/** Krzesło może stać przy stole/biurku (wsunięte pod blat) – nie blokuje ich miejsca i na nie „nie nachodzi”. */
const przyBlacie = (a: RodzajMebla, b: RodzajMebla) => (a === 'krzeslo' && (b === 'stol' || b === 'biurko')) || (b === 'krzeslo' && (a === 'stol' || a === 'biurko'));
const KUCHNIA: ReadonlySet<RodzajMebla> = new Set(['kSzafka', 'kSzuflady', 'kZlew', 'kPlyta', 'kLodowka']);

export const KATEGORIE_MEBLI: [string, RodzajMebla[]][] = [
  ['Sypialnia', ['lozko2', 'lozko1', 'szafa', 'nocna', 'komoda']],
  ['Salon', ['sofa', 'fotel', 'stol', 'rtv', 'regal']],
  ['Kuchnia', ['kSzafka', 'kSzuflady', 'kZlew', 'kPlyta', 'kLodowka']],
  ['Jadalnia', ['stol', 'krzeslo', 'komoda', 'regal']],
  ['Biuro', ['biurko', 'krzeslo', 'regal', 'komoda']],
  ['Dziecięcy', ['lozko1', 'biurko', 'szafa', 'regal']],
];

export function nowyMebel(rodzaj: RodzajMebla, q: Punkt, id: string): Mebel {
  const t = MEBLE[rodzaj], [szer, gl] = t.rozmiary[t.domyslny];
  return { id, rodzaj, x: q.x, y: q.y, szer, gl, wys: t.wys, obrot: 0 };
}

/* ── geometria ── */
const rad = (o: number) => (o * Math.PI) / 180;
/** Wektor lokalny mebla → globalny (obrót zgodnie z ruchem wskazówek, oś y w dół). */
export function obroc(v: Punkt, obrot: number): Punkt {
  const c = Math.round(Math.cos(rad(obrot))), s = Math.round(Math.sin(rad(obrot)));
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c };
}
const glob = (m: Mebel, lx: number, ly: number): Punkt => { const v = obroc({ x: lx, y: ly }, m.obrot); return { x: m.x + v.x, y: m.y + v.y }; };
/** Narożniki mebla (kolejno: tył-lewy, tył-prawy, przód-prawy, przód-lewy). */
export function rogiMebla(m: Mebel): Punkt[] {
  const a = m.szer / 2, b = m.gl / 2;
  return [glob(m, -a, -b), glob(m, a, -b), glob(m, a, b), glob(m, -a, b)];
}
export const pudelkoMebla = (m: Mebel): Pudelko => pudelkoPunktow(rogiMebla(m));
/** Punkt w lokalnym układzie mebla (np. poduszki łóżka). */
export const punktMebla = glob;

export type Bok = 'przod' | 'tyl' | 'lewo' | 'prawo';
/** Odcinek boku i normalna na zewnątrz mebla. */
export function bokMebla(m: Mebel, b: Bok): { a: Punkt; b: Punkt; n: Punkt } {
  const a = m.szer / 2, g = m.gl / 2;
  const [p, q, n] = b === 'przod' ? [[-a, g], [a, g], [0, 1]] : b === 'tyl' ? [[-a, -g], [a, -g], [0, -1]] : b === 'lewo' ? [[-a, -g], [-a, g], [-1, 0]] : [[a, -g], [a, g], [1, 0]];
  return { a: glob(m, p[0], p[1]), b: glob(m, q[0], q[1]), n: obroc({ x: n[0], y: n[1] }, m.obrot) };
}

type Odcinek = [Punkt, Punkt];
const krawedzie = (p: Punkt[]): Odcinek[] => p.map((a, i) => [a, p[(i + 1) % p.length]]);

/** Odległość wzdłuż promienia (start, kierunek) do odcinka; Infinity, gdy nie trafia. */
function promien(o: Punkt, d: Punkt, [a, b]: Odcinek): number {
  const ex = b.x - a.x, ey = b.y - a.y, den = d.x * ey - d.y * ex;
  if (Math.abs(den) < 1e-12) return Infinity;
  const t = ((a.x - o.x) * ey - (a.y - o.y) * ex) / den;
  const u = ((a.x - o.x) * d.y - (a.y - o.y) * d.x) / den;
  return t > 1e-6 && u >= -1e-9 && u <= 1 + 1e-9 ? t : Infinity;
}

/** Pokój, w którym stoi środek mebla. */
export const pokojMebla = (m: Pick<Mebel, 'x' | 'y'>, rz: Pick<Rzut, 'pokoje'>): Pokoj | undefined => rz.pokoje.find((p) => punktWWielokacie({ x: m.x, y: m.y }, p.punkty));

/** Wolne miejsce przed bokiem mebla (m): najkrótszy z 5 promieni do ściany pokoju albo innego mebla (max 5 m). */
export function wolneMiejsce(m: Mebel, bok: Bok, rz: Pick<Rzut, 'pokoje' | 'meble'>): number {
  const pok = pokojMebla(m, rz);
  const odc: Odcinek[] = [...(pok ? krawedzie(pok.punkty) : []), ...(rz.meble ?? []).filter((x) => x.id !== m.id && !przyBlacie(m.rodzaj, x.rodzaj)).flatMap((x) => krawedzie(rogiMebla(x)))];
  const s = bokMebla(m, bok);
  let min = 5;
  for (const k of [0.04, 0.27, 0.5, 0.73, 0.96]) {
    const o = { x: s.a.x + (s.b.x - s.a.x) * k + s.n.x * 1e-4, y: s.a.y + (s.b.y - s.a.y) * k + s.n.y * 1e-4 };
    for (const e of odc) min = Math.min(min, promien(o, s.n, e));
  }
  return Math.round(min * 100) / 100;
}

const wspolne = (a: Pudelko, b: Pudelko) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));

export interface Kontrola { ok: boolean; tekst: string; bok?: Bok; odl?: number }

/** Kontrole mebla: wystawanie poza pokój, kolizje, drzwi, przejścia, wysokość pod skosem. */
export function kontroleMebla(m: Mebel, rz: Rzut): Kontrola[] {
  const t = MEBLE[m.rodzaj], wynik: Kontrola[] = [];
  const pok = pokojMebla(m, rz);
  if (!pok) return [{ ok: false, tekst: 'Mebel nie stoi w żadnym pokoju.' }];
  const rogi = rogiMebla(m), pud = pudelkoMebla(m);
  // Pokoje są w świetle ścian – narożnik poza obrysem (1 cm tolerancji) = mebel wchodzi w ścianę.
  const poza = rogi.some((q) => !punktWWielokacie(q, pok.punkty) && !krawedzie(pok.punkty).some(([a, b]) => rzutNaOdcinek(q, a, b).odl < 0.01));
  if (poza) wynik.push({ ok: false, tekst: `Wystaje poza pokój ${pok.nazwa} albo wchodzi w ścianę.` });
  for (const x of rz.meble ?? []) {
    if (x.id === m.id || przyBlacie(m.rodzaj, x.rodzaj)) continue;
    if (wspolne(pud, pudelkoMebla(x)) > 1e-4) wynik.push({ ok: false, tekst: `Nachodzi na: ${MEBLE[x.rodzaj].nazwa.toLowerCase()}.` });
  }
  for (const o of rz.otwory) {
    if (o.typ !== 'drzwi' || o.szer >= 1.5) continue;
    const s = rz.sciany.find((w) => w.id === o.scianaId); if (!s) continue;
    const k = skrzydloDrzwi(o, s, rz.pokoje);
    const sw = pudelkoPunktow([k.zawias, k.skrzydlo, k.luk, { x: k.skrzydlo.x + k.luk.x - k.zawias.x, y: k.skrzydlo.y + k.luk.y - k.zawias.y }]);
    if (wspolne(pud, sw) > 0.01) wynik.push({ ok: false, tekst: 'Zasłania otwieranie drzwi.' });
  }
  const wymog = (bok: Bok, min: number, nazwa: string) => { const d = wolneMiejsce(m, bok, rz); wynik.push({ ok: d >= min - 0.005, tekst: `${nazwa}: ${cm(d)} cm (min. ${cm(min)})`, bok, odl: d }); };
  if (t.boki) {
    if (t.bokJeden) {
      const l = wolneMiejsce(m, 'lewo', rz), p = wolneMiejsce(m, 'prawo', rz), d = Math.max(l, p), bok: Bok = l >= p ? 'lewo' : 'prawo';
      wynik.push({ ok: d >= t.boki - 0.005, tekst: `Dojście z boku: ${cm(d)} cm (min. ${cm(t.boki)})`, bok, odl: d });
    } else { wymog('lewo', t.boki, 'Przejście z lewej'); wymog('prawo', t.boki, 'Przejście z prawej'); }
  }
  if (t.przod) wymog('przod', t.przod, m.rodzaj.startsWith('lozko') ? 'Przejście w nogach' : m.rodzaj === 'biurko' ? 'Miejsce na krzesło' : m.rodzaj === 'kLodowka' ? 'Miejsce na otwarcie drzwi' : KUCHNIA.has(m.rodzaj) ? 'Miejsce przed blatem' : 'Miejsce z przodu');
  if (t.tyl) wymog('tyl', t.tyl, 'Miejsce z tyłu');
  // Poddasze: wysokość pod skosem w narożnikach; łóżko – czy da się usiąść przy wezgłowiu.
  const ok = rz.kondygnacja === 'poddasze' ? okapy(rz) : null;
  if (ok) {
    const h = (q: Punkt) => wysokoscPoddasza(q, rz, ok);
    const hMin = Math.min(...rogi.map(h));
    const f = (v: number) => v.toFixed(2).replace('.', ',');
    if (hMin < m.wys + 0.02) wynik.push({ ok: false, tekst: `Za wysoki pod skosem: w narożniku ${f(hMin)} m, mebel ${f(m.wys)} m.` });
    else if (hMin < 2.5) wynik.push({ ok: true, tekst: `Pod skosem mieści się: w narożniku ${f(hMin)} m, mebel ${f(m.wys)} m.` });
    if (m.rodzaj.startsWith('lozko')) {
      const s = bokMebla(m, 'tyl'), hw = h({ x: (s.a.x + s.b.x) / 2, y: (s.a.y + s.b.y) / 2 }), min = m.wys + 0.9;
      wynik.push({ ok: hw >= min - 0.005, tekst: `Wezgłowie: ${f(hw)} m – ${hw >= min - 0.005 ? 'można usiąść' : 'za nisko, żeby usiąść'} (min. ${f(min)} m)` });
    }
  }
  return wynik;
}

/* ── przyciąganie ── */
/** Kierunek tyłu mebla → obrót: tył do góry 0°, w prawo 90°, w dół 180°, w lewo 270°. */
const OBROT_TYLU: [Punkt, Mebel['obrot']][] = [[{ x: 0, y: -1 }, 0], [{ x: 1, y: 0 }, 90], [{ x: 0, y: 1 }, 180], [{ x: -1, y: 0 }, 270]];

/**
 * Dosuwa mebel tyłem do najbliższej ściany pokoju (prosta krawędź pozioma/pionowa) w promieniu `prog`.
 * `obracaj` – można obrócić mebel tyłem do ściany (wstawianie); bez tego tylko ściana za tyłem mebla.
 * Bez ściany w pobliżu – siatka 5 cm.
 */
export function dosun(m: Mebel, rz: Pick<Rzut, 'pokoje' | 'meble'>, opcje: { obracaj: boolean; prog?: number }): Mebel {
  const prog = opcje.prog ?? 0.4, siatka = (v: number) => Math.round(v * 20) / 20;
  const pok = pokojMebla(m, rz);
  const naSiatce = { ...m, x: siatka(m.x), y: siatka(m.y) };
  if (!pok) return naSiatce;
  let best: { m: Mebel; d: number } | null = null;
  for (const [a, b] of krawedzie(pok.punkty)) {
    const pion = Math.abs(a.x - b.x) < 1e-6, poz = Math.abs(a.y - b.y) < 1e-6;
    if (!pion && !poz) continue;
    // normalna krawędzi w stronę pokoju
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    let n = pion ? { x: 1, y: 0 } : { x: 0, y: 1 };
    if (!punktWWielokacie({ x: mid.x + n.x * 0.02, y: mid.y + n.y * 0.02 }, pok.punkty)) n = { x: -n.x, y: -n.y };
    const tyl = { x: -n.x, y: -n.y };
    const obrot = OBROT_TYLU.find(([v]) => v.x === tyl.x && v.y === tyl.y)![1];
    if (!opcje.obracaj && obrot !== m.obrot) continue;
    const mm = { ...m, obrot };
    const d = pion ? Math.abs(m.x - a.x) : Math.abs(m.y - a.y);
    const pol = mm.gl / 2;
    if (d - pol > prog || d < 0) continue;
    // środek wzdłuż krawędzi musi leżeć w jej zasięgu
    const wzd = pion ? m.y : m.x, lo = pion ? Math.min(a.y, b.y) : Math.min(a.x, b.x), hi = pion ? Math.max(a.y, b.y) : Math.max(a.x, b.x);
    if (wzd < lo || wzd > hi) continue;
    const nowy = pion ? { ...mm, x: a.x + n.x * pol, y: siatka(m.y) } : { ...mm, y: a.y + n.y * pol, x: siatka(m.x) };
    if (!best || d < best.d) best = { m: nowy, d };
  }
  return best ? dosunBokiem(best.m, pok, rz.meble ?? []) : naSiatce;
}

/**
 * Mebel przy ścianie – bokiem do sąsiedniego mebla stojącego przy tej samej ścianie albo do ściany w narożniku, gdy jest bliżej niż 10 cm
 * (szafki kuchenne stają równo jedna przy drugiej, bez szpar 1–4 cm z siatki).
 */
export function dosunBokiem(m: Mebel, pok: Pokoj, meble: Mebel[], prog = 0.1): Mebel {
  const wzdX = m.obrot === 0 || m.obrot === 180; // mebel stoi przy ścianie poziomej – boki w osi x
  const os: 'x' | 'y' = wzdX ? 'x' : 'y', pol = m.szer / 2, c = m[os];
  const linie: number[] = pok.punkty.map((q) => q[os]);
  const pud = pudelkoMebla(m);
  for (const x of meble) {
    if (x.id === m.id) continue;
    const p = pudelkoMebla(x);
    // sąsiad w tym samym pasie (zachodzi w osi prostopadłej)
    const nak = wzdX ? Math.min(p.y1, pud.y1) - Math.max(p.y0, pud.y0) : Math.min(p.x1, pud.x1) - Math.max(p.x0, pud.x0);
    if (nak > 0.05) linie.push(wzdX ? p.x0 : p.y0, wzdX ? p.x1 : p.y1);
  }
  let best: number | null = null;
  for (const l of linie) for (const nowy of [l + pol, l - pol]) {
    const d = Math.abs(nowy - c);
    if (d > 1e-9 && d < prog && (best === null || d < Math.abs(best - c))) best = nowy;
  }
  if (best === null) return m;
  const w = { ...m, [os]: Math.round(best * 1000) / 1000 };
  // nie wjeżdżaj na sąsiada ani poza pokój
  if (meble.some((x) => x.id !== m.id && !przyBlacie(m.rodzaj, x.rodzaj) && wspolne(pudelkoMebla(w), pudelkoMebla(x)) > 1e-4)) return m;
  if (!rogiMebla(w).every((q) => punktWWielokacie(q, pok.punkty) || krawedzie(pok.punkty).some(([a, b]) => rzutNaOdcinek(q, a, b).odl < 0.005))) return m;
  return w;
}

/* ── kosztorys ── */
export interface PozycjaMebli { nazwa: string; ilosc: number; cenaGrosze: number | null; dataCeny: string }
/** Dopisek pozycji mebli w kosztorysie – po nim pozycje są rozpoznawane i zastępowane przy aktualizacji. */
export const dopisekMebli = (k: Rzut['kondygnacja']) => ` – meble, ${k}`;

/**
 * Meble kondygnacji jako pozycje kosztorysu (etap Wykończenie): ten sam rodzaj i rozmiar = jedna pozycja z liczbą sztuk.
 * Cena pozycji = ostatnio wpisana cena któregoś z tych mebli (ten sam mebel w tym samym rozmiarze kosztuje tyle samo).
 * Nazwa z rozmiarem (łóżko – materac), np. „Łóżko podwójne 160 × 200 – meble, poddasze”.
 */
export function pozycjeMebli(meble: Mebel[], k: Rzut['kondygnacja']): PozycjaMebli[] {
  const mapa = new Map<string, PozycjaMebli>();
  for (const m of meble) {
    const nazwa = `${MEBLE[m.rodzaj].nazwa} ${cm(m.szer)} × ${cm(m.gl)}${dopisekMebli(k)}`;
    const e = mapa.get(nazwa) ?? { nazwa, ilosc: 0, cenaGrosze: null, dataCeny: '' };
    e.ilosc++;
    if (m.cenaGrosze != null && m.cenaGrosze > 0 && (e.cenaGrosze == null || (m.dataCeny ?? '') > e.dataCeny)) { e.cenaGrosze = m.cenaGrosze; e.dataCeny = m.dataCeny ?? ''; }
    mapa.set(nazwa, e);
  }
  return [...mapa.values()];
}
