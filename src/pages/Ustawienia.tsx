import { useState } from 'react';
import { db } from '../db/schema';
import { ustawMotyw, wczytajMotyw, type Motyw } from '../ui/motyw';
import { KartaAktualizacji } from '../ui/Aktualizacje';

export function Ustawienia() {
  const [motyw, setMotyw] = useState<Motyw>(wczytajMotyw);

  async function eksport() {
    const dane = { wersja: 1, data: new Date().toISOString(), projekty: await db.projekty.toArray(), pozycje: await db.pozycje.toArray(), ceny: await db.ceny.toArray(), kalkulacje: await db.kalkulacje.toArray() };
    const url = URL.createObjectURL(new Blob([JSON.stringify(dane, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = `budowa-kopia-${dane.data.slice(0, 10)}.json`; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="main">
      <div className="container" style={{ maxWidth: 720 }}>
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
          <p className="lead">Dane są zapisane tylko w tej przeglądarce. Pobieraj kopię co jakiś czas.</p>
          <div className="row"><button type="button" className="btn" onClick={eksport}>Pobierz kopię (JSON)</button></div>
        </section>
      </div>
    </main>
  );
}
