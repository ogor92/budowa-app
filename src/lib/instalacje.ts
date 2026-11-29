import type { Otwor, Pokoj, Punkt, Rzut, Sciana } from '../db/schema';
import { dlugoscSciany, poleWielokata, punktWWielokacie, srodekWielokata, TYPY_SCIAN } from './rzut';

/* ───────────── Instalacja elektryczna na rzucie: urządzenia, obwody, trasy kabli, zestawienie ─────────────
 * Zasady prowadzenia przewodów wg stref instalacyjnych (DIN 18015-3, stosowane w Polsce):
 *  ściany – poziomo 15–45 cm pod sufitem i nad podłogą, 100–130 cm nad blatem; pionowo 10–30 cm od narożników, okien, drzwi;
 *  podłoga – równolegle do ścian, min. 20 cm od ściany. To podpowiedzi – projekt instalacji zatwierdza elektryk z uprawnieniami. */

export type RodzajUrz = 'gn' | 'gn2' | 'gnl' | 'ded' | 'sila' | 'tv' | 'wl' | 'wl2' | 'sw';
export interface Urzadzenie {
  id: string;
  rodzaj: RodzajUrz;
  /** Na ścianie: id ściany, położenie 0–1 wzdłuż osi i strona (1 = po lewej od kierunku a→b, -1 = po prawej). */
  scianaId?: string; t?: number; strona?: 1 | -1;
  /** Punkt światła na suficie (bez ściany). */
  x?: number; y?: number;
  /** Wysokość osi osprzętu nad podłogą (m). */
  z: number;
  obwod: string;
  /** Opis do panelu, np. „zmywarka”. */
  opis?: string;
}
export interface Obwod { id: string; nazwa: string; zab: string; przewod: '3×1,5' | '3×2,5' | '5×2,5'; kolor: string }
export interface InstalacjaEl { urzadzenia: Urzadzenie[]; obwody: Obwod[]; rg?: { scianaId: string; t: number; strona: 1 | -1 } }
export type Strop = 'monolityczny' | 'gestozebrowy' | 'drewniany';
export interface CzynnikiEl { strop: Strop; podlogowka: boolean; podwieszany: boolean }

export const NAZWY_URZ: Record<RodzajUrz, string> = {
  gn: 'Gniazdo 230 V', gn2: 'Gniazdo podwójne', gnl: 'Gniazdo IP44', ded: 'Gniazdo dedykowane', sila: 'Gniazdo siłowe 400 V', tv: 'Gniazdo RTV + LAN', wl: 'Włącznik', wl2: 'Włącznik podwójny', sw: 'Punkt światła',
};
/** Domyślne wysokości montażu (m, oś puszki od podłogi). */
export const WYS_DOMYSLNA: Record<RodzajUrz, number> = { gn: 0.3, gn2: 0.3, gnl: 1.2, ded: 0.3, sila: 0.3, tv: 0.3, wl: 1.05, wl2: 1.05, sw: 0 };
const KOLORY = ['#C9A227', '#B8860B', '#2B8A3E', '#2B59C3', '#0E7490', '#7C3AED', '#DB2777', '#C2410C', '#4D7C0F', '#9333EA', '#0F766E', '#BE123C', '#1D4ED8', '#A16207'];

/* ───────────── czynniki: z karty projektu ───────────── */

export function czynnikiZKarty(k: { strop?: string; ogrzewanie?: string }): CzynnikiEl {
  const s = (k.strop ?? '').toLowerCase(), o = (k.ogrzewanie ?? '').toLowerCase();
  const strop: Strop = /gęstożebr|gestozebr|teriva|vector|belkowo/.test(s) ? 'gestozebrowy' : /drewn/.test(s) ? 'drewniany' : 'monolityczny';
  return { strop, podlogowka: /podłog|podlog/.test(o), podwieszany: false };
}

/** Którędy idzie kabel do urządzenia: w podłodze (dół) albo w suficie / stropie (góra). */
export function droga(u: Pick<Urzadzenie, 'z' | 'rodzaj'>, c: CzynnikiEl, kondygnacja: 'parter' | 'poddasze'): 'dol' | 'gora' {
  if (c.podwieszany || u.rodzaj === 'sw') return 'gora';
  // Strop drewniany nad parterem: w podłodze parteru (na gruncie) prościej; na poddaszu też podłogą (warstwa wylewki na stropie).
  void kondygnacja;
  return u.z < 0.9 ? 'dol' : 'gora';
}

export function uzasadnienie(c: CzynnikiEl, kondygnacja: 'parter' | 'poddasze'): { ok: boolean; tekst: string }[] {
  const w: { ok: boolean; tekst: string }[] = [];
  if (c.podwieszany) w.push({ ok: true, tekst: 'Sufit podwieszany – wszystkie kable górą, nad płytami G-K (najłatwiejsze późniejsze zmiany).' });
  else {
    w.push({ ok: true, tekst: 'Gniazda przy podłodze – kable w podłodze: najkrótsza droga od rozdzielnicy, mniej kucia ścian.' });
    w.push({ ok: true, tekst: `Światło, włączniki i gniazda nad blatem – kable górą, ${c.strop === 'monolityczny' ? 'w peszlach w stropie (ułożyć przed betonowaniem)' : c.strop === 'gestozebrowy' ? 'w bruzdach pod tynkiem sufitu' : 'między belkami stropu'}.` });
    if (c.podlogowka) w.push({ ok: false, tekst: 'Ogrzewanie podłogowe: kable w peszlu na chudziaku, pod styropianem – przed ułożeniem rur. Nie wzdłuż rur z ciepłą wodą.' });
    if (c.strop === 'monolityczny') w.push({ ok: false, tekst: 'Strop monolityczny: trasy w stropie zaplanuj przed zbrojeniem – później zostają tylko bruzdy w tynku.' });
  }
  if (kondygnacja === 'poddasze') w.push({ ok: true, tekst: 'Poddasze ze skosami: kable w warstwie wełny za płytą G-K, w peszlu, z dala od membrany.' });
  w.push({ ok: true, tekst: 'W ścianach tylko w strefach: 15–45 cm pod sufitem i nad podłogą, 100–130 cm nad blatem, 10–30 cm od narożników, okien i drzwi.' });
  w.push({ ok: true, tekst: 'W podłodze: min. 20 cm od ścian, równolegle do nich.' });
  return w;
}

/* ───────────── geometria: położenie urządzenia ───────────── */

const kierunek = (s: Sciana) => { const l = dlugoscSciany(s) || 1; return { ux: (s.b.x - s.a.x) / l, uy: (s.b.y - s.a.y) / l, l }; };
/** Punkt na licu ściany (od strony pomieszczenia), opcjonalnie odsunięty dalej w głąb pokoju o `w` metrów. */
export function naLicu(s: Sciana, t: number, strona: 1 | -1, w = 0): Punkt {
  const { ux, uy } = kierunek(s);
  const d = (TYPY_SCIAN[s.typ].grubosc / 2 + w) * strona;
  return { x: s.a.x + (s.b.x - s.a.x) * t - uy * d, y: s.a.y + (s.b.y - s.a.y) * t + ux * d };
}
export function polozenie(u: Urzadzenie, sciany: Sciana[]): Punkt | null {
  if (u.x != null && u.y != null) return { x: u.x, y: u.y };
  const s = sciany.find((x) => x.id === u.scianaId);
  return s && u.t != null && u.strona ? naLicu(s, u.t, u.strona) : null;
}

/** Pokój po danej stronie ściany w miejscu t (null – na zewnątrz albo bez pokoju). */
export function pokojPrzy(s: Sciana, t: number, strona: 1 | -1, pokoje: Pokoj[]): Pokoj | null {
  const q = naLicu(s, t, strona, 0.15);
  return pokoje.find((p) => punktWWielokacie(q, p.punkty)) ?? null;
}

/** Odcinki lica ściany leżące w pokoju (t od–do), bez otworów (z zapasem). */
function odcinkiWPokoju(s: Sciana, strona: 1 | -1, pokoj: Pokoj, otwory: Otwor[]): [number, number][] {
  const { l } = kierunek(s);
  const krok = l > 0 ? 0.05 / l : 1;
  const wolne = (t: number) => {
    if (!punktWWielokacie(naLicu(s, t, strona, 0.15), pokoj.punkty)) return false;
    return !otwory.some((o) => o.scianaId === s.id && Math.abs(t - o.t) * l < o.szer / 2 + 0.15);
  };
  const wynik: [number, number][] = [];
  let start: number | null = null;
  for (let t = 0; t <= 1 + 1e-9; t += krok) {
    const ok = wolne(Math.min(1, t));
    if (ok && start === null) start = t;
    if (!ok && start !== null) { wynik.push([start, t - krok]); start = null; }
  }
  if (start !== null) wynik.push([start, 1]);
  // Odsuń od narożników o 0,3 m (strefa pionowa przy narożniku).
  return wynik.map(([a, b]) => [a + 0.3 / l, b - 0.3 / l] as [number, number]).filter(([a, b]) => b > a);
}

/* ───────────── typ pomieszczenia z nazwy ───────────── */

export type TypPom = 'kuchnia' | 'salon' | 'pokoj' | 'lazienka' | 'kotlownia' | 'pralnia' | 'korytarz' | 'wiatrolap' | 'garderoba' | 'spizarnia' | 'schody' | 'garaz' | 'inne';
export function typPomieszczenia(nazwa: string): TypPom {
  const n = nazwa.toLowerCase();
  if (/kuch|aneks/.test(n)) return 'kuchnia';
  if (/salon|dzienny|jadal/.test(n)) return 'salon';
  if (/łazien|lazien|wc|toalet/.test(n)) return 'lazienka';
  if (/kotł|kotl|techn/.test(n)) return 'kotlownia';
  if (/pral/.test(n)) return 'pralnia';
  if (/wiatroł|wiatrol/.test(n)) return 'wiatrolap';
  if (/koryt|hol|komunik/.test(n)) return 'korytarz';
  if (/garder/.test(n)) return 'garderoba';
  if (/spiż|spiz|schowek|składzik/.test(n)) return 'spizarnia';
  if (/schod/.test(n)) return 'schody';
  if (/garaż|garaz/.test(n)) return 'garaz';
  if (/pokój|pokoj|sypial|gabinet|dziec/.test(n)) return 'pokoj';
  return 'inne';
}

/* ───────────── propozycja: urządzenia i obwody dla całej kondygnacji ───────────── */

export interface Lico { s: Sciana; strona: 1 | -1; odcinki: [number, number][]; dl: number }
export function licaPokoju(p: Pokoj, rz: Pick<Rzut, 'sciany' | 'otwory'>): Lico[] {
  const out: Lico[] = [];
  for (const s of rz.sciany) for (const strona of [1, -1] as const) {
    const odcinki = odcinkiWPokoju(s, strona, p, rz.otwory);
    const l = dlugoscSciany(s);
    const dl = odcinki.reduce((a, [x, y]) => a + (y - x) * l, 0);
    if (dl > 0.2) out.push({ s, strona, odcinki, dl });
  }
  return out.sort((a, b) => b.dl - a.dl);
}
/** n punktów rozłożonych równo na licach (najpierw najdłuższe), z odstępem min. `min` m. */
export function rozloz(lica: Lico[], n: number): { s: Sciana; strona: 1 | -1; t: number }[] {
  const razem = lica.reduce((a, x) => a + x.dl, 0);
  if (!razem || n <= 0) return [];
  const wynik: { s: Sciana; strona: 1 | -1; t: number }[] = [];
  const krok = razem / n;
  let cel = krok / 2, przebyte = 0;
  for (const li of lica) {
    const l = dlugoscSciany(li.s);
    for (const [a, b] of li.odcinki) {
      const d = (b - a) * l;
      while (cel <= przebyte + d + 1e-9 && wynik.length < n) { wynik.push({ s: li.s, strona: li.strona, t: a + (cel - przebyte) / l }); cel += krok; }
      przebyte += d;
    }
  }
  return wynik;
}

/** Włącznik przy pierwszych drzwiach pokoju, 20 cm od ościeża, wys. 105 cm (strona – do środka pokoju). */
function przyDrzwiach(p: Pokoj, rz: Pick<Rzut, 'sciany' | 'otwory'>): { s: Sciana; strona: 1 | -1; t: number } | null {
  for (const o of rz.otwory.filter((x) => x.typ === 'drzwi')) {
    const s = rz.sciany.find((x) => x.id === o.scianaId);
    if (!s) continue;
    const l = dlugoscSciany(s);
    for (const strona of [1, -1] as const) {
      for (const kier of [1, -1]) {
        const t = o.t + kier * (o.szer / 2 + 0.2) / l;
        if (t < 0.02 || t > 0.98) continue;
        if (punktWWielokacie(naLicu(s, t, strona, 0.15), p.punkty)) return { s, strona, t };
      }
    }
  }
  return null;
}

let licznik = 0;
const id = () => `u${Date.now().toString(36)}${(licznik++).toString(36)}`;

/** Proponuje gniazda, włączniki, światło i obwody dla pokoi kondygnacji. Zastępuje dotychczasowe. */
export function zaproponuj(rz: Pick<Rzut, 'sciany' | 'otwory' | 'pokoje'>): InstalacjaEl {
  const urz: Urzadzenie[] = [];
  const obwody: Obwod[] = [];
  const nowyObwod = (nazwa: string, zab: string, przewod: Obwod['przewod']) => {
    const o: Obwod = { id: `O${obwody.length + 1}`, nazwa, zab, przewod, kolor: KOLORY[obwody.length % KOLORY.length] };
    obwody.push(o); return o.id;
  };
  const naScianie = (r: RodzajUrz, m: { s: Sciana; strona: 1 | -1; t: number }, obw: string, z = WYS_DOMYSLNA[r], opis?: string) =>
    urz.push({ id: id(), rodzaj: r, scianaId: m.s.id, t: Math.round(m.t * 1000) / 1000, strona: m.strona, z, obwod: obw, ...(opis ? { opis } : {}) });

  // Światło: dwa obwody (strefa dzienna / pozostałe), po jednym punkcie na pokój (duże – dwa).
  const swDzien = nowyObwod('Oświetlenie – strefa dzienna', 'B10', '3×1,5');
  const swReszta = nowyObwod('Oświetlenie – pozostałe', 'B10', '3×1,5');
  let gnMale: string | null = null, gnMaleIle = 0;

  for (const p of rz.pokoje) {
    const typ = typPomieszczenia(p.nazwa);
    if (typ === 'schody') continue;
    const lica = licaPokoju(p, rz);
    const pole = poleWielokata(p.punkty);
    const obwod = Math.round(lica.reduce((a, x) => a + x.dl, 0) * 10) / 10;
    const dzien = typ === 'kuchnia' || typ === 'salon' || typ === 'korytarz' || typ === 'wiatrolap';
    const sw = dzien ? swDzien : swReszta;

    // światło
    const c = srodekWielokata(p.punkty);
    if (pole > 25) {
      const xs = p.punkty.map((q) => q.x), ys = p.punkty.map((q) => q.y);
      const poz = Math.max(...xs) - Math.min(...xs) > Math.max(...ys) - Math.min(...ys);
      const d = (poz ? Math.max(...xs) - Math.min(...xs) : Math.max(...ys) - Math.min(...ys)) / 4;
      for (const k of [-1, 1]) { const q = poz ? { x: c.x + k * d, y: c.y } : { x: c.x, y: c.y + k * d }; if (punktWWielokacie(q, p.punkty)) urz.push({ id: id(), rodzaj: 'sw', x: q.x, y: q.y, z: 0, obwod: sw }); }
    } else urz.push({ id: id(), rodzaj: 'sw', x: c.x, y: c.y, z: 0, obwod: sw });
    // włącznik
    const dz = przyDrzwiach(p, rz) ?? rozloz(lica, 1)[0];
    if (dz) naScianie(pole > 25 ? 'wl2' : 'wl', dz, sw);

    // gniazda wg typu pomieszczenia
    if (typ === 'kuchnia') {
      const blat = nowyObwod(`Gniazda – ${p.nazwa} (blat)`, 'B16', '3×2,5');
      const najdl = lica[0] ? [lica[0]] : [];
      for (const m of rozloz(najdl, 4)) naScianie('gn', m, blat, 1.1);
      const reszta = lica.slice(1);
      const [zm, pk, pl] = rozloz(reszta.length ? reszta : najdl, 3);
      if (zm) naScianie('ded', zm, nowyObwod('Zmywarka', 'B16', '3×2,5'), 0.3, 'zmywarka');
      if (pk) naScianie('ded', pk, nowyObwod('Piekarnik', 'B16', '3×2,5'), 0.6, 'piekarnik');
      if (pl) naScianie('sila', pl, nowyObwod('Płyta indukcyjna', 'B16 3F', '5×2,5'), 0.3, 'płyta indukcyjna');
    } else if (typ === 'salon') {
      const o = nowyObwod(`Gniazda – ${p.nazwa}`, 'B16', '3×2,5');
      const n = Math.max(3, Math.ceil(obwod / 3.5));
      const m = rozloz(lica, n);
      m.forEach((q, i) => naScianie(i === 0 ? 'tv' : i % 2 ? 'gn2' : 'gn', q, o));
    } else if (typ === 'lazienka') {
      const o = nowyObwod(`Gniazda – ${p.nazwa}`, 'B16', '3×2,5');
      const [a, b] = rozloz(lica, 2);
      if (a) naScianie('gnl', a, o, 1.2, 'przy umywalce');
      if (b) naScianie('ded', b, nowyObwod(`Grzejnik łazienkowy – ${p.nazwa}`, 'B16', '3×2,5'), 0.3, 'grzejnik / wentylator');
    } else if (typ === 'kotlownia' || typ === 'pralnia') {
      const [a, b] = rozloz(lica, 2);
      if (a) naScianie('ded', a, nowyObwod(typ === 'kotlownia' ? 'Kocioł' : 'Pralka', typ === 'kotlownia' ? 'B10' : 'B16', typ === 'kotlownia' ? '3×1,5' : '3×2,5'), typ === 'kotlownia' ? 1.2 : 0.3, typ === 'kotlownia' ? 'kocioł' : 'pralka');
      if (b) { if (!gnMale || gnMaleIle >= 8) { gnMale = nowyObwod('Gniazda – pomieszczenia pomocnicze', 'B16', '3×2,5'); gnMaleIle = 0; } naScianie('gn', b, gnMale); gnMaleIle++; }
    } else if (typ === 'pokoj' || typ === 'inne') {
      if (!gnMale || gnMaleIle >= 8) { gnMale = nowyObwod(`Gniazda – ${p.nazwa}`, 'B16', '3×2,5'); gnMaleIle = 0; }
      const n = Math.max(3, Math.ceil(obwod / 4));
      rozloz(lica, n).forEach((q, i) => { naScianie(i === 0 ? 'gn2' : 'gn', q, gnMale!); gnMaleIle++; });
    } else if (typ === 'korytarz' || typ === 'garaz') {
      if (!gnMale || gnMaleIle >= 8) { gnMale = nowyObwod('Gniazda – pomieszczenia pomocnicze', 'B16', '3×2,5'); gnMaleIle = 0; }
      const n = typ === 'garaz' ? 2 : Math.max(1, Math.floor(obwod / 6));
      rozloz(lica, n).forEach((q) => { naScianie('gn', q, gnMale!); gnMaleIle++; });
    }
  }
  // Rozdzielnica: kotłownia, korytarz albo wiatrołap (pierwsze wolne lico), wys. 150 cm.
  let rg: InstalacjaEl['rg'];
  for (const typ of ['kotlownia', 'korytarz', 'wiatrolap', 'garaz'] as TypPom[]) {
    const p = rz.pokoje.find((x) => typPomieszczenia(x.nazwa) === typ);
    const m = p ? rozloz(licaPokoju(p, rz), 1)[0] : undefined;
    if (m) { rg = { scianaId: m.s.id, t: m.t, strona: m.strona }; break; }
  }
  return { urzadzenia: urz, obwody: obwody.filter((o) => urz.some((u) => u.obwod === o.id)), ...(rg ? { rg } : {}) };
}

/* ───────────── trasy kabli i długości ───────────── */

export interface Odcinek { a: Punkt; b: Punkt; dol: boolean }
export interface TrasaObwodu { obwod: Obwod; odcinki: Odcinek[]; dlPoziomo: number; dlPionowo: number; urzadzen: number }

/** Punkt przyłączenia urządzenia w strefie: w podłodze 0,25 m od lica, w suficie 0,15 m. */
function stopa(u: Urzadzenie, sciany: Sciana[], dol: boolean): Punkt | null {
  if (u.x != null && u.y != null) return { x: u.x, y: u.y };
  const s = sciany.find((x) => x.id === u.scianaId);
  return s && u.t != null && u.strona ? naLicu(s, u.t, u.strona, dol ? 0.25 : 0.15) : null;
}
const manhattan = (a: Punkt, b: Punkt) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
/** Pionowy odcinek od strefy do urządzenia (m). */
const pion = (u: Urzadzenie, dol: boolean, H = 2.8) => (u.rodzaj === 'sw' ? 0.3 : dol ? u.z + 0.1 : Math.max(0.1, H - 0.3 - u.z));

/** Trasy obwodów: od rozdzielnicy kolejno do najbliższego urządzenia (łańcuch), odcinki prostopadłe (najpierw x, potem y). */
export function trasy(inst: InstalacjaEl, rz: Pick<Rzut, 'sciany' | 'wysokosc' | 'kondygnacja'>, c: CzynnikiEl): TrasaObwodu[] {
  const H = rz.wysokosc;
  const rgS = inst.rg && rz.sciany.find((s) => s.id === inst.rg!.scianaId);
  const rgP = rgS ? naLicu(rgS, inst.rg!.t, inst.rg!.strona, 0.2) : null;
  const zRG = 1.5;
  return inst.obwody.map((o) => {
    const lista = inst.urzadzenia.filter((u) => u.obwod === o.id).map((u) => ({ u, dol: droga(u, c, rz.kondygnacja) === 'dol' }));
    const odcinki: Odcinek[] = [];
    let dlPoziomo = 0, dlPionowo = 0;
    let tu = rgP;
    let tuDol: boolean | null = null;
    let ostatniPion = 0;
    const pozostale = [...lista];
    while (pozostale.length) {
      // najbliższe urządzenie
      let best = 0, bd = Infinity;
      pozostale.forEach((x, i) => { const p = stopa(x.u, rz.sciany, x.dol); if (p && tu) { const d = manhattan(tu, p); if (d < bd) { bd = d; best = i; } } else if (!tu) { best = 0; bd = 0; } });
      const { u, dol } = pozostale.splice(best, 1)[0];
      const p = stopa(u, rz.sciany, dol);
      if (!p) continue;
      // Pion: z rozdzielnicy do strefy (pod sufitem albo w podłodze); zmiana góra ↔ dół – przez całą wysokość ściany;
      // do każdego urządzenia zejście i powrót do strefy (łańcuch), ostatnie – tylko zejście (dopisane niżej).
      if (tuDol === null) dlPionowo += dol ? zRG : Math.max(0, H - 0.3 - zRG);
      else if (tuDol !== dol) dlPionowo += H;
      ostatniPion = pion(u, dol, H);
      dlPionowo += 2 * ostatniPion;
      if (tu) {
        const kolano = { x: p.x, y: tu.y };
        if (Math.abs(tu.x - p.x) > 1e-6) odcinki.push({ a: tu, b: kolano, dol });
        if (Math.abs(tu.y - p.y) > 1e-6) odcinki.push({ a: kolano, b: p, dol });
        dlPoziomo += manhattan(tu, p);
      }
      tu = p; tuDol = dol;
    }
    dlPionowo -= ostatniPion; // ostatnie urządzenie: tylko zejście, bez powrotu
    return { obwod: o, odcinki, dlPoziomo: Math.round(dlPoziomo * 10) / 10, dlPionowo: Math.round(dlPionowo * 10) / 10, urzadzen: lista.length };
  });
}

export interface PozycjaZestawieniaEl { nazwa: string; ilosc: number; jednostka: string }
/** Zestawienie: przewody wg przekroju (+10% zapasu, w górę do pełnych metrów), puszki, peszel dla tras w podłodze. */
export function zestawienieEl(tr: TrasaObwodu[], inst: InstalacjaEl, rz: Pick<Rzut, 'sciany' | 'kondygnacja'>, c: CzynnikiEl): PozycjaZestawieniaEl[] {
  const m: Record<string, number> = {};
  let peszel = 0;
  for (const t of tr) {
    const l = t.dlPoziomo + t.dlPionowo;
    m[t.obwod.przewod] = (m[t.obwod.przewod] ?? 0) + l;
    for (const o of t.odcinki) if (o.dol) peszel += manhattan(o.a, o.b);
  }
  void rz; void c;
  const w: PozycjaZestawieniaEl[] = [];
  for (const p of ['3×1,5', '3×2,5', '5×2,5'] as const) if (m[p]) w.push({ nazwa: `Przewód YDYp ${p} – instalacja elektryczna`, ilosc: Math.ceil(m[p] * 1.1), jednostka: 'm' });
  const puszki = inst.urzadzenia.filter((u) => u.rodzaj !== 'sw').reduce((a, u) => a + (u.rodzaj === 'gn2' || u.rodzaj === 'wl2' ? 2 : 1), 0);
  if (puszki) w.push({ nazwa: 'Puszka podtynkowa Ø60 – instalacja elektryczna', ilosc: puszki, jednostka: 'szt.' });
  if (peszel) w.push({ nazwa: 'Rura karbowana (peszel) Ø20 – kable w podłodze', ilosc: Math.ceil(peszel * 1.1), jednostka: 'm' });
  return w;
}

/** Część lica ściany w pokoju (t od–do; najdłuższy kawałek). Bez pokoju – cała ściana. */
export function zakresLica(s: Sciana, strona: 1 | -1, pokoj: Pokoj | null): [number, number] {
  if (!pokoj) return [0, 1];
  const l = dlugoscSciany(s) || 1, krok = 0.02 / l;
  let best: [number, number] = [0, 1], dl = -1, start: number | null = null;
  for (let t = 0; t <= 1 + 1e-9; t += krok) {
    const ok = punktWWielokacie(naLicu(s, Math.min(1, t), strona, 0.15), pokoj.punkty);
    if (ok && start === null) start = t;
    if ((!ok || t + krok > 1 + 1e-9) && start !== null) { const k = ok ? 1 : t - krok; if (k - start > dl) { dl = k - start; best = [start, k]; } start = null; }
  }
  return dl > 0 ? best : [0, 1];
}

/** Urządzenia na licu ściany (dla widoku ściany): odległość wzdłuż lica od końca a (m). */
export function naScianie(inst: InstalacjaEl, s: Sciana, strona: 1 | -1): { u: Urzadzenie; s: number }[] {
  const l = dlugoscSciany(s);
  return inst.urzadzenia.filter((u) => u.scianaId === s.id && u.strona === strona && u.t != null).map((u) => ({ u, s: u.t! * l })).sort((a, b) => a.s - b.s);
}
