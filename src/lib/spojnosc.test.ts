import { describe, expect, it } from 'vitest';
import type { Rzut } from '../db/schema';
import { bezSierot } from './spojnosc';

const baza: Rzut = {
  id: 'p:parter', projektId: 'p', kondygnacja: 'parter', wysokosc: 2.8, otwory: [], pokoje: [],
  sciany: [{ id: 'a', a: { x: 0, y: 0 }, b: { x: 4, y: 0 }, typ: 'zewn' }],
  elektryka: {
    urzadzenia: [
      { id: 'u1', rodzaj: 'gn', scianaId: 'a', t: 0.5, strona: 1, z: 0.3, obwod: 'O1' },
      { id: 'u2', rodzaj: 'gn', scianaId: 'x', t: 0.5, strona: 1, z: 0.3, obwod: 'O2' },
      { id: 'u3', rodzaj: 'sw', x: 1, y: 1, z: 0, obwod: 'O1' },
    ],
    obwody: [{ id: 'O1', nazwa: 'a', zab: 'B16', przewod: '3×2,5', kolor: '#000' }, { id: 'O2', nazwa: 'b', zab: 'B16', przewod: '3×2,5', kolor: '#000' }],
    rg: { scianaId: 'x', t: 0.5, strona: 1 },
  },
  wodkan: { przybory: [{ id: 'p1', rodzaj: 'wc', scianaId: 'a', t: 0.2, strona: 1 }, { id: 'p2', rodzaj: 'um', scianaId: 'x', t: 0.2, strona: 1 }], pion: { x: 1, y: 1 }, wyjscie: { scianaId: 'a', t: 0.5 }, zrodlo: { scianaId: 'x', t: 0.5, strona: 1 } },
};

describe('instalacje bez ściany', () => {
  it('usuwa punkty, rozdzielnicę i kotłownię ze ściany, której już nie ma; obwód bez punktów znika', () => {
    const r = bezSierot(baza);
    expect(r.elektryka!.urzadzenia.map((u) => u.id)).toEqual(['u1', 'u3']);
    expect(r.elektryka!.obwody.map((o) => o.id)).toEqual(['O1']);
    expect(r.elektryka!.rg).toBeUndefined();
    expect(r.wodkan!.przybory.map((p) => p.id)).toEqual(['p1']);
    expect(r.wodkan!.zrodlo).toBeUndefined();
    expect(r.wodkan!.wyjscie).toEqual({ scianaId: 'a', t: 0.5 });
    expect(r.wodkan!.pion).toEqual({ x: 1, y: 1 });
  });
  it('wszystko na miejscu → ten sam obiekt (bez zbędnego zapisu)', () => {
    const r = bezSierot(baza);
    expect(bezSierot(r)).toBe(r);
  });
  it('„Wyczyść” (bez ścian) zabiera instalacje na ścianach, zostaje światło na suficie', () => {
    const r = bezSierot({ ...baza, sciany: [] });
    expect(r.elektryka!.urzadzenia.map((u) => u.id)).toEqual(['u3']);
    expect(r.wodkan!.przybory).toEqual([]);
  });
});
