/** Parsuje liczbę wpisaną po polsku ("2,80", "1 200,5"). Pusta lub błędna wartość → NaN. */
export function parsePl(input: string): number {
  const cleaned = input.replace(/\s/g, '').replace(',', '.');
  if (cleaned === '') return NaN;
  return Number(cleaned);
}

/** Formatuje liczbę po polsku z podaną liczbą miejsc po przecinku. */
export function fmtPl(value: number, decimals = 2): string {
  return value.toLocaleString('pl-PL', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    // Zawsze grupuj tysiące (9 785,53 zamiast 9785,53), żeby kolumny liczb się wyrównywały.
    useGrouping: 'always',
  } as Intl.NumberFormatOptions);
}

/** Kwoty trzymamy w groszach jako liczby całkowite, żeby uniknąć błędów zaokrągleń. */
export function toGrosze(zl: number): number {
  return Math.round(zl * 100);
}

export function fmtZl(grosze: number): string {
  return `${fmtPl(grosze / 100, 2)} zł`;
}

/** Ceny w bazie są brutto 23%. Przeliczenie na inną stawkę VAT (np. 8% przy usłudze z materiałem). */
export function bruttoAtVat(brutto23Grosze: number, vatPercent: 8 | 23): number {
  const netto = brutto23Grosze / 1.23;
  return Math.round(netto * (1 + vatPercent / 100));
}

export function nettoFrom23(brutto23Grosze: number): number {
  return Math.round(brutto23Grosze / 1.23);
}
