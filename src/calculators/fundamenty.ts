import { fmtPl } from '../lib/num';
import { type Kalkulator, num, sprawdzLiczby, txt, wGore, zaokr, zBledami } from './types';

/** Ceny betonu: środek przedziału z Baukit (szacunki z lipca 2025). */
const KLASY: Record<string, { min: number; max: number }> = {
  'C16/20': { min: 360, max: 420 },
  'C20/25': { min: 380, max: 450 },
  'C25/30': { min: 410, max: 470 },
};
const CHUDY = { min: 300, max: 360 };
const sr = (k: { min: number; max: number }) => Math.round(((k.min + k.max) / 2) * 100);
const DATA_BETON = '2025-07-01';

/** Zaokrąglenie zamówienia w górę do 0,5 m³. */
export const doPolowy = (v: number) => wGore(v * 2) / 2;

const pola: Kalkulator['pola'] = [
  { id: 'zewn', etykieta: 'Ławy zewnętrzne – długość w osi', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 40 },
  { id: 'zewnSz', etykieta: 'Szerokość ławy zewn.', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 0.6 },
  { id: 'zewnWys', etykieta: 'Wysokość ławy zewn.', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 0.3 },
  { id: 'wewn', etykieta: 'Ławy wewnętrzne – długość', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 12, zero: true },
  { id: 'wewnSz', etykieta: 'Szerokość ławy wewn.', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 0.4 },
  { id: 'wewnWys', etykieta: 'Wysokość ławy wewn.', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 0.3 },
  { id: 'klasa', etykieta: 'Klasa betonu', sekcja: 'material', typ: 'wybor', domyslna: 'C20/25', opcje: Object.keys(KLASY).map((k) => ({ id: k, etykieta: k })) },
  { id: 'chudziak', etykieta: 'Chudziak 10 cm pod ławy', sekcja: 'material', typ: 'wybor', wyglad: 'przyciski', domyslna: 'tak', opcje: [{ id: 'tak', etykieta: 'Tak' }, { id: 'nie', etykieta: 'Nie' }] },
  { id: 'zapas', etykieta: 'Zapas', sekcja: 'zaawansowane', typ: 'wybor', wyglad: 'przyciski', domyslna: '5', opcje: [{ id: '5', etykieta: '5%' }, { id: '10', etykieta: '10%' }] },
];

export const beton: Kalkulator = {
  id: 'beton',
  nazwa: 'Beton na fundamenty',
  grupa: 'Fundamenty',
  opis: 'Objętość ław fundamentowych, zamówienie zaokrąglone do 0,5 m³, liczba gruszek i chudziak.',
  wersjaWzoru: 2,
  pola,
  licz(w) {
    const bledy = sprawdzLiczby(pola, w);
    if (Object.keys(bledy).length) return zBledami(bledy);
    const z = num(w, 'zewn'), zs = num(w, 'zewnSz'), zw = num(w, 'zewnWys');
    const we = num(w, 'wewn'), ws = num(w, 'wewnSz'), ww = num(w, 'wewnWys');
    const zapas = Number(txt(w, 'zapas')) / 100;
    const klasa = txt(w, 'klasa');
    const k = KLASY[klasa];
    const objZ = z * zs * zw, objW = we * ws * ww;
    const obj = zaokr(objZ + objW, 3);
    const zamowienie = doPolowy(obj * (1 + zapas));
    const gruszki = wGore(zamowienie / 8);
    const chudziak = txt(w, 'chudziak') === 'tak';
    // Chudziak szerszy od ławy o 10 cm z każdej strony, grubość 10 cm.
    const chudyObj = chudziak ? doPolowy((z * (zs + 0.2) + we * (ws + 0.2)) * 0.1) : 0;
    return {
      bledy: {},
      glowny: `${fmtPl(zamowienie, 1)} m³`,
      glownyOpis: `beton ${klasa} do zamówienia`,
      wiersze: [
        { etykieta: 'Objętość ław', wartosc: `${fmtPl(obj, 2)} m³` },
        { etykieta: 'Gruszki (8 m³)', wartosc: `${gruszki}` },
        ...(chudziak ? [{ etykieta: 'Chudziak C8/10', wartosc: `${fmtPl(chudyObj, 1)} m³` }] : []),
      ],
      materialy: [
        { id: 'beton', nazwa: `Beton ${klasa} na ławy`, ilosc: zamowienie, jednostka: 'm³', cenaGrosze: sr(k), zrodloCeny: `Baukit, środek przedziału ${k.min}–${k.max} zł/m³`, dataCeny: DATA_BETON, etap: 'fundamenty' },
        ...(chudziak ? [{ id: 'chudziak', nazwa: 'Beton C8/10 (chudziak)', ilosc: chudyObj, jednostka: 'm³', cenaGrosze: sr(CHUDY), zrodloCeny: `Baukit, środek przedziału ${CHUDY.min}–${CHUDY.max} zł/m³`, dataCeny: DATA_BETON, etap: 'fundamenty' as const }] : []),
      ],
      kroki: [
        `zewn.: ${fmtPl(z)} × ${fmtPl(zs)} × ${fmtPl(zw)} = ${fmtPl(objZ, 3)} m³`,
        `wewn.: ${fmtPl(we)} × ${fmtPl(ws)} × ${fmtPl(ww)} = ${fmtPl(objW, 3)} m³`,
        `zamówienie: ${fmtPl(obj, 3)} × ${fmtPl(1 + zapas)} = ${fmtPl(obj * (1 + zapas), 3)} → ${fmtPl(zamowienie, 1)} m³ (w górę do 0,5)`,
        `gruszki: ${fmtPl(zamowienie, 1)} / 8 m³ → ${gruszki}`,
        ...(chudziak ? [`chudziak (+10 cm z każdej strony): (${fmtPl(z)} × ${fmtPl(zs + 0.2)} + ${fmtPl(we)} × ${fmtPl(ws + 0.2)}) × 0,10 → ${fmtPl(chudyObj, 1)} m³`] : []),
      ],
      ostrzezenia: ['Zbrojenia i deskowań kalkulator nie liczy.'],
    };
  },
};
