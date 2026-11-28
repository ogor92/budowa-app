import type { Otwor, Pokoj, Punkt, Rzut, Sciana, TypSciany } from '../db/schema';

/* ───────────── Typy ścian ───────────── */

export const TYPY_SCIAN: Record<TypSciany, { nazwa: string; grubosc: number }> = {
  zewn: { nazwa: 'Zewnętrzna 44 cm (24 + EPS 20)', grubosc: 0.44 },
  nosna: { nazwa: 'Nośna wewnętrzna 24 cm', grubosc: 0.24 },
  dzialowa: { nazwa: 'Działowa 12 cm', grubosc: 0.12 },
};

/* ───────────── Geometria ───────────── */

export const dlugosc = (a: Punkt, b: Punkt) => Math.hypot(b.x - a.x, b.y - a.y);
export const dlugoscSciany = (s: Sciana) => dlugosc(s.a, s.b);
export const zaokr = (v: number, m = 2) => Math.round(v * 10 ** m) / 10 ** m;

/** Pole wielokąta (wzór Gaussa), m². */
export function poleWielokata(p: Punkt[]): number {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    s += a.x * b.y - b.x * a.y;
  }
  return Math.abs(s) / 2;
}

export function srodekWielokata(p: Punkt[]): Punkt {
  const A = p.reduce((s, _, i) => { const a = p[i], b = p[(i + 1) % p.length]; return s + (a.x * b.y - b.x * a.y); }, 0) / 2;
  if (Math.abs(A) < 1e-9) return { x: p.reduce((s, q) => s + q.x, 0) / p.length, y: p.reduce((s, q) => s + q.y, 0) / p.length };
  let cx = 0, cy = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], f = a.x * b.y - b.x * a.y;
    cx += (a.x + b.x) * f; cy += (a.y + b.y) * f;
  }
  return { x: cx / (6 * A), y: cy / (6 * A) };
}

export function punktWWielokacie(q: Punkt, p: Punkt[]): boolean {
  let w = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if ((p[i].y > q.y) !== (p[j].y > q.y) && q.x < ((p[j].x - p[i].x) * (q.y - p[i].y)) / (p[j].y - p[i].y) + p[i].x) w = !w;
  }
  return w;
}

/** Rzut punktu na odcinek: parametr t (0–1) i odległość. */
export function rzutNaOdcinek(q: Punkt, a: Punkt, b: Punkt): { t: number; odl: number; punkt: Punkt } {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / l2));
  const punkt = { x: a.x + t * dx, y: a.y + t * dy };
  return { t, odl: dlugosc(q, punkt), punkt };
}

/** Przyciąganie: do siatki, do kąta 0/90° względem poprzedniego punktu, do istniejących końców ścian. */
export function przyciagnij(q: Punkt, opcje: { poprzedni?: Punkt; orto: boolean; siatka: number; konce: Punkt[]; prog: number }): Punkt {
  for (const k of opcje.konce) if (dlugosc(q, k) <= opcje.prog) return { ...k };
  let p = { ...q };
  if (opcje.poprzedni && opcje.orto) {
    const dx = Math.abs(p.x - opcje.poprzedni.x), dy = Math.abs(p.y - opcje.poprzedni.y);
    if (dx >= dy) p.y = opcje.poprzedni.y; else p.x = opcje.poprzedni.x;
  }
  const g = opcje.siatka;
  if (g > 0) {
    if (!(opcje.poprzedni && opcje.orto && p.y === opcje.poprzedni.y)) p.y = Math.round(p.y / g) * g;
    if (!(opcje.poprzedni && opcje.orto && p.x === opcje.poprzedni.x)) p.x = Math.round(p.x / g) * g;
  }
  p = { x: zaokr(p.x, 3), y: zaokr(p.y, 3) };
  return p;
}

/** Punkt w odległości `l` od `a` w kierunku `ku`. */
export function wKierunku(a: Punkt, ku: Punkt, l: number): Punkt {
  const d = dlugosc(a, ku);
  if (d === 0) return { x: a.x + l, y: a.y };
  return { x: zaokr(a.x + ((ku.x - a.x) / d) * l, 3), y: zaokr(a.y + ((ku.y - a.y) / d) * l, 3) };
}

/** Narożniki prostokąta ściany (oś ± grubość/2, przedłużona na końcach o grubość/2, żeby narożniki się domykały). */
export function obrysSciany(s: Sciana): Punkt[] {
  const t = TYPY_SCIAN[s.typ].grubosc / 2;
  const l = dlugoscSciany(s) || 1;
  const ux = (s.b.x - s.a.x) / l, uy = (s.b.y - s.a.y) / l;
  const nx = -uy * t, ny = ux * t;
  const a = { x: s.a.x - ux * t, y: s.a.y - uy * t }, b = { x: s.b.x + ux * t, y: s.b.y + uy * t };
  return [{ x: a.x + nx, y: a.y + ny }, { x: b.x + nx, y: b.y + ny }, { x: b.x - nx, y: b.y - ny }, { x: a.x - nx, y: a.y - ny }];
}

/** Narożniki otworu (wycięcie w ścianie). */
export function obrysOtworu(o: Otwor, s: Sciana): Punkt[] {
  const l = dlugoscSciany(s) || 1;
  const ux = (s.b.x - s.a.x) / l, uy = (s.b.y - s.a.y) / l;
  const t = TYPY_SCIAN[s.typ].grubosc / 2 + 0.001;
  const c = { x: s.a.x + (s.b.x - s.a.x) * o.t, y: s.a.y + (s.b.y - s.a.y) * o.t };
  const h = o.szer / 2;
  const a = { x: c.x - ux * h, y: c.y - uy * h }, b = { x: c.x + ux * h, y: c.y + uy * h };
  return [{ x: a.x - uy * t, y: a.y + ux * t }, { x: b.x - uy * t, y: b.y + ux * t }, { x: b.x + uy * t, y: b.y - ux * t }, { x: a.x + uy * t, y: a.y - ux * t }];
}

/** Otwór mieści się w ścianie (z zapasem 5 cm od końców). */
export function poprawPolozenie(t: number, szer: number, l: number): number {
  if (l <= szer + 0.1) return 0.5;
  const min = (szer / 2 + 0.05) / l;
  return Math.min(1 - min, Math.max(min, t));
}

/* ───────────── Powierzchnia użytkowa na poddaszu ───────────── */

/** Wysokość w punkcie poddasza: ścianka kolankowa + tan(kąt) × odległość od bliższej ściany okapowej. */
export function wysokoscPoddasza(q: Punkt, r: Pick<Rzut, 'kolankowa' | 'kat' | 'kalenica'>, okapy: { min: number; max: number }): number {
  const hk = r.kolankowa ?? 1, tan = Math.tan(((r.kat ?? 40) * Math.PI) / 180);
  const v = r.kalenica === 'pionowa' ? q.x : q.y;
  const d = Math.max(0, Math.min(v - okapy.min, okapy.max - v));
  return hk + tan * d;
}

/** Linie okapów = wewnętrzne lica ścian zewnętrznych prostopadłych do kierunku spadku. */
export function okapy(rz: Pick<Rzut, 'sciany' | 'kalenica'>): { min: number; max: number } | null {
  const zewn = rz.sciany.filter((s) => s.typ === 'zewn');
  if (!zewn.length) return null;
  const k = rz.kalenica === 'pionowa' ? 'x' : 'y';
  const wsp = zewn.flatMap((s) => [s.a[k], s.b[k]]);
  const t = TYPY_SCIAN.zewn.grubosc / 2;
  return { min: Math.min(...wsp) + t, max: Math.max(...wsp) - t };
}

/** Pu pokoju na poddaszu: <1,40 m → 0%, 1,40–2,20 m → 50%, ≥2,20 m → 100% (siatka próbkowania 2 cm). */
export function powierzchniaUzytkowaPoddasza(p: Punkt[], wys: (q: Punkt) => number, krok = 0.02): number {
  const xs = p.map((q) => q.x), ys = p.map((q) => q.y);
  let s = 0;
  for (let x = Math.min(...xs) + krok / 2; x < Math.max(...xs); x += krok) {
    for (let y = Math.min(...ys) + krok / 2; y < Math.max(...ys); y += krok) {
      const q = { x, y };
      if (!punktWWielokacie(q, p)) continue;
      const h = wys(q);
      s += h >= 2.2 ? 1 : h >= 1.4 ? 0.5 : 0;
    }
  }
  return s * krok * krok;
}

/* ───────────── Zestawienie ───────────── */

export interface Zestawienie {
  pokoje: { pokoj: Pokoj; pole: number; pu: number }[];
  polePokoi: number;
  puPokoi: number;
  scianyM: Record<TypSciany, number>;
  otworyZewnM2: number;
  otworyM2: number;
}

export function zestawienie(rz: Rzut): Zestawienie {
  const ok = rz.kondygnacja === 'poddasze' ? okapy(rz) : null;
  const pokoje = rz.pokoje.map((p) => {
    const pole = poleWielokata(p.punkty);
    const pu = ok ? powierzchniaUzytkowaPoddasza(p.punkty, (q) => wysokoscPoddasza(q, rz, ok)) : pole;
    return { pokoj: p, pole, pu };
  });
  const scianyM: Record<TypSciany, number> = { zewn: 0, nosna: 0, dzialowa: 0 };
  for (const s of rz.sciany) scianyM[s.typ] += dlugoscSciany(s);
  let otworyZewnM2 = 0, otworyM2 = 0;
  for (const o of rz.otwory) {
    const s = rz.sciany.find((x) => x.id === o.scianaId);
    if (!s) continue;
    otworyM2 += o.szer * o.wys;
    if (s.typ === 'zewn') otworyZewnM2 += o.szer * o.wys;
  }
  return {
    pokoje, polePokoi: pokoje.reduce((a, p) => a + p.pole, 0), puPokoi: pokoje.reduce((a, p) => a + p.pu, 0),
    scianyM, otworyZewnM2, otworyM2,
  };
}

/** Skala podkładu: zmierzona na rysunku długość (m) → rzeczywista. Zwraca nowe m/px. */
export const skalaZDlugosci = (mNaPx: number, zmierzona: number, rzeczywista: number) => (zmierzona > 0 ? mNaPx * (rzeczywista / zmierzona) : mNaPx);
/** Skala z powierzchni: obrysowane pole (m²) → rzeczywiste pole z tabeli. */
export const skalaZPowierzchni = (mNaPx: number, zmierzone: number, rzeczywiste: number) => (zmierzone > 0 ? mNaPx * Math.sqrt(rzeczywiste / zmierzone) : mNaPx);

export const nowyId = () => Math.random().toString(36).slice(2, 10);

export function pustyRzut(projektId: string, k: Rzut['kondygnacja'], kalenica: 'pozioma' | 'pionowa' = 'pozioma'): Rzut {
  return { id: `${projektId}:${k}`, projektId, kondygnacja: k, sciany: [], otwory: [], pokoje: [], wysokosc: k === 'parter' ? 2.8 : 2.6, ...(k === 'poddasze' ? { kolankowa: 1.41, kat: 40, kalenica } : {}) };
}
