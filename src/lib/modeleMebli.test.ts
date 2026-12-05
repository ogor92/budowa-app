import { describe, expect, it } from 'vitest';
import { skalaModelu } from '../ui/modeleMebli';

describe('skalaModelu', () => {
  const r = { x: 0.5, y: 0.25, z: 1 };
  it('szafa: szerokość, głębokość i wysokość z wymiarów mebla', () => {
    expect(skalaModelu({ rodzaj: 'szafa', szer: 2, gl: 0.6, wys: 2.2 }, r)).toEqual({ x: 4, y: 8.8, z: 0.6 });
  });
  it('łóżko: wysokość proporcjonalna (wezgłowie wyższe niż materac)', () => {
    const s = skalaModelu({ rodzaj: 'lozko2', szer: 1.6, gl: 2, wys: 0.45 }, r);
    expect(s.x).toBeCloseTo(3.2); expect(s.z).toBeCloseTo(2); expect(s.y).toBeCloseTo(2.6);
  });
});
