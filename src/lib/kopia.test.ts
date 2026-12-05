import { describe, expect, it } from 'vitest';
import { odczytajKopie } from './kopia';
import { pustyRzut } from './rzut';
import { rzutWzorcowy } from './rzutWzorcowy';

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
  it('sprawdza rzuty: brak liczb, złe punkty, NaN (null) w meblach', () => {
    const rzut = { id: 'p:parter', projektId: 'p', kondygnacja: 'parter', wysokosc: 2.6, sciany: [{ id: 's', a: { x: 0, y: 0 }, b: { x: 4, y: 0 }, typ: 'zewn' }], otwory: [], pokoje: [] };
    expect(typeof odczytajKopie(JSON.stringify({ ...dobra, rzuty: [rzut] }))).toBe('object');
    expect(odczytajKopie(JSON.stringify({ ...dobra, rzuty: 'x' }))).toContain('rzuty');
    expect(odczytajKopie(JSON.stringify({ ...dobra, rzuty: [{ ...rzut, sciany: undefined }] }))).toContain('rzut');
    expect(odczytajKopie(JSON.stringify({ ...dobra, rzuty: [{ ...rzut, sciany: [{ id: 's', a: { x: 0 }, b: { x: 1, y: 1 }, typ: 'zewn' }] }] }))).toContain('rzut');
    expect(odczytajKopie(JSON.stringify({ ...dobra, rzuty: [{ ...rzut, meble: [{ rodzaj: 'szafa', x: NaN, y: 1, szer: 1, gl: 1, wys: 1, obrot: 0 }] }] }))).toContain('rzut');
    expect(odczytajKopie(JSON.stringify({ ...dobra, pozycje: [{ ...dobra.pozycje[0], ilosc: NaN }] }))).toContain('uszkodzony');
  });
  it('przyjmuje prawdziwe rzuty z karty (parter i poddasze)', () => {
    const rzuty = (['parter', 'poddasze'] as const).map((k) => rzutWzorcowy('dom-w-anyzku-7e', k, pustyRzut('dom-w-anyzku-7e', k)));
    expect(typeof odczytajKopie(JSON.stringify({ ...dobra, rzuty }))).toBe('object');
  });
});
