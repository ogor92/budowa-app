/** Nazwy pomieszczeń z tabeli na karcie projektu: co już jest na rzucie, co pasuje metrażem, czego brakuje. */

export const BEZ_NAZWY = /^Pomieszczenie \d+$/;
const male = (t: string) => t.toLocaleLowerCase('pl');

/** Czy pozycja karty jest już na rzucie: pokój o tej nazwie albo strefa, której nazwa ją zawiera („Salon + jadalnia + kuchnia”). */
function naRzucie(nazwa: string, nazwyPokoi: string[], ile: number): boolean {
  // Ta sama nazwa kilka razy w karcie (Korytarz 3,11 i 1,00) – liczymy wystąpienia.
  const trafienia = nazwyPokoi.reduce((a, n) => a + (male(n) === male(nazwa) ? 1 : male(n).includes(' + ') && ` + ${male(n)} + `.includes(` + ${male(nazwa)} + `) ? 1 : 0), 0);
  return trafienia >= ile;
}

export interface WierszKarty { nr: number; nazwa: string; pole: number; naRzucie: boolean; tenPokoj: boolean; roznica: number | null; najblizej: boolean }

/** Wiersze listy dla zaznaczonego pokoju (pole w m²): numer z karty, czy już użyta, różnica metrażu, najbliższa wolna. */
export function wierszeKarty(karta: [string, number][], pokoje: { id: string; nazwa: string }[], wybranyId: string | null, poleWybranego: number | null): WierszKarty[] {
  const inne = pokoje.filter((p) => p.id !== wybranyId).map((p) => p.nazwa);
  const ten = male(pokoje.find((p) => p.id === wybranyId)?.nazwa ?? '');
  let tenUzyty = false;
  const wiersze = karta.map(([nazwa, pole], i) => {
    const ktora = karta.slice(0, i + 1).filter(([n]) => male(n) === male(nazwa)).length;
    const uzyta = naRzucie(nazwa, inne, ktora);
    // zaznaczony pokój już ma tę nazwę – pierwsza wolna pozycja o tej nazwie to „ten pokój”
    const tenPokoj = !uzyta && !tenUzyty && male(nazwa) === ten;
    if (tenPokoj) tenUzyty = true;
    return { nr: i + 1, nazwa, pole, naRzucie: uzyta, tenPokoj, roznica: poleWybranego == null ? null : Math.round((pole - poleWybranego) * 100) / 100, najblizej: false };
  });
  if (poleWybranego != null) {
    const wolne = tenUzyty ? [] : wiersze.filter((w) => !w.naRzucie).sort((a, b) => Math.abs(a.pole - poleWybranego) / a.pole - Math.abs(b.pole - poleWybranego) / b.pole);
    if (wolne[0]) wolne[0].najblizej = true;
  }
  return [...wiersze].sort((a, b) => Number(b.tenPokoj) - Number(a.tenPokoj) || Number(b.najblizej) - Number(a.najblizej) || Number(a.naRzucie) - Number(b.naRzucie) || a.nr - b.nr);
}

/** Pozycje karty, których nie ma na rzucie (do paska „Brakuje na rzucie”). */
export function brakujaceZKarty(karta: [string, number][], pokoje: { nazwa: string }[]): [string, number][] {
  const nazwy = pokoje.map((p) => p.nazwa);
  return karta.filter(([n], i) => !naRzucie(n, nazwy, karta.slice(0, i + 1).filter(([x]) => male(x) === male(n)).length));
}
