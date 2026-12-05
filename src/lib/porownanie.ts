import type { Etap, PozycjaKosztorysu, UruchomienieKalkulatora } from '../db/schema';
import { wartoscPozycji } from './kosztorys';
import type { IlosciBiura } from '../projekt';
import { TYPY_BLOCZKOW } from '../calculators/bloczki';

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
const r2 = (v: number) => Math.round(v * 100) / 100;
/** Paczka styropianu w kalkulatorze elewacji (m³). */
const PACZKA_EPS_M3 = 0.3;

/**
 * Wyniki kalkulatorów, które są teraz w kosztorysie (pozycje z `calcRunId`), pogrupowane wg kalkulatora.
 * Parter i poddasze liczone osobno → oba wyniki się sumują; wynik, którego pozycje usunięto, się nie liczy.
 */
export function wynikiWKosztorysie(kalk: UruchomienieKalkulatora[], pozycje: PozycjaKosztorysu[]): Record<string, UruchomienieKalkulatora[]> {
  const aktywne = new Set(pozycje.map((p) => p.calcRunId).filter((v): v is number => v != null));
  const w: Record<string, UruchomienieKalkulatora[]> = {};
  for (const r of kalk) if (r.id != null && aktywne.has(r.id)) (w[r.kalkulator] ??= []).push(r);
  return w;
}

export interface WierszIlosci { nazwa: string; archon: number | null; jedn: string; program: number | null; kalkulator: string; nazwaKalk: string; uwaga?: string }

/**
 * Ilości z zestawienia biura obok sumy wyników kalkulatorów, które są w kosztorysie.
 * Mur i styropian porównujemy w m² (powierzchnia), więc inny bloczek albo inna grubość styropianu niż w projekcie też się porównuje.
 * Archon podaje dachówkę w sztukach (12,5 szt./m²) – porównujemy w m².
 */
export function porownajIlosci(wyniki: Record<string, UruchomienieKalkulatora[] | undefined>, ref: IlosciBiura = {}): WierszIlosci[] {
  const wszystkie = (k: string, id: string) => (wyniki[k] ?? []).flatMap((r) => materialy(r).filter((x) => x.id === id));
  const suma = (lista: number[]) => (lista.length ? r2(lista.reduce((s, v) => s + v, 0)) : null);

  const naM2 = ref.bloczkiNaM2 ?? 6.4, grub = ref.epsGrubosc ?? 0.2;
  const bloczki = wszystkie('bloczki', 'bloczek').map((x) => ({ x, typ: TYPY_BLOCZKOW.find((t) => t.nazwa === x.nazwa) })).filter((b) => b.typ);
  const mur = suma(bloczki.map((b) => b.x.ilosc / b.typ!.sztNaM2));
  const inneBloczki = [...new Set(bloczki.map((b) => b.typ!.nazwa))].filter((n) => !/H\+H 24/.test(n));

  const eps = wszystkie('elewacja', 'eps').map((x) => ({ x, d: Number(/(\d+) cm/.exec(x.nazwa)?.[1] ?? 0) / 100 })).filter((e) => e.d > 0);
  const styropian = suma(eps.map((e) => (e.x.ilosc * PACZKA_EPS_M3) / e.d));
  const inneGrubosci = [...new Set(eps.map((e) => Math.round(e.d * 100)))].filter((d) => d !== Math.round(grub * 100));

  const welna = wszystkie('poddasze', 'welna1').concat(wszystkie('poddasze', 'welna2'));
  return [
    { nazwa: 'Ściany z bloczków (powierzchnia)', archon: ref.bloczki != null ? r2(ref.bloczki / naM2) : null, jedn: 'm²', program: mur, kalkulator: 'bloczki', nazwaKalk: 'Bloczki (z rzutu)',
      uwaga: `zestawienie: ${fmt(ref.bloczki)} szt. H+H 24 ÷ ${fmt(naM2)} szt./m²${inneBloczki.length ? `; u Ciebie: ${inneBloczki.join(', ')}` : ''}` },
    { nazwa: 'Styropian elewacji (powierzchnia)', archon: ref.eps != null ? r2(ref.eps / grub) : null, jedn: 'm²', program: styropian, kalkulator: 'elewacja', nazwaKalk: 'Docieplenie elewacji',
      uwaga: `zestawienie: ${fmt(ref.eps)} m³ przy ${Math.round(grub * 100)} cm${inneGrubosci.length ? `; u Ciebie: ${inneGrubosci.join(', ')} cm` : ''}` },
    { nazwa: 'Dachówka ceramiczna', archon: ref.dachowka ?? null, jedn: 'm²', program: suma(wszystkie('dach', 'pokrycie').map((x) => x.ilosc)), kalkulator: 'dach', nazwaKalk: 'Powierzchnia dachu', uwaga: 'zestawienie: sztuki ÷ 12,5 szt./m²' },
    { nazwa: 'Wełna mineralna (obie warstwy)', archon: ref.welna ?? null, jedn: 'm²', program: suma(welna.map((x) => x.ilosc * rolkaM2(x.nazwa))), kalkulator: 'poddasze', nazwaKalk: 'Ocieplenie poddasza', uwaga: 'program: rolki przeliczone na m²' },
    { nazwa: 'Beton C20/25', archon: ref.beton ?? null, jedn: 'm³', program: suma(wszystkie('beton', 'beton').map((x) => x.ilosc)), kalkulator: 'beton', nazwaKalk: 'Beton na fundamenty', uwaga: 'zestawienie liczy też strop, wieńce i schody' },
  ];
}

const fmt = (v?: number) => (v == null ? '–' : v.toLocaleString('pl-PL', { maximumFractionDigits: 2 }));

/** Różnica programu względem Archon w % (zaokrąglona); null gdy brak danych. */
export const roznicaProc = (w: WierszIlosci) => (w.program == null || w.archon == null || !(w.archon > 0) ? null : Math.round(((w.program - w.archon) / w.archon) * 100));
