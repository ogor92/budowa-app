import type { Etap, PozycjaKosztorysu, UruchomienieKalkulatora } from '../db/schema';
import { wartoscPozycji } from './kosztorys';
import type { IlosciBiura } from '../projekt';

/** Etapy Archon → etapy kosztorysu programu. */
export const ETAPY_ARCHON: Record<'ssz' | 'wykonczenie' | 'instalacje', Etap[]> = {
  ssz: ['fundamenty', 'stan-surowy', 'dach', 'okna'],
  wykonczenie: ['elewacja', 'wykonczenie'],
  instalacje: ['instalacje'],
};

/** Suma pozycji z ceną na etapy Archon, netto (ceny w bazie są brutto 23%), w groszach. „Inne” liczą się tylko do razem. */
export function kosztorysNaEtapyArchon(pozycje: PozycjaKosztorysu[]): { ssz: number; wykonczenie: number; instalacje: number; razem: number; zCena: number; bezCeny: number } {
  const w = { ssz: 0, wykonczenie: 0, instalacje: 0, razem: 0, zCena: 0, bezCeny: 0 };
  for (const p of pozycje) {
    if (!(p.cenaJednGrosze > 0)) { w.bezCeny++; continue; }
    w.zCena++;
    const netto = wartoscPozycji(p) / 1.23;
    w.razem += netto;
    for (const k of ['ssz', 'wykonczenie', 'instalacje'] as const) if (ETAPY_ARCHON[k].includes(p.etap)) w[k] += netto;
  }
  for (const k of ['ssz', 'wykonczenie', 'instalacje', 'razem'] as const) w[k] = Math.round(w[k]);
  return w;
}

/** Procent pokrycia (0–100, zaokrąglony); brak odniesienia → 0. */
export const pokrycie = (wartosc: number, odniesienie: number) => (odniesienie > 0 ? Math.min(100, Math.round((wartosc / odniesienie) * 100)) : 0);

type Mat = { id: string; nazwa: string; ilosc: number };
const materialy = (r?: UruchomienieKalkulatora): Mat[] => ((r?.wynik as { materialy?: Mat[] } | undefined)?.materialy ?? []);
const rolkaM2 = (nazwa: string) => { const m = /rolka ([\d,]+) m²/.exec(nazwa); return m ? Number(m[1].replace(',', '.')) : 0; };

export interface WierszIlosci { nazwa: string; archon: number | null; jedn: string; program: number | null; kalkulator: string; nazwaKalk: string; uwaga?: string }

/**
 * Ilości z zestawienia Archon obok ostatniego wyniku kalkulatora (zapisanego przy „Dodaj do kosztorysu”).
 * Archon podaje dachówkę w sztukach (12,5 szt./m²) – porównujemy w m².
 */
export function porownajIlosci(ostatnie: Record<string, UruchomienieKalkulatora | undefined>, ref: IlosciBiura = {}): WierszIlosci[] {
  const m = (k: string, id: string) => materialy(ostatnie[k]).find((x) => x.id === id);
  const bloczek = m('bloczki', 'bloczek');
  const hh24 = bloczek && /H\+H 24/.test(bloczek.nazwa) ? bloczek.ilosc : null;
  const eps = m('elewacja', 'eps');
  const welna = materialy(ostatnie.poddasze).filter((x) => x.id === 'welna1' || x.id === 'welna2');
  return [
    { nazwa: 'Bloczek H+H 24 cm', archon: ref.bloczki ?? null, jedn: 'szt.', program: hh24, kalkulator: 'bloczki', nazwaKalk: 'Bloczki (z rzutu)', uwaga: 'zestawienie: parter i poddasze ze szczytami' },
    { nazwa: 'Styropian fasadowy 20 cm', archon: ref.eps ?? null, jedn: 'm³', program: eps && /20 cm/.test(eps.nazwa) ? Math.round(eps.ilosc * 0.3 * 100) / 100 : null, kalkulator: 'elewacja', nazwaKalk: 'Docieplenie elewacji' },
    { nazwa: 'Dachówka ceramiczna', archon: ref.dachowka ?? null, jedn: 'm²', program: m('dach', 'pokrycie')?.ilosc ?? null, kalkulator: 'dach', nazwaKalk: 'Powierzchnia dachu', uwaga: 'zestawienie: sztuki ÷ 12,5 szt./m²' },
    { nazwa: 'Wełna mineralna (obie warstwy)', archon: ref.welna ?? null, jedn: 'm²', program: welna.length ? Math.round(welna.reduce((s, x) => s + x.ilosc * rolkaM2(x.nazwa), 0) * 100) / 100 : null, kalkulator: 'poddasze', nazwaKalk: 'Ocieplenie poddasza' },
    { nazwa: 'Beton C20/25', archon: ref.beton ?? null, jedn: 'm³', program: m('beton', 'beton')?.ilosc ?? null, kalkulator: 'beton', nazwaKalk: 'Beton na fundamenty', uwaga: 'zestawienie liczy też strop, wieńce i schody' },
  ];
}

/** Różnica programu względem Archon w % (zaokrąglona); null gdy brak danych. */
export const roznicaProc = (w: WierszIlosci) => (w.program == null || w.archon == null || !(w.archon > 0) ? null : Math.round(((w.program - w.archon) / w.archon) * 100));
