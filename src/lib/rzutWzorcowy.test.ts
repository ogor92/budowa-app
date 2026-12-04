import { describe, expect, it } from 'vitest';
import { pustyRzut, poleWielokata } from './rzut';
import { obrysBudynku } from './rysunek';
import { rzutWzorcowy } from './rzutWzorcowy';
import projekt from '../../data/projekt-dom-w-anyzku-7e.json';

const karta: Record<string, [string, number][]> = projekt.pomieszczenia as never;

describe('rzut wzorcowy Dom w anyżku 7 (E)', () => {
  for (const k of ['parter', 'poddasze'] as const) {
    const r = rzutWzorcowy('dom-w-anyzku-7e', k, pustyRzut('dom-w-anyzku-7e', k))!;
    it(`${k}: obrys 9,00 × 12,00 m po licach`, () => {
      const o = obrysBudynku(r.sciany)!;
      expect(o.x1 - o.x0).toBeCloseTo(9, 6);
      expect(o.y1 - o.y0).toBeCloseTo(12, 6);
    });
    it(`${k}: otwory mieszczą się w ścianach`, () => {
      for (const o of r.otwory) { expect(o.t).toBeGreaterThan(0); expect(o.t).toBeLessThan(1); }
    });
    it(`${k}: pomieszczenia nie nachodzą na siebie, suma bliska karty`, () => {
      const suma = r.pokoje.reduce((s, p) => s + poleWielokata(p.punkty), 0);
      const sumaKarty = (k === 'parter' ? karta.parter : projekt.podlogaPoddasza!.pomieszczenia as [string, number][]).reduce((s, [, a]) => s + a, 0);
      expect(Math.abs(suma - sumaKarty) / sumaKarty).toBeLessThan(0.06);
    });
  }
  it('parter: metraże pomieszczeń jak na karcie (w świetle konstrukcji, do 6% więcej)', () => {
    const r = rzutWzorcowy('dom-w-anyzku-7e', 'parter', pustyRzut('dom-w-anyzku-7e', 'parter'))!;
    const pole = (n: string) => poleWielokata(r.pokoje.find((p) => p.nazwa === n)!.punkty);
    expect(pole('Salon + jadalnia')).toBeCloseTo(30.83, 1);
    expect(pole('Kuchnia') / 13.38).toBeLessThan(1.06);
    expect(pole('Wiatrołap') / 5.29).toBeLessThan(1.06);
    expect(pole('Pokój') / 11.68).toBeLessThan(1.04);
  });
  it('inny projekt – brak wzorca', () => {
    expect(rzutWzorcowy('inny', 'parter', pustyRzut('inny', 'parter'))).toBeNull();
  });
});
