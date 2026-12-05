/** Stałe, typy i pomocnicze funkcje edytora rzutu (wydzielone z pages/Rzut.tsx). */
import { pustyRzut } from '../lib/rzut';
import type { Kondygnacja, Punkt, Rzut, TypSciany } from '../db/schema';
import { PROJEKT } from '../projekt';
import type { InstalacjaEl, RodzajUrz } from '../lib/instalacje';
import type { InstalacjaWK, RodzajPrz } from '../lib/wodkan';

export type Narzedzie = 'zaznacz' | 'sciana' | 'prostokat' | 'okno' | 'drzwi' | 'pokoj' | 'wymiar' | 'skala' | 'rozpoznaj';
export type Wybor = { rodzaj: 'sciana' | 'otwor' | 'pokoj'; id: string } | null;
export type Przeciaganie =
  | { rodzaj: 'przesun'; x0: number; y0: number; pan0: Punkt }
  | { rodzaj: 'koniec'; z: Punkt; ids: { id: string; koniec: 'a' | 'b' }[] }
  | { rodzaj: 'otwor'; id: string }
  | { rodzaj: 'urz'; id: string }
  | { rodzaj: 'prz'; id: string }
  | { rodzaj: 'mebel'; id: string; dx: number; dy: number };

/* ── warstwa Elektryka ── */
export type NarzEl = 'zaznacz' | RodzajUrz | 'rg';
export const NARZ_EL: [NarzEl, string, string][] = [
  ['zaznacz', 'Zaznacz', 'M3 2l9 5-4 1.2L6.5 13z'],
  ['gn', 'Gniazdo', 'M8 3a5 5 0 100 10 5 5 0 000-10z'],
  ['gn2', 'Podwójne', 'M8 3a5 5 0 100 10 5 5 0 000-10zM8 5.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z'],
  ['ded', 'Dedyk.', 'M8 3a5 5 0 100 10 5 5 0 000-10zM8 6v4'],
  ['sila', '400 V', 'M3 3h10v10H3z'],
  ['gnl', 'IP44', 'M8 3a5 5 0 100 10 5 5 0 000-10zM6 8h4'],
  ['wl', 'Włącznik', 'M4 4h8v8H4zM8 6v4'],
  ['sw', 'Światło', 'M8 3a5 5 0 100 10 5 5 0 000-10zM4.5 4.5l7 7M11.5 4.5l-7 7'],
  ['rg', 'Rozdzielnica', 'M5 2h6v12H5zM7 5h2'],
];
/** Skróty klawiszowe narzędzi warstw instalacji (Ściany mają swoje w NARZEDZIA). */
export const KLAW_EL: Partial<Record<NarzEl, string>> = { zaznacz: 'V', gn: 'G', gn2: '2', ded: 'E', sila: 'F', gnl: 'I', wl: 'L', sw: 'S', rg: 'B' };
export const PODP_EL: Record<NarzEl, string> = {
  zaznacz: 'kliknij ścianę – jej widok pod rzutem; symbol – zaznacz i przeciągnij.',
  gn: 'kliknij przy ścianie, po stronie pokoju.', gn2: 'kliknij przy ścianie, po stronie pokoju.', ded: 'gniazdo na osobnym obwodzie (pralka, zmywarka…) – kliknij przy ścianie.',
  sila: 'gniazdo 400 V (płyta indukcyjna) – kliknij przy ścianie.', gnl: 'gniazdo bryzgoszczelne do łazienki – kliknij przy ścianie.', tv: 'kliknij przy ścianie.',
  wl: 'kliknij przy ścianie, obok drzwi od strony klamki.', wl2: 'kliknij przy ścianie.', sw: 'kliknij w pokoju – punkt światła na suficie.', rg: 'kliknij przy ścianie – tu będzie rozdzielnica (wys. 150 cm).',
};
export const PUSTA_EL: InstalacjaEl = { urzadzenia: [], obwody: [] };

/* ── warstwa Woda i kanalizacja ── */
export type NarzWK = 'zaznacz' | RodzajPrz | 'pion' | 'wyjscie' | 'zrodlo';
export const NARZ_WK: [NarzWK, string, string][] = [
  ['zaznacz', 'Zaznacz', 'M3 2l9 5-4 1.2L6.5 13z'],
  ['wc', 'WC', 'M5 2h6v5H5zM4 7h8l-1 6H5z'],
  ['um', 'Umywalka', 'M2 6h12a6 6 0 01-12 0z'],
  ['pr', 'Prysznic', 'M3 3h10v10H3zM3 3l10 10'],
  ['wa', 'Wanna', 'M2 6h12v4a3 3 0 01-3 3H5a3 3 0 01-3-3z'],
  ['zl', 'Zlew', 'M2 5h12v6H2zM8 5v6'],
  ['zm', 'Zmywarka', 'M3 2h10v12H3zM3 5h10'],
  ['pk', 'Pralka', 'M3 2h10v12H3zM8 6a3 3 0 100 6 3 3 0 000-6z'],
  ['pion', 'Pion', 'M7 1h2v14H7z'],
  ['wyjscie', 'Wyjście', 'M2 8h9M8 5l3 3-3 3M13 2v12'],
  ['zrodlo', 'Kotłownia', 'M4 2h8v12H4zM8 5a2 2 0 100 4 2 2 0 000-4z'],
];
export const KLAW_WK: Record<NarzWK, string> = { zaznacz: 'V', wc: 'C', um: 'U', pr: 'P', wa: 'A', zl: 'Z', zm: 'M', pk: 'K', pion: 'I', wyjscie: 'X', zrodlo: 'O' };
export const PODP_WK: Record<NarzWK, string> = {
  zaznacz: 'kliknij ścianę – jej widok pod rzutem; przybór – zaznacz i przeciągnij.',
  wc: 'kliknij przy ścianie, po stronie łazienki – WC do 1 m od pionu.', um: 'kliknij przy ścianie.', pr: 'kliknij przy ścianie – odpływ liniowy wzdłuż ściany.', wa: 'kliknij przy ścianie.',
  zl: 'kliknij przy ścianie kuchni.', zm: 'kliknij przy ścianie, obok zlewu.', pk: 'kliknij przy ścianie (pralnia, kotłownia albo łazienka).',
  pion: 'kliknij w łazience, przy WC – tu będzie pion Ø110.', wyjscie: 'kliknij ścianę zewnętrzną od strony oczyszczalni, szamba albo przyłącza.', zrodlo: 'kliknij przy ścianie kotłowni – wodomierz, zasobnik i rozdzielacz.',
};
export const PUSTA_WK: InstalacjaWK = { przybory: [] };

export const IKONY: Record<Narzedzie, string> = {
  zaznacz: 'M3 2l9 5-4 1.2L6.5 13z',
  sciana: 'M2 12L12 2M3.5 13.5L13.5 3.5',
  prostokat: 'M2.5 3.5h11v9h-11z',
  okno: 'M2 5h12v6H2zM2 8h12',
  drzwi: 'M3 13V3h1M4 3a9 9 0 0 1 9 9',
  pokoj: 'M2.5 2.5h11v11h-11z',
  wymiar: 'M2 8h12M2 5v6M14 5v6',
  skala: 'M2 11l3-3 3 3 3-3 3 3',
  rozpoznaj: 'M2 5V2h3M11 2h3v3M14 11v3h-3M5 14H2v-3M5 6h6v4H5z',
};
export const NARZEDZIA: [Narzedzie, string, string][] = [
  ['zaznacz', 'Zaznacz', 'V'], ['sciana', 'Ściana', 'W'], ['prostokat', 'Prostokąt', 'T'], ['okno', 'Okno', 'O'], ['drzwi', 'Drzwi', 'D'],
  ['pokoj', 'Pokój', 'P'], ['wymiar', 'Wymiar', 'M'], ['skala', 'Skala', 'S'], ['rozpoznaj', 'Rozpoznaj', 'R'],
];
export const PODPOWIEDZI: Record<Narzedzie, string> = {
  zaznacz: 'kliknij element. Przeciągaj koniec ściany lub okno; tło przesuwa widok.',
  sciana: 'wciśnij przycisk, przeciągnij i puść – powstaje ściana. Początek przyciąga się do końców innych ścian.',
  prostokat: 'przeciągnij od narożnika do narożnika – powstają 4 ściany.',
  okno: 'kliknij ścianę w miejscu okna.',
  drzwi: 'kliknij ścianę w miejscu drzwi.',
  pokoj: 'klikaj kolejne narożniki pokoju. Kliknij pierwszy punkt albo Enter, żeby zamknąć.',
  wymiar: 'kliknij dwa punkty, żeby zmierzyć odległość.',
  skala: 'kliknij dwa punkty na podkładzie.',
  rozpoznaj: 'przeciągnij myszą prostokąt wokół całego rzutu tej kondygnacji (z zapasem) – po puszczeniu program sam rozpozna rzut.',
};

export const SIATKA = 0.1;
/** Pomieszczenia z karty projektu dla kondygnacji (poddasze: powierzchnia podłogi, nie Pu). */
export function kartaPomieszczen(k: Kondygnacja): [string, number][] {
  return ((k === 'poddasze' ? PROJEKT.podlogaPoddasza?.pomieszczenia : undefined) ?? PROJEKT.pomieszczenia[k] ?? []).map((x) => [String(x[0]), Number(x[1])] as [string, number]);
}
/** Nazwa pokoju mieszcząca się w jego szerokości (px): „Salon + jadalnia + kuchnia + korytarz” → „Salon + jadalnia…”. */
export function nazwaWPokoju(n: string, szer: number, font: number): string {
  const miesci = (t: string) => t.length * font * 0.58 <= szer;
  if (miesci(n)) return n;
  const czesci = n.split(' + ');
  for (let k = czesci.length - 1; k >= 1; k--) { const t = `${czesci.slice(0, k).join(' + ')} …`; if (miesci(t)) return t; }
  const ile = Math.max(3, Math.floor(szer / (font * 0.58)) - 1);
  return `${n.slice(0, ile)}…`;
}
/** Kolejność rysowania: ściany zewnętrzne na wierzchu, żeby działowe nie wchodziły w ich lico. */
export const KOLEJNOSC: Record<TypSciany, number> = { dzialowa: 0, nosna: 1, zewn: 2 };
export const PROG_PX = 10;

/** Pusty rzut kondygnacji z danymi dachu z karty projektu (kąt, ścianka kolankowa, kalenica). */
export function nowyRzut(k: Kondygnacja): Rzut {
  const r = pustyRzut(PROJEKT.id, k, PROJEKT.kalenica === 'pionowa' ? 'pionowa' : 'pozioma');
  if (k !== 'poddasze') return r;
  const kol = PROJEKT.konstrukcja.sciankaKolankowaCm;
  return { ...r, ...(PROJEKT.katDachu ? { kat: PROJEKT.katDachu } : {}), ...(kol ? { kolankowa: kol / 100 } : {}) };
}
