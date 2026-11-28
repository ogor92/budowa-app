import type { Etap, PozycjaKosztorysu } from '../db/schema';

export const ETAPY: { id: Etap; nazwa: string }[] = [
  { id: 'inne', nazwa: 'Formalności i inne' },
  { id: 'fundamenty', nazwa: 'Fundamenty' },
  { id: 'stan-surowy', nazwa: 'Stan surowy' },
  { id: 'dach', nazwa: 'Dach' },
  { id: 'instalacje', nazwa: 'Instalacje' },
  { id: 'wykonczenie', nazwa: 'Wykończenie' },
];
export const nazwaEtapu = (e: Etap) => ETAPY.find((x) => x.id === e)?.nazwa ?? e;

export const JEDNOSTKI = ['szt.', 'm', 'm²', 'm³', 'kg', 't', 'worek', 'paczka', 'rolka', 'karton', 'wiadro', 'kpl.', 'l'];

export const wartoscPozycji = (p: Pick<PozycjaKosztorysu, 'ilosc' | 'cenaJednGrosze'>) => Math.round(p.ilosc * p.cenaJednGrosze);
export const brakCeny = (p: PozycjaKosztorysu) => p.cenaJednGrosze === 0 && p.zrodloCeny === 'brak ceny';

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
