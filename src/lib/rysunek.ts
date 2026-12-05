import type { Otwor, Pokoj, Punkt, Sciana } from '../db/schema';
import { dlugoscSciany, poleWielokata, punktWWielokacie, TYPY_SCIAN } from './rzut';

/* Rysunek techniczny rzutu (styl karty projektu): skrzydła drzwi, łańcuchy wymiarów, linie dachu, osie. Czyste funkcje, metry. */

const KOMUNIKACJA = /korytarz|komunikacj|hol|przedpok|wiatro/i;

/** Skrzydło drzwi: zawias, koniec otwartego skrzydła (prostopadle do ściany) i koniec łuku (drugi bok otworu). */
export interface Skrzydlo { zawias: Punkt; skrzydlo: Punkt; luk: Punkt; r: number; strona: 1 | -1 }

/** Strona ściany (1 = lewa normalna, -1 = prawa), na którą otwierają się drzwi: do pokoju, nie na korytarz; drzwi zewnętrzne do środka. */
export function stronaDrzwi(o: Otwor, s: Sciana, pokoje: Pokoj[]): 1 | -1 {
  if (o.kierunek) return o.kierunek;
  const l = dlugoscSciany(s) || 1;
  const ux = (s.b.x - s.a.x) / l, uy = (s.b.y - s.a.y) / l;
  const c = { x: s.a.x + (s.b.x - s.a.x) * o.t, y: s.a.y + (s.b.y - s.a.y) * o.t };
  const d = TYPY_SCIAN[s.typ].grubosc / 2 + 0.3;
  const pokojPo = (k: 1 | -1) => pokoje.find((p) => punktWWielokacie({ x: c.x - uy * d * k, y: c.y + ux * d * k }, p.punkty));
  const p1 = pokojPo(1), p2 = pokojPo(-1);
  if (p1 && !p2) return 1;
  if (p2 && !p1) return -1;
  if (!p1 || !p2) return 1;
  const k1 = KOMUNIKACJA.test(p1.nazwa), k2 = KOMUNIKACJA.test(p2.nazwa);
  if (k1 !== k2) return k1 ? -1 : 1;
  return poleWielokata(p1.punkty) <= poleWielokata(p2.punkty) ? 1 : -1;
}

export function skrzydloDrzwi(o: Otwor, s: Sciana, pokoje: Pokoj[]): Skrzydlo {
  const l = dlugoscSciany(s) || 1;
  const ux = (s.b.x - s.a.x) / l, uy = (s.b.y - s.a.y) / l;
  const strona = stronaDrzwi(o, s, pokoje);
  const g = TYPY_SCIAN[s.typ].grubosc / 2;
  const nx = -uy * strona, ny = ux * strona; // normalna w stronę otwierania
  const c = { x: s.a.x + (s.b.x - s.a.x) * o.t, y: s.a.y + (s.b.y - s.a.y) * o.t };
  const h = o.szer / 2, zw = o.zawias === 1 ? 1 : -1;
  const lico = { x: c.x + nx * g, y: c.y + ny * g };
  const zawias = { x: lico.x + ux * h * zw, y: lico.y + uy * h * zw };
  const luk = { x: lico.x - ux * h * zw, y: lico.y - uy * h * zw };
  const skrzydlo = { x: zawias.x + nx * o.szer, y: zawias.y + ny * o.szer };
  return { zawias, skrzydlo, luk, r: o.szer, strona };
}

/** Obrys zewnętrzny (po licach ścian zewnętrznych; bez nich – wszystkich). */
export function obrysBudynku(sciany: Sciana[]): { x0: number; y0: number; x1: number; y1: number } | null {
  const sc = sciany.some((s) => s.typ === 'zewn') ? sciany.filter((s) => s.typ === 'zewn') : sciany;
  if (!sc.length) return null;
  const g = (s: Sciana) => TYPY_SCIAN[s.typ].grubosc / 2;
  return {
    x0: Math.min(...sc.map((s) => Math.min(s.a.x, s.b.x) - g(s))), x1: Math.max(...sc.map((s) => Math.max(s.a.x, s.b.x) + g(s))),
    y0: Math.min(...sc.map((s) => Math.min(s.a.y, s.b.y) - g(s))), y1: Math.max(...sc.map((s) => Math.max(s.a.y, s.b.y) + g(s))),
  };
}

export type Bok = 'gora' | 'dol' | 'lewo' | 'prawo';
/** Łańcuch wymiarów jednego boku: kolejne współrzędne (x dla góra/dół, y dla lewo/prawo), pierwsza i ostatnia = obrys. */
export interface Lancuch { bok: Bok; punkty: number[] }

/**
 * Łańcuchy wymiarów jak na karcie projektu: na każdym boku narożniki ścian zewnętrznych i krawędzie okien/drzwi
 * w ścianach widocznych z tej strony (lico do 1,5 m od obrysu). Punkty bliżej niż 2 cm są łączone.
 */
export function lancuchyWymiarow(sciany: Sciana[], otwory: Otwor[]): Lancuch[] {
  const o = obrysBudynku(sciany);
  if (!o) return [];
  const zewn = sciany.filter((s) => s.typ === 'zewn');
  const wynik: Lancuch[] = [];
  for (const bok of ['gora', 'dol', 'lewo', 'prawo'] as Bok[]) {
    const poziomy = bok === 'gora' || bok === 'dol';
    const pts: number[] = poziomy ? [o.x0, o.x1] : [o.y0, o.y1];
    for (const s of zewn) {
      const g = TYPY_SCIAN[s.typ].grubosc / 2;
      const rownolegla = poziomy ? Math.abs(s.a.y - s.b.y) < 0.01 : Math.abs(s.a.x - s.b.x) < 0.01;
      if (!rownolegla) continue;
      const lico = bok === 'gora' ? s.a.y - g : bok === 'dol' ? s.a.y + g : bok === 'lewo' ? s.a.x - g : s.a.x + g;
      const brzeg = bok === 'gora' ? o.y0 : bok === 'dol' ? o.y1 : bok === 'lewo' ? o.x0 : o.x1;
      if (Math.abs(lico - brzeg) > 1.5) continue;
      const a = poziomy ? s.a.x : s.a.y, b = poziomy ? s.b.x : s.b.y;
      pts.push(Math.min(a, b) - g, Math.max(a, b) + g);
      for (const ot of otwory) {
        if (ot.scianaId !== s.id) continue;
        const c = a + (b - a) * ot.t;
        pts.push(c - ot.szer / 2, c + ot.szer / 2);
      }
    }
    const lo = poziomy ? o.x0 : o.y0, hi = poziomy ? o.x1 : o.y1;
    const posort = pts.filter((v) => v >= lo - 1e-6 && v <= hi + 1e-6).sort((x, y) => x - y);
    const unik: number[] = [];
    for (const v of posort) if (!unik.length || v - unik.at(-1)! > 0.02) unik.push(v);
    if (unik.length && Math.abs(unik.at(-1)! - hi) > 1e-6) unik[unik.length - 1] = hi; // ostatni zawsze na obrysie
    wynik.push({ bok, punkty: unik });
  }
  return wynik;
}

/** Odcinek linii pomocniczej (dach, oś). */
export interface Odcinek { a: Punkt; b: Punkt }

/**
 * Linie dachu w rzucie (przerywane): okap (obrys + wysięg), kalenica, a przy dachu kopertowym/wielospadowym narożniki
 * do końców kalenicy. Dwuspadowy: okap + kalenica wzdłuż `kalenica`.
 */
export function linieDachu(o: { x0: number; y0: number; x1: number; y1: number }, dach: string, kalenica: 'pozioma' | 'pionowa' = 'pozioma', wysieg = 0.6): Odcinek[] {
  const X0 = o.x0 - wysieg, X1 = o.x1 + wysieg, Y0 = o.y0 - wysieg, Y1 = o.y1 + wysieg;
  const P = (x: number, y: number) => ({ x, y });
  const okap: Odcinek[] = [{ a: P(X0, Y0), b: P(X1, Y0) }, { a: P(X1, Y0), b: P(X1, Y1) }, { a: P(X1, Y1), b: P(X0, Y1) }, { a: P(X0, Y1), b: P(X0, Y0) }];
  const w = X1 - X0, h = Y1 - Y0;
  const kopertowy = /kopert|cztero|wielo|namiot/i.test(dach);
  if (!kopertowy) {
    const kal = kalenica === 'pozioma' ? { a: P(X0, (Y0 + Y1) / 2), b: P(X1, (Y0 + Y1) / 2) } : { a: P((X0 + X1) / 2, Y0), b: P((X0 + X1) / 2, Y1) };
    return [...okap, kal];
  }
  // Kopertowy: połacie pod tym samym kątem → kalenica krótsza o połowę krótszego boku z każdej strony.
  const m = Math.min(w, h) / 2;
  const poz = w >= h;
  const k1 = poz ? P(X0 + m, Y0 + m) : P(X0 + m, Y0 + m), k2 = poz ? P(X1 - m, Y0 + m) : P(X0 + m, Y1 - m);
  const linie: Odcinek[] = [...okap, { a: k1, b: k2 }];
  if (poz) linie.push({ a: P(X0, Y0), b: k1 }, { a: P(X0, Y1), b: k1 }, { a: P(X1, Y0), b: k2 }, { a: P(X1, Y1), b: k2 });
  else linie.push({ a: P(X0, Y0), b: k1 }, { a: P(X1, Y0), b: k1 }, { a: P(X0, Y1), b: k2 }, { a: P(X1, Y1), b: k2 });
  return linie;
}

/** Osie konstrukcyjne: osie ścian zewnętrznych (unikalne x pionowych i y poziomych), wysunięte 0,8 m poza obrys. */
export function osieKonstrukcyjne(sciany: Sciana[], wysuniecie = 0.8): Odcinek[] {
  const o = obrysBudynku(sciany);
  if (!o) return [];
  const zewn = sciany.filter((s) => s.typ === 'zewn');
  const xs: number[] = [], ys: number[] = [];
  const dodaj = (t: number[], v: number) => { if (!t.some((q) => Math.abs(q - v) < 0.05)) t.push(v); };
  for (const s of zewn) {
    if (Math.abs(s.a.x - s.b.x) < 0.01) dodaj(xs, s.a.x);
    else if (Math.abs(s.a.y - s.b.y) < 0.01) dodaj(ys, s.a.y);
  }
  return [
    ...xs.sort((a, b) => a - b).map((x) => ({ a: { x, y: o.y0 - wysuniecie }, b: { x, y: o.y1 + wysuniecie } })),
    ...ys.sort((a, b) => a - b).map((y) => ({ a: { x: o.x0 - wysuniecie, y }, b: { x: o.x1 + wysuniecie, y } })),
  ];
}

/** Numery pomieszczeń jak na karcie: kondygnacja.kolejny (parter 1.x, poddasze 2.x), od lewej-góry wierszami. */
export function numeryPomieszczen(pokoje: Pokoj[], kondygnacja: 'parter' | 'poddasze'): Map<string, string> {
  const n = kondygnacja === 'parter' ? 1 : 2;
  const sr = pokoje.map((p) => {
    const xs = p.punkty.map((q) => q.x), ys = p.punkty.map((q) => q.y);
    return { id: p.id, x: Math.min(...xs), y: Math.min(...ys) };
  });
  sr.sort((a, b) => (Math.abs(a.y - b.y) > 1 ? a.y - b.y : a.x - b.x));
  return new Map(sr.map((p, i) => [p.id, `${n}.${i + 1}`]));
}

/** Punkt na napis pokoju: najdalej od krawędzi (dla pokoi w kształcie L środek ciężkości bywa przy ścianie albo poza pokojem). */
/** Prostokąt osiowy (metry). */
export interface Pudelko { x0: number; y0: number; x1: number; y1: number }
export const pudelkoPunktow = (pts: Punkt[]): Pudelko => ({ x0: Math.min(...pts.map((q) => q.x)), y0: Math.min(...pts.map((q) => q.y)), x1: Math.max(...pts.map((q) => q.x)), y1: Math.max(...pts.map((q) => q.y)) });
const wspolne = (a: Pudelko, b: Pudelko) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));

/**
 * Miejsce na napis pokoju. Bez opcji: punkt najdalej od ścian (pokoje w kształcie L).
 * Z opcjami: napis (prostokąt `napis` wokół punktu, w metrach) mieści się w pokoju i nie nachodzi
 * na `przeszkody` (schody, skrzydła i łuki drzwi); gdy się nie da – najmniejsze nachodzenie.
 */
export function punktEtykiety(p: Punkt[], opcje?: { przeszkody: Pudelko[]; napis: { lewo: number; prawo: number; gora: number; dol: number } }): Punkt {
  const xs = p.map((q) => q.x), ys = p.map((q) => q.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const odl = (q: Punkt) => Math.min(...p.map((a, i) => { const b = p[(i + 1) % p.length]; const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy; const t = l2 ? Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / l2)) : 0; return Math.hypot(q.x - a.x - t * dx, q.y - a.y - t * dy); }));
  const N = 24;
  const kandydaci: Punkt[] = [{ x: (x0 + x1) / 2, y: (y0 + y1) / 2 }];
  for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) kandydaci.push({ x: x0 + ((x1 - x0) * i) / N, y: y0 + ((y1 - y0) * j) / N });
  const wPokoju = kandydaci.filter((q) => punktWWielokacie(q, p));
  if (!wPokoju.length) return kandydaci[0];
  if (!opcje) {
    let best = wPokoju[0], bd = odl(best);
    for (const q of wPokoju) { const d = odl(q); if (d > bd + 1e-9) { bd = d; best = q; } }
    return best;
  }
  const { napis: n, przeszkody } = opcje;
  // Ocena (po kolei): ile narożników napisu wypada poza pokój albo na ścianę (pokoje są w osiach ścian – 8 cm zapasu),
  // potem nachodzenie na przeszkody, na końcu odległość od ścian (dalej = lepiej).
  let best = wPokoju[0], bPoza = Infinity, bKara = Infinity, bd = -1;
  for (const q of wPokoju) {
    const r: Pudelko = { x0: q.x - n.lewo, x1: q.x + n.prawo, y0: q.y - n.gora, y1: q.y + n.dol };
    const naroza = [{ x: r.x0, y: r.y0 }, { x: r.x1, y: r.y0 }, { x: r.x0, y: r.y1 }, { x: r.x1, y: r.y1 }, { x: q.x, y: r.y0 }, { x: q.x, y: r.y1 }, { x: r.x0, y: q.y }, { x: r.x1, y: q.y }];
    const poza = naroza.filter((c) => !punktWWielokacie(c, p) || odl(c) < 0.08).length;
    const kara = Math.round(przeszkody.reduce((s, b) => s + wspolne(r, b), 0) * 1e4);
    const d = odl(q);
    if (poza < bPoza || (poza === bPoza && (kara < bKara || (kara === bKara && d > bd + 1e-9)))) { bPoza = poza; bKara = kara; bd = d; best = q; }
  }
  // Napis nie mieści się w pokoju w żadnym miejscu – zostaje tam, gdzie najdalej od ścian.
  if (bPoza > 0) return punktEtykiety(p);
  return best;
}

/**
 * Ściana zewnętrzna jak na karcie: mur 24 cm od środka budynku i ocieplenie 20 cm od zewnątrz.
 * Wielokąty przedłużone o pół grubości na końcach (jak obrys ściany), żeby narożniki domykały się w „L”.
 */
export function warstwyScianyZewn(s: Sciana, srodek: Punkt, eps = 0.2, pokoje: Pokoj[] = []): { mur: Punkt[]; eps: Punkt[] } {
  const t = TYPY_SCIAN[s.typ].grubosc / 2;
  const l = dlugoscSciany(s) || 1;
  const ux = (s.b.x - s.a.x) / l, uy = (s.b.y - s.a.y) / l;
  let nx = -uy, ny = ux; // normalna
  const mx = (s.a.x + s.b.x) / 2, my = (s.a.y + s.b.y) / 2;
  // Strona wewnętrzna: tam, gdzie jest pokój (ściana we wcięciu obrysu); bez pokoi – w stronę środka budynku.
  const d = t + 0.3, wPokoju = (k: number) => pokoje.some((p) => punktWWielokacie({ x: mx + nx * d * k, y: my + ny * d * k }, p.punkty));
  const plus = wPokoju(1), minus = wPokoju(-1);
  const doSrodka = plus !== minus ? plus : nx * (srodek.x - mx) + ny * (srodek.y - my) > 0;
  if (doSrodka) { nx = -nx; ny = -ny; } // n → na zewnątrz
  const a = { x: s.a.x - ux * t, y: s.a.y - uy * t }, b = { x: s.b.x + ux * t, y: s.b.y + uy * t };
  const pas = (o1: number, o2: number): Punkt[] => [
    { x: a.x + nx * o1, y: a.y + ny * o1 }, { x: b.x + nx * o1, y: b.y + ny * o1 },
    { x: b.x + nx * o2, y: b.y + ny * o2 }, { x: a.x + nx * o2, y: a.y + ny * o2 },
  ];
  const e = Math.min(eps, 2 * t);
  return { mur: pas(-t, t - e), eps: pas(t - e, t) };
}
