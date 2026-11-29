export type Motyw = 'jasny' | 'ciemny' | 'systemowy';
const KLUCZ = 'motyw';

export function wczytajMotyw(): Motyw {
  try {
    const m = localStorage.getItem(KLUCZ);
    if (m === 'jasny' || m === 'ciemny' || m === 'systemowy') return m;
  } catch { /* brak dostępu do localStorage */ }
  return 'ciemny'; // od 0.12 domyślnie „Plan nocny”
}

export function zastosujMotyw(m: Motyw) {
  const ciemny = m === 'ciemny' || (m === 'systemowy' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = ciemny ? 'dark' : 'light';
}

export function ustawMotyw(m: Motyw) {
  try { localStorage.setItem(KLUCZ, m); } catch { /* ignoruj */ }
  zastosujMotyw(m);
}
