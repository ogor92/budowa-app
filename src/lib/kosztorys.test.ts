import { describe, expect, it } from 'vitest';
import type { PozycjaKosztorysu } from '../db/schema';
import { grupuj, iloscZZapasem, sumy, wartoscPozycji } from './kosztorys';
import { kosztorysXlsx } from './eksportExcel';

const poz = (id: number, etap: PozycjaKosztorysu['etap'], ilosc: number, cena: number): PozycjaKosztorysu => ({
  id, projektId: 'p', nazwa: `p${id}`, ilosc, jednostka: 'szt.', cenaJednGrosze: cena, zapas: 0, etap,
  zrodloIlosci: 'reczna', zrodloCeny: 'x', dataCeny: '2026-10-01', dodano: '',
});

describe('kosztorys', () => {
  const lista = [poz(3, 'stan-surowy', 721, 1620), poz(1, 'fundamenty', 9.5, 41500), poz(2, 'fundamenty', 430, 419), poz(4, 'stan-surowy', 16, 2225)];

  it('grupuje w kolejności budowy z sumami', () => {
    const g = grupuj(lista);
    expect(g.map((x) => x.etap)).toEqual(['fundamenty', 'stan-surowy']);
    expect(g[0].suma).toBe(394250 + 180170);
    expect(g[1].suma).toBe(1168020 + 35600);
  });

  it('sumy jak na makiecie wydruku', () => {
    expect(sumy(lista)).toEqual({ brutto: 1778040, netto: 1445561, vat: 332479 });
  });

  it('eksport do Excela tworzy plik xlsx z formułami', async () => {
    const plik = await kosztorysXlsx('Test', lista);
    expect(plik.length).toBeGreaterThan(1000);
    expect(String.fromCharCode(plik[0], plik[1])).toBe('PK'); // xlsx = zip
    const { default: ExcelJS } = await import('exceljs');
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(plik.buffer as ArrayBuffer);
    const ws = wb.getWorksheet('Kosztorys')!;
    const wartosci = ws.getColumn(6).values.filter((v) => v && typeof v === 'object') as { formula: string; result: number }[];
    expect(wartosci.at(-1)!.result).toBeCloseTo(17780.4, 2);
  });
});

describe('zapas w wartości pozycji', () => {
  it('3% zapasu zwiększa wartość (100 m² × 50,00 zł → 5150,00 zł)', () => {
    expect(iloscZZapasem({ ilosc: 100, zapas: 0.03 })).toBeCloseTo(103, 9);
    expect(wartoscPozycji({ ilosc: 100, cenaJednGrosze: 5000, zapas: 0.03 })).toBe(515000);
  });
  it('bez zapasu – ilość × cena jak dotąd', () => {
    expect(wartoscPozycji({ ilosc: 12.5, cenaJednGrosze: 1999 })).toBe(24988);
    expect(wartoscPozycji({ ilosc: 12.5, cenaJednGrosze: 1999, zapas: 0 })).toBe(24988);
  });
  it('sumy kosztorysu liczą zapas', () => {
    const p = { ilosc: 10, cenaJednGrosze: 1000, zapas: 0.1 } as PozycjaKosztorysu;
    expect(sumy([p]).brutto).toBe(11000);
  });
});
