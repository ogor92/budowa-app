import { describe, expect, it } from 'vitest';
import type { PozycjaKosztorysu } from '../db/schema';
import { grupuj, sumy } from './kosztorys';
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
