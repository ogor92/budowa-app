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

describe('rzut wzorcowy: ściany nie wystają', () => {
  it('koniec każdej ściany (z przedłużeniem o pół grubości) leży w innej ścianie', async () => {
    const { obrysSciany, punktWWielokacie, TYPY_SCIAN } = await import('./rzut');
    for (const k of ['parter', 'poddasze'] as const) {
      const r = rzutWzorcowy('dom-w-anyzku-7e', k, pustyRzut('dom-w-anyzku-7e', k))!;
      for (const s of r.sciany) {
        if (s.typ === 'zewn') continue;
        const t = TYPY_SCIAN[s.typ].grubosc / 2 - 0.001, l = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);
        const ux = (s.b.x - s.a.x) / l, uy = (s.b.y - s.a.y) / l;
        for (const [p, z] of [[s.a, -1], [s.b, 1]] as const) {
          const koniec = { x: p.x + ux * t * z, y: p.y + uy * t * z };
          const inna = r.sciany.some((o) => o.id !== s.id && punktWWielokacie(koniec, obrysSciany(o))) || (r.schody ?? []).some((q) => punktWWielokacie(koniec, q.obrys));
          expect(inna, `${k} ${s.id} ${z < 0 ? 'a' : 'b'}`).toBe(true);
        }
      }
    }
  });
});

describe('rzut wzorcowy: ten sam projekt wczytany z linku', async () => {
  const { kluczSzablonu, maRzutWzorcowy } = await import('./rzutWzorcowy');
  it('po kodzie produktu Archon w adresie albo po nazwie', () => {
    expect(kluczSzablonu({ id: 'dom-w-anyzku-7-e-oze', url: 'https://www.archon.pl/projekty-domow/projekt-dom-w-anyzku-7-e-oze-mb6d28f8ec3c93' })).toBe('dom-w-anyzku-7e');
    expect(kluczSzablonu({ id: 'x', nazwa: 'Dom w anyżku 7 (E) OZE' })).toBe('dom-w-anyzku-7e');
    expect(kluczSzablonu({ id: 'x', nazwa: 'Dom w anyżku 10' })).toBeNull();
    expect(maRzutWzorcowy({ id: 'x', nazwa: 'Dom w anyżku 7 (E)' }, 'poddasze')).toBe(true);
  });
});
