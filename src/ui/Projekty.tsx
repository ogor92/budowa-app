import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { daneZRekordu, PROJEKT, PROJEKT_WBUDOWANY, przelaczProjekt } from '../projekt';
import { dodajWbudowany } from '../lib/projekty';
import { fmtPl } from '../lib/num';
import { odczytajKopie, przywrocKopie } from '../lib/kopia';
import { NowyProjekt, type TrybNowego } from './NowyProjekt';
import { IconChevron } from './icons';

const Dom = () => <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M2 8l6-5 6 5v6H2z" /></svg>;

/** Nazwa projektu w górnym pasku z listą projektów i akcjami (nowy z linku, pusty, zarządzaj). */
export function MenuProjektow({ zarzadzaj }: { zarzadzaj: () => void }) {
  const [otwarte, setOtwarte] = useState(false);
  const [nowy, setNowy] = useState<TrybNowego | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const projekty = useLiveQuery(() => db.projekty.toArray(), []) ?? [];
  const pozycje = useLiveQuery(async () => {
    const m: Record<string, number> = {};
    for (const p of await db.pozycje.toArray()) m[p.projektId] = (m[p.projektId] ?? 0) + 1;
    return m;
  }, []) ?? {};

  useEffect(() => {
    if (!otwarte) return;
    const klik = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOtwarte(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOtwarte(false); };
    window.addEventListener('pointerdown', klik); window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointerdown', klik); window.removeEventListener('keydown', esc); };
  }, [otwarte]);

  const lista = [...projekty].sort((a, b) => a.utworzono.localeCompare(b.utworzono));
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" className="btn ghost proj-btn" aria-haspopup="menu" aria-expanded={otwarte} onClick={() => setOtwarte(!otwarte)}>{PROJEKT.nazwa}<IconChevron /></button>
      {otwarte && (
        <div className="proj-menu" role="menu" aria-label="Projekty">
          <span className="eyebrow">Twoje projekty</span>
          {lista.map((p) => {
            const d = daneZRekordu(p);
            const n = pozycje[p.id] ?? 0;
            const aktywny = p.id === PROJEKT.id;
            return (
              <button key={p.id} type="button" role="menuitem" className="proj-item" aria-current={aktywny} onClick={() => { setOtwarte(false); if (!aktywny) przelaczProjekt(p.id); }}>
                <span className="proj-thumb"><Dom /></span>
                <span><b>{p.nazwa}</b><small>{[d.biuro || 'własny', d.powierzchnie.uzytkowaM2 ? `Pu ${fmtPl(d.powierzchnie.uzytkowaM2, 2)} m²` : '', n ? `${n} poz. kosztorysu` : 'pusty kosztorys'].filter(Boolean).join(' · ')}</small></span>
                {aktywny ? <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="var(--accent)" strokeWidth="2" aria-hidden="true"><path d="M3 8l3 3 7-7" /></svg> : <span />}
              </button>
            );
          })}
          <div className="proj-sep" />
          <button type="button" role="menuitem" className="proj-akcja" onClick={() => { setOtwarte(false); setNowy('link'); }}><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M8 3v10M3 8h10" /></svg>Nowy projekt z linku…</button>
          <button type="button" role="menuitem" className="proj-akcja" onClick={() => { setOtwarte(false); setNowy('pusty'); }}><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M3.5 2.5h6l3 3v8h-9z" /></svg>Nowy pusty projekt</button>
          <button type="button" role="menuitem" className="proj-akcja muted" onClick={() => { setOtwarte(false); zarzadzaj(); }}><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M2.5 4h11M2.5 8h11M2.5 12h11" /></svg>Zarządzaj projektami…</button>
        </div>
      )}
      {nowy && <NowyProjekt tryb={nowy} zamknij={() => setNowy(null)} />}
    </div>
  );
}

/** Ekran, gdy w programie nie ma żadnego projektu (np. po „Usuń wszystkie dane”). */
export function Powitanie() {
  const [nowy, setNowy] = useState<TrybNowego | null>(null);
  const [blad, setBlad] = useState('');
  const plik = useRef<HTMLInputElement>(null);
  async function przywroc(f: File | undefined) {
    if (!f) return;
    const k = odczytajKopie(await f.text());
    if (typeof k === 'string') { setBlad(k); return; }
    try { await przywrocKopie(k); przelaczProjekt(null); } catch (e) { setBlad(`Nie udało się przywrócić: ${String(e)}`); }
  }
  return (
    <main className="main">
      <div className="container" style={{ alignItems: 'center' }}>
        <section className="card" style={{ maxWidth: 560, width: '100%', marginTop: 48 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="eyebrow">Budowa</span>
            <h1 style={{ fontSize: 24, lineHeight: '32px' }}>Nie masz jeszcze projektu</h1>
          </div>
          <p className="lead">Wczytaj projekt domu z linku do Archon albo Extradom, załóż pusty projekt albo przywróć dane z kopii.</p>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn primary" onClick={() => setNowy('link')}>Nowy projekt z linku</button>
            <button type="button" className="btn" onClick={() => setNowy('pusty')}>Pusty projekt</button>
            <button type="button" className="btn" onClick={() => plik.current?.click()}>Przywróć z kopii</button>
            <input ref={plik} type="file" accept=".json,application/json" hidden onChange={(e) => { przywroc(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
          <button type="button" className="btn link" style={{ alignSelf: 'flex-start' }} onClick={async () => przelaczProjekt(await dodajWbudowany())}>Wczytaj wbudowany projekt {PROJEKT_WBUDOWANY.nazwa}</button>
          {blad && <p className="field-error" style={{ fontSize: 13 }}>{blad}</p>}
        </section>
      </div>
      {nowy && <NowyProjekt tryb={nowy} zamknij={() => setNowy(null)} />}
    </main>
  );
}
