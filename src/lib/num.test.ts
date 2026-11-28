import { describe, expect, it } from 'vitest';
import { bruttoAtVat, nettoFrom23, parsePl } from './num';

describe('parsePl', () => {
  it('przecinek i spacje', () => {
    expect(parsePl('2,80')).toBe(2.8);
    expect(parsePl('1 200,5')).toBe(1200.5);
    expect(parsePl('')).toBeNaN();
    expect(parsePl('abc')).toBeNaN();
  });
});

describe('VAT', () => {
  it('123 zł brutto 23% → 100 zł netto → 108 zł przy 8%', () => {
    expect(nettoFrom23(12300)).toBe(10000);
    expect(bruttoAtVat(12300, 8)).toBe(10800);
    expect(bruttoAtVat(12300, 23)).toBe(12300);
  });
});
