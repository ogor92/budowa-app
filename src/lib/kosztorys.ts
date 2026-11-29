import type { Etap, PozycjaKosztorysu } from '../db/schema';

export const ETAPY: { id: Etap; nazwa: string }[] = [
  { id: 'inne', nazwa: 'Formalności i inne' },
  { id: 'przylacza', nazwa: 'Przyłącza i teren' },
  { id: 'fundamenty', nazwa: 'Fundamenty' },
  { id: 'stan-surowy', nazwa: 'Stan surowy' },
  { id: 'dach', nazwa: 'Dach' },
  { id: 'okna', nazwa: 'Okna i drzwi zewn. (SSZ)' },
  { id: 'instalacje', nazwa: 'Instalacje' },
  { id: 'elewacja', nazwa: 'Elewacja' },
  { id: 'wykonczenie', nazwa: 'Wykończenie' },
];
export const nazwaEtapu = (e: Etap) => ETAPY.find((x) => x.id === e)?.nazwa ?? e;

export const JEDNOSTKI = ['szt.', 'm', 'm²', 'm³', 'kg', 't', 'worek', 'paczka', 'rolka', 'karton', 'wiadro', 'kpl.', 'l'];

export const wartoscPozycji = (p: Pick<PozycjaKosztorysu, 'ilosc' | 'cenaJednGrosze'>) => Math.round(p.ilosc * p.cenaJednGrosze);
export const brakCeny = (p: Pick<PozycjaKosztorysu, 'cenaJednGrosze' | 'zrodloCeny'>) => p.cenaJednGrosze === 0 && p.zrodloCeny === 'brak ceny';

export interface GrupaEtapu { etap: Etap; nazwa: string; pozycje: PozycjaKosztorysu[]; suma: number }

/** Pozycje pogrupowane wg etapów (kolejność budowy), z sumą każdej grupy. Puste grupy pominięte. */
export function grupuj(pozycje: PozycjaKosztorysu[]): GrupaEtapu[] {
  return ETAPY.map((e) => {
    const p = pozycje.filter((x) => x.etap === e.id).sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
    return { etap: e.id, nazwa: e.nazwa, pozycje: p, suma: p.reduce((s, x) => s + wartoscPozycji(x), 0) };
  }).filter((g) => g.pozycje.length > 0);
}

/** Sumy kosztorysu (ceny w bazie są brutto 23%). */
export function sumy(pozycje: PozycjaKosztorysu[]) {
  const brutto = pozycje.reduce((s, x) => s + wartoscPozycji(x), 0);
  const netto = Math.round(brutto / 1.23);
  return { brutto, netto, vat: brutto - netto };
}

/** „10.2026” z daty ISO. */
export const miesiacRok = (iso: string) => (iso && iso.length >= 7 ? `${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '');

import zestawienie from '../../data/zestawienie-dom-w-anyzku-7e.json';
import type { Etap as EtapT } from '../db/schema';

/** Zapas na docinki i stłuczki dla pozycji z zestawienia (Archon podaje ilości prawie bez zapasu). */
export function zapasDlaPozycji(nazwa: string): number {
  const n = nazwa.toLowerCase();
  if (/dachówka ceramiczna, standardowa|bloczek|płyta styropianowa|wełna/.test(n)) return 0.03;
  return 0;
}

/** Pozycje zestawienia materiałów z projektu, gotowe do kosztorysu (bez cen = „brak ceny”). */
export function pozycjeZProjektu(projektId: string, teraz: string): Omit<PozycjaKosztorysu, 'id'>[] {
  return zestawienie.pozycje.map((z) => ({
    projektId, nazwa: z.nazwa, ilosc: z.ilosc, jednostka: z.jednostka, cenaJednGrosze: z.cenaGrosze ?? 0, zapas: zapasDlaPozycji(z.nazwa),
    etap: z.etap as EtapT, zrodloIlosci: 'projekt' as const, zrodloCeny: z.zrodloCeny ?? 'brak ceny', dataCeny: z.dataCeny ?? '', dodano: teraz,
  }));
}
export const ILE_W_ZESTAWIENIU = zestawienie.pozycje.length;
