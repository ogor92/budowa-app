import { describe, expect, it } from 'vitest';
import { dopasujNazwy, nazwaStrefy, nazwyZNapisow, obrysObszaru, podkladPoRozpoznaniu, rozpoznajRzut, type ObrazSzary } from './rozpoznajRzut';
import { dlugoscSciany, poleWielokata, punktWWielokacie } from './rzut';

/* Sztuczny rzut 9 × 12 m (50 px/m, 1 m marginesu), rysowany jak na karcie projektu:
   czarne ściany, okna jako cienkie kreski w przerwie, drzwi z łukiem, linie wymiarowe i meble. */
const PX = 50, OFF = 1;
function rysunek(szare = false, bezLukuDzialowej = false): ObrazSzary {
  const w = 11 * PX, h = 14 * PX, lum = new Uint8Array(w * h).fill(250);
  const kropka = (x: number, y: number, v = 20) => { const i = Math.round((x + OFF) * PX), j = Math.round((y + OFF) * PX); if (i >= 0 && j >= 0 && i < w && j < h) lum[j * w + i] = v; };
  const prost = (x0: number, y0: number, x1: number, y1: number, v = 20) => {
    for (let j = Math.round((y0 + OFF) * PX); j < Math.round((y1 + OFF) * PX); j++) for (let i = Math.round((x0 + OFF) * PX); i < Math.round((x1 + OFF) * PX); i++) lum[j * w + i] = v;
  };
  const wyczysc = (x0: number, y0: number, x1: number, y1: number) => prost(x0, y0, x1, y1, 250);
  const kreskaX = (x0: number, x1: number, y: number) => { for (let x = x0; x <= x1; x += 0.5 / PX) kropka(x, y); };
  const kreskaY = (y0: number, y1: number, x: number) => { for (let y = y0; y <= y1; y += 0.5 / PX) kropka(x, y); };
  const luk = (cx: number, cy: number, r: number, f0: number) => { for (let f = 0; f <= Math.PI / 2; f += 0.005) kropka(cx + r * Math.cos(f0 + f), cy + r * Math.sin(f0 + f)); };

  // Ściany zewnętrzne 44 cm (wariant „szare”: mur szary 24 cm + ocieplenie jasnoszare 20 cm).
  const SC = szare ? 160 : 20, OC = szare ? 215 : 20;
  prost(0, 0, 9, 0.44, OC); prost(0, 11.56, 9, 12, OC); prost(0, 0, 0.44, 12, OC); prost(8.56, 0, 9, 12, OC);
  prost(0.2, 0.2, 8.8, 0.44, SC); prost(0.2, 11.56, 8.8, 11.8, SC); prost(0.2, 0.2, 0.44, 11.8, SC); prost(8.56, 0.2, 8.8, 11.8, SC);
  // Nośna 24 cm w osi x = 4,5; działowe 12 cm: y = 6 (lewa strona), y = 8 (prawa strona).
  prost(4.38, 0.44, 4.62, 11.56, SC); prost(0.44, 5.94, 4.38, 6.06, SC); prost(4.62, 7.94, 8.56, 8.06, SC);
  // Okno w ścianie górnej (1,50–2,70) i prawej (y 3,00–4,50): przerwa + 3 cienkie kreski.
  wyczysc(1.5, 0, 2.7, 0.44); for (const y of [0.02, 0.22, 0.42]) kreskaX(1.5, 2.7, y);
  wyczysc(8.56, 3, 9, 4.5); for (const x of [8.58, 8.78, 8.98]) kreskaY(3, 4.5, x);
  // Drzwi wejściowe w ścianie dolnej (6,00–7,00) z łukiem do środka.
  wyczysc(6, 11.56, 7, 12); luk(6, 11.56, 1, -Math.PI / 2);
  // Drzwi wewnętrzne: w działowej y = 6 (2,00–2,90) i w nośnej x = 4,5 (y 9,00–9,90).
  wyczysc(2, 5.94, 2.9, 6.06); if (!bezLukuDzialowej) luk(2, 6.06, 0.9, 0);
  // Wariant: działowa kończy się 90 cm przed nośną, bez skrzydła i łuku (dawniej dawało fałszywe drzwi).
  if (bezLukuDzialowej) { prost(2, 5.94, 2.9, 6.06, SC); wyczysc(3.48, 5.94, 4.38, 6.06); }
  wyczysc(4.38, 9, 4.62, 9.9); luk(4.62, 9, 0.9, 0);
  // Linie wymiarowe na zewnątrz, napisy i meble (cienkie kontury) w środku.
  kreskaX(0, 9, -0.5); kreskaY(0, 12, -0.5); for (const x of [0, 4.5, 9]) kreskaY(-0.6, -0.4, x);
  for (const [x, y] of [[1, 2], [6, 3], [2, 9], [6, 10]]) { kreskaX(x, x + 1.6, y); kreskaX(x, x + 1.6, y + 0.9); kreskaY(y, y + 0.9, x); kreskaY(y, y + 0.9, x + 1.6); }
  for (let k = 0; k < 30; k++) prost(1 + (k % 6) * 0.1, 4 + Math.floor(k / 6) * 0.1, 1.04 + (k % 6) * 0.1, 4.04 + Math.floor(k / 6) * 0.1);
  return { w, h, lum };
}

const karta: [string, number][] = [['Salon', 29.55], ['Pokój', 21.67], ['Gabinet', 21.67], ['Kuchnia', 13.79], ['Spiżarnia', 2.4]];
describe.each([['czarne ściany', false], ['szare ściany z ociepleniem', true]])('rozpoznawanie rzutu: %s', (_, szare) => {
  const wynik = rozpoznajRzut(rysunek(szare), { wymiary: [12, 9], pokojeKarta: karta });

  it('obrys i skala: 9 × 12 m ; jedyne ostrzeżenie – brak spiżarni z karty (nie ma jej na rysunku)', () => {
    expect(wynik.szerM).toBe(9);
    expect(wynik.wysM).toBe(12);
    expect(wynik.ostrzezenia).toEqual([expect.stringMatching(/^Nie znalazłem: Spiżarnia –/)]);
    expect(wynik.obrys.x0).toBeCloseTo(OFF * PX, -1);
    expect(wynik.obrys.x1 - wynik.obrys.x0).toBeCloseTo(9 * PX, -1);
  });

  it('ściany zewnętrzne: 4 w osi 22 cm od lica, długości 8,56 m i 11,56 m', () => {
    const zewn = wynik.sciany.filter((s) => s.typ === 'zewn');
    expect(zewn).toHaveLength(4);
    const dl = zewn.map(dlugoscSciany).sort((a, b) => a - b);
    expect(dl[0]).toBeCloseTo(8.56, 1); expect(dl[1]).toBeCloseTo(8.56, 1);
    expect(dl[2]).toBeCloseTo(11.56, 1); expect(dl[3]).toBeCloseTo(11.56, 1);
    const osie = zewn.map((s) => (s.a.y === s.b.y ? s.a.y : s.a.x)).sort((a, b) => a - b);
    expect(osie).toEqual([0.22, 0.22, 8.78, 11.78]);
  });

  it('ściany wewnętrzne: nośna x = 4,5 i dwie działowe, dociągnięte do osi', () => {
    const nosne = wynik.sciany.filter((s) => s.typ === 'nosna');
    expect(nosne).toHaveLength(1);
    expect(nosne[0].a.x).toBeCloseTo(4.5, 1);
    expect(Math.min(nosne[0].a.y, nosne[0].b.y)).toBeCloseTo(0.22, 1);
    expect(Math.max(nosne[0].a.y, nosne[0].b.y)).toBeCloseTo(11.78, 1);
    const dz = wynik.sciany.filter((s) => s.typ === 'dzialowa').sort((a, b) => a.a.y - b.a.y);
    expect(dz).toHaveLength(2);
    expect(dz[0].a.y).toBeCloseTo(6, 1); expect(dlugoscSciany(dz[0])).toBeCloseTo(4.28, 1);
    expect(dz[1].a.y).toBeCloseTo(8, 1); expect(dlugoscSciany(dz[1])).toBeCloseTo(4.28, 1);
    expect(wynik.sciany).toHaveLength(7);
  });

  it('otwory: 2 okna i 3 drzwi z szerokościami', () => {
    const okna = wynik.otwory.filter((o) => o.typ === 'okno').map((o) => o.szer).sort();
    const drzwi = wynik.otwory.filter((o) => o.typ === 'drzwi').map((o) => o.szer).sort();
    expect(okna).toHaveLength(2);
    expect(okna[0]).toBeCloseTo(1.2, 1); expect(okna[1]).toBeCloseTo(1.5, 1);
    expect(drzwi).toHaveLength(3);
    expect(drzwi[0]).toBeCloseTo(0.9, 1); expect(drzwi[2]).toBeCloseTo(1.0, 1);
    // Drzwi wejściowe leżą na ścianie zewnętrznej, w środku przerwy x = 6,5.
    const wej = wynik.otwory.find((o) => o.typ === 'drzwi' && wynik.sciany.find((s) => s.id === o.scianaId)?.typ === 'zewn')!;
    const s = wynik.sciany.find((x) => x.id === wej.scianaId)!;
    expect(s.a.x + (s.b.x - s.a.x) * wej.t).toBeCloseTo(6.5, 1);
  });

  it('pokoje: 4 pomieszczenia z polami jak na rysunku i nazwami z karty', () => {
    expect(wynik.pokoje).toHaveLength(4);
    const p = wynik.pokoje.map((x) => ({ n: x.nazwa, a: poleWielokata(x.punkty) })).sort((a, b) => b.a - a.a);
    expect(p[0].a).toBeCloseTo(29.55, 0); expect(p[0].n).toBe('Salon');
    expect(p[1].a).toBeCloseTo(21.67, 0); expect(p[2].a).toBeCloseTo(21.67, 0);
    expect([p[1].n, p[2].n].sort()).toEqual(['Gabinet', 'Pokój']);
    expect(p[3].a).toBeCloseTo(13.79, 0); expect(p[3].n).toBe('Kuchnia');
  });

});

describe('rozpoznawanie rzutu: brzegi', () => {
  it('wymiary poza 3–40 m (np. 900 zamiast 9) – ostrzeżenie bez liczenia', () => {
    const r = rozpoznajRzut(rysunek(), { wymiary: [900, 1200] });
    expect(r.sciany).toEqual([]);
    expect(r.ostrzezenia[0]).toMatch(/w metrach/);
  });
  it('obcy napis (np. PARTER) nie wyłącza nazw po powierzchni', () => {
    const r = rozpoznajRzut(rysunek(), { wymiary: [9, 12], pokojeKarta: karta, napisy: [{ t: 'PARTER', x: 10, y: 10 }, { t: 'Kuchnia', x: (6.5 + OFF) * PX, y: (10 + OFF) * PX }] });
    const n = r.pokoje.map((p) => p.nazwa).sort();
    expect(n).toEqual(['Gabinet', 'Kuchnia', 'Pokój', 'Salon'].sort());
  });
  it('puste zaznaczenie daje ostrzeżenie zamiast błędu', () => {
    const r = rozpoznajRzut({ w: 100, h: 100, lum: new Uint8Array(10000).fill(255) }, { wymiary: [9, 12] });
    expect(r.sciany).toEqual([]);
    expect(r.ostrzezenia[0]).toMatch(/Nie znalazłem/);
  });
});

describe('pomocnicze', () => {
  it('obrys obszaru w kształcie L', () => {
    // 3 × 2 komórki z wyciętym prawym górnym narożnikiem.
    const lab = new Int32Array([1, 1, 0, 1, 1, 1]);
    const o = obrysObszaru(lab, 3, 2, 1);
    expect(o).toHaveLength(6);
    expect(poleWielokata(o)).toBe(5);
  });
  it('nazwy z napisów PDF: słowa w pokoju, w kolejności czytania, bez liczb i dubli', () => {
    const pokoje = [[{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }, { x: 0, y: 4 }], [{ x: 4, y: 0 }, { x: 8, y: 0 }, { x: 8, y: 4 }, { x: 4, y: 4 }], [{ x: 0, y: 4 }, { x: 8, y: 4 }, { x: 8, y: 6 }, { x: 0, y: 6 }]];
    const napisy = [{ t: 'Jadalnia', x: 2.5, y: 1 }, { t: 'Salon', x: 1, y: 1 }, { t: '30,85', x: 1, y: 1.3 }, { t: 'KUCHNIA,', x: 6, y: 2 }, { t: 'Kuchnia', x: 6, y: 3 }, { t: 'archon', x: 2, y: 5 }];
    expect(nazwyZNapisow(pokoje, napisy)).toEqual(['Salon + Jadalnia', 'Kuchnia', null]);
  });
  it('nazwy po powierzchni: najbliższe pary, bez dubli, poza 25% brak nazwy', () => {
    expect(dopasujNazwy([13, 30, 5], [['Salon', 30.85], ['Kuchnia', 13.38], ['Garaż', 20]])).toEqual(['Kuchnia', 'Salon', null]);
    // pokój z jednymi drzwiami to nie korytarz
    expect(dopasujNazwy([3.8], [['Korytarz', 3.11]], [true])).toEqual([null]);
    expect(dopasujNazwy([3.8], [['Korytarz', 3.11]], [false])).toEqual(['Korytarz']);
  });
});

describe('podkład po rozpoznaniu', () => {
  it('narożnik obrysu trafia w (0; 0), skala z wymiarów', () => {
    // Wycinek od (100; 200) px, zmniejszony 2×; obrys w wycinku 10–460 px × 5–605 px = 9 × 12 m.
    const p = podkladPoRozpoznaniu({ mNaPx: 1, x: 3, y: 4 }, { x: 100, y: 200 }, 0.5, { obrys: { x0: 10, y0: 5, x1: 460, y1: 605 }, szerM: 9, wysM: 12 });
    expect(p.mNaPx).toBeCloseTo(0.01, 9);
    expect(p.x + (100 + 10 / 0.5) * p.mNaPx).toBeCloseTo(0, 9);
    expect(p.y + (200 + 5 / 0.5) * p.mNaPx).toBeCloseTo(0, 9);
  });
});

describe('nazwa otwartej strefy', () => {
  const karta: [string, number][] = [['Wiatrołap', 5.29], ['Korytarz', 3.11], ['Kuchnia', 13.38], ['Salon + jadalnia', 30.85], ['Korytarz', 1.0], ['Pokój', 11.68]];
  it('suma salonu, kuchni i obu korytarzy (48,34 m²) – od największej, bez powtórzeń', () => {
    expect(nazwaStrefy(48.0, karta)).toEqual({ nazwa: 'Salon + jadalnia + kuchnia + korytarz', uzyte: [1, 2, 3, 4] });
  });
  it('rzut Archon: strefa rozpoznana z kawałkiem spiżarni (51,05 m²) – nadal salon, kuchnia, korytarze', () => {
    expect(nazwaStrefy(51.05, [...karta, ['Spiżarnia', 2.33]])?.nazwa).toBe('Salon + jadalnia + kuchnia + korytarz');
  });
  it('nic nie pasuje w 15% → null', () => {
    expect(nazwaStrefy(80, karta)).toBeNull();
  });
});

describe('wnęka wejścia w obrysie', () => {
  // 9 × 12 m, prawy dolny róg wcięty (x 5–9, y 10,5–12): ściany wnęki zewnętrzne 44 cm, drzwi w ścianie wnęki.
  const w = 11 * PX, h = 14 * PX, lum = new Uint8Array(w * h).fill(250);
  const prost = (x0: number, y0: number, x1: number, y1: number, v = 20) => {
    for (let j = Math.round((y0 + OFF) * PX); j < Math.round((y1 + OFF) * PX); j++) for (let i = Math.round((x0 + OFF) * PX); i < Math.round((x1 + OFF) * PX); i++) lum[j * w + i] = v;
  };
  const kropka = (x: number, y: number) => { lum[Math.round((y + OFF) * PX) * w + Math.round((x + OFF) * PX)] = 20; };
  prost(0, 0, 9, 0.44); prost(0, 0, 0.44, 12); prost(0, 11.56, 5.44, 12); // góra, lewa, dół do wnęki
  prost(5, 10.5, 5.44, 12); prost(5, 10.5, 9, 10.94); prost(8.56, 0, 9, 10.94); // boki wnęki, prawa
  prost(0.44, 5.94, 8.56, 6.06); // działowa
  prost(6.5, 10.5, 7.5, 10.94, 250); // drzwi wejściowe 1 m, łuk do środka
  for (let f = 0; f <= Math.PI / 2; f += 0.005) kropka(6.5 + Math.cos(-f), 10.5 + Math.sin(-f));
  const r = rozpoznajRzut({ w, h, lum }, { wymiary: [9, 12] });
  it('ściany wnęki są zewnętrzne, drzwi wejściowe rozpoznane, wnęka nie jest pokojem', () => {
    const wneka = r.sciany.find((s) => s.a.y === s.b.y && Math.abs(s.a.y - 10.72) < 0.05)!;
    expect(wneka.typ).toBe('zewn');
    expect(Math.min(wneka.a.x, wneka.b.x)).toBeCloseTo(5.22, 1);
    expect(Math.max(wneka.a.x, wneka.b.x)).toBeCloseTo(8.78, 1);
    expect(r.sciany.find((s) => s.a.x === s.b.x && Math.abs(s.a.x - 5.22) < 0.05)?.typ).toBe('zewn');
    expect(r.otwory.filter((o) => o.scianaId === wneka.id).map((o) => o.typ)).toEqual(['drzwi']);
    expect(r.pokoje.every((p) => !punktWWielokacie({ x: 7, y: 11.5 }, p.punkty))).toBe(true);
    expect(r.pokoje).toHaveLength(2);
  });
});

describe('przerwa bez łuku drzwi', () => {
  it('wolny koniec działowej 90 cm przed ścianą, bez łuku – ściana domknięta, bez fałszywych drzwi', () => {
    const w = rozpoznajRzut(rysunek(false, true), { wymiary: [12, 9], pokojeKarta: karta });
    const dz = w.sciany.find((s) => s.typ === 'dzialowa' && Math.abs(s.a.y - 6) < 0.1)!;
    expect(dz).toBeTruthy();
    expect(w.otwory.filter((o) => o.scianaId === dz.id)).toEqual([]);
    expect(w.otwory.filter((o) => o.typ === 'drzwi')).toHaveLength(2);
  });
});
