import type { Etap } from '../db/schema';

/** Wspólny opis kalkulatora: pola formularza, wzór i wynik. Ekran rysuje się sam z tej definicji. */

export type Sekcja = 'wymiary' | 'material' | 'zaawansowane';

interface PoleBaza {
  id: string;
  etykieta: string;
  sekcja: Sekcja;
}
export interface PoleLiczba extends PoleBaza {
  typ: 'liczba';
  jednostka: string;
  domyslna: number;
  /** Pole może być zerem (np. otwory). Domyślnie wymagana wartość > 0. */
  zero?: boolean;
}
export interface PoleWybor extends PoleBaza {
  typ: 'wybor';
  opcje: { id: string; etykieta: string }[];
  domyslna: string;
  /** 'lista' = rozwijana lista, 'przyciski' = kilka przycisków obok siebie. */
  wyglad?: 'lista' | 'przyciski';
}
export type Pole = PoleLiczba | PoleWybor;

export type Wejscie = Record<string, number | string>;

export interface Material {
  id: string;
  nazwa: string;
  ilosc: number;
  jednostka: string;
  /** Cena brutto 23% za jednostkę, w groszach. null = brak ceny, użytkownik wpisuje własną. */
  cenaGrosze: number | null;
  zrodloCeny: string;
  dataCeny: string; // yyyy-mm-dd
  etap: Etap;
}

export interface Wynik {
  bledy: Record<string, string>;
  /** Główna liczba na górze panelu wyniku, np. „721 szt.” */
  glowny: string;
  glownyOpis: string;
  /** Dodatkowe wiersze ilości (bez kosztów). */
  wiersze: { etykieta: string; wartosc: string }[];
  materialy: Material[];
  kroki: string[];
  ostrzezenia?: string[];
}

export interface Kalkulator {
  id: string;
  nazwa: string;
  grupa: 'Ściany' | 'Dach' | 'Fundamenty' | 'Wykończenie';
  opis: string;
  wersjaWzoru: number;
  pola: Pole[];
  licz: (w: Wejscie) => Wynik;
}

/** Pomocnicze: pusty wynik z błędami. */
export function zBledami(bledy: Record<string, string>): Wynik {
  return { bledy, glowny: '–', glownyOpis: '', wiersze: [], materialy: [], kroki: [] };
}

/** Sprawdza pola liczbowe: > 0 (lub ≥ 0, gdy zero dozwolone). */
/** Górny limit liczb w kalkulatorach – chroni przed literówkami (np. 99999999 m). */
export const MAKS_LICZBA = 10000;

export function sprawdzLiczby(pola: Pole[], w: Wejscie): Record<string, string> {
  const bledy: Record<string, string> = {};
  for (const p of pola) {
    if (p.typ !== 'liczba') continue;
    const v = w[p.id];
    if (typeof v !== 'number' || Number.isNaN(v)) bledy[p.id] = 'Wpisz liczbę.';
    else if (p.zero ? v < 0 : v <= 0) bledy[p.id] = p.zero ? 'Wartość nie może być ujemna.' : 'Wpisz wartość większą od zera.';
    else if (v > MAKS_LICZBA) bledy[p.id] = `Za duża wartość (najwyżej ${MAKS_LICZBA.toLocaleString('pl-PL')}).`;
  }
  return bledy;
}

/** Zaokrąglenie w górę odporne na szum zmiennoprzecinkowy (np. 4,000000001 → 4). */
export function wGore(x: number): number {
  return Math.ceil(Math.round(x * 1e6) / 1e6);
}

export function zaokr(x: number, miejsca = 2): number {
  const m = 10 ** miejsca;
  return Math.round(x * m) / m;
}

export const num = (w: Wejscie, id: string) => w[id] as number;
export const txt = (w: Wejscie, id: string) => w[id] as string;

export const BAUKIT = 'Baukit (mediana sklepów)';
export const DATA_BAUKIT = '2026-10-01';
