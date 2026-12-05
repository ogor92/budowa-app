import type { Pokoj, Punkt, Rzut, Sciana } from '../db/schema';
import { licaPokoju, naLicu, pokojPrzy, rozloz, typPomieszczenia, type TypPom } from './instalacje';
import { dlugoscSciany, punktWWielokacie, rzutNaOdcinek } from './rzut';

/* ───────────── Instalacja wodno-kanalizacyjna na rzucie ─────────────
 * Zasady (praktyka w Polsce, poradniki instalatorskie):
 *  kanalizacja – podejścia: umywalka Ø40, zlew / prysznic / wanna / pralka / zmywarka Ø50, WC i pion Ø110;
 *    spadek min. 2%; WC do ok. 1 m od pionu, pozostałe do ok. 3 m (dłużej – zawór napowietrzający albo drugi pion);
 *    na parterze poziom Ø110 w gruncie pod posadzką, przez ławę w tulei; czyszczak na pionie ok. 50 cm nad posadzką;
 *    wywiewka 50–100 cm ponad dach, min. 4 m od okien;
 *  woda – rozdzielacz (osobna rura do każdej grupy, bez złączek w podłodze) albo trójniki (taniej, krócej);
 *    ciepła nad zimną, ciepła i cyrkulacja w otulinie.
 * To podpowiedzi do planowania i kosztorysu – projekt instalacji wykonuje projektant branży sanitarnej. */

export type RodzajPrz = 'wc' | 'um' | 'pr' | 'wa' | 'zl' | 'zm' | 'pk';
export interface Przybor {
  id: string;
  rodzaj: RodzajPrz;
  scianaId: string; t: number; strona: 1 | -1;
  /** Własne wysokości (m od gotowej posadzki); brak – domyślne dla rodzaju. */
  zw?: number; zo?: number;
}
export interface MiejsceNaScianie { scianaId: string; t: number; strona: 1 | -1 }
export interface InstalacjaWK {
  przybory: Przybor[];
  /** Pion kanalizacyjny Ø110 (środek, m). Na poddaszu – ten sam co na parterze. */
  pion?: Punkt;
  /** Parter: wyjście kanalizacji z budynku (punkt na osi ściany zewnętrznej). */
  wyjscie?: { scianaId: string; t: number };
  /** Parter: wodomierz, zasobnik ciepłej wody i rozdzielacz (zwykle kotłownia). */
  zrodlo?: MiejsceNaScianie;
}
export type Odbiornik = 'oczyszczalnia' | 'siec' | 'szambo';
export type Cwu = 'pc' | 'kociol' | 'dwuf';
export type SystemWody = 'auto' | 'rozdzielacz' | 'trojniki';
export interface CzynnikiWK { odbiornik: Odbiornik; cwu: Cwu; system: SystemWody }

export const NAZWY_PRZ: Record<RodzajPrz, string> = { wc: 'WC (stelaż)', um: 'Umywalka', pr: 'Prysznic (odpływ liniowy)', wa: 'Wanna', zl: 'Zlewozmywak', zm: 'Zmywarka', pk: 'Pralka' };
export const SKROT_PRZ: Record<RodzajPrz, string> = { wc: 'WC', um: 'UM', pr: 'PR', wa: 'WA', zl: 'ZL', zm: 'ZM', pk: 'PK' };
/** Średnica odpływu (mm). */
export const SREDNICA: Record<RodzajPrz, 40 | 50 | 110> = { wc: 110, um: 40, pr: 50, wa: 50, zl: 50, zm: 50, pk: 50 };
/** Domyślne wysokości od gotowej posadzki (m): podejście wody i odpływ (0 – w posadzce). */
export const WYS_WODY: Record<RodzajPrz, number> = { wc: 1.1, um: 0.6, pr: 1.05, wa: 0.75, zl: 0.55, zm: 0.55, pk: 0.9 };
export const WYS_ODPLYWU: Record<RodzajPrz, number> = { wc: 0.23, um: 0.55, pr: 0, wa: 0, zl: 0.45, zm: 0.45, pk: 0.75 };
/** Czy przybór ma ciepłą wodę. */
export const CIEPLA: Record<RodzajPrz, boolean> = { wc: false, um: true, pr: true, wa: true, zl: true, zm: false, pk: false };
/** Maksymalna długość podejścia bez dodatkowego napowietrzenia (m). */
const MAX_PODEJSCIA = (d: number) => (d >= 110 ? 1 : 3);
export const SPADEK = 0.02;
/** Szerokość przyboru wzdłuż ściany (m) – do rozstawienia w łazience. */
const SZER: Record<RodzajPrz, number> = { wc: 0.4, um: 0.6, pr: 0.9, wa: 1.7, zl: 0.8, zm: 0.6, pk: 0.6 };

export const zw = (p: Przybor) => p.zw ?? WYS_WODY[p.rodzaj];
export const zo = (p: Przybor) => p.zo ?? WYS_ODPLYWU[p.rodzaj];

export function czynnikiWKZKarty(k: { ogrzewanie?: string }): CzynnikiWK {
  const o = (k.ogrzewanie ?? '').toLowerCase();
  // Nowe domy (WT 2021) – zwykle pompa ciepła z zasobnikiem; kocioł dwufunkcyjny tylko gdy karta tak mówi.
  return { odbiornik: 'oczyszczalnia', cwu: /dwufunk/.test(o) ? 'dwuf' : 'pc', system: 'auto' };
}

/* ───────────── geometria ───────────── */

const manhattan = (a: Punkt, b: Punkt) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
/** Droga prostopadła a → b: najpierw x, potem y (albo odwrotnie). */
function lamana(a: Punkt, b: Punkt, xNajpierw = true): Punkt[] {
  const k = xNajpierw ? { x: b.x, y: a.y } : { x: a.x, y: b.y };
  const w = [a];
  if (Math.abs(k.x - a.x) + Math.abs(k.y - a.y) > 1e-6 && Math.abs(k.x - b.x) + Math.abs(k.y - b.y) > 1e-6) w.push(k);
  w.push(b);
  return w;
}
export const dlLamanej = (p: Punkt[]) => p.reduce((a, q, i) => (i ? a + Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y) : 0), 0);

/** Punkt odpływu / wody przybóru – 10 cm od lica, w pomieszczeniu. */
export function punktPrz(p: Przybor, sciany: Sciana[], w = 0.1): Punkt | null {
  const s = sciany.find((x) => x.id === p.scianaId);
  return s ? naLicu(s, p.t, p.strona, w) : null;
}
export function punktWyjscia(inst: InstalacjaWK, sciany: Sciana[]): Punkt | null {
  const s = inst.wyjscie && sciany.find((x) => x.id === inst.wyjscie!.scianaId);
  return s ? { x: s.a.x + (s.b.x - s.a.x) * inst.wyjscie!.t, y: s.a.y + (s.b.y - s.a.y) * inst.wyjscie!.t } : null;
}
export function punktZrodla(inst: InstalacjaWK, sciany: Sciana[]): Punkt | null {
  const z = inst.zrodlo; const s = z && sciany.find((x) => x.id === z.scianaId);
  return s && z ? naLicu(s, z.t, z.strona, 0.2) : null;
}
const scianaPozioma = (s: Sciana) => Math.abs(s.b.x - s.a.x) >= Math.abs(s.b.y - s.a.y);

/* ───────────── propozycja ───────────── */

let licznik = 0;
const nid = () => `w${Date.now().toString(36)}${(licznik++).toString(36)}`;

/** Proponuje przybory w łazienkach, kuchni i pralni, pion przy WC, źródło wody w kotłowni i wyjście kanalizacji. */
export function zaproponujWK(rz: Pick<Rzut, 'sciany' | 'otwory' | 'pokoje' | 'kondygnacja'>, pionInnej?: Punkt): InstalacjaWK {
  const przybory: Przybor[] = [];
  const dodaj = (rodzaj: RodzajPrz, m: { s: Sciana; strona: 1 | -1; t: number }) => przybory.push({ id: nid(), rodzaj, scianaId: m.s.id, t: Math.round(m.t * 1000) / 1000, strona: m.strona });
  const typy = rz.pokoje.map((p) => ({ p, typ: typPomieszczenia(p.nazwa) }));
  let pion: Punkt | undefined;
  const pionWPokoju = (p: Pokoj) => pionInnej && punktWWielokacie(pionInnej, p.punkty);

  for (const { p } of typy.filter((x) => x.typ === 'lazienka')) {
    const lica = licaPokoju(p, rz);
    if (!lica.length) continue;
    const pole = Math.abs(p.punkty.reduce((a, q, i) => { const n = p.punkty[(i + 1) % p.punkty.length]; return a + q.x * n.y - n.x * q.y; }, 0) / 2);
    // WC: przy pionie z drugiej kondygnacji (jeśli wypada w tej łazience), inaczej na najdłuższym licu przy końcu.
    let wc: { s: Sciana; strona: 1 | -1; t: number } | undefined;
    if (pionWPokoju(p)) {
      let best = Infinity;
      for (const li of lica) for (const [a, b] of li.odcinki) {
        const r = rzutNaOdcinek(pionInnej!, li.s.a, li.s.b);
        const t = Math.min(b, Math.max(a, r.t)); const d = Math.hypot(naLicu(li.s, t, li.strona).x - pionInnej!.x, naLicu(li.s, t, li.strona).y - pionInnej!.y);
        if (d < best) { best = d; wc = { s: li.s, strona: li.strona, t }; }
      }
    } else {
      const li = lica[0]; const l = dlugoscSciany(li.s); const [a] = li.odcinki[0];
      wc = { s: li.s, strona: li.strona, t: a + 0.15 / l };
    }
    if (!wc) continue;
    dodaj('wc', wc);
    if (pionWPokoju(p)) pion = pionInnej;
    else if (!pion) { const l = dlugoscSciany(wc.s); const q = naLicu(wc.s, Math.max(0, wc.t - 0.28 / l), wc.strona, 0.12); pion = { x: Math.round(q.x * 100) / 100, y: Math.round(q.y * 100) / 100 }; }
    // pozostałe: każdy przybór na innym licu (najdłuższe – wanna), żeby się nie nakładały; za mało lic – równo na wszystkich
    const inne = lica.filter((li) => li.s.id !== wc!.s.id || li.strona !== wc!.strona).sort((a, b) => b.dl - a.dl);
    const rodzaje: RodzajPrz[] = pole >= 8 ? ['wa', 'pr', 'um'] : ['pr', 'um'];
    // każdy przybór na innym licu, w miejscu najdalej od już ustawionych (nie wchodzą na siebie w narożniku);
    // gdy lic brakuje – równo na wszystkich
    const wolne = [...inne];
    const srodki = [punktPrz(przybory.at(-1)!, rz.sciany, 0.3)!];
    const brak: RodzajPrz[] = [];
    for (const r of rodzaje) {
      let best: { li: typeof wolne[number]; t: number; d: number } | null = null;
      for (const li of wolne) {
        const l = dlugoscSciany(li.s);
        for (const [a0, b0] of li.odcinki) {
          const A = a0 - 0.3 / l + SZER[r] / 2 / l, B = b0 + 0.3 / l - SZER[r] / 2 / l;
          if (B < A) continue;
          for (let x = A; x <= B + 1e-9; x += 0.05 / l) {
            const q = naLicu(li.s, x, li.strona, 0.3);
            const d = Math.min(...srodki.map((c) => Math.hypot(c.x - q.x, c.y - q.y)));
            if (!best || d > best.d + 1e-6) best = { li, t: x, d };
          }
        }
      }
      if (!best) { brak.push(r); continue; }
      dodaj(r, { s: best.li.s, strona: best.li.strona, t: best.t });
      srodki.push(naLicu(best.li.s, best.t, best.li.strona, 0.3));
      wolne.splice(wolne.indexOf(best.li), 1);
    }
    if (brak.length) { const m = rozloz(lica, brak.length); brak.forEach((r, i) => m[i] && dodaj(r, m[i])); }
  }
  for (const { p } of typy.filter((x) => x.typ === 'kuchnia')) {
    const lica = licaPokoju(p, rz); const li = lica[0]; if (!li) continue;
    const l = dlugoscSciany(li.s); const [a, b] = li.odcinki.reduce((x, y) => (y[1] - y[0] > x[1] - x[0] ? y : x));
    const tz = a + Math.min(1.2 / l, (b - a) / 2);
    dodaj('zl', { s: li.s, strona: li.strona, t: tz });
    if (tz + 0.6 / l < b) dodaj('zm', { s: li.s, strona: li.strona, t: tz + 0.6 / l });
  }
  const naPralke = typy.find((x) => x.typ === 'pralnia') ?? typy.find((x) => x.typ === 'kotlownia') ?? typy.find((x) => x.typ === 'lazienka');
  if (naPralke && rz.kondygnacja === 'parter') {
    const m = rozloz(licaPokoju(naPralke.p, rz), naPralke.typ === 'lazienka' ? 3 : 2);
    const q = naPralke.typ === 'lazienka' ? m[2] : m[1] ?? m[0];
    if (q) dodaj('pk', q);
  }
  if (!pion && pionInnej) pion = pionInnej;
  if (!pion && przybory.length) { const q = punktPrz(przybory[0], rz.sciany, 0.12)!; pion = { x: q.x, y: q.y }; }

  const wynik: InstalacjaWK = { przybory, ...(pion ? { pion } : {}) };
  if (rz.kondygnacja === 'parter') {
    // źródło: kotłownia → pralnia → korytarz → wiatrołap
    for (const typ of ['kotlownia', 'pralnia', 'korytarz', 'wiatrolap'] as TypPom[]) {
      const p = typy.find((x) => x.typ === typ)?.p; const m = p ? rozloz(licaPokoju(p, rz), 1)[0] : undefined;
      if (m) { wynik.zrodlo = { scianaId: m.s.id, t: Math.round(m.t * 1000) / 1000, strona: m.strona }; break; }
    }
    if (pion) { const w = najblizszeWyjscie(pion, rz.sciany); if (w) wynik.wyjscie = w; }
  }
  return wynik;
}

/** Wyjście kanalizacji: punkt na ścianie zewnętrznej najbliższy pionowi (najkrótszy poziom). */
export function najblizszeWyjscie(p: Punkt, sciany: Sciana[]): { scianaId: string; t: number } | null {
  let best: { scianaId: string; t: number; d: number } | null = null;
  for (const s of sciany.filter((x) => x.typ === 'zewn')) {
    const r = rzutNaOdcinek(p, s.a, s.b); const l = dlugoscSciany(s) || 1;
    const t = Math.min(1 - 0.5 / l, Math.max(0.5 / l, r.t));
    const q = { x: s.a.x + (s.b.x - s.a.x) * t, y: s.a.y + (s.b.y - s.a.y) * t };
    const d = manhattan(p, q);
    if (!best || d < best.d) best = { scianaId: s.id, t: Math.round(t * 1000) / 1000, d };
  }
  return best ? { scianaId: best.scianaId, t: best.t } : null;
}

/* ───────────── kanalizacja: trasy, spadki, głębokości ───────────── */

export interface Kontrola { ok: boolean; tekst: string }
export interface PodejscieKan { p: Przybor; d: 40 | 50 | 110; punkty: Punkt[]; dl: number; spadekCm: number; doPionu: boolean; ok: boolean; uwaga?: string }
export interface Kanalizacja {
  podejscia: PodejscieKan[];
  /** Parter: poziom Ø110 od pionu do ściany i dalej 1 m na zewnątrz (do studzienki). */
  poziom: Punkt[]; dlPoziomu: number;
  /** Głębokość dna rury pod gotową posadzką: przy pionie i przy wyjściu z budynku (m). */
  glPion: number; glWyjscie: number;
  studzienka?: Punkt;
}

export function kanalizacja(inst: InstalacjaWK, rz: Pick<Rzut, 'sciany' | 'kondygnacja'>): Kanalizacja {
  const pion = inst.pion;
  const parter = rz.kondygnacja === 'parter';
  let poziom: Punkt[] = [];
  let studzienka: Punkt | undefined;
  const W = punktWyjscia(inst, rz.sciany);
  const sW = inst.wyjscie && rz.sciany.find((x) => x.id === inst.wyjscie!.scianaId);
  if (parter && pion && W && sW) {
    const poz = scianaPozioma(sW);
    // ostatni odcinek prostopadle do ściany
    poziom = lamana(pion, W, poz);
    const l = dlugoscSciany(sW); const ux = (sW.b.x - sW.a.x) / l, uy = (sW.b.y - sW.a.y) / l;
    let nx = -uy, ny = ux; if (nx * (W.x - pion.x) + ny * (W.y - pion.y) < 0) { nx = -nx; ny = -ny; }
    studzienka = { x: W.x + nx * 1.5, y: W.y + ny * 1.5 };
    poziom = [...poziom, studzienka];
  }
  const dlWBudynku = poziom.length ? dlLamanej(poziom.slice(0, -1)) : 0;
  /** Najbliższy punkt na poziomie (w budynku): punkt i odległość od pionu wzdłuż poziomu. */
  const naPoziomie = (q: Punkt): { j: Punkt; s: number } | null => {
    if (poziom.length < 2) return null;
    let best: { j: Punkt; s: number; d: number } | null = null; let s0 = 0;
    for (let i = 1; i < poziom.length - 1; i++) {
      const a = poziom[i - 1], b = poziom[i]; const r = rzutNaOdcinek(q, a, b);
      const d = manhattan(q, r.punkt);
      if (!best || d < best.d - 1e-6) best = { j: r.punkt, s: s0 + r.t * Math.hypot(b.x - a.x, b.y - a.y), d };
      s0 += Math.hypot(b.x - a.x, b.y - a.y);
    }
    return best;
  };
  const podejscia: PodejscieKan[] = [];
  const wymagane: number[] = [];
  for (const p of inst.przybory) {
    const F = punktPrz(p, rz.sciany); if (!F || !pion) continue;
    const d = SREDNICA[p.rodzaj];
    const doPionu = manhattan(F, pion);
    const nP = parter ? naPoziomie(F) : null;
    const zPoziomu = nP ? manhattan(F, nP.j) : Infinity;
    const cel = nP && zPoziomu < doPionu - 0.05 ? nP.j : pion;
    const s = cel === pion ? 0 : nP!.s;
    const punkty = lamana(F, cel, true);
    const dl = dlLamanej(punkty);
    const spadekCm = Math.round(dl * SPADEK * 100 * 10) / 10;
    const max = MAX_PODEJSCIA(d);
    let ok = dl <= max + 1e-6; let uwaga: string | undefined;
    if (!ok) uwaga = d >= 110 ? `WC ${fmt(dl)} m od pionu – zbliż do pionu (do 1 m) albo dodaj drugi pion.` : `Podejście ${fmt(dl)} m (zalecane do 3 m) – zawór napowietrzający albo przesuń przybór.`;
    if (!parter && ok) {
      const potrzeba = spadekCm + d / 10 + 2;
      if (potrzeba > 15) { ok = false; uwaga = `Spadek ${fmt(spadekCm, 0)} cm + rura Ø${d} – ok. ${Math.round(potrzeba)} cm, nie zmieści się w warstwach podłogi; prowadź w zabudowie przy ścianie.`; }
    }
    podejscia.push({ p, d, punkty, dl: Math.round(dl * 100) / 100, spadekCm, doPionu: cel === pion, ok, ...(uwaga ? { uwaga } : {}) });
    // dno rury na początku podejścia min. 25 cm (Ø110 – 30 cm) pod posadzką
    wymagane.push((d >= 110 ? 0.3 : 0.25) + dl * SPADEK - s * SPADEK);
  }
  const glPion = Math.round(Math.max(0.35, ...wymagane) * 100) / 100;
  return { podejscia, poziom, dlPoziomu: Math.round(dlWBudynku * 100) / 100, glPion, glWyjscie: Math.round((glPion + dlWBudynku * SPADEK) * 100) / 100, ...(studzienka ? { studzienka } : {}) };
}

/* ───────────── woda ───────────── */

export interface Grupa { pokoj: string; przybory: Przybor[] }
export interface Woda {
  system: 'rozdzielacz' | 'trojniki';
  grupy: Grupa[];
  zimna: Punkt[][]; ciepla: Punkt[][]; cyrkulacja: Punkt[][];
  dlZimna: number; dlCiepla: number; dlCyrkulacja: number;
  zrodlo: Punkt | null;
}

/** Łańcuch od punktu startu przez najbliższe punkty (najpierw x, potem y). */
function lancuch(start: Punkt, pkt: Punkt[]): Punkt[] {
  const w: Punkt[] = [start]; const zost = [...pkt]; let tu = start;
  while (zost.length) {
    let bi = 0, bd = Infinity; zost.forEach((q, i) => { const d = manhattan(tu, q); if (d < bd) { bd = d; bi = i; } });
    const q = zost.splice(bi, 1)[0]; w.push(...lamana(tu, q, true).slice(1)); tu = q;
  }
  return w;
}
const przesun = (p: Punkt[], d: number) => p.map((q) => ({ x: q.x + d, y: q.y + d }));

export function wybierzSystem(grupy: number, punkty: number, c: CzynnikiWK): 'rozdzielacz' | 'trojniki' {
  if (c.system !== 'auto') return c.system;
  return grupy >= 3 || punkty >= 8 ? 'rozdzielacz' : 'trojniki';
}

export function woda(inst: InstalacjaWK, rz: Pick<Rzut, 'sciany' | 'pokoje' | 'kondygnacja' | 'wysokosc'>, c: CzynnikiWK): Woda {
  const S = rz.kondygnacja === 'parter' ? punktZrodla(inst, rz.sciany) : inst.pion ?? null;
  const mapa = new Map<string, Przybor[]>();
  for (const p of inst.przybory) {
    const s = rz.sciany.find((x) => x.id === p.scianaId); if (!s) continue;
    const k = pokojPrzy(s, p.t, p.strona, rz.pokoje)?.nazwa ?? 'bez pokoju';
    mapa.set(k, [...(mapa.get(k) ?? []), p]);
  }
  const grupy = [...mapa].map(([pokoj, przybory]) => ({ pokoj, przybory }));
  const pkt = (p: Przybor) => punktPrz(p, rz.sciany, 0.15)!;
  const punktow = inst.przybory.reduce((a, p) => a + (CIEPLA[p.rodzaj] ? 2 : 1), 0);
  const system = wybierzSystem(grupy.length, punktow, c);
  const zimna: Punkt[][] = [], ciepla: Punkt[][] = [], cyrk: Punkt[][] = [];
  if (S && inst.przybory.length) {
    if (system === 'rozdzielacz') {
      for (const g of grupy) {
        zimna.push(lancuch(S, g.przybory.map(pkt)));
        const cw = g.przybory.filter((p) => CIEPLA[p.rodzaj]);
        if (cw.length) ciepla.push(przesun(lancuch(S, cw.map(pkt)), 0.1));
      }
    } else {
      zimna.push(lancuch(S, inst.przybory.map(pkt)));
      const cw = inst.przybory.filter((p) => CIEPLA[p.rodzaj]);
      if (cw.length) ciepla.push(przesun(lancuch(S, cw.map(pkt)), 0.1));
    }
    // cyrkulacja: od najdalszego punktu ciepłej wody z powrotem do zasobnika (nie przy kotle dwufunkcyjnym)
    if (c.cwu !== 'dwuf' && ciepla.length) {
      const najd = ciepla.reduce((a, x) => (dlLamanej(x) > dlLamanej(a) ? x : a));
      cyrk.push(przesun(najd, 0.1).reverse());
    }
  }
  const pion = (ps: Przybor[]) => ps.reduce((a, p) => a + zw(p) + 0.1, 0);
  const cw = inst.przybory.filter((p) => CIEPLA[p.rodzaj]);
  const wzn = rz.kondygnacja === 'poddasze' ? rz.wysokosc + 0.3 : 1; // poddasze: pion wodny z kotłowni; parter: podejście do rozdzielacza
  const r1 = (v: number) => Math.round(v * 10) / 10;
  return {
    system, grupy, zimna, ciepla, cyrkulacja: cyrk, zrodlo: S,
    dlZimna: r1(zimna.reduce((a, x) => a + dlLamanej(x), 0) + pion(inst.przybory) + (zimna.length ? wzn : 0)),
    dlCiepla: r1(ciepla.reduce((a, x) => a + dlLamanej(x), 0) + pion(cw) + (ciepla.length ? wzn : 0)),
    dlCyrkulacja: r1(cyrk.reduce((a, x) => a + dlLamanej(x), 0) + (cyrk.length ? wzn : 0)),
  };
}

/* ───────────── uzasadnienie i kontrole ───────────── */

const fmt = (v: number, m = 1) => v.toFixed(m).replace('.', ',');

export function uzasadnienieWK(inst: InstalacjaWK, k: Kanalizacja, w: Woda, c: CzynnikiWK, rz: Pick<Rzut, 'kondygnacja'>): Kontrola[] {
  const r: Kontrola[] = [];
  const parter = rz.kondygnacja === 'parter';
  if (inst.przybory.length) {
    const auto = c.system === 'auto';
    r.push(w.system === 'rozdzielacz'
      ? { ok: true, tekst: `Woda: rozdzielacz${parter ? ' w kotłowni' : ' przy pionie'}${auto ? ` – ${w.grupy.length} grupy punktów (${w.grupy.map((g) => g.pokoj.toLowerCase()).join(', ')})` : ''}; do każdej grupy osobna rura, w grupie trójniki. Bez złączek pod posadzką, każdą grupę zakręcisz osobno.` }
      : { ok: true, tekst: `Woda: trójniki – ${auto ? `tylko ${w.grupy.length} ${w.grupy.length === 1 ? 'grupa' : 'grupy'} punktów blisko siebie, ` : ''}jedna rura od źródła przez kolejne punkty. Taniej i krócej; złączki w podłodze tylko na trójnikach.` });
    r.push(c.cwu === 'dwuf'
      ? { ok: true, tekst: 'Ciepła woda z kotła dwufunkcyjnego – bez zasobnika i bez cyrkulacji; kocioł blisko łazienki i kuchni, żeby ciepła woda szybko dopływała.' }
      : { ok: true, tekst: `Ciepła woda z zasobnika ${c.cwu === 'pc' ? 'pompy ciepła' : 'kotła'} + cyrkulacja do najdalszego punktu – ciepła woda od razu w kranie. Rury ciepłe nad zimnymi, ciepła i cyrkulacja w otulinie.` });
  }
  if (inst.pion) {
    r.push({ ok: true, tekst: `Kanalizacja: pion Ø110 przy WC, podejścia Ø40 / Ø50, spadek 2%. ${parter ? 'Poziom Ø110 w gruncie pod posadzką – ułożyć przed chudziakiem.' : 'Na poddaszu podejścia w warstwach podłogi albo w zabudowie, do pionu.'}` });
    if (parter && k.poziom.length) r.push({ ok: true, tekst: `Wyjście z budynku – dno rury ok. ${Math.round(k.glWyjscie * 100)} cm pod posadzką (podaj producentowi ${c.odbiornik === 'oczyszczalnia' ? 'oczyszczalni' : c.odbiornik === 'szambo' ? 'szamba' : 'przyłącza'}). Przez ławę – rura w tulei ochronnej (2 rozmiary większej).` });
    r.push({ ok: true, tekst: 'Czyszczak na pionie ok. 50 cm nad posadzką; pion wyprowadzony ponad dach (wywiewka 50–100 cm nad dachem, min. 4 m od okien).' });
  }
  if (parter) {
    if (c.odbiornik === 'oczyszczalnia') r.push({ ok: false, tekst: 'Oczyszczalnia: osadnik min. 5 m od okien i drzwi, 2 m od granicy i drogi, 15 m od studni; drenaż min. 3 m od budynku i drzew, 30 m od studni. Wyjście kanalizacji od strony oczyszczalni – przesuń narzędziem „Wyjście”.' });
    if (c.odbiornik === 'szambo') r.push({ ok: false, tekst: 'Szambo: min. 5 m od okien i drzwi, 2 m od granicy i drogi, 15 m od studni; dojazd dla wozu asenizacyjnego. Wyjście kanalizacji od strony szamba.' });
    if (c.odbiornik === 'siec') r.push({ ok: true, tekst: 'Sieć: wyjście kanalizacji od strony przyłącza (studzienka na działce, zwykle Ø150). Warunki daje zakład wodociągowy.' });
  }
  return r;
}

export function kontrole(k: Kanalizacja, inst: InstalacjaWK, rz: Pick<Rzut, 'kondygnacja'>): Kontrola[] {
  const r: Kontrola[] = [];
  if (!inst.przybory.length) return r;
  if (!inst.pion) r.push({ ok: false, tekst: 'Brak pionu – wstaw go narzędziem „Pion” przy WC.' });
  if (rz.kondygnacja === 'parter' && inst.pion && !inst.wyjscie) r.push({ ok: false, tekst: 'Brak wyjścia z budynku – wstaw narzędziem „Wyjście” na ścianie zewnętrznej.' });
  if (rz.kondygnacja === 'parter' && !inst.zrodlo) r.push({ ok: false, tekst: 'Brak miejsca na wodomierz i rozdzielacz – wstaw narzędziem „Kotłownia”.' });
  for (const p of k.podejscia) if (!p.ok && p.uwaga) r.push({ ok: false, tekst: `${NAZWY_PRZ[p.p.rodzaj]}: ${p.uwaga}` });
  if (!r.length) r.push({ ok: true, tekst: 'Podejścia mieszczą się w zalecanych długościach.' });
  return r;
}

/* ───────────── zestawienie ───────────── */

export interface PozycjaWK { nazwa: string; ilosc: number; jednostka: string }
export function zestawienieWK(inst: InstalacjaWK, k: Kanalizacja, w: Woda, rz: Pick<Rzut, 'kondygnacja' | 'wysokosc'>): PozycjaWK[] {
  const z: PozycjaWK[] = [];
  const m = (v: number) => Math.ceil(v * 1.1);
  const parter = rz.kondygnacja === 'parter';
  let d110 = 0, d50 = 0, d40 = 0;
  for (const p of k.podejscia) {
    const pion = zo(p.p) + (parter ? 0.35 : 0.1);
    if (p.d === 110) d110 += p.dl + pion; else if (p.d === 50) d50 += p.dl + pion; else d40 += p.dl + pion;
  }
  if (inst.pion && inst.przybory.length) d110 += rz.wysokosc + (parter ? 0.3 + k.glPion : 1.5);
  if (parter && k.poziom.length) d110 += k.dlPoziomu + 1;
  if (d110) z.push({ nazwa: 'Rura PVC Ø110 kanalizacyjna (pion, poziom, WC)', ilosc: m(d110), jednostka: 'm' });
  if (d50) z.push({ nazwa: 'Rura PVC Ø50 kanalizacyjna', ilosc: m(d50), jednostka: 'm' });
  if (d40) z.push({ nazwa: 'Rura PVC Ø40 kanalizacyjna', ilosc: m(d40), jednostka: 'm' });
  if (w.dlZimna) z.push({ nazwa: 'Rura PE-X/Al/PE-X 16 – woda zimna', ilosc: m(w.dlZimna), jednostka: 'm' });
  if (w.dlCiepla) z.push({ nazwa: 'Rura PE-X/Al/PE-X 16 – woda ciepła', ilosc: m(w.dlCiepla), jednostka: 'm' });
  if (w.dlCyrkulacja) z.push({ nazwa: 'Rura PE-X/Al/PE-X 16 – cyrkulacja', ilosc: m(w.dlCyrkulacja), jednostka: 'm' });
  if (w.dlCiepla + w.dlCyrkulacja) z.push({ nazwa: 'Otulina na rury ciepłej wody i cyrkulacji', ilosc: m(w.dlCiepla + w.dlCyrkulacja), jednostka: 'm' });
  // rozdzielacz: jeden obwód na grupę punktów (tak prowadzone są rury); ciepła tylko do grup z punktem ciepłej wody (np. WC i pralka – sama zimna)
  if (w.system === 'rozdzielacz' && w.grupy.length) {
    const cieple = w.grupy.filter((g) => g.przybory.some((p) => CIEPLA[p.rodzaj])).length;
    z.push({ nazwa: `Rozdzielacz wody zimnej ${w.grupy.length}-obwodowy z zaworami`, ilosc: 1, jednostka: 'szt.' });
    if (cieple) z.push({ nazwa: `Rozdzielacz wody ciepłej ${cieple}-obwodowy z zaworami`, ilosc: 1, jednostka: 'szt.' });
  }
  const wc = inst.przybory.filter((p) => p.rodzaj === 'wc').length;
  if (wc) z.push({ nazwa: 'Stelaż podtynkowy WC ze spłuczką', ilosc: wc, jednostka: 'szt.' });
  const liniowe = inst.przybory.filter((p) => p.rodzaj === 'pr').length;
  if (liniowe) z.push({ nazwa: 'Odpływ liniowy prysznica', ilosc: liniowe, jednostka: 'szt.' });
  if (parter && inst.pion && inst.przybory.length) {
    z.push({ nazwa: 'Czyszczak rewizyjny Ø110', ilosc: 1, jednostka: 'szt.' });
    z.push({ nazwa: 'Wywiewka kanalizacyjna Ø110 (wyprowadzenie ponad dach)', ilosc: 1, jednostka: 'szt.' });
    if (k.poziom.length) z.push({ nazwa: 'Tuleja ochronna Ø160 (przejście przez ławę)', ilosc: 1, jednostka: 'm' });
  }
  if (inst.przybory.length) z.push({ nazwa: 'Kształtki PVC i złączki PE-X (kolana, trójniki, kolana ścienne)', ilosc: 1, jednostka: 'kpl.' });
  return z.map((x) => ({ ...x, nazwa: `${x.nazwa} – instalacja wod-kan` }));
}

/** Przybory na licu ściany (do widoku ściany): odległość wzdłuż lica od końca a (m). */
export function przyboryNaScianie(inst: InstalacjaWK, s: Sciana, strona: 1 | -1): { p: Przybor; s: number }[] {
  const l = dlugoscSciany(s);
  return inst.przybory.filter((p) => p.scianaId === s.id && p.strona === strona).map((p) => ({ p, s: p.t * l })).sort((a, b) => a.s - b.s);
}
