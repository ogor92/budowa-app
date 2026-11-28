import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/theme.css';
import { App } from './App';
import { wczytajMotyw, zastosujMotyw } from './ui/motyw';

zastosujMotyw(wczytajMotyw());
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => zastosujMotyw(wczytajMotyw()));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
