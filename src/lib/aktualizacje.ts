import { useSyncExternalStore } from 'react';
import { isTauri } from '@tauri-apps/api/core';

/**
 * Aktualizacje programu na Windows (Tauri updater).
 * Jedno kliknięcie: sprawdza, a jeśli jest nowa wersja – od razu pobiera, instaluje i uruchamia ponownie.
 * W przeglądarce (PWA) aktualizacja dzieje się sama przy odświeżeniu.
 */

export type StanAktualizacji =
  | { faza: 'bezczynny' }
  | { faza: 'sprawdzam' }
  | { faza: 'aktualna'; sprawdzono: string }
  | { faza: 'dostepna'; wersja: string }
  | { faza: 'pobieram'; wersja: string; pobrano: number; razem: number | null }
  | { faza: 'instaluje'; wersja: string }
  | { faza: 'blad'; komunikat: string };

export const WERSJA: string = __APP_VERSION__;
// W trybie deweloperskim ?demo-aktualizacji pozwala obejrzeć wygląd stanów bez Windowsa.
const DEMO = import.meta.env.DEV && new URLSearchParams(location.search).has('demo-aktualizacji');
export const JEST_APLIKACJA = isTauri() || DEMO;
export const ADRES_INSTALATORA = 'https://github.com/ogor92/budowa-app/releases/latest';

let stan: StanAktualizacji = { faza: 'bezczynny' };
const sluchacze = new Set<() => void>();
function ustaw(s: StanAktualizacji) {
  stan = s;
  sluchacze.forEach((f) => f());
}

if (DEMO) (window as unknown as Record<string, unknown>).__stanAktualizacji = ustaw;

export function useAktualizacje(): StanAktualizacji {
  return useSyncExternalStore(
    (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
    () => stan,
  );
}

function opisBledu(e: unknown): string {
  const t = String(e instanceof Error ? e.message : e);
  if (/network|fetch|connect|dns|timed out/i.test(t)) return 'Brak połączenia z internetem. Spróbuj za chwilę.';
  return `Nie udało się zaktualizować: ${t}`;
}

/** Ciche sprawdzenie przy starcie – pokazuje przycisk w górnym pasku, nic nie pobiera. */
export async function sprawdzWTle() {
  if (!JEST_APLIKACJA || stan.faza !== 'bezczynny') return;
  try {
    const { check } = await import('@tauri-apps/plugin-updater');
    const u = await check();
    if (u && stan.faza === 'bezczynny') ustaw({ faza: 'dostepna', wersja: u.version });
  } catch {
    /* brak internetu przy starcie – bez komunikatu */
  }
}

/** Kliknięcie przycisku: sprawdź → pobierz z paskiem postępu → zainstaluj → uruchom ponownie. */
export async function sprawdzIZaktualizuj() {
  if (!JEST_APLIKACJA) return;
  if (stan.faza === 'sprawdzam' || stan.faza === 'pobieram' || stan.faza === 'instaluje') return;
  ustaw({ faza: 'sprawdzam' });
  try {
    const { check } = await import('@tauri-apps/plugin-updater');
    const { relaunch } = await import('@tauri-apps/plugin-process');
    const u = await check();
    if (!u) {
      ustaw({ faza: 'aktualna', sprawdzono: new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }) });
      return;
    }
    let pobrano = 0;
    let razem: number | null = null;
    ustaw({ faza: 'pobieram', wersja: u.version, pobrano, razem });
    await u.downloadAndInstall((ev) => {
      if (ev.event === 'Started') {
        razem = ev.data.contentLength ?? null;
        ustaw({ faza: 'pobieram', wersja: u.version, pobrano, razem });
      } else if (ev.event === 'Progress') {
        pobrano += ev.data.chunkLength;
        ustaw({ faza: 'pobieram', wersja: u.version, pobrano, razem });
      } else if (ev.event === 'Finished') {
        ustaw({ faza: 'instaluje', wersja: u.version });
      }
    });
    ustaw({ faza: 'instaluje', wersja: u.version });
    await relaunch();
  } catch (e) {
    ustaw({ faza: 'blad', komunikat: opisBledu(e) });
  }
}

export function procent(s: StanAktualizacji): number | null {
  if (s.faza !== 'pobieram' || !s.razem) return null;
  return Math.min(100, Math.round((s.pobrano / s.razem) * 100));
}

export function mb(bajty: number): string {
  return (bajty / 1048576).toLocaleString('pl-PL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
