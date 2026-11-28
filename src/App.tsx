import { useCallback, useEffect, useState } from 'react';
import { IconCalc, IconCheck, IconChevron, IconHome, IconList, IconSearch, IconSettings, IconSpark, IconWallet, IconPlan } from './ui/icons';
import { Pulpit } from './pages/Pulpit';
import { Kalkulator } from './pages/Kalkulator';
import { Kosztorys } from './pages/Kosztorys';
import { Budzet } from './pages/Budzet';
import { RzutDomu } from './pages/Rzut';
import { Ustawienia } from './pages/Ustawienia';
import { Porownanie } from './pages/Porownanie';
import { PROJEKT } from './projekt';
import { db } from './db/schema';
import { PrzyciskAktualizacji } from './ui/Aktualizacje';
import { sprawdzWTle } from './lib/aktualizacje';

export type Idz = (s: Strona, kalkId?: string) => void;
export type Strona = 'pulpit' | 'rzut' | 'kalkulatory' | 'kosztorys' | 'porownanie' | 'budzet' | 'ustawienia';

function stronaZAdresu(): Strona {
  const h = window.location.hash.replace('#/', '').split('/')[0];
  return (['pulpit', 'rzut', 'kalkulatory', 'kosztorys', 'porownanie', 'budzet', 'ustawienia'] as const).find((s) => s === h) ?? 'pulpit';
}
const kalkZAdresu = () => window.location.hash.replace('#/', '').split('/')[1];

export function App() {
  const [strona, setStrona] = useState<Strona>(stronaZAdresu);
  const [kalk, setKalk] = useState<string | undefined>(kalkZAdresu);
  const [zapisano, setZapisano] = useState<string>(() => new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }));

  useEffect(() => {
    const onHash = () => { setStrona(stronaZAdresu()); setKalk(kalkZAdresu()); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    db.projekty.get(PROJEKT.id).then((p) => {
      if (!p) db.projekty.put({ id: PROJEKT.id, nazwa: PROJEKT.nazwa, region: 'lubelskie', vatDomyslny: 23, robocizna: false, utworzono: new Date().toISOString() });
    });
  }, []);

  useEffect(() => { sprawdzWTle(); }, []);

  const idz = (s: Strona, kalkId?: string) => { window.location.hash = kalkId ? `/${s}/${kalkId}` : `/${s}`; };
  const oznaczZapis = useCallback(() => setZapisano(new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })), []);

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
          <div className="nav-group eyebrow">Planuj</div>
          {nav('rzut', 'Rzut domu', <IconPlan />)}
          <div className="nav-group eyebrow">Licz</div>
          {nav('kalkulatory', 'Kalkulatory', <IconCalc />)}
          {nav('kosztorys', 'Kosztorys', <IconList />)}
          {nav('porownanie', 'Porównanie z Archon', <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M2.5 13.5V6M6.5 13.5V2.5M10.5 13.5V8M14 13.5H1.5" /></svg>)}
          <div className="nav-group eyebrow">Prowadź budowę</div>
          {nav('budzet', 'Budżet i harmonogram', <IconWallet />)}
          <div className="nav-spacer" />
          {nav('ustawienia', 'Ustawienia', <IconSettings />)}
        </nav>
        {strona === 'pulpit' && <Pulpit idz={idz} />}
        {strona === 'kalkulatory' && <Kalkulator key={kalk ?? 'bloczki'} id={kalk} idzDo={(id) => idz('kalkulatory', id)} poZapisie={oznaczZapis} />}
        {strona === 'kosztorys' && <Kosztorys idz={idz} poZapisie={oznaczZapis} />}
        {strona === 'rzut' && <RzutDomu kondygnacja={kalk === 'poddasze' ? 'poddasze' : 'parter'} idz={idz} poZapisie={oznaczZapis} />}
        {strona === 'budzet' && <Budzet widok={kalk === 'harmonogram' ? 'harmonogram' : 'budzet'} idz={idz} poZapisie={oznaczZapis} />}
        {strona === 'porownanie' && <Porownanie idz={idz} />}
        {strona === 'ustawienia' && <Ustawienia poZapisie={oznaczZapis} />}
      </div>
    </div>
  );
}
