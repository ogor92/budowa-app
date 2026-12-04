import { describe, expect, it } from 'vitest';
import type { Otwor, Pokoj, Sciana } from '../db/schema';
import { lancuchyWymiarow, linieDachu, numeryPomieszczen, obrysBudynku, osieKonstrukcyjne, skrzydloDrzwi, stronaDrzwi } from './rysunek';

const prost = (x1: number, y1: number, x2: number, y2: number) => [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }];
const sc = (id: string, ax: number, ay: number, bx: number, by: number, typ: Sciana['typ'] = 'zewn'): Sciana => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by }, typ });

// Dom 10 × 8 m (osie ścian zewn.), ściana działowa x = 4 dzieli pokój (lewo) i korytarz (prawo).
const sciany = [sc('g', 0, 0, 10, 0), sc('p', 10, 0, 10, 8), sc('d', 10, 8, 0, 8), sc('l', 0, 8, 0, 0), sc('w', 4, 0, 4, 8, 'dzialowa')];
const pokoje: Pokoj[] = [{ id: 'a', nazwa: 'Pokój', punkty: prost(0.22, 0.22, 3.94, 7.78) }, { id: 'b', nazwa: 'Korytarz', punkty: prost(4.06, 0.22, 9.78, 7.78) }];

describe('rysunek techniczny', () => {
  it('obrys po licach ścian zewnętrznych', () => {
    expect(obrysBudynku(sciany)).toEqual({ x0: -0.22, y0: -0.22, x1: 10.22, y1: 8.22 });
  });
  it('drzwi otwierają się do pokoju, nie na korytarz; zewnętrzne do środka', () => {
    const d: Otwor = { id: 'o', scianaId: 'w', t: 0.5, typ: 'drzwi', szer: 0.8, wys: 2 };
    const s = stronaDrzwi(d, sciany[4], pokoje);
    const k = skrzydloDrzwi(d, sciany[4], pokoje);
    expect(s).toBe(1); // strona 1 = −x dla ściany a→b w dół; tam jest pokój
    expect(k.skrzydlo.x).toBeCloseTo(4 - 0.06 - 0.8, 6);
    expect(k.r).toBe(0.8);
    const wej: Otwor = { id: 'e', scianaId: 'd', t: 0.5, typ: 'drzwi', szer: 1, wys: 2.1 };
    expect(skrzydloDrzwi(wej, sciany[2], pokoje).skrzydlo.y).toBeLessThan(8); // do środka domu
    expect(stronaDrzwi({ ...d, kierunek: -1 }, sciany[4], pokoje)).toBe(-1); // ręczne odwrócenie wygrywa
  });
  it('łańcuch wymiarów: narożniki i krawędzie okien', () => {
    const okno: Otwor = { id: 'ok', scianaId: 'g', t: 0.3, typ: 'okno', szer: 1.5, wys: 1.5 };
    const g = lancuchyWymiarow(sciany, [okno]).find((l) => l.bok === 'gora')!;
    expect(g.punkty.map((v) => Math.round(v * 100))).toEqual([-22, 225, 375, 1022]);
    const l = lancuchyWymiarow(sciany, [okno]).find((x) => x.bok === 'lewo')!;
    expect(l.punkty.map((v) => Math.round(v * 100))).toEqual([-22, 822]);
  });
  it('dach dwuspadowy: okap + kalenica; kopertowy: + 4 narożniki', () => {
    const o = { x0: 0, y0: 0, x1: 12, y1: 8 };
    expect(linieDachu(o, 'dwuspadowy 40°', 'pozioma')).toHaveLength(5);
    const k = linieDachu(o, 'kopertowy', 'pozioma');
    expect(k).toHaveLength(9);
    expect([k[4].a.x, k[4].a.y, k[4].b.x, k[4].b.y].map((v) => Math.round(v * 100) / 100)).toEqual([4, 4, 8, 4]); // kalenica (wysięg 0,6 → 13,2 × 9,2)
  });
  it('osie ścian zewnętrznych bez powtórzeń', () => {
    expect(osieKonstrukcyjne(sciany)).toHaveLength(4);
  });
  it('numery pomieszczeń od lewej-góry', () => {
    const n = numeryPomieszczen(pokoje, 'poddasze');
    expect(n.get('a')).toBe('2.1');
    expect(n.get('b')).toBe('2.2');
  });
});

describe('napis pokoju', () => {
  it('prostokąt – środek, litera L – w szerszym ramieniu, w środku pokoju', async () => {
    const { punktEtykiety } = await import('./rysunek');
    const p = punktEtykiety(prost(0, 0, 4, 2));
    expect(p.x).toBeCloseTo(2, 0); expect(p.y).toBeCloseTo(1, 0);
    const L = [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 6 }, { x: 0, y: 6 }];
    const q = punktEtykiety(L);
    expect(q.x < 1 || q.y < 1).toBe(true);
  });
});

describe('ściana zewnętrzna: mur + ocieplenie', () => {
  it('ocieplenie od strony bez pokoju (także we wcięciu obrysu)', async () => {
    const { warstwyScianyZewn } = await import('./rysunek');
    const w = warstwyScianyZewn(sc('x', 0, 0, 10, 0), { x: 5, y: 4 });
    expect(Math.min(...w.eps.map((p) => p.y))).toBeCloseTo(-0.22, 6); // na zewnątrz (y < 0)
    expect(Math.max(...w.mur.map((p) => p.y))).toBeCloseTo(0.22, 6);
    // ściana we wcięciu: środek budynku po prawej, ale pokój po lewej → ocieplenie po prawej
    const sc2 = sc('y', 4, 0, 4, 2);
    const w2 = warstwyScianyZewn(sc2, { x: 6, y: 1 }, 0.2, [{ id: 'k', nazwa: 'Kuchnia', punkty: prost(0, 0, 3.78, 2) }]);
    expect(Math.max(...w2.eps.map((p) => p.x))).toBeCloseTo(4.22, 6);
  });
});
