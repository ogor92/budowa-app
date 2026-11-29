import { describe, expect, it } from 'vitest';
import type { PlanEtapu, PozycjaKosztorysu, Transza, Wydatek } from '../db/schema';
import { dodajMiesiace, nadchodzaceTransze, nrMiesiaca, opisTerminu, podsumuj, porownanieVat, wierszeBudzetu, zakresOsi } from './budzet';

const plan = (etap: PlanEtapu['etap'], zl: number, start?: string, koniec?: string): PlanEtapu => ({ id: `p:${etap}`, projektId: 'p', etap, planGrosze: zl * 100, start, koniec });
const tr = (miesiac: string, zl = 100000): Transza => ({ projektId: 'p', kwotaGrosze: zl * 100, warunek: '', miesiac });

describe('miesiące', () => {
  it('liczenie i przejście przez rok', () => {
    expect(dodajMiesiace('2027-11', 3)).toBe('2028-02');
    expect(dodajMiesiace('2027-01', -1)).toBe('2026-12');
    expect(nrMiesiaca('2028-01') - nrMiesiaca('2027-12')).toBe(1);
  });
  it('opis terminu jak na makiecie', () => {
    expect(opisTerminu('2027-01', '2027-03')).toBe('01–03.2027');
    expect(opisTerminu('2027-04', '2027-04')).toBe('04.2027');
    expect(opisTerminu('2027-11', '2028-03')).toBe('11.2027–03.2028');
    expect(opisTerminu('2027-05', '2027-02')).toBe('05.2027'); // koniec przed startem → sam start
    expect(opisTerminu(undefined, undefined)).toBe('');
  });
  it('oś harmonogramu: min. 12 miesięcy, obejmuje transze', () => {
    expect(zakresOsi([plan('fundamenty', 1, '2027-04', '2027-04')], [], '2026-11')).toEqual({ od: '2026-11', ile: 12 });
    expect(zakresOsi([plan('inne', 1, '2027-01', '2027-03'), plan('wykonczenie', 1, '2027-11', '2028-03')], [tr('2027-04')], '2026-11')).toEqual({ od: '2026-11', ile: 17 });
    // etap w przeszłości – oś zaczyna się od niego
    expect(zakresOsi([plan('inne', 1, '2026-08', '2026-09')], [], '2026-11')).toEqual({ od: '2026-08', ile: 12 });
    expect(zakresOsi([], [], '2026-11')).toEqual({ od: '2026-11', ile: 12 });
  });
});

describe('budżet (przykład z makiety)', () => {
  const plany = [plan('inne', 25000), plan('fundamenty', 60000), plan('stan-surowy', 170000), plan('dach', 80000), plan('instalacje', 90000), plan('wykonczenie', 160000)];
  const wydatki: Wydatek[] = [{ projektId: 'p', etap: 'inne', kwotaGrosze: 1800000, data: '2027-02-01', opis: 'projekt' }];
  const pozycje = [{ etap: 'stan-surowy', ilosc: 721, cenaJednGrosze: 1620 }] as PozycjaKosztorysu[];

  it('wiersze i podsumowanie', () => {
    const w = wierszeBudzetu(plany, pozycje, wydatki);
    expect(w[0]).toMatchObject({ etap: 'inne', wydaneGrosze: 1800000, procent: 72 });
    expect(w.find((x) => x.etap === 'stan-surowy')!.kosztorysGrosze).toBe(1168020);
    const s = podsumuj(65000000, 10, w);
    expect(s).toMatchObject({ rezerwa: 6500000, zaplanowane: 58500000, wydane: 1800000, zostalo: 63200000, planWRezerwie: false, wydatkiWRezerwie: false });
  });
  it('plan powyżej budżetu bez rezerwy → ostrzeżenie', () => {
    const s = podsumuj(60000000, 10, wierszeBudzetu(plany, [], []));
    expect(s.planWRezerwie).toBe(true);
  });
  it('VAT 23% vs 8% jak na makiecie', () => {
    expect(porownanieVat(1203620)).toEqual({ sam: 1203620, ekipa: 1056837, roznica: 146783 });
  });
});

describe('przypomnienia o transzach', () => {
  it('transza w ciągu miesiąca, numerowana wg kolejności', () => {
    const t = [tr('2027-09'), tr('2027-04'), tr('2027-08')];
    const p = nadchodzaceTransze(t, new Date(2027, 6, 10)); // 10 lipca 2027
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ nr: 2, dni: 22 });
    expect(nadchodzaceTransze(t, new Date(2027, 2, 15))[0].dni).toBe(17);
    expect(nadchodzaceTransze(t, new Date(2027, 4, 1))).toHaveLength(0);
  });
});
