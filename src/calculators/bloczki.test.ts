import { describe, expect, it } from 'vitest';
import { liczBloczki } from './bloczki';

describe('liczBloczki', () => {
  it('gazobeton 24: 42 × 2,8 − 18,5 m², zapas 3%', () => {
    const w = liczBloczki({ dlugoscM: 42, wysokoscM: 2.8, otworyM2: 18.5, typId: 'gb24', zapas: 0.03 });
    expect(w.bledy).toEqual({});
    expect(w.scianaNettoM2).toBe(99.1);
    // 99,1 × 7,06 × 1,03 = 720,64 → 721
    expect(w.sztuki).toBe(721);
    // 99,1 × 4 = 396,4 kg → 16 worków
    expect(w.worki).toBe(16);
    expect(w.kosztBloczkowGrosze).toBe(721 * 1620);
    expect(w.kosztZaprawyGrosze).toBe(16 * 25 * 89);
  });

  it('pełna ściana bez otworów: 10 m × 2,5 m, ceramika, zapas 5%', () => {
    const w = liczBloczki({ dlugoscM: 10, wysokoscM: 2.5, otworyM2: 0, typId: 'cer25', zapas: 0.05 });
    // 25 × 10,72 × 1,05 = 281,4 → 282
    expect(w.sztuki).toBe(282);
    // 100 kg → 4 worki dokładnie
    expect(w.worki).toBe(4);
  });

  it('wynik dokładnie całkowity nie jest zawyżany przez błąd zmiennoprzecinkowy', () => {
    // 10 m² × 15,02 = 150,2 → 151
    const w = liczBloczki({ dlugoscM: 4, wysokoscM: 2.5, otworyM2: 0, typId: 'sil24', zapas: 0 });
    expect(w.sztuki).toBe(151);
  });

  it('otwory większe niż ściana → błąd i zerowy wynik', () => {
    const w = liczBloczki({ dlugoscM: 5, wysokoscM: 2, otworyM2: 12, typId: 'gb24', zapas: 0.03 });
    expect(w.bledy.otworyM2).toBe('Otwory są większe niż ściana.');
    expect(w.sztuki).toBe(0);
  });

  it('zerowa lub pusta długość → błąd', () => {
    expect(liczBloczki({ dlugoscM: 0, wysokoscM: 2.8, otworyM2: 0, typId: 'gb24', zapas: 0.03 }).bledy.dlugoscM).toBeTruthy();
    expect(liczBloczki({ dlugoscM: NaN, wysokoscM: 2.8, otworyM2: 0, typId: 'gb24', zapas: 0.03 }).bledy.dlugoscM).toBeTruthy();
  });

  it('nieznany typ bloczka → błąd', () => {
    expect(liczBloczki({ dlugoscM: 10, wysokoscM: 2.8, otworyM2: 0, typId: 'xyz', zapas: 0.03 }).bledy.typId).toBeTruthy();
  });
});
