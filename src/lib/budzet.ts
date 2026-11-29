import type { Etap, PlanEtapu, PozycjaKosztorysu, Transza, Wydatek } from '../db/schema';
import { ETAPY, wartoscPozycji } from './kosztorys';

/* ───────────── Miesiące (yyyy-mm) ───────────── */

export const RZYMSKIE = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export function nrMiesiaca(m: string): number {
  const [r, mm] = m.split('-').map(Number);
  return r * 12 + (mm - 1);
}
export function zNumeru(n: number): string {
  const r = Math.floor(n / 12), mm = (n % 12) + 1;
  return `${r}-${String(mm).padStart(2, '0')}`;
}
export function dodajMiesiace(m: string, ile: number): string {
  return zNumeru(nrMiesiaca(m) + ile);
}
export const mmRRRR = (m: string) => `${m.slice(5, 7)}.${m.slice(0, 4)}`;

/** „01–03.2027”, „04.2027”, „11.2027–03.2028”. */
export function opisTerminu(start?: string, koniec?: string): string {
  if (!start) return '';
  const k = koniec && nrMiesiaca(koniec) >= nrMiesiaca(start) ? koniec : start;
  if (k === start) return mmRRRR(start);
  if (k.slice(0, 4) === start.slice(0, 4)) return `${start.slice(5, 7)}–${mmRRRR(k)}`;
  return `${mmRRRR(start)}–${mmRRRR(k)}`;
}

/** Zakres osi harmonogramu: od bieżącego miesiąca (albo wcześniejszego etapu/transzy) do ostatniego miesiąca (min. 12).
 *  Oś zaczyna się najpóźniej „dziś”, więc nie przesuwa się razem z jedynym przeciąganym paskiem. */
export function zakresOsi(plany: PlanEtapu[], transze: Transza[], dzis: string): { od: string; ile: number } {
  const n: number[] = [];
  for (const p of plany) {
    if (p.start) n.push(nrMiesiaca(p.start));
    if (p.koniec) n.push(nrMiesiaca(p.koniec));
  }
  for (const t of transze) n.push(nrMiesiaca(t.miesiac));
  const od = Math.min(nrMiesiaca(dzis), ...n);
  const doM = n.length ? Math.max(...n) : od + 11;
  return { od: zNumeru(od), ile: Math.max(12, doM - od + 1) };
}

/* ───────────── Budżet ───────────── */

export interface WierszBudzetu { etap: Etap; nazwa: string; plan: PlanEtapu | undefined; planGrosze: number; kosztorysGrosze: number; wydaneGrosze: number; procent: number }

export function wierszeBudzetu(plany: PlanEtapu[], pozycje: PozycjaKosztorysu[], wydatki: Wydatek[]): WierszBudzetu[] {
  return ETAPY.map((e) => {
    const plan = plany.find((p) => p.etap === e.id);
    const planGrosze = plan?.planGrosze ?? 0;
    const kosztorysGrosze = pozycje.filter((p) => p.etap === e.id).reduce((s, p) => s + wartoscPozycji(p), 0);
    const wydaneGrosze = wydatki.filter((w) => w.etap === e.id).reduce((s, w) => s + w.kwotaGrosze, 0);
    const procent = planGrosze > 0 ? Math.round((wydaneGrosze / planGrosze) * 100) : 0;
    return { etap: e.id, nazwa: e.nazwa, plan, planGrosze, kosztorysGrosze, wydaneGrosze, procent };
  });
}

export interface PodsumowanieBudzetu {
  budzet: number; rezerwa: number; zaplanowane: number; wydane: number; zostalo: number;
  /** Zaplanowane etapy wchodzą w rezerwę. */
  planWRezerwie: boolean;
  /** Wydatki przekroczyły budżet bez rezerwy. */
  wydatkiWRezerwie: boolean;
}

export function podsumuj(budzetGrosze: number, rezerwaProc: number, wiersze: WierszBudzetu[]): PodsumowanieBudzetu {
  const rezerwa = Math.round((budzetGrosze * rezerwaProc) / 100);
  const zaplanowane = wiersze.reduce((s, w) => s + w.planGrosze, 0);
  const wydane = wiersze.reduce((s, w) => s + w.wydaneGrosze, 0);
  return {
    budzet: budzetGrosze, rezerwa, zaplanowane, wydane, zostalo: budzetGrosze - wydane,
    planWRezerwie: budzetGrosze > 0 && zaplanowane > budzetGrosze - rezerwa,
    wydatkiWRezerwie: budzetGrosze > 0 && wydane > budzetGrosze - rezerwa,
  };
}

/** Porównanie: materiały kupione samemu (23%) vs ekipa z materiałem (8%). Kwota wejściowa brutto 23%. */
export function porownanieVat(brutto23: number) {
  const netto = brutto23 / 1.23;
  const przy8 = Math.round(netto * 1.08);
  return { sam: brutto23, ekipa: przy8, roznica: brutto23 - przy8 };
}

/* ───────────── Przypomnienia o transzach ───────────── */

export interface Przypomnienie { transza: Transza; dni: number; nr: number }

/** Transze wypłacane w ciągu najbliższych `dni` dni (liczone do 1. dnia miesiąca transzy). */
export function nadchodzaceTransze(transze: Transza[], dzis: Date, dni = 31): Przypomnienie[] {
  const posortowane = [...transze].sort((a, b) => nrMiesiaca(a.miesiac) - nrMiesiaca(b.miesiac));
  const start = Date.UTC(dzis.getFullYear(), dzis.getMonth(), dzis.getDate());
  return posortowane
    .map((t, i) => {
      const [r, m] = t.miesiac.split('-').map(Number);
      const d = Math.round((Date.UTC(r, m - 1, 1) - start) / 86400000);
      return { transza: t, dni: d, nr: i + 1 };
    })
    .filter((p) => p.dni >= 0 && p.dni <= dni);
}
