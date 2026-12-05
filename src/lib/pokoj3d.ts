/** Podgląd 3D jednego pokoju: wysokość sufitu (skosy poddasza), okna i drzwi pokoju, załamania sufitu, wejście, meble w pokoju. */
import type { Mebel, Pokoj, Punkt, Rzut } from '../db/schema';
import { kontroleMebla, MEBLE, pokojMebla } from './meble';
import { okapy, rzutNaOdcinek, TYPY_SCIAN, wysokoscPoddasza } from './rzut';

/** Wysokość sufitu w punkcie (m): parter – płaski; poddasze – skos od ścianki kolankowej do płaskiego sufitu (`wysokosc`). */
export function wysokoscSufitu(rz: Rzut): (q: Punkt) => number {
  const ok = rz.kondygnacja === 'poddasze' ? okapy(rz) : null;
  if (!ok) return () => rz.wysokosc;
  return (q) => Math.min(rz.wysokosc, wysokoscPoddasza(q, rz, ok));
}

export const krawedziePokoju = (p: Pokoj): [Punkt, Punkt][] => p.punkty.map((a, i) => [a, p.punkty[(i + 1) % p.punkty.length]]);

export interface OtworPokoju { krawedz: number; /** środek otworu wzdłuż krawędzi pokoju (m od początku) */ s: number; szer: number; /** dolna krawędź (m) */ d: number; h: number; typ: 'okno' | 'drzwi' }

/** Parapet okna (m) – jak w widoku ściany; okno ≥ 2 m wysokości to okno tarasowe/balkonowe (od podłogi). */
export const PARAPET = 0.9;

/** Okna i drzwi w ścianach pokoju: środek otworu (na osi ściany) leży przy krawędzi pokoju w odległości ≤ pół grubości ściany. */
export function otworyPokoju(pok: Pokoj, rz: Rzut): OtworPokoju[] {
  const kr = krawedziePokoju(pok), w: OtworPokoju[] = [];
  for (const o of rz.otwory) {
    const s = rz.sciany.find((x) => x.id === o.scianaId); if (!s) continue;
    const q = { x: s.a.x + (s.b.x - s.a.x) * o.t, y: s.a.y + (s.b.y - s.a.y) * o.t };
    const pol = TYPY_SCIAN[s.typ].grubosc / 2 + 0.03;
    let best: { i: number; r: ReturnType<typeof rzutNaOdcinek> } | null = null;
    kr.forEach(([a, b], i) => {
      const r = rzutNaOdcinek(q, a, b);
      if (r.odl <= pol && r.t > 0 && r.t < 1 && (!best || r.odl < best.r.odl)) best = { i, r };
    });
    if (!best) continue;
    const { i, r } = best as { i: number; r: ReturnType<typeof rzutNaOdcinek> };
    const [a, b] = kr[i], l = Math.hypot(b.x - a.x, b.y - a.y);
    const d = o.typ === 'okno' && o.wys < 2 ? PARAPET : 0;
    w.push({ krawedz: i, s: r.t * l, szer: o.szer, d, h: o.wys, typ: o.typ });
  }
  return w;
}

/**
 * Załamania sufitu poddasza (linie, gdzie skos przechodzi w płaski sufit), przycięte do pokoju.
 * Kalenica pozioma → linie y = const, pionowa → x = const.
 */
export function zalamaniaSufitu(pok: Pokoj, rz: Rzut): [Punkt, Punkt][] {
  if (rz.kondygnacja !== 'poddasze') return [];
  const ok = okapy(rz); if (!ok) return [];
  const hk = rz.kolankowa ?? 1, tan = Math.tan(((rz.kat ?? 40) * Math.PI) / 180);
  const d0 = (rz.wysokosc - hk) / tan;
  if (!(d0 > 0) || ok.min + d0 >= ok.max - d0) return [];
  const pion = rz.kalenica === 'pionowa';
  const linie: [Punkt, Punkt][] = [];
  for (const v of [ok.min + d0, ok.max - d0]) {
    // przecięcia prostej z krawędziami pokoju
    const xs: number[] = [];
    for (const [a, b] of krawedziePokoju(pok)) {
      const [av, bv, au, bu] = pion ? [a.x, b.x, a.y, b.y] : [a.y, b.y, a.x, b.x];
      if ((av > v) !== (bv > v)) xs.push(au + ((v - av) / (bv - av)) * (bu - au));
    }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) linie.push(pion ? [{ x: v, y: xs[i] }, { x: v, y: xs[i + 1] }] : [{ x: xs[i], y: v }, { x: xs[i + 1], y: v }]);
  }
  return linie;
}

/** Drzwi wejściowe do pokoju (pierwsze drzwi w jego ścianach): punkt na krawędzi i kierunek do środka pokoju. */
export function wejscie(pok: Pokoj, rz: Rzut): { punkt: Punkt; doSrodka: Punkt } | null {
  const d = otworyPokoju(pok, rz).find((o) => o.typ === 'drzwi'); if (!d) return null;
  const [a, b] = krawedziePokoju(pok)[d.krawedz], l = Math.hypot(b.x - a.x, b.y - a.y);
  const punkt = { x: a.x + ((b.x - a.x) * d.s) / l, y: a.y + ((b.y - a.y) * d.s) / l };
  const c = srodek(pok), n = { x: -(b.y - a.y) / l, y: (b.x - a.x) / l };
  const zn = (c.x - punkt.x) * n.x + (c.y - punkt.y) * n.y >= 0 ? 1 : -1;
  return { punkt, doSrodka: { x: n.x * zn, y: n.y * zn } };
}

export const srodek = (p: Pokoj): Punkt => ({ x: p.punkty.reduce((s, q) => s + q.x, 0) / p.punkty.length, y: p.punkty.reduce((s, q) => s + q.y, 0) / p.punkty.length });

/** Trójkąty dzielone na mniejsze (krawędź ≤ `max` m) – sufit poddasza ma załamania, więc płaski trójkąt nie może być za duży. */
export function podzielTrojkaty(tr: [Punkt, Punkt, Punkt][], max: number): [Punkt, Punkt, Punkt][] {
  const w: [Punkt, Punkt, Punkt][] = [];
  const sr = (a: Punkt, b: Punkt): Punkt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const dl = (a: Punkt, b: Punkt) => Math.hypot(a.x - b.x, a.y - b.y);
  const stos = [...tr];
  while (stos.length) {
    const [a, b, c] = stos.pop()!;
    if (Math.max(dl(a, b), dl(b, c), dl(c, a)) <= max) { w.push([a, b, c]); continue; }
    const ab = sr(a, b), bc = sr(b, c), ca = sr(c, a);
    stos.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
  }
  return w;
}

export interface MebelWPokoju { nazwa: string; ile: number; wymiar: string }
const cm = (v: number) => Math.round(v * 100);

/** Meble w pokoju zgrupowane po rodzaju i rozmiarze (wysokie – z wysokością). */
export function mebleWPokoju(pok: Pokoj, rz: Rzut): MebelWPokoju[] {
  const mapa = new Map<string, MebelWPokoju>();
  for (const m of rz.meble ?? []) {
    if (pokojMebla(m, rz)?.id !== pok.id) continue;
    const wymiar = `${cm(m.szer)}×${cm(m.gl)}${m.wys >= 1.2 ? `×${cm(m.wys)}` : ''}`;
    const k = `${m.rodzaj}|${wymiar}`, e = mapa.get(k);
    if (e) e.ile++; else mapa.set(k, { nazwa: MEBLE[m.rodzaj].nazwa, ile: 1, wymiar });
  }
  return [...mapa.values()];
}

/** Meble pokoju, które nie mieszczą się pod skosem (do zaznaczenia na czerwono). */
export function zaWysokie(pok: Pokoj, rz: Rzut): Set<string> {
  const s = new Set<string>();
  for (const m of rz.meble ?? []) if (pokojMebla(m, rz)?.id === pok.id && kontroleMebla(m, rz).some((k) => !k.ok && /skosem/.test(k.tekst))) s.add(m.id);
  return s;
}

const f2 = (v: number) => v.toFixed(2).replace('.', ',');

/** Opis wysokości pokoju do panelu: skos z karty, płaski sufit, wysokie meble pod skosem. */
export function opisWysokosci(pok: Pokoj, rz: Rzut): { ok: boolean; tekst: string }[] {
  if (rz.kondygnacja !== 'poddasze' || !okapy(rz)) return [{ ok: true, tekst: `Pomieszczenie ${f2(rz.wysokosc)} m – bez skosów.` }];
  const h = wysokoscSufitu(rz), hs = pok.punkty.map(h), hMin = Math.min(...hs);
  const w: { ok: boolean; tekst: string }[] = [
    { ok: true, tekst: `Ścianka kolankowa ${f2(rz.kolankowa ?? 1)} m, dach ${rz.kat ?? 40}° – skos z karty projektu.` },
    { ok: true, tekst: hMin < rz.wysokosc - 0.005 ? `Najniżej przy ścianie ${f2(hMin)} m, płaski sufit ${f2(rz.wysokosc)} m.` : `Cały pokój pod płaskim sufitem ${f2(rz.wysokosc)} m.` },
  ];
  for (const m of (rz.meble ?? []).filter((x: Mebel) => pokojMebla(x, rz)?.id === pok.id && x.wys >= 1.2)) {
    const k = kontroleMebla(m, rz).find((x) => /skosem/.test(x.tekst));
    const nazwa = `${MEBLE[m.rodzaj].nazwa} ${cm(m.wys)} cm`;
    w.push(k && !k.ok ? { ok: false, tekst: `${nazwa} – nie mieści się pod skosem: ${k.tekst.replace(/^.*?: /, '').replace(/\.$/, '')}.` } : { ok: true, tekst: `${nazwa} – mieści się.` });
  }
  return w;
}
