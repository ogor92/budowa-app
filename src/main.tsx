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

zastosujMotyw(wczytajMotyw());
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => zastosujMotyw(wczytajMotyw()));

// Service worker tylko w przeglądarce – program na Windows ma pliki w sobie i aktualizuje się przez updater.
if (!isTauri()) {
  import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }));
}

// Najpierw bieżący projekt z bazy (wszystkie ekrany czytają PROJEKT), potem program.
zaladujProjekt()
  .catch((e) => console.error('Nie udało się wczytać projektu', e))
  .finally(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  });
