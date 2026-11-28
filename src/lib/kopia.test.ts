import { describe, expect, it } from 'vitest';
import { odczytajKopie } from './kopia';

const dobra = {
  wersja: 1, data: '2026-11-28T12:00:00Z', projekty: [], ceny: [], kalkulacje: [],
  pozycje: [{ id: 1, projektId: 'p', nazwa: 'Bloczek', ilosc: 10, jednostka: 'szt.', cenaJednGrosze: 1620, zapas: 0, etap: 'stan-surowy', zrodloIlosci: 'reczna', zrodloCeny: 'x', dataCeny: '', dodano: '' }],
};

describe('odczytajKopie', () => {
  it('przyjmuje poprawną kopię', () => {
    const k = odczytajKopie(JSON.stringify(dobra));
    expect(typeof k).toBe('object');
  });
  it('odrzuca zły JSON, obcy plik i uszkodzoną pozycję', () => {
    expect(odczytajKopie('{nie json')).toContain('błędny JSON');
    expect(odczytajKopie(JSON.stringify({ a: 1 }))).toContain('nie jest plik kopii');
    expect(odczytajKopie(JSON.stringify({ ...dobra, ceny: undefined }))).toContain('ceny');
    expect(odczytajKopie(JSON.stringify({ ...dobra, pozycje: [{ nazwa: 1 }] }))).toContain('uszkodzony');
  });
});
