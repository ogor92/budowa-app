import { useEffect, useState } from 'react';
import { IconCalc, IconCheck, IconChevron, IconHome, IconList, IconSearch, IconSettings, IconSpark } from './ui/icons';
import { Pulpit } from './pages/Pulpit';
import { KalkulatorBloczki } from './pages/KalkulatorBloczki';
import { Kosztorys } from './pages/Kosztorys';
import { Ustawienia } from './pages/Ustawienia';
import { PROJEKT } from './projekt';
import { db } from './db/schema';
import { PrzyciskAktualizacji } from './ui/Aktualizacje';
import { sprawdzWTle } from './lib/aktualizacje';

export type Strona = 'pulpit' | 'kalkulatory' | 'kosztorys' | 'ustawienia';

function stronaZAdresu(): Strona {
  const h = window.location.hash.replace('#/', '');
  return (['pulpit', 'kalkulatory', 'kosztorys', 'ustawienia'] as const).find((s) => s === h) ?? 'pulpit';
}

export function App() {
  const [strona, setStrona] = useState<Strona>(stronaZAdresu);
  const [zapisano, setZapisano] = useState<string>(() => new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }));

  useEffect(() => {
    const onHash = () => setStrona(stronaZAdresu());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    db.projekty.get(PROJEKT.id).then((p) => {
      if (!p) db.projekty.put({ id: PROJEKT.id, nazwa: PROJEKT.nazwa, region: 'lubelskie', vatDomyslny: 23, robocizna: false, utworzono: new Date().toISOString() });
    });
  }, []);

  useEffect(() => { sprawdzWTle(); }, []);

  const idz = (s: Strona) => { window.location.hash = `/${s}`; };
  const oznaczZapis = () => setZapisano(new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }));

  const nav = (s: Strona, label: string, icon: React.ReactNode) => (
    <button type="button" className="nav-item" aria-current={strona === s ? 'page' : undefined} onClick={() => idz(s)}>{icon}{label}</button>
  );

  return (
    <div className="app">
      <header className="topbar">
        <button type="button" className="btn ghost" style={{ color: 'var(--text)', fontWeight: 600, padding: '0 12px' }}>{PROJEKT.nazwa}<IconChevron /></button>
        <div className="topbar-center">
          <label className="search">
            <IconSearch />
            <input type="text" placeholder="Szukaj lub wpisz komendę" aria-label="Szukaj lub wpisz komendę" />
            <span className="mono" style={{ fontSize: 12 }}>Ctrl K</span>
          </label>
        </div>
        <PrzyciskAktualizacji />
        <span className="saved"><IconCheck color="var(--ok)" />Zapisano {zapisano}</span>
        <button type="button" className="btn small" title="Asystent AI – etap 8"><IconSpark color="var(--accent)" />Asystent<span className="mono muted" style={{ fontSize: 12 }}>Ctrl J</span></button>
      </header>
      <div className="body">
        <nav className="nav" aria-label="Moduły">
          {nav('pulpit', 'Pulpit', <IconHome />)}
          <div className="nav-group eyebrow">Licz</div>
          {nav('kalkulatory', 'Kalkulatory', <IconCalc />)}
          {nav('kosztorys', 'Kosztorys', <IconList />)}
          <div className="nav-spacer" />
          {nav('ustawienia', 'Ustawienia', <IconSettings />)}
        </nav>
        {strona === 'pulpit' && <Pulpit idz={idz} />}
        {strona === 'kalkulatory' && <KalkulatorBloczki poZapisie={oznaczZapis} />}
        {strona === 'kosztorys' && <Kosztorys idz={idz} poZapisie={oznaczZapis} />}
        {strona === 'ustawienia' && <Ustawienia />}
      </div>
    </div>
  );
}
