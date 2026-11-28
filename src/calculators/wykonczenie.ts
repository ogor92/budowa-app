import { fmtPl } from '../lib/num';
import { BAUKIT, DATA_BAUKIT, type Kalkulator, type Material, num, sprawdzLiczby, txt, wGore, zaokr, zBledami } from './types';

const rad = (st: number) => (st * Math.PI) / 180;
/** PN-70/B-02365 mierzy w stanie surowym (bez tynku) – wymiary pokoju z rzutu bierzemy bez odejmowania tynku. */
const TYNK_M = 0;

/* ───────────── Powierzchnia użytkowa (pokój pod skosem) ───────────── */

const polaPU: Kalkulator['pola'] = [
  { id: 'dlugosc', etykieta: 'Długość pokoju', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 5 },
  { id: 'szerokosc', etykieta: 'Szerokość pokoju (w poprzek skosów)', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 4 },
  { id: 'kolankowa', etykieta: 'Ścianka kolankowa', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 1.41, zero: true },
  { id: 'kat', etykieta: 'Kąt dachu', sekcja: 'wymiary', typ: 'liczba', jednostka: '°', domyslna: 40 },
  { id: 'skosy', etykieta: 'Skosy', sekcja: 'wymiary', typ: 'wybor', wyglad: 'przyciski', domyslna: 'obie', opcje: [{ id: 'obie', etykieta: 'Po obu stronach' }, { id: 'jedna', etykieta: 'Po jednej stronie' }] },
];

export interface PasyPU { zero: number; polowa: number; pelna: number }

/** Szerokości pasów (w poprzek pokoju) o wysokości < 1,40 m, 1,40–2,20 m i ≥ 2,20 m. */
export function pasyPU(szerokosc: number, kolankowa: number, kat: number, strony: 1 | 2): PasyPU {
  const tan = Math.tan(rad(kat));
  const naStrone = szerokosc / strony;
  const odl = (h: number) => Math.min(naStrone, Math.max(0, (h - kolankowa) / tan));
  const d14 = odl(1.4), d22 = odl(2.2);
  return { zero: d14 * strony, polowa: (d22 - d14) * strony, pelna: (naStrone - d22) * strony };
}

export const powierzchniaUzytkowa: Kalkulator = {
  id: 'powierzchnia-uzytkowa',
  nazwa: 'Powierzchnia użytkowa',
  grupa: 'Wykończenie',
  opis: 'Pokój na poddaszu: pod 1,40 m liczy się 0%, od 1,40 do 2,20 m – 50%, powyżej – 100% (PN-70/B-02365, stan surowy – tak liczą projekty katalogowe).',
  wersjaWzoru: 2,
  pola: polaPU,
  licz(w) {
    const bledy = sprawdzLiczby(polaPU, w);
    const kat = num(w, 'kat');
    if (!bledy.kat && kat >= 75) bledy.kat = 'Kąt musi być mniejszy niż 75°.';
    if (Object.keys(bledy).length) return zBledami(bledy);
    const L = num(w, 'dlugosc') - 2 * TYNK_M, W = num(w, 'szerokosc') - 2 * TYNK_M;
    if (L <= 0 || W <= 0) return zBledami({ szerokosc: 'Pokój jest za mały.' });
    const hk = num(w, 'kolankowa');
    const strony = txt(w, 'skosy') === 'obie' ? 2 : 1;
    const p = pasyPU(W, hk, kat, strony);
    const podloga = zaokr(L * W);
    const pu = zaokr(L * (p.pelna + 0.5 * p.polowa));
    const proc = podloga > 0 ? Math.round((pu / podloga) * 100) : 0;
    return {
      bledy: {},
      glowny: `${fmtPl(pu)} m²`,
      glownyOpis: `z ${fmtPl(podloga)} m² podłogi (${proc}%)`,
      wiersze: [
        { etykieta: 'Pas ≥ 2,20 m (100%)', wartosc: `${fmtPl(zaokr(L * p.pelna))} m²` },
        { etykieta: 'Pas 1,40–2,20 m (50%)', wartosc: `${fmtPl(zaokr(L * p.polowa))} m²` },
        { etykieta: 'Pas < 1,40 m (0%)', wartosc: `${fmtPl(zaokr(L * p.zero))} m²` },
      ],
      materialy: [],
      kroki: [
        `po tynku: ${fmtPl(L, 2)} × ${fmtPl(W, 2)} m = ${fmtPl(podloga)} m²`,
        `odległość linii h od ścianki = (h − ${fmtPl(hk)}) / tan ${fmtPl(kat, 0)}°`,
        `pasy w poprzek: pełny ${fmtPl(p.pelna, 3)} m, połowa ${fmtPl(p.polowa, 3)} m, zero ${fmtPl(p.zero, 3)} m`,
        `Pu = ${fmtPl(L, 2)} × (${fmtPl(p.pelna, 3)} + 0,5 × ${fmtPl(p.polowa, 3)}) = ${fmtPl(pu)} m²`,
      ],
    };
  },
};

/* ───────────── Sufit podwieszany ───────────── */

const polaSufit: Kalkulator['pola'] = [
  { id: 'dlugosc', etykieta: 'Długość pomieszczenia', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 5 },
  { id: 'szerokosc', etykieta: 'Szerokość pomieszczenia', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 4 },
  { id: 'warstwy', etykieta: 'Warstwy płyt', sekcja: 'material', typ: 'wybor', wyglad: 'przyciski', domyslna: '1', opcje: [{ id: '1', etykieta: '1 warstwa' }, { id: '2', etykieta: '2 warstwy' }] },
];

export const sufit: Kalkulator = {
  id: 'sufit',
  nazwa: 'Sufit podwieszany',
  grupa: 'Wykończenie',
  opis: 'Ruszt z profili CD i UD, wieszaki, łączniki i płyty G-K 120 × 260 cm.',
  wersjaWzoru: 2,
  pola: polaSufit,
  licz(w) {
    const bledy = sprawdzLiczby(polaSufit, w);
    if (Object.keys(bledy).length) return zBledami(bledy);
    const L = num(w, 'dlugosc'), W = num(w, 'szerokosc');
    const warstwy = Number(txt(w, 'warstwy'));
    // Rozstawy: nośne b = 0,50 m, główne c = 1,20 m, wieszaki a = 0,90 m (największe dopuszczalne = najtańszy ruszt).
    const b = 0.5, c = 1.2, a = 0.9;
    const nosne = wGore(Math.max(0, L - 0.2) / b) + 1;
    const glowne = wGore(Math.max(0, W - 0.3) / c) + 1;
    const cdM = zaokr(nosne * W + glowne * L);
    const cdSzt = wGore(cdM / 4);
    const udSzt = wGore((2 * (W + L)) / 3);
    const wieszaki = glowne * (wGore(Math.max(0, L - 0.5) / a) + 1);
    const laczniki = glowne * nosne;
    const pole = zaokr(L * W);
    const plyty = wGore((pole * 1.07) / 3.12) * warstwy; // +7% na docinki
    return {
      bledy: {},
      glowny: `${plyty} płyt`,
      glownyOpis: `płyta G-K 12,5 mm na ${fmtPl(pole)} m²`,
      wiersze: [
        { etykieta: 'Profile CD60 (4 m)', wartosc: `${cdSzt} szt. · ${fmtPl(cdM)} m` },
        { etykieta: 'Profile UD30 (3 m)', wartosc: `${udSzt} szt.` },
        { etykieta: 'Wieszaki ES', wartosc: `${wieszaki} szt.` },
        { etykieta: 'Łączniki krzyżowe', wartosc: `${laczniki} szt.` },
        { etykieta: 'Masa rusztu', wartosc: `${fmtPl(pole * 0.35, 1)} kg` },
      ],
      materialy: [
        { id: 'plyta', nazwa: 'Płyta G-K 12,5 mm (GKB) 120×260', ilosc: plyty, jednostka: 'szt.', cenaGrosze: Math.round(1054 * 3.12), zrodloCeny: `${BAUKIT}, 10,54 zł/m²`, dataCeny: DATA_BAUKIT, etap: 'wykonczenie' },
        { id: 'cd', nazwa: 'Profil CD60, 4 m', ilosc: cdSzt, jednostka: 'szt.', cenaGrosze: 320 * 4, zrodloCeny: `${BAUKIT}, 3,20 zł/m`, dataCeny: DATA_BAUKIT, etap: 'wykonczenie' },
        { id: 'ud', nazwa: 'Profil UD30, 3 m', ilosc: udSzt, jednostka: 'szt.', cenaGrosze: 230 * 3, zrodloCeny: `${BAUKIT}, 2,30 zł/m`, dataCeny: DATA_BAUKIT, etap: 'wykonczenie' },
        { id: 'wieszak', nazwa: 'Wieszak ES', ilosc: wieszaki, jednostka: 'szt.', cenaGrosze: 201, zrodloCeny: BAUKIT, dataCeny: DATA_BAUKIT, etap: 'wykonczenie' },
        { id: 'lacznik', nazwa: 'Łącznik krzyżowy CD', ilosc: laczniki, jednostka: 'szt.', cenaGrosze: null, zrodloCeny: 'brak ceny', dataCeny: '', etap: 'wykonczenie' },
      ],
      kroki: [
        `nośne co 0,50 m: (${fmtPl(L)} − 0,20) / 0,5 → ${nosne} profili × ${fmtPl(W)} m`,
        `główne co 1,20 m: (${fmtPl(W)} − 0,30) / 1,2 → ${glowne} profili × ${fmtPl(L)} m`,
        `CD: ${fmtPl(cdM)} m / 4 m = ${cdSzt} szt.; UD: 2 × (${fmtPl(W)} + ${fmtPl(L)}) / 3 = ${udSzt} szt.`,
        `wieszaki co 0,90 m: ${glowne} × ${wGore(Math.max(0, L - 0.5) / a) + 1} = ${wieszaki}`,
        `płyty: ${fmtPl(pole)} / 3,12 m² → ${wGore(pole / 3.12)} × ${warstwy} = ${plyty}`,
      ],
    };
  },
};

/* ───────────── Panele podłogowe ───────────── */

const polaPanele: Kalkulator['pola'] = [
  { id: 'dlugosc', etykieta: 'Długość pomieszczenia', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 5 },
  { id: 'szerokosc', etykieta: 'Szerokość pomieszczenia', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 4 },
  { id: 'paczka', etykieta: 'Paneli w paczce', sekcja: 'material', typ: 'liczba', jednostka: 'm²', domyslna: 2.22 },
  { id: 'uklad', etykieta: 'Układ', sekcja: 'material', typ: 'wybor', wyglad: 'przyciski', domyslna: 'prosty', opcje: [{ id: 'prosty', etykieta: 'Prosty' }, { id: 'diagonalny', etykieta: 'Diagonalny' }, { id: 'jodelka', etykieta: 'Jodełka' }] },
  { id: 'drzwi', etykieta: 'Szerokość drzwi (bez listwy)', sekcja: 'zaawansowane', typ: 'liczba', jednostka: 'm', domyslna: 0.9, zero: true },
];

export function odpadPaneli(uklad: string, pole: number): number {
  if (uklad === 'jodelka') return 0.15;
  if (uklad === 'diagonalny') return 0.12;
  return pole < 10 ? 0.1 : 0.07;
}

export const panele: Kalkulator = {
  id: 'panele',
  nazwa: 'Panele',
  grupa: 'Wykończenie',
  opis: 'Paczki paneli z odpadem zależnym od układu, podkład i listwy przypodłogowe 2,5 m.',
  wersjaWzoru: 1,
  pola: polaPanele,
  licz(w) {
    const bledy = sprawdzLiczby(polaPanele, w);
    if (Object.keys(bledy).length) return zBledami(bledy);
    const L = num(w, 'dlugosc'), W = num(w, 'szerokosc'), pm = num(w, 'paczka'), drzwi = num(w, 'drzwi');
    const uklad = txt(w, 'uklad');
    const pole = zaokr(L * W);
    const odpad = odpadPaneli(uklad, pole);
    const paczki = wGore((pole * (1 + odpad)) / pm);
    const podklad = zaokr(pole * 1.05);
    const obwod = 2 * (L + W);
    if (drzwi >= obwod) return zBledami({ drzwi: 'Drzwi szersze niż obwód pokoju.' });
    const listwy = wGore(((obwod - drzwi) * 1.1) / 2.5);
    return {
      bledy: {},
      glowny: `${paczki} paczek`,
      glownyOpis: `panele na ${fmtPl(pole)} m², odpad ${Math.round(odpad * 100)}%`,
      wiersze: [
        { etykieta: 'Podkład', wartosc: `${fmtPl(podklad)} m²` },
        { etykieta: 'Listwy 2,5 m', wartosc: `${listwy} szt.` },
      ],
      materialy: [
        { id: 'panele', nazwa: `Panele 8 mm AC4, paczka ${fmtPl(pm)} m²`, ilosc: paczki, jednostka: 'paczka', cenaGrosze: Math.round(4331 * pm), zrodloCeny: `${BAUKIT}, 43,31 zł/m²`, dataCeny: DATA_BAUKIT, etap: 'wykonczenie' },
        { id: 'podklad', nazwa: 'Podkład pod panele', ilosc: podklad, jednostka: 'm²', cenaGrosze: 570, zrodloCeny: BAUKIT, dataCeny: DATA_BAUKIT, etap: 'wykonczenie' },
        { id: 'listwa', nazwa: 'Listwa przypodłogowa 2,5 m', ilosc: listwy, jednostka: 'szt.', cenaGrosze: Math.round(1799 * 2.5), zrodloCeny: `${BAUKIT}, 17,99 zł/m`, dataCeny: DATA_BAUKIT, etap: 'wykonczenie' },
      ],
      kroki: [
        `pole: ${fmtPl(L)} × ${fmtPl(W)} = ${fmtPl(pole)} m²`,
        `paczki: ${fmtPl(pole)} × ${fmtPl(1 + odpad)} / ${fmtPl(pm)} = ${fmtPl((pole * (1 + odpad)) / pm)} → ${paczki}`,
        `listwy: (${fmtPl(obwod)} − ${fmtPl(drzwi)}) × 1,10 / 2,5 → ${listwy}`,
      ],
    };
  },
};

/* ───────────── Płytki ───────────── */

const FORMATY: Record<string, { a: number; b: number; klej: number }> = {
  '20x20': { a: 200, b: 200, klej: 2.5 },
  '30x30': { a: 300, b: 300, klej: 3.0 },
  '30x60': { a: 300, b: 600, klej: 3.5 },
  // Duże formaty: klejenie kombinowane (na podłoże i płytkę) – więcej kleju.
  '60x60': { a: 600, b: 600, klej: 5.5 },
  '60x120': { a: 600, b: 1200, klej: 6.5 },
};
const ODPAD_PLYTEK: Record<string, number> = { prosty: 0.1, cegla: 0.12, diagonalny: 0.15, jodelka: 0.15 };

const polaPlytki: Kalkulator['pola'] = [
  { id: 'dlugosc', etykieta: 'Długość pomieszczenia', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 2.5 },
  { id: 'szerokosc', etykieta: 'Szerokość pomieszczenia', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 2 },
  { id: 'wysokosc', etykieta: 'Płytki na ścianach do wysokości', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 2, zero: true },
  { id: 'otwory', etykieta: 'Drzwi i okna na ścianach', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm²', domyslna: 1.6, zero: true },
  { id: 'format', etykieta: 'Format płytki', sekcja: 'material', typ: 'wybor', domyslna: '60x60', opcje: Object.keys(FORMATY).map((f) => ({ id: f, etykieta: f.replace('x', ' × ') + ' cm' })) },
  { id: 'karton', etykieta: 'Płytek w kartonie', sekcja: 'material', typ: 'liczba', jednostka: 'm²', domyslna: 1.44 },
  { id: 'uklad', etykieta: 'Układ', sekcja: 'material', typ: 'wybor', wyglad: 'przyciski', domyslna: 'prosty', opcje: [{ id: 'prosty', etykieta: 'Prosty' }, { id: 'cegla', etykieta: 'Cegiełka' }, { id: 'diagonalny', etykieta: 'Diagonalny' }, { id: 'jodelka', etykieta: 'Jodełka' }] },
  { id: 'fuga', etykieta: 'Szerokość fugi', sekcja: 'zaawansowane', typ: 'liczba', jednostka: 'mm', domyslna: 2 },
  { id: 'grubosc', etykieta: 'Grubość płytki', sekcja: 'zaawansowane', typ: 'liczba', jednostka: 'mm', domyslna: 9 },
];

/** Zużycie fugi w kg/m² (A, B, szerokość, głębokość w mm; gęstość 1,6). */
export function fugaKgNaM2(a: number, b: number, szer: number, gleb: number): number {
  return ((a + b) / (a * b)) * szer * gleb * 1.6;
}

export const plytki: Kalkulator = {
  id: 'plytki',
  nazwa: 'Płytki',
  grupa: 'Wykończenie',
  opis: 'Kartony płytek na podłogę i ściany, klej według formatu i fuga.',
  wersjaWzoru: 2,
  pola: polaPlytki,
  licz(w) {
    const bledy = sprawdzLiczby(polaPlytki, w);
    if (Object.keys(bledy).length) return zBledami(bledy);
    const L = num(w, 'dlugosc'), W = num(w, 'szerokosc'), H = num(w, 'wysokosc'), otw = num(w, 'otwory');
    const k = num(w, 'karton');
    const f = FORMATY[txt(w, 'format')];
    // Duże formaty (bok ≥ 60 cm) – więcej docinek i stłuczek: co najmniej 12%.
    const odpad = Math.max(ODPAD_PLYTEK[txt(w, 'uklad')], Math.max(f.a, f.b) >= 600 ? 0.12 : 0);
    const podloga = zaokr(L * W);
    const scianyBrutto = 2 * (L + W) * H;
    if (H > 0 && otw >= scianyBrutto) return zBledami({ otwory: 'Otwory są większe niż ściany.' });
    const sciany = H > 0 ? zaokr(scianyBrutto - otw) : 0;
    const kPodloga = wGore((podloga * (1 + odpad)) / k);
    const kSciany = sciany > 0 ? wGore((sciany * (1 + odpad)) / k) : 0;
    const razem = podloga + sciany;
    const klejKg = razem * f.klej * 1.05;
    const workiKleju = wGore(klejKg / 25);
    const fugaKg = wGore(razem * fugaKgNaM2(f.a, f.b, num(w, 'fuga'), num(w, 'grubosc')) * 1.1);
    const gres = txt(w, 'format') === '60x60';
    return {
      bledy: {},
      glowny: `${kPodloga + kSciany} kartonów`,
      glownyOpis: `podłoga ${kPodloga}${kSciany ? ` + ściany ${kSciany}` : ''}, odpad ${Math.round(odpad * 100)}%`,
      wiersze: [
        { etykieta: 'Podłoga', wartosc: `${fmtPl(podloga)} m²` },
        ...(sciany ? [{ etykieta: 'Ściany', wartosc: `${fmtPl(sciany)} m²` }] : []),
        { etykieta: 'Klej', wartosc: `${workiKleju} × 25 kg` },
        { etykieta: 'Fuga', wartosc: `${fugaKg} kg` },
      ],
      materialy: [
        { id: 'plytki', nazwa: `Płytki ${txt(w, 'format').replace('x', '×')} cm, karton ${fmtPl(k)} m²`, ilosc: kPodloga + kSciany, jednostka: 'karton', cenaGrosze: gres ? Math.round(6413 * k) : null, zrodloCeny: gres ? `${BAUKIT}, gres 64,13 zł/m²` : 'brak ceny', dataCeny: gres ? DATA_BAUKIT : '', etap: 'wykonczenie' },
        { id: 'klej', nazwa: 'Klej do płytek C2TE 25 kg', ilosc: workiKleju, jednostka: 'worek', cenaGrosze: 239 * 25, zrodloCeny: `${BAUKIT}, 2,39 zł/kg`, dataCeny: DATA_BAUKIT, etap: 'wykonczenie' },
        { id: 'fuga', nazwa: 'Fuga', ilosc: fugaKg, jednostka: 'kg', cenaGrosze: 1323, zrodloCeny: BAUKIT, dataCeny: DATA_BAUKIT, etap: 'wykonczenie' },
      ],
      kroki: [
        `podłoga: ${fmtPl(podloga)} × ${fmtPl(1 + odpad)} / ${fmtPl(k)} → ${kPodloga} kartonów`,
        ...(sciany ? [`ściany: 2 × (${fmtPl(L)} + ${fmtPl(W)}) × ${fmtPl(H)} − ${fmtPl(otw)} = ${fmtPl(sciany)} m² → ${kSciany} kartonów`] : []),
        `klej: ${fmtPl(razem)} m² × ${fmtPl(f.klej, 1)} kg × 1,05 = ${fmtPl(klejKg, 1)} kg → ${workiKleju} worków`,
        `fuga: (A+B)/(A·B) × szer. × głęb. × 1,6 × 1,10 → ${fugaKg} kg`,
      ],
    };
  },
};

/* ───────────── Farba ───────────── */

const OPAKOWANIA = [10, 5, 2.5];

/** Najmniejsza łączna pojemność ≥ potrzebie; przy remisie – mniej puszek. Zwraca liczbę puszek 10 / 5 / 2,5 l. */
export function dobierzPuszki(litry: number): [number, number, number] {
  let best: [number, number, number] = [0, 0, wGore(litry / 2.5)];
  let bestV = Infinity, bestN = Infinity;
  for (let a = 0; a <= wGore(litry / 10); a++) {
    for (let b = 0; b <= 2; b++) {
      const reszta = litry - a * 10 - b * 5;
      const c = Math.max(0, wGore(reszta / 2.5));
      const v = a * 10 + b * 5 + c * 2.5, n = a + b + c;
      if (v + 1e-9 < litry) continue;
      if (v < bestV - 1e-9 || (Math.abs(v - bestV) < 1e-9 && n < bestN)) { best = [a, b, c]; bestV = v; bestN = n; }
    }
  }
  return best;
}

const CENA_FARBY: Record<string, { nazwa: string; grosze: number }> = {
  lateksowa: { nazwa: 'Farba lateksowa', grosze: 1490 },
  akrylowa: { nazwa: 'Farba akrylowa', grosze: 749 },
};

const polaFarba: Kalkulator['pola'] = [
  { id: 'dlugosc', etykieta: 'Długość pomieszczenia', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 4 },
  { id: 'szerokosc', etykieta: 'Szerokość pomieszczenia', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 3 },
  { id: 'wysokosc', etykieta: 'Wysokość ścian', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 2.6 },
  { id: 'otwory', etykieta: 'Okna i drzwi razem', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm²', domyslna: 3, zero: true },
  { id: 'sufit', etykieta: 'Malować sufit', sekcja: 'wymiary', typ: 'wybor', wyglad: 'przyciski', domyslna: 'tak', opcje: [{ id: 'tak', etykieta: 'Tak' }, { id: 'nie', etykieta: 'Nie' }] },
  { id: 'rodzaj', etykieta: 'Rodzaj farby', sekcja: 'material', typ: 'wybor', domyslna: 'lateksowa', opcje: [{ id: 'lateksowa', etykieta: 'Lateksowa' }, { id: 'akrylowa', etykieta: 'Akrylowa' }] },
  { id: 'warstwy', etykieta: 'Warstwy', sekcja: 'material', typ: 'wybor', wyglad: 'przyciski', domyslna: '2', opcje: [{ id: '1', etykieta: '1' }, { id: '2', etykieta: '2' }, { id: '3', etykieta: '3' }] },
  { id: 'wydajnosc', etykieta: 'Wydajność farby', sekcja: 'zaawansowane', typ: 'liczba', jednostka: 'm²/l', domyslna: 10 },
];

export const farba: Kalkulator = {
  id: 'farba',
  nazwa: 'Farba',
  grupa: 'Wykończenie',
  opis: 'Litry farby z zapasem 10%, dobór puszek 10 / 5 / 2,5 l i grunt.',
  wersjaWzoru: 1,
  pola: polaFarba,
  licz(w) {
    const bledy = sprawdzLiczby(polaFarba, w);
    if (Object.keys(bledy).length) return zBledami(bledy);
    const L = num(w, 'dlugosc'), W = num(w, 'szerokosc'), H = num(w, 'wysokosc'), otw = num(w, 'otwory');
    const sufitTak = txt(w, 'sufit') === 'tak';
    const warstwy = Number(txt(w, 'warstwy')), wyd = num(w, 'wydajnosc');
    const sciany = 2 * (L + W) * H - otw;
    if (sciany <= 0) return zBledami({ otwory: 'Otwory są większe niż ściany.' });
    const pole = zaokr(sciany + (sufitTak ? L * W : 0));
    const litry = zaokr(((pole * warstwy) / wyd) * 1.1, 2);
    const [p10, p5, p25] = dobierzPuszki(litry);
    const grunt = zaokr(pole / 8, 2);
    const gruntPuszki = wGore(grunt / 5);
    const f = CENA_FARBY[txt(w, 'rodzaj')];
    const puszki: [number, number][] = [[10, p10], [5, p5], [2.5, p25]];
    const materialy: Material[] = puszki.filter(([, n]) => n > 0).map(([v, n]) => ({
      id: `farba-${v}`, nazwa: `${f.nazwa} ${fmtPl(v, v % 1 ? 1 : 0)} l`, ilosc: n, jednostka: 'szt.',
      cenaGrosze: Math.round(f.grosze * v), zrodloCeny: `${BAUKIT}, ${fmtPl(f.grosze / 100)} zł/l`, dataCeny: DATA_BAUKIT, etap: 'wykonczenie',
    }));
    materialy.push({ id: 'grunt', nazwa: 'Grunt 5 l', ilosc: gruntPuszki, jednostka: 'szt.', cenaGrosze: null, zrodloCeny: 'brak ceny', dataCeny: '', etap: 'wykonczenie' });
    const opisPuszek = puszki.filter(([, n]) => n > 0).map(([v, n]) => `${n} × ${fmtPl(v, v % 1 ? 1 : 0)} l`).join(' + ');
    return {
      bledy: {},
      glowny: `${fmtPl(litry, 1)} l`,
      glownyOpis: `${f.nazwa.toLowerCase()}: ${opisPuszek}`,
      wiersze: [
        { etykieta: 'Powierzchnia', wartosc: `${fmtPl(pole)} m²` },
        { etykieta: 'Grunt', wartosc: `${fmtPl(grunt, 1)} l → ${gruntPuszki} × 5 l` },
      ],
      materialy,
      kroki: [
        `ściany: 2 × (${fmtPl(L)} + ${fmtPl(W)}) × ${fmtPl(H)} − ${fmtPl(otw)} = ${fmtPl(sciany)} m²${sufitTak ? ` + sufit ${fmtPl(L * W)} m²` : ''}`,
        `farba: ${fmtPl(pole)} × ${warstwy} / ${fmtPl(wyd, 0)} × 1,10 = ${fmtPl(litry)} l → ${opisPuszek}`,
        `grunt (1 warstwa): ${fmtPl(pole)} / 8 = ${fmtPl(grunt)} l`,
      ],
    };
  },
};

export const OPAKOWANIA_FARBY = OPAKOWANIA;
