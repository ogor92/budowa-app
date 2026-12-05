import { describe, expect, it } from 'vitest';
import type { Mebel, Rzut } from '../db/schema';
import { dosun, kontroleMebla, nowyMebel, pozycjeMebli, pudelkoMebla, rogiMebla, wolneMiejsce } from './meble';
import { pustyRzut } from './rzut';

// Pokój 4,00 × 3,42 m w świetle ścian (jak 2.1 na poddaszu): x 0,44–4,44, y 0,44–3,86.
const pokoj = { id: 'p', nazwa: 'Pokój', punkty: [{ x: 0.44, y: 0.44 }, { x: 4.44, y: 0.44 }, { x: 4.44, y: 3.86 }, { x: 0.44, y: 3.86 }] };
function rzut(meble: Mebel[], poddasze = false): Rzut {
  const r = pustyRzut('t', poddasze ? 'poddasze' : 'parter', 'pionowa');
  // ściany zewnętrzne 44 cm w osi 0,22 – okapy (lica wewnętrzne) x = 0,44 i 8,56
  const z = (ax: number, ay: number, bx: number, by: number, id: string) => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by }, typ: 'zewn' as const });
  return { ...r, sciany: [z(0.22, 0.22, 8.78, 0.22, 'g'), z(8.78, 0.22, 8.78, 11.78, 'p'), z(8.78, 11.78, 0.22, 11.78, 'd'), z(0.22, 11.78, 0.22, 0.22, 'l')], pokoje: [pokoj], meble, kolankowa: 1.41, kat: 40 };
}
const lozko = (szer: number, extra: Partial<Mebel> = {}): Mebel => ({ ...nowyMebel('lozko2', { x: 1.44, y: 2.15 }, 'l'), szer, obrot: 270, ...extra });

describe('meble – geometria', () => {
  it('łóżko 160 × 200 obrócone o 270° (tył w lewo): 2,00 m wzdłuż x, 1,60 m wzdłuż y', () => {
    const b = pudelkoMebla(lozko(1.6));
    expect(b.x1 - b.x0).toBeCloseTo(2, 9);
    expect(b.y1 - b.y0).toBeCloseTo(1.6, 9);
    const r0 = rogiMebla(lozko(1.6))[0]; // tył-lewy przy ścianie
    expect(r0.x).toBeCloseTo(0.44, 9); expect(r0.y).toBeCloseTo(2.95, 9);
  });
});

describe('meble – przyciąganie do ścian', () => {
  it('wstawione 30 cm od lewej ściany – obraca się tyłem do niej i dosuwa (środek 1,00 m od lica)', () => {
    const m = dosun({ ...nowyMebel('lozko2', { x: 1.74, y: 2.13 }, 'n') }, { pokoje: [pokoj] }, { obracaj: true });
    expect(m.obrot).toBe(270);
    expect(m.x).toBeCloseTo(1.44, 9);
    expect(m.y).toBeCloseTo(2.15, 9); // siatka 5 cm
  });
  it('szafa przy górnej ścianie – tył do góry (0°), środek 30 cm od lica', () => {
    const m = dosun(nowyMebel('szafa', { x: 3, y: 0.9 }, 's'), { pokoje: [pokoj] }, { obracaj: true });
    expect(m.obrot).toBe(0);
    expect(m.y).toBeCloseTo(0.74, 9);
  });
  it('daleko od ścian – tylko siatka 5 cm, bez obrotu', () => {
    const m = dosun(nowyMebel('stol', { x: 2.43, y: 2.12 }, 's'), { pokoje: [pokoj] }, { obracaj: true });
    expect(m).toMatchObject({ x: 2.45, y: 2.1, obrot: 0 });
  });
});

describe('meble – kontrole', () => {
  it('łóżko 160 na środku ściany: przejścia 91 cm z obu stron, w nogach 200 cm', () => {
    const m = lozko(1.6);
    const r = rzut([m]);
    expect(wolneMiejsce(m, 'lewo', r)).toBeCloseTo(0.91, 2);
    expect(wolneMiejsce(m, 'prawo', r)).toBeCloseTo(0.91, 2);
    expect(wolneMiejsce(m, 'przod', r)).toBeCloseTo(2, 2);
    expect(kontroleMebla(m, r).every((k) => k.ok)).toBe(true);
  });
  it('szafa przed łóżkiem zmniejsza przejście w nogach; za blisko = błąd', () => {
    const l = lozko(1.6);
    const s: Mebel = { ...nowyMebel('szafa', { x: 2.94, y: 2.15 }, 's'), obrot: 90, szer: 1.8 }; // tył w prawo, przód w lewo, x 2,64–3,24
    const r = rzut([l, s]);
    expect(wolneMiejsce(l, 'przod', r)).toBeCloseTo(0.2, 2);
    const k = kontroleMebla(l, r);
    expect(k.find((x) => x.bok === 'przod')?.ok).toBe(false);
  });
  it('łóżko 200 w pokoju 3,00 m – przejścia po 50 cm za małe', () => {
    const p2 = { ...pokoj, punkty: [{ x: 0.44, y: 0.44 }, { x: 4.44, y: 0.44 }, { x: 4.44, y: 3.44 }, { x: 0.44, y: 3.44 }] };
    const m = lozko(2, { y: 1.94 });
    const r = { ...rzut([m]), pokoje: [p2] };
    expect(kontroleMebla(m, r).filter((k) => !k.ok).map((k) => k.tekst)).toEqual(['Przejście z lewej: 50 cm (min. 60)', 'Przejście z prawej: 50 cm (min. 60)']);
  });
  it('nachodzące meble i mebel wchodzący w ścianę', () => {
    const a = lozko(1.6), b: Mebel = { ...nowyMebel('nocna', { x: 1.0, y: 2.0 }, 'b') };
    expect(kontroleMebla(a, rzut([a, b])).some((k) => k.tekst.startsWith('Nachodzi na: szafka nocna'))).toBe(true);
    const c = lozko(1.6, { x: 1.3 });
    expect(kontroleMebla(c, rzut([c])).some((k) => k.tekst.startsWith('Wystaje poza pokój'))).toBe(true);
  });
  it('poddasze: łóżko wezgłowiem do ścianki kolankowej 1,41 m – można usiąść (min. 1,35 m)', () => {
    const m = lozko(1.6);
    const k = kontroleMebla(m, rzut([m], true));
    expect(k.find((x) => x.tekst.startsWith('Wezgłowie'))).toMatchObject({ ok: true, tekst: 'Wezgłowie: 1,41 m – można usiąść (min. 1,35 m)' });
  });
  it('poddasze: szafa 220 cm przy ściance kolankowej – za wysoka; przy ścianie działowej (2,60 m) – mieści się', () => {
    const przyKol: Mebel = { ...nowyMebel('szafa', { x: 0.74, y: 2.15 }, 's'), obrot: 270 };
    expect(kontroleMebla(przyKol, rzut([przyKol], true)).some((k) => !k.ok && k.tekst.startsWith('Za wysoki pod skosem'))).toBe(true);
    const daleko: Mebel = { ...nowyMebel('szafa', { x: 4.14, y: 2.15 }, 's'), obrot: 90 };
    expect(kontroleMebla(daleko, rzut([daleko], true)).every((k) => k.ok)).toBe(true);
  });
});

describe('meble w kosztorysie', () => {
  const m = (id: string, rodzaj: Mebel['rodzaj'], szer: number, gl: number, cena?: number, data?: string): Mebel => ({ id, rodzaj, x: 0, y: 0, szer, gl, wys: 0.5, obrot: 0, ...(cena != null ? { cenaGrosze: cena, dataCeny: data } : {}) });
  it('grupuje po rodzaju i rozmiarze; cena – ostatnio wpisana', () => {
    const p = pozycjeMebli([
      m('a', 'nocna', 0.45, 0.4, 29900, '2026-12-05'), m('b', 'nocna', 0.45, 0.4, 25000, '2026-12-04'),
      m('c', 'lozko2', 1.6, 2), m('d', 'nocna', 0.45, 0.4), m('e', 'lozko2', 1.8, 2),
    ], 'poddasze');
    expect(p).toEqual([
      { nazwa: 'Szafka nocna 45 × 40 – meble, poddasze', ilosc: 3, cenaGrosze: 29900, dataCeny: '2026-12-05' },
      { nazwa: 'Łóżko podwójne 160 × 200 – meble, poddasze', ilosc: 1, cenaGrosze: null, dataCeny: '' },
      { nazwa: 'Łóżko podwójne 180 × 200 – meble, poddasze', ilosc: 1, cenaGrosze: null, dataCeny: '' },
    ]);
  });
  it('cena 0 = bez ceny', () => {
    expect(pozycjeMebli([m('a', 'szafa', 2, 0.6, 0, '2026-12-05')], 'parter')[0].cenaGrosze).toBeNull();
  });
});

describe('kuchnia i krzesła', () => {
  it('szafki dolne: pierwsza dosuwa się bokiem do narożnika, druga – do pierwszej (bez szpar z siatki)', () => {
    const s1 = dosun(nowyMebel('kSzafka', { x: 0.82, y: 0.76 }, 's1'), { pokoje: [pokoj], meble: [] }, { obracaj: true });
    expect(s1).toMatchObject({ obrot: 0 });
    expect(s1.y).toBeCloseTo(0.74, 9); // tyłem do górnej ściany (gł. 60)
    expect(s1.x).toBeCloseTo(0.74, 9); // lewy bok przy ścianie 0,44
    const s2 = dosun(nowyMebel('kSzafka', { x: 1.37, y: 0.76 }, 's2'), { pokoje: [pokoj], meble: [s1] }, { obracaj: true });
    expect(s2.x).toBeCloseTo(1.34, 9); // lewy bok przy prawym boku pierwszej (1,04)
  });
  it('krzesło wsunięte pod stół: bez kolizji i nie zabiera miejsca przed stołem', () => {
    const stol: Mebel = { ...nowyMebel('stol', { x: 2.44, y: 2.15 }, 't'), obrot: 0 };
    const krz: Mebel = { ...nowyMebel('krzeslo', { x: 2.44, y: 2.75 }, 'k'), obrot: 0 };
    const r = rzut([stol, krz]);
    expect(kontroleMebla(stol, r).every((k) => k.ok)).toBe(true);
    expect(kontroleMebla(krz, r).some((k) => /Nachodzi/.test(k.tekst))).toBe(false);
  });
  it('przed zabudową kuchenną min. 90 cm, lodówka – miejsce na drzwi', () => {
    const r = rzut([{ ...nowyMebel('kZlew', { x: 2, y: 0.74 }, 'z') }, { ...nowyMebel('kLodowka', { x: 3.5, y: 0.765 }, 'l') }]);
    expect(kontroleMebla(r.meble![0], r).find((k) => k.bok === 'przod')!.tekst).toMatch(/^Miejsce przed blatem: \d+ cm \(min\. 90\)$/);
    expect(kontroleMebla(r.meble![1], r).find((k) => k.bok === 'przod')!.tekst).toMatch(/^Miejsce na otwarcie drzwi/);
  });
});
