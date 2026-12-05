import { describe, expect, it } from 'vitest';
import type { PozycjaKosztorysu, UruchomienieKalkulatora } from '../db/schema';
import { kosztorysNaEtapyArchon, pokrycie, porownajIlosci, roznicaProc, wynikiWKosztorysie } from './porownanie';

const poz = (etap: PozycjaKosztorysu['etap'], ilosc: number, cena: number): PozycjaKosztorysu => ({ projektId: 'x', nazwa: 'p', ilosc, jednostka: 'szt.', cenaJednGrosze: cena, zapas: 0, etap, zrodloIlosci: 'reczna', zrodloCeny: '', dataCeny: '', dodano: '' });
const run = (kalkulator: string, materialy: unknown[]): UruchomienieKalkulatora => ({ projektId: 'x', kalkulator, wersjaWzoru: 1, wejscie: {}, wynik: { materialy }, data: '' });

describe('porównanie z Archon', () => {
  it('kosztorys na etapy Archon, netto', () => {
    // 1230 zł brutto fundamenty + 2460 zł brutto dach → SSZ 3000 zł netto; 123 zł wykończenie → 100 zł; jedna bez ceny
    const w = kosztorysNaEtapyArchon([poz('fundamenty', 1, 123000), poz('dach', 2, 123000), poz('wykonczenie', 1, 12300), poz('inne', 1, 0)]);
    expect(w).toEqual({ ssz: 300000, wykonczenie: 10000, instalacje: 0, razem: 310000, zCena: 3, bezCeny: 1 });
  });
  it('nowe etapy: okna do SSZ, elewacja do wykończenia, przyłącza tylko do razem', () => {
    const w = kosztorysNaEtapyArchon([poz('okna', 1, 123000), poz('elewacja', 1, 123000), poz('przylacza', 1, 123000)]);
    expect(w).toEqual({ ssz: 100000, wykonczenie: 100000, instalacje: 0, razem: 300000, zCena: 3, bezCeny: 0 });
  });
  it('pokrycie w %', () => {
    expect(pokrycie(6343900, 35360000)).toBe(18);
    expect(pokrycie(1, 0)).toBe(0);
    expect(pokrycie(2, 1)).toBe(100);
  });
  it('ilości z wyników kalkulatorów (mur i styropian w m²)', () => {
    const w = porownajIlosci({
      bloczki: [run('bloczki', [{ id: 'bloczek', nazwa: 'H+H 24 cm (62,5×25)', ilosc: 900 }])],
      elewacja: [run('elewacja', [{ id: 'eps', nazwa: 'Styropian biały 20 cm (paczka 0,3 m³)', ilosc: 135 }])],
      poddasze: [run('poddasze', [{ id: 'welna1', nazwa: 'Wełna mineralna 15 cm, rolka 4,5 m²', ilosc: 24 }, { id: 'welna2', nazwa: 'Wełna mineralna 10 cm, rolka 6,0 m²', ilosc: 18 }])],
    }, { bloczki: 900, eps: 43.22, dachowka: 185.42, welna: 208.59, beton: 48.58 });
    expect(w[0].program).toBe(140.63); // 900 ÷ 6,4
    expect(w[0].archon).toBe(140.63);
    expect(roznicaProc(w[0])).toBe(0);
    expect(w[1].program).toBe(202.5); // 135 × 0,3 ÷ 0,20
    expect(w[1].archon).toBe(216.1); // 43,22 ÷ 0,20
    expect(roznicaProc(w[1])).toBe(-6);
    expect(w[2].program).toBeNull();
    expect(roznicaProc(w[2])).toBeNull();
    expect(w[3].program).toBe(216); // 24 × 4,5 + 18 × 6
  });
  it('inny bloczek i inna grubość styropianu też są porównywane (powierzchnia), z dopiskiem', () => {
    const w = porownajIlosci({
      bloczki: [run('bloczki', [{ id: 'bloczek', nazwa: 'Pustak ceramiczny 25 P+W', ilosc: 1072 }])],
      elewacja: [run('elewacja', [{ id: 'eps', nazwa: 'Styropian biały 15 cm (paczka 0,3 m³)', ilosc: 100 }])],
    }, { bloczki: 640, eps: 40 });
    expect(w[0].program).toBe(100); // 1072 ÷ 10,72
    expect(w[0].archon).toBe(100); // 640 ÷ 6,4
    expect(w[0].uwaga).toContain('Pustak ceramiczny');
    expect(w[1].program).toBe(200); // 100 × 0,3 ÷ 0,15
    expect(w[1].uwaga).toContain('15 cm');
  });
  it('sumuje wyniki z kosztorysu (parter + poddasze), pomija usunięte', () => {
    const r1 = { ...run('bloczki', [{ id: 'bloczek', nazwa: 'H+H 24 cm (62,5×25)', ilosc: 320 }]), id: 1 };
    const r2 = { ...run('bloczki', [{ id: 'bloczek', nazwa: 'H+H 24 cm (62,5×25)', ilosc: 320 }]), id: 2 };
    const usuniety = { ...run('bloczki', [{ id: 'bloczek', nazwa: 'H+H 24 cm (62,5×25)', ilosc: 999 }]), id: 3 };
    const pozycje = [{ ...poz('stan-surowy', 320, 0), calcRunId: 1 }, { ...poz('stan-surowy', 320, 0), calcRunId: 2 }];
    const wyniki = wynikiWKosztorysie([r1, r2, usuniety], pozycje);
    expect(wyniki.bloczki).toHaveLength(2);
    expect(porownajIlosci(wyniki)[0].program).toBe(100); // 640 ÷ 6,4
  });
});
