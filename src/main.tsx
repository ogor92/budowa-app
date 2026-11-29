import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/600.css';
import './ui/theme.css';
import { isTauri } from '@tauri-apps/api/core';
import { App } from './App';
import { wczytajMotyw, zastosujMotyw } from './ui/motyw';
import { zaladujProjekt } from './projekt';
import { GranicaBledow } from './ui/GranicaBledow';

zastosujMotyw(wczytajMotyw());
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => zastosujMotyw(wczytajMotyw()));

// Service worker tylko w przeglądarce – program na Windows ma pliki w sobie i aktualizuje się przez updater.
if (!isTauri()) {
  import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }));
}

// Prośba, żeby przeglądarka nie kasowała danych programu przy braku miejsca (ważne na telefonie).
navigator.storage?.persist?.().catch(() => undefined);

// Najpierw bieżący projekt z bazy (wszystkie ekrany czytają PROJEKT), potem program.
zaladujProjekt()
  .catch((e) => console.error('Nie udało się wczytać projektu', e))
  .finally(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <GranicaBledow>
          <App />
        </GranicaBledow>
      </StrictMode>,
    );
  });
