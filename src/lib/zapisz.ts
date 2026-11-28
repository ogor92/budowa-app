import { isTauri } from '@tauri-apps/api/core';

export interface Filtr { name: string; extensions: string[] }

/**
 * Zapis pliku: w programie na Windows – okno „Zapisz jako” i zapis na dysk,
 * w przeglądarce – zwykłe pobieranie do folderu Pobrane.
 * Zwraca ścieżkę (Windows), 'pobrano' (przeglądarka) albo null, gdy anulowano.
 */
export async function zapiszPlik(nazwa: string, dane: Uint8Array | string, filtr: Filtr, typMime: string): Promise<string | null> {
  const bajty = typeof dane === 'string' ? new TextEncoder().encode(dane) : dane;
  if (isTauri()) {
    const { save } = await import('@tauri-apps/plugin-dialog');
    const { writeFile } = await import('@tauri-apps/plugin-fs');
    const sciezka = await save({ defaultPath: nazwa, filters: [filtr] });
    if (!sciezka) return null;
    await writeFile(sciezka, bajty);
    return sciezka;
  }
  const url = URL.createObjectURL(new Blob([bajty as BlobPart], { type: typMime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nazwa;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'pobrano';
}
