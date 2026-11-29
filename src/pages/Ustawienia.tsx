import { useRef, useState } from 'react';
import { zapiszPlik } from '../lib/zapisz';
import { odczytajKopie, przywrocKopie, utworzKopie, type Kopia } from '../lib/kopia';
import { JEST_APLIKACJA } from '../lib/aktualizacje';
import { ustawMotyw, wczytajMotyw, type Motyw } from '../ui/motyw';
import { KartaAktualizacji } from '../ui/Aktualizacje';
import { IconCheck } from '../ui/icons';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Projekt } from '../db/schema';
import { daneZRekordu, PROJEKT, przelaczProjekt } from '../projekt';
import { usunProjekt, usunWszystko, zmienNazwe } from '../lib/projekty';

export function Ustawienia({ poZapisie }: { poZapisie: () => void }) {
  const [motyw, setMotyw] = useState<Motyw>(wczytajMotyw);
  const [doPrzywrocenia, setDoPrzywrocenia] = useState<{ kopia: Kopia; plik: string } | null>(null);
  const [komunikat, setKomunikat] = useState<{ tekst: string; blad?: boolean } | null>(null);
  const plik = useRef<HTMLInputElement>(null);

  async function eksport() {
    const k = await utworzKopie();
    const wynik = await zapiszPlik(`budowa-kopia-${k.data.slice(0, 10)}.json`, JSON.stringify(k, null, 2), { name: 'Kopia JSON', extensions: ['json'] }, 'application/json');
    if (wynik) setKomunikat({ tekst: wynik === 'pobrano' ? 'Kopia pobrana.' : `Kopia zapisana: ${wynik}` });
  }

  async function wybrano(f: File | undefined) {
    if (!f) return;
    const k = odczytajKopie(await f.text());
    if (typeof k === 'string') { setDoPrzywrocenia(null); setKomunikat({ tekst: k, blad: true }); return; }
    setKomunikat(null);
    setDoPrzywrocenia({ kopia: k, plik: f.name });
  }

  async function przywroc() {
    if (!doPrzywrocenia) return;
    try {
      await przywrocKopie(doPrzywrocenia.kopia);
      setKomunikat({ tekst: `Przywrócono dane z pliku ${doPrzywrocenia.plik}.` });
      poZapisie();
    } catch (e) {
      setKomunikat({ tekst: `Nie udało się przywrócić: ${String(e)}. Obecne dane zostały bez zmian.`, blad: true });
    }
    setDoPrzywrocenia(null);
  }

  return (
    <main className="main">
      <div className="container"><div style={{ maxWidth: 720, display: "flex", flexDirection: "column", gap: 24 }}>
        <h1>Ustawienia</h1>
        <KartaAktualizacji />
        <KartaProjektow eksport={eksport} />
        <section className="card">
          <h2>Wygląd</h2>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="muted">Motyw</span>
            <div className="seg" role="group" aria-label="Motyw">
              {(['jasny', 'ciemny', 'systemowy'] as const).map((m) => (
                <button key={m} type="button" aria-pressed={motyw === m} onClick={() => { ustawMotyw(m); setMotyw(m); }}>{m[0].toUpperCase() + m.slice(1)}</button>
              ))}
            </div>
          </div>
        </section>
        <section className="card">
          <h2>Kopia zapasowa</h2>
          <p className="lead">Dane są zapisane tylko {JEST_APLIKACJA ? 'w tym programie na tym komputerze' : 'w tej przeglądarce'}. Zapisuj kopię co jakiś czas, np. na Dysku Google.</p>
          <div className="row">
            <button type="button" className="btn" onClick={eksport}>Zapisz kopię</button>
            <button type="button" className="btn" onClick={() => plik.current?.click()}>Przywróć z kopii</button>
            <input ref={plik} type="file" accept=".json,application/json" hidden onChange={(e) => { wybrano(e.target.files?.[0]); e.target.value = ''; }} />
          </div>

          {doPrzywrocenia && (
            <div className="confirm" role="alertdialog" aria-label="Potwierdź przywrócenie">
              <p>Plik <strong>{doPrzywrocenia.plik}</strong> z {new Date(doPrzywrocenia.kopia.data).toLocaleString('pl-PL', { dateStyle: 'short', timeStyle: 'short' })}: {doPrzywrocenia.kopia.pozycje.length} pozycji kosztorysu.</p>
              <p className="muted">Obecne dane w programie zostaną zastąpione danymi z pliku.</p>
              <div className="row">
                <button type="button" className="btn primary" onClick={przywroc}>Zastąp dane</button>
                <button type="button" className="btn ghost" onClick={() => setDoPrzywrocenia(null)}>Anuluj</button>
              </div>
            </div>
          )}
          {komunikat && (
            <p className={komunikat.blad ? 'field-error' : 'row'} style={{ fontSize: 14, gap: 8 }}>
              {!komunikat.blad && <IconCheck color="var(--ok)" />}{komunikat.tekst}
            </p>
          )}
        </section>
      </div></div>
    </main>
  );
}

/** Projekty i dane: zmiana nazwy, usuwanie projektu, usuwanie wszystkich danych. */
function KartaProjektow({ eksport }: { eksport: () => Promise<void> }) {
  const projekty = useLiveQuery(() => db.projekty.toArray(), []) ?? [];
  const licz = useLiveQuery(async () => {
    const m: Record<string, { poz: number; rzuty: number }> = {};
    for (const p of await db.pozycje.toArray()) (m[p.projektId] ??= { poz: 0, rzuty: 0 }).poz++;
    for (const r of await db.rzuty.toArray()) if (r.sciany.length || r.podklad) (m[r.projektId] ??= { poz: 0, rzuty: 0 }).rzuty++;
    return m;
  }, []) ?? {};
  const [usun, setUsun] = useState<Projekt | 'wszystko' | null>(null);
  const [wpis, setWpis] = useState('');
  const [nazwa, setNazwa] = useState<{ id: string; v: string } | null>(null);
  const [trwa, setTrwa] = useState(false);
  const lista = [...projekty].sort((a, b) => a.utworzono.localeCompare(b.utworzono));

  async function potwierdz() {
    if (!usun) return;
    setTrwa(true);
    if (usun === 'wszystko') { await usunWszystko(); przelaczProjekt(null); return; }
    await usunProjekt(usun.id);
    if (usun.id === PROJEKT.id) { przelaczProjekt(null); return; }
    setTrwa(false); setUsun(null);
  }

  return (
    <section className="card">
      <h2>Projekty i dane</h2>
      <div>
        {lista.map((p) => {
          const d = daneZRekordu(p); const l = licz[p.id];
          return (
            <div key={p.id} className="proj-row">
              {nazwa?.id === p.id ? (
                <span className="input"><input value={nazwa.v} autoFocus style={{ fontFamily: 'var(--font)' }} aria-label="Nazwa projektu" onChange={(e) => setNazwa({ id: p.id, v: e.target.value })}
                  onKeyDown={async (e) => { if (e.key === 'Enter') { await zmienNazwe(p.id, nazwa.v); setNazwa(null); if (p.id === PROJEKT.id) przelaczProjekt(p.id, 'ustawienia'); } if (e.key === 'Escape') setNazwa(null); }} /></span>
              ) : (
                <span><b>{p.nazwa}</b>{p.id === PROJEKT.id && <span className="tag on" style={{ marginLeft: 8 }}>bieżący</span>}<small>{[d.biuro || 'projekt własny', l?.poz ? `${l.poz} poz. kosztorysu` : 'kosztorys pusty', l?.rzuty ? `rzuty: ${l.rzuty}` : '', p.budzetGrosze ? 'budżet ustawiony' : ''].filter(Boolean).join(' · ')}</small></span>
              )}
              <span className="row">
                {nazwa?.id === p.id
                  ? <><button type="button" className="btn" onClick={async () => { await zmienNazwe(p.id, nazwa.v); setNazwa(null); if (p.id === PROJEKT.id) przelaczProjekt(p.id, 'ustawienia'); }}>Zapisz</button><button type="button" className="btn ghost" onClick={() => setNazwa(null)}>Anuluj</button></>
                  : <><button type="button" className="btn" onClick={() => setNazwa({ id: p.id, v: p.nazwa })}>Zmień nazwę</button><button type="button" className="btn danger" onClick={() => { setUsun(p); setWpis(''); }}>Usuń projekt</button></>}
              </span>
            </div>
          );
        })}
      </div>
      <div className="confirm danger-zone">
        <div className="proj-row" style={{ padding: 0 }}>
          <span><b>Usuń wszystkie dane</b><small>Wszystkie projekty, kosztorysy, rzuty, budżety, wydatki i ceny. Program wraca do stanu jak po instalacji.</small></span>
          <button type="button" className="btn danger" onClick={() => { setUsun('wszystko'); setWpis(''); }}>Usuń wszystko…</button>
        </div>
      </div>
      <span className="muted" style={{ fontSize: 12, lineHeight: '18px' }}>Przed usunięciem zapisz kopię – przywrócisz ją w „Przywróć z kopii”.</span>

      {usun && (
        <div className="modal-backdrop" onPointerDown={(e) => { if (e.target === e.currentTarget && !trwa) setUsun(null); }}>
          <div className="card modal" role="alertdialog" aria-label={usun === 'wszystko' ? 'Usunąć wszystkie dane?' : 'Usunąć projekt?'} style={{ width: 440 }}>
            <h2>{usun === 'wszystko' ? 'Usunąć wszystkie dane?' : `Usunąć projekt „${usun.nazwa}”?`}</h2>
            <p className="lead">{usun === 'wszystko'
              ? `Usunę ${projekty.length} ${projekty.length === 1 ? 'projekt' : projekty.length < 5 ? 'projekty' : 'projektów'} z kosztorysami, rzutami i budżetami. Tego nie da się cofnąć bez kopii.`
              : `Usunę jego kosztorys${licz[usun.id]?.poz ? ` (${licz[usun.id].poz} poz.)` : ''}, rzuty, budżet, wydatki i obliczenia. Tego nie da się cofnąć bez kopii.`}</p>
            {usun === 'wszystko' && (
              <label className="field"><span className="field-label">Wpisz <b className="mono" style={{ color: 'var(--text)' }}>USUŃ</b>, żeby potwierdzić</span>
                <span className="input"><input value={wpis} autoFocus autoComplete="off" onChange={(e) => setWpis(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && wpis.trim().toUpperCase() === 'USUŃ' && potwierdz()} /></span></label>
            )}
            <div className="row">
              <button type="button" className="btn" disabled={trwa} onClick={eksport}>Zapisz kopię</button>
              <button type="button" className="btn primary danger-fill" disabled={trwa || (usun === 'wszystko' && wpis.trim().toUpperCase() !== 'USUŃ')} onClick={potwierdz}>{usun === 'wszystko' ? 'Usuń wszystko' : 'Usuń projekt'}</button>
              <button type="button" className="btn ghost" disabled={trwa} onClick={() => setUsun(null)}>Anuluj</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
