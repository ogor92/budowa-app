import type { PozycjaKosztorysu } from '../db/schema';
import { grupuj, sumy, wartoscPozycji } from './kosztorys';

/** Kosztorys do Excela: grupy etapów, wartości jako formuły (ilość × cena), sumy na dole. */
export async function kosztorysXlsx(projekt: string, pozycje: PozycjaKosztorysu[]): Promise<Uint8Array> {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Budowa';
  const ws = wb.addWorksheet('Kosztorys', { views: [{ state: 'frozen', ySplit: 4 }], pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  ws.columns = [
    { key: 'lp', width: 6 }, { key: 'nazwa', width: 44 }, { key: 'ilosc', width: 11 }, { key: 'jedn', width: 9 },
    { key: 'cena', width: 14 }, { key: 'wartosc', width: 16 }, { key: 'zrodlo', width: 42 }, { key: 'data', width: 10 },
  ];
  const zl = '#,##0.00 "zł"';
  ws.getCell('A1').value = `Kosztorys materiałów – ${projekt}`;
  ws.getCell('A1').font = { bold: true, size: 14 };
  ws.getCell('A2').value = `Ceny brutto (VAT 23%). Wygenerowano ${new Date().toLocaleDateString('pl-PL')}.`;
  ws.getCell('A2').font = { color: { argb: 'FF5F636B' } };
  const naglowek = ws.getRow(4);
  naglowek.values = ['Lp.', 'Pozycja', 'Ilość', 'Jedn.', 'Cena jedn.', 'Wartość', 'Źródło ceny', 'Data ceny'];
  naglowek.font = { bold: true };
  naglowek.border = { bottom: { style: 'thin' } };

  let wiersz = 5, lp = 1;
  const wierszeSum: number[] = [];
  for (const g of grupuj(pozycje)) {
    const rG = ws.getRow(wiersz);
    rG.getCell(1).value = g.nazwa;
    rG.font = { bold: true };
    rG.eachCell({ includeEmpty: true }, (c) => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4F3EF' } }; });
    for (let c = 1; c <= 8; c++) rG.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4F3EF' } };
    const wierszGrupy = wiersz;
    wiersz++;
    const od = wiersz;
    for (const p of g.pozycje) {
      const r = ws.getRow(wiersz);
      r.values = [lp++, p.nazwa, p.ilosc, p.jednostka, p.cenaJednGrosze / 100, null, p.zrodloCeny, p.dataCeny ? new Date(`${p.dataCeny}T00:00:00Z`) : ''];
      r.getCell(8).numFmt = 'mm.yyyy';
      r.getCell(6).value = { formula: p.zapas ? `ROUND(C${wiersz}*${1 + p.zapas}*E${wiersz},2)` : `ROUND(C${wiersz}*E${wiersz},2)`, result: wartoscPozycji(p) / 100 };
      r.getCell(5).numFmt = zl;
      r.getCell(6).numFmt = zl;
      wiersz++;
    }
    rG.getCell(6).value = { formula: `SUM(F${od}:F${wiersz - 1})`, result: g.suma / 100 };
    rG.getCell(6).numFmt = zl;
    wierszeSum.push(wierszGrupy);
  }
  const s = sumy(pozycje);
  wiersz++;
  const sumaFormula = wierszeSum.map((r) => `F${r}`).join('+') || '0';
  const rB = ws.getRow(wiersz + 2);
  ws.getRow(wiersz).values = [null, null, null, null, 'Netto', null];
  ws.getRow(wiersz).getCell(6).value = { formula: `ROUND(F${wiersz + 2}/1.23,2)`, result: s.netto / 100 };
  ws.getRow(wiersz + 1).values = [null, null, null, null, 'VAT 23%', null];
  ws.getRow(wiersz + 1).getCell(6).value = { formula: `F${wiersz + 2}-F${wiersz}`, result: s.vat / 100 };
  rB.values = [null, null, null, null, 'Razem brutto', null];
  rB.getCell(6).value = { formula: sumaFormula, result: s.brutto / 100 };
  rB.font = { bold: true };
  for (const r of [wiersz, wiersz + 1, wiersz + 2]) ws.getRow(r).getCell(6).numFmt = zl;
  rB.getCell(5).border = { top: { style: 'thin' } };
  rB.getCell(6).border = { top: { style: 'thin' } };
  const buf = await wb.xlsx.writeBuffer();
  return new Uint8Array(buf as ArrayBuffer);
}
