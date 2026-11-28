import { describe, expect, it } from 'vitest';
import type { Rzut, Sciana } from '../db/schema';
import { okapy, poleWielokata, poprawPolozenie, powierzchniaUzytkowaPoddasza, przyciagnij, pustyRzut, rzutNaOdcinek, skalaZDlugosci, skalaZPowierzchni, srodekWielokata, wKierunku, wysokoscPoddasza, zestawienie } from './rzut';
import { pasyPU } from '../calculators/wykonczenie';

const prost = (x1: number, y1: number, x2: number, y2: number) => [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }];

describe('geometria', () => {
  it('pole i środek prostokąta oraz litery L', () => {
    expect(poleWielokata(prost(0, 0, 4, 3))).toBe(12);
    expect(srodekWielokata(prost(0, 0, 4, 3))).toEqual({ x: 2, y: 1.5 });
    const L = [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 3 }, { x: 0, y: 3 }];
    expect(poleWielokata(L)).toBe(6);
  });
  it('rzut punktu na ścianę', () => {
    const r = rzutNaOdcinek({ x: 2, y: 1 }, { x: 0, y: 0 }, { x: 4, y: 0 });
    expect(r.t).toBe(0.5);
    expect(r.odl).toBe(1);
  });
  it('przyciąganie: koniec ściany > 0/90° > siatka 10 cm', () => {
    expect(przyciagnij({ x: 3.97, y: 0.03 }, { orto: false, siatka: 0.1, konce: [{ x: 4, y: 0 }], prog: 0.1 })).toEqual({ x: 4, y: 0 });
    expect(przyciagnij({ x: 3.04, y: 0.42 }, { poprzedni: { x: 0, y: 0 }, orto: true, siatka: 0.1, konce: [], prog: 0.1 })).toEqual({ x: 3, y: 0 });
    expect(przyciagnij({ x: 0.3, y: 2.46 }, { poprzedni: { x: 0, y: 0 }, orto: true, siatka: 0.1, konce: [], prog: 0.1 })).toEqual({ x: 0, y: 2.5 });
  });
  it('długość wpisana z klawiatury', () => {
    expect(wKierunku({ x: 1, y: 1 }, { x: 1, y: 5 }, 2.75)).toEqual({ x: 1, y: 3.75 });
  });
  it('otwór nie wychodzi poza ścianę', () => {
    expect(poprawPolozenie(0.01, 1.2, 4)).toBeCloseTo(0.1625, 6);
    expect(poprawPolozenie(0.5, 1.2, 1)).toBe(0.5);
  });
});

describe('skala podkładu', () => {
  it('z długości i z powierzchni', () => {
    expect(skalaZDlugosci(0.01, 5, 10)).toBe(0.02);
    expect(skalaZPowierzchni(0.01, 4, 16)).toBe(0.02);
  });
});

describe('poddasze', () => {
  // Dom 10 × 8 m w osiach, ściany 44 cm, kalenica pozioma → okapy na y = 0,22 i 7,78.
  const zewn: Sciana[] = [
    { id: '1', a: { x: 0, y: 0 }, b: { x: 10, y: 0 }, typ: 'zewn' },
    { id: '2', a: { x: 10, y: 0 }, b: { x: 10, y: 8 }, typ: 'zewn' },
    { id: '3', a: { x: 10, y: 8 }, b: { x: 0, y: 8 }, typ: 'zewn' },
    { id: '4', a: { x: 0, y: 8 }, b: { x: 0, y: 0 }, typ: 'zewn' },
  ];
  const rz: Rzut = { ...pustyRzut('p', 'poddasze'), sciany: zewn, kolankowa: 1, kat: 45, kalenica: 'pozioma' };

  it('okapy i wysokość', () => {
    const ok = okapy(rz)!;
    expect(ok).toEqual({ min: 0.22, max: 7.78 });
    expect(wysokoscPoddasza({ x: 5, y: 0.22 }, rz, ok)).toBe(1);
    expect(wysokoscPoddasza({ x: 5, y: 1.22 }, rz, ok)).toBeCloseTo(2, 9);
  });

  it('Pu pokoju zgodne z kalkulatorem powierzchni użytkowej', () => {
    // Pokój od okapu do okapu: szerokość 7,56 m, skosy po obu stronach, ścianka 1 m, 45°.
    const p = prost(2, 0.22, 6, 7.78);
    const ok = okapy(rz)!;
    const pu = powierzchniaUzytkowaPoddasza(p, (q) => wysokoscPoddasza(q, rz, ok), 0.01);
    const pas = pasyPU(7.56, 1, 45, 2);
    expect(pu).toBeCloseTo(4 * (pas.pelna + 0.5 * pas.polowa), 1);
  });

  it('zestawienie liczy Pu tylko na poddaszu', () => {
    const z = zestawienie({ ...rz, pokoje: [{ id: 'a', nazwa: 'Pokój', punkty: prost(2, 0.22, 6, 7.78) }] });
    expect(z.polePokoi).toBeCloseTo(30.24, 6);
    expect(z.puPokoi).toBeLessThan(z.polePokoi);
    const zp = zestawienie({ ...rz, kondygnacja: 'parter', pokoje: [{ id: 'a', nazwa: 'Pokój', punkty: prost(2, 0.22, 6, 7.78) }] });
    expect(zp.puPokoi).toBe(zp.polePokoi);
  });
});

describe('zestawienie ścian i otworów', () => {
  it('długości wg typów, otwory na ścianach zewnętrznych', () => {
    const rz: Rzut = {
      ...pustyRzut('p', 'parter'),
      sciany: [{ id: 'z', a: { x: 0, y: 0 }, b: { x: 11.36, y: 0 }, typ: 'zewn' }, { id: 'd', a: { x: 4, y: 0 }, b: { x: 4, y: 3 }, typ: 'dzialowa' }],
      otwory: [{ id: 'o1', scianaId: 'z', t: 0.3, typ: 'okno', szer: 1.2, wys: 1.5 }, { id: 'o2', scianaId: 'd', t: 0.5, typ: 'drzwi', szer: 0.9, wys: 2.0 }],
    };
    const z = zestawienie(rz);
    expect(z.scianyM.zewn).toBe(11.36);
    expect(z.scianyM.dzialowa).toBe(3);
    expect(z.otworyZewnM2).toBeCloseTo(1.8, 9);
    expect(z.otworyM2).toBeCloseTo(3.6, 9);
  });
});
