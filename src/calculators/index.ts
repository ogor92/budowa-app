import type { Kalkulator } from './types';
import { bloczki, elewacja, scianka } from './sciany';
import { dach, poddasze } from './dach';
import { beton } from './fundamenty';
import { farba, panele, plytki, powierzchniaUzytkowa, sufit } from './wykonczenie';

/** Wszystkie kalkulatory w kolejności na liście. */
export const KALKULATORY: Kalkulator[] = [
  bloczki, scianka, elewacja,
  dach, poddasze,
  beton,
  powierzchniaUzytkowa, sufit, panele, plytki, farba,
];

export const GRUPY = ['Ściany', 'Dach', 'Fundamenty', 'Wykończenie'] as const;

export function kalkulator(id: string | undefined): Kalkulator {
  return KALKULATORY.find((k) => k.id === id) ?? KALKULATORY[0];
}

/** Wartości domyślne pól jako tekst do formularza. */
export function domyslneWartosci(k: Kalkulator): Record<string, string> {
  return Object.fromEntries(k.pola.map((p) => [p.id, p.typ === 'liczba' ? String(p.domyslna).replace('.', ',') : p.domyslna]));
}
