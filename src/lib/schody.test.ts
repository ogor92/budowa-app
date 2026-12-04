import { describe, expect, it } from 'vitest';
import { schodyU } from './schody';

describe('schody U (zabiegowe)', () => {
  const s = schodyU({ xStart: 5.21, xKoniec: 5.82, xSciana: 8.56, yGora0: 3.98, yDol0: 4.98, yDol1: 5.98, stopnieDol: 9, zabiegowe: 4, stopnieGora: 7 });
  it('liczba linii stopni: 10 + 4 + 8', () => { expect(s.stopnie).toHaveLength(22); });
  it('zabiegowe kończą się na ścianie albo krawędzi pasa', () => {
    for (const [, b] of s.stopnie.slice(10, 14)) {
      const naKrawedzi = Math.abs(b.x - 8.56) < 1e-6 || Math.abs(b.y - 5.98) < 1e-6 || Math.abs(b.y - 3.98) < 1e-6;
      expect(naKrawedzi).toBe(true);
    }
  });
  it('bieg od wejścia do wyjścia, w środku pasów', () => {
    expect(s.bieg[0].y).toBeCloseTo(5.48, 6);
    expect(s.bieg.at(-1)!.y).toBeCloseTo(4.48, 6);
    expect(s.bieg.at(-1)!.x).toBeLessThan(s.bieg[0].x + 1);
  });
});
