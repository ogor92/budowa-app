import { useRef, useState } from 'react';
import { zapiszPlik } from '../lib/zapisz';
import { odczytajKopie, przywrocKopie, utworzKopie, type Kopia } from '../lib/kopia';
import { JEST_APLIKACJA } from '../lib/aktualizacje';
import { ustawMotyw, wczytajMotyw, type Motyw } from '../ui/motyw';
import { KartaAktualizacji } from '../ui/Aktualizacje';
import { IconCheck } from '../ui/icons';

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
