import { describe, expect, it } from 'vitest';
import { brakujaceZKarty, wierszeKarty } from './nazwyPokoi';

const karta: [string, number][] = [['Wiatrołap', 5.29], ['Korytarz', 3.11], ['Kuchnia', 13.38], ['Salon + jadalnia', 30.85], ['Korytarz', 1.0], ['Pokój', 11.68], ['Spiżarnia', 2.33]];
const pokoje = [{ id: 'a', nazwa: 'Salon + jadalnia + kuchnia + korytarz' }, { id: 'b', nazwa: 'Pokój' }, { id: 'c', nazwa: 'Pomieszczenie 1' }];

describe('nazwy pomieszczeń z karty', () => {
  it('strefa „Salon + jadalnia + kuchnia + korytarz” odhacza salon, kuchnię i jeden korytarz; najbliższa wolna metrażem na górze', () => {
    const w = wierszeKarty(karta, pokoje, 'c', 5.64);
    expect(w[0]).toMatchObject({ nazwa: 'Wiatrołap', nr: 1, najblizej: true, roznica: -0.35 });
    const na = (n: string, nr: number) => w.find((x) => x.nazwa === n && x.nr === nr)!.naRzucie;
    expect([na('Salon + jadalnia', 4), na('Kuchnia', 3), na('Korytarz', 2), na('Korytarz', 5), na('Pokój', 6), na('Spiżarnia', 7)]).toEqual([true, true, true, false, true, false]);
  });
  it('pokój już nazwany: jego pozycja na górze jako „ten pokój”, bez podpowiedzi', () => {
    const w = wierszeKarty(karta, [...pokoje.slice(0, 2), { id: 'c', nazwa: 'Wiatrołap' }], 'c', 5.64);
    expect(w[0]).toMatchObject({ nazwa: 'Wiatrołap', tenPokoj: true, najblizej: false });
    expect(w.some((x) => x.najblizej)).toBe(false);
  });
  it('brakujące na rzucie', () => {
    expect(brakujaceZKarty(karta, pokoje).map(([n, a]) => `${n} ${a}`)).toEqual(['Wiatrołap 5.29', 'Korytarz 1', 'Spiżarnia 2.33']);
  });
});
