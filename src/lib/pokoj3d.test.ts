import { describe, expect, it } from 'vitest';
import type { Mebel } from '../db/schema';
import { mebleWPokoju, opisWysokosci, otworyPokoju, podzielTrojkaty, wejscie, wysokoscSufitu, zalamaniaSufitu, zaWysokie } from './pokoj3d';
import { pustyRzut } from './rzut';
import { rzutWzorcowy } from './rzutWzorcowy';

// kalenica wzdłuż 12 m (oś y) – jak w programie dla Dom w anyżku 7 (E): okapy przy x = 0,44 i x = 8,56
const rz = (k: 'parter' | 'poddasze') => rzutWzorcowy('dom-w-anyzku-7e', k, pustyRzut('dom-w-anyzku-7e', k, 'pionowa'))!;
const pod = rz('poddasze');
// pokój 2.1 (lewy górny): 0,44–4,44 × 0,44–3,86, okap przy x = 0,44, ściana szczytowa y = 0,44
const p21 = pod.pokoje.find((p) => p.punkty[0].x < 1 && p.punkty[0].y < 1)!;

describe('pokój w 3D', () => {
  it('sufit: przy okapie ścianka kolankowa 1,41 m, dalej skos 40°, potem płaski 2,60 m; parter płaski', () => {
    const h = wysokoscSufitu(pod);
    expect(h({ x: 0.44, y: 2 })).toBeCloseTo(1.41);
    expect(h({ x: 1.44, y: 2 })).toBeCloseTo(1.41 + Math.tan((40 * Math.PI) / 180)); // 1 m od okapu: 2,25
    expect(h({ x: 3, y: 2 })).toBe(2.6);
    expect(wysokoscSufitu(rz('parter'))({ x: 2, y: 2 })).toBe(2.8);
  });
  it('załamanie sufitu: (2,60 − 1,41) ÷ tg 40° = 1,418 m od okapu, przez całą szerokość pokoju', () => {
    const z = zalamaniaSufitu(p21, pod);
    expect(z).toHaveLength(1);
    expect(z[0][0].x).toBeCloseTo(0.44 + 1.19 / Math.tan((40 * Math.PI) / 180));
    expect([z[0][0].y, z[0][1].y]).toEqual([0.44, 3.86]);
    expect(zalamaniaSufitu(rz('parter').pokoje[0], rz('parter'))).toEqual([]);
  });
  it('okna i drzwi pokoju: okno 180/230 w ścianie szczytowej, drzwi 80 do korytarza; wejście patrzy do środka', () => {
    const o = otworyPokoju(p21, pod);
    expect(o.map((x) => [x.typ, x.krawedz, x.szer])).toEqual([['okno', 0, 1.8], ['drzwi', 2, 0.8]]);
    expect(o[0].d).toBe(0); // okno 230 wysokości – od podłogi
    const w = wejscie(p21, pod)!;
    expect(w.punkt.y).toBeCloseTo(3.86);
    expect(w.doSrodka).toEqual({ x: -0, y: -1 });
  });
  it('podział trójkątów zachowuje pole i skraca krawędzie', () => {
    const t = podzielTrojkaty([[{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 3 }]], 0.5);
    const pole = t.reduce((s, [a, b, c]) => s + Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2, 0);
    expect(pole).toBeCloseTo(6);
    expect(t.every(([a, b]) => Math.hypot(a.x - b.x, a.y - b.y) <= 0.5)).toBe(true);
  });
  it('meble w pokoju, opis wysokości i za wysoka szafa pod skosem', () => {
    const meble: Mebel[] = [
      { id: 'a', rodzaj: 'nocna', x: 1, y: 2, szer: 0.45, gl: 0.4, wys: 0.55, obrot: 0 },
      { id: 'b', rodzaj: 'nocna', x: 3, y: 2, szer: 0.45, gl: 0.4, wys: 0.55, obrot: 0 },
      { id: 'c', rodzaj: 'szafa', x: 0.74, y: 2, szer: 1.8, gl: 0.6, wys: 2.2, obrot: 270 }, // tyłem do ścianki kolankowej – 1,41 m
      { id: 'd', rodzaj: 'regal', x: 6, y: 2, szer: 1, gl: 0.35, wys: 2, obrot: 0 }, // inny pokój
    ];
    const r = { ...pod, meble };
    expect(mebleWPokoju(p21, r)).toEqual([{ nazwa: 'Szafka nocna', ile: 2, wymiar: '45×40' }, { nazwa: 'Szafa', ile: 1, wymiar: '180×60×220' }]);
    expect([...zaWysokie(p21, r)]).toEqual(['c']);
    const opis = opisWysokosci(p21, r);
    expect(opis[0].tekst).toBe('Ścianka kolankowa 1,41 m, dach 40° – skos z karty projektu.');
    expect(opis[1].tekst).toBe('Najniżej przy ścianie 1,41 m, płaski sufit 2,60 m.');
    expect(opis[2]).toEqual({ ok: false, tekst: 'Szafa 220 cm – nie mieści się pod skosem: w narożniku 1,41 m, mebel 2,20 m.' });
    expect(opisWysokosci(rz('parter').pokoje[0], rz('parter'))[0].tekst).toBe('Pomieszczenie 2,80 m – bez skosów.');
  });
});
