import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type UruchomienieKalkulatora } from '../db/schema';
import { PROJEKT } from '../projekt';
import { fmtPl } from '../lib/num';
import { kosztorysNaEtapyArchon, pokrycie, porownajIlosci, roznicaProc } from '../lib/porownanie';
import type { Idz } from '../App';

const zl = (g: number) => fmtPl(Math.round(g / 100), 0);
const tys = (g: number) => fmtPl(Math.round(g / 100000), 0);

/** Porównanie z Archon: szacunek kosztów i zestawienie materiałów obok kosztorysu i kalkulatorów programu. */
export function Porownanie({ idz }: { idz: Idz }) {
  const [widok, setWidok] = useState<'koszty' | 'ilosci'>('koszty');
  const A = PROJEKT.kosztyArchon;
  const B = PROJEKT.biuro || 'biurem';
  const pozycje = useLiveQuery(() => db.pozycje.where('projektId').equals(PROJEKT.id).toArray(), []);
  const kalk = useLiveQuery(() => db.kalkulacje.where('projektId').equals(PROJEKT.id).toArray(), []);
  if (!pozycje || !kalk) return <main className="main" />;
  if (!A) return (
    <main className="main"><div className="container">
      <div className="page-head"><h1>Porównanie z {B}</h1></div>
      <section className="card" style={{ alignItems: 'center', textAlign: 'center', padding: 48 }}>
        <h2>Brak szacunku kosztów dla tego projektu</h2>
        <p className="lead" style={{ maxWidth: 520 }}>Porównanie pokazuje szacunek biura projektów obok Twojego kosztorysu. Projekt „{PROJEKT.nazwa}” nie ma takich danych – wczytaj projekt z linku Archon albo Extradom.</p>
      </section>
    </div></main>
  );

  const k = kosztorysNaEtapyArchon(pozycje);
  const ostatnie: Record<string, UruchomienieKalkulatora> = {};
  for (const r of kalk) if (!ostatnie[r.kalkulator] || r.data > ostatnie[r.kalkulator].data) ostatnie[r.kalkulator] = r;
  const ilosci = porownajIlosci(ostatnie, PROJEKT.ilosciBiura);
  const [matMin, matSr] = A.materialy ?? [0, 0];
  const ref = A.razem ?? [A.etapy[0]?.[3] ?? 0, A.etapy[0]?.[4] ?? 0];
  const tylkoSsz = !A.razem;

  return (
    <main className="main">
      <div className="container">
        <div className="page-head" style={{ alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <h1>Porównanie z {B}</h1>
            <span className="muted" style={{ fontSize: 13 }}>Szacunek biura {B} i zestawienie materiałów z projektu obok Twojego kosztorysu i obliczeń programu.</span>
          </div>
          <div className="seg tabs" role="tablist" aria-label="Widok">
            <button type="button" role="tab" aria-selected={widok === 'koszty'} aria-pressed={widok === 'koszty'} onClick={() => setWidok('koszty')}>Koszty</button>
            <button type="button" role="tab" aria-selected={widok === 'ilosci'} aria-pressed={widok === 'ilosci'} onClick={() => setWidok('ilosci')}>Ilości materiałów</button>
          </div>
        </div>

        {widok === 'koszty' && <>
          <div className="grid12">
            <section className="card stat span3">
              <span className="muted" style={{ fontSize: 12 }}>{B} · {tylkoSsz ? 'stan surowy zamknięty' : 'cały dom'}, netto</span>
              <span className="stat-value" style={{ fontSize: 22, lineHeight: '28px' }}>{ref[0] === ref[1] ? tys(ref[0]) : `${tys(ref[0])}–${tys(ref[1])}`} tys. zł</span>
              <span className="muted" style={{ fontSize: 12 }}>z robocizną, system zlecony</span>
            </section>
            <section className="card stat span3">
              <span className="muted" style={{ fontSize: 12 }}>{B} · same materiały</span>
              <span className="stat-value" style={{ fontSize: 22, lineHeight: '28px' }}>{matSr ? `${tys(matMin)}–${tys(matSr)} tys. zł` : '–'}</span>
              <span className="muted" style={{ fontSize: 12 }}>bez robocizny i sprzętu</span>
            </section>
            <section className="card stat span3">
              <span className="muted" style={{ fontSize: 12 }}>Twój kosztorys · materiały, netto</span>
              <span className="stat-value" style={{ fontSize: 22, lineHeight: '28px' }}>{zl(k.razem)} zł</span>
              <span style={{ fontSize: 12, color: matSr ? 'var(--warn)' : 'var(--text-2)' }}>{matSr ? `ok. ${pokrycie(k.razem, matSr)}–${pokrycie(k.razem, matMin)}% materiałów ${B}` : 'brak kosztu materiałów biura'}</span>
            </section>
            <section className="card stat span3">
              <span className="muted" style={{ fontSize: 12 }}>Pozycje bez ceny</span>
              <span className="stat-value" style={{ fontSize: 22, lineHeight: '28px' }}>{k.bezCeny} z {pozycje.length}</span>
              <button type="button" className="btn link" style={{ alignSelf: 'flex-start', height: 18, padding: 0, fontSize: 12 }} onClick={() => idz('kosztorys')}>Uzupełnij w kosztorysie</button>
            </section>
          </div>

          <section className="card">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap' }}>
              <h2>Koszty według etapów</h2>
              <span className="muted" style={{ fontSize: 12 }}>netto · {B}: {A.okres}</span>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="table" style={{ minWidth: 760 }}>
                <thead><tr><th>Etap</th><th className="num" style={{ width: 140 }}>{B} min.</th><th className="num" style={{ width: 140 }}>{B} średnio</th><th className="num" style={{ width: 160 }}>Twój kosztorys</th><th style={{ width: 200, paddingLeft: 24 }}>Pokrycie (do średniej)</th></tr></thead>
                <tbody>
                  {A.etapy.map(([id, nazwa, opis, min, sr]) => {
                    const v = k[id as 'ssz' | 'wykonczenie' | 'instalacje'];
                    return (
                      <tr key={id} style={{ height: 48 }}>
                        <td>{nazwa}<div className="muted" style={{ fontSize: 12 }}>{opis}</div></td>
                        <td className="num">{zl(Number(min))}</td><td className="num">{zl(Number(sr))}</td><td className="num">{zl(v)}</td>
                        <td style={{ paddingLeft: 24 }}><Pasek p={pokrycie(v, Number(sr))} /></td>
                      </tr>
                    );
                  })}
                  {A.razem && <tr className="total-row" style={{ height: 48, fontWeight: 600 }}>
                    <td>Razem</td><td className="num">{zl(A.razem[0])}</td><td className="num">{zl(A.razem[1])}</td><td className="num">{zl(k.razem)}</td>
                    <td style={{ paddingLeft: 24 }}><Pasek p={pokrycie(k.razem, A.razem[1])} /></td>
                  </tr>}
                </tbody>
              </table>
            </div>
            <p className="muted" style={{ margin: 0, fontSize: 13, lineHeight: '20px' }}>{B} liczy materiały, robociznę{A.robocizna ? ` (${tys(A.robocizna[0])}–${tys(A.robocizna[1])} tys. zł)` : ''} i sprzęt. Twój kosztorys to na razie same materiały, a cenę ma {k.zCena} z {pozycje.length} pozycji, więc procenty pokazują głównie, ile cen jeszcze brakuje. Do kwot {B} dolicz VAT: 8% przy budowie przez firmę z jej materiałem, 23% przy materiale kupowanym samemu.</p>
          </section>
        </>}

        {widok === 'ilosci' && (
          <section className="card">
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <h2>Ilości: zestawienie {B} a program</h2>
                <span className="muted" style={{ fontSize: 12 }}>Program bierze ostatni wynik kalkulatora dodany do kosztorysu. Różnica do 5% – zgodne.</span>
              </div>
              <button type="button" className="btn primary" onClick={() => idz('rzut', 'parter')}>Policz z rzutu</button>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="table" style={{ minWidth: 760 }}>
                <thead><tr><th>Materiał</th><th className="num" style={{ width: 160 }}>{B}</th><th className="num" style={{ width: 160 }}>Program</th><th className="num" style={{ width: 96 }}>Różnica</th><th style={{ width: 220, paddingLeft: 24 }}>Skąd program</th></tr></thead>
                <tbody>
                  {ilosci.map((w) => {
                    const r = roznicaProc(w);
                    const d = w.jedn === 'szt.' ? 0 : 2;
                    return (
                      <tr key={w.nazwa} style={{ height: 48 }}>
                        <td>{w.nazwa}{w.uwaga && <div className="muted" style={{ fontSize: 12 }}>{w.uwaga}</div>}</td>
                        <td className="num" style={w.archon == null ? { color: 'var(--text-2)' } : undefined}>{w.archon == null ? 'brak' : `${fmtPl(w.archon, d)} ${w.jedn}`}</td>
                        <td className="num" style={w.program == null ? { color: 'var(--text-2)' } : undefined}>{w.program == null ? 'brak danych' : `${fmtPl(w.program, d)} ${w.jedn}`}</td>
                        <td className="num" style={{ color: r == null ? 'var(--text-2)' : Math.abs(r) <= 5 ? 'var(--ok)' : 'var(--warn)' }}>{r == null ? '–' : `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(r)}%`}</td>
                        <td style={{ paddingLeft: 24 }}><button type="button" className="btn link" style={{ height: 'auto', padding: 0 }} onClick={() => idz('kalkulatory', w.kalkulator)}>{w.nazwaKalk}</button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="muted" style={{ margin: 0, fontSize: 13, lineHeight: '20px' }}>Kolor różnicy: zielony do 5%, pomarańczowy powyżej. Duża różnica to sygnał do sprawdzenia: błąd w rzucie, inne założenia (np. wysokość ocieplenia) albo zapas w zestawieniu. „Brak danych” – policz w kalkulatorze i kliknij „Dodaj do kosztorysu”.</p>
          </section>
        )}
        <span className="muted" style={{ fontSize: 12 }}>Źródło: {A.zrodlo}, odczyt {A.odczytano.split('-').reverse().join('.')}. {PROJEKT.biuro === 'Archon' ? 'Pełny kosztorys szczegółowy Archon jest płatny.' : ''}</span>
      </div>
    </main>
  );
}

function Pasek({ p }: { p: number }) {
  return (
    <span className="row" style={{ gap: 12 }}>
      <span className="progress" style={{ flex: 1 }}><span className="progress-fill" style={{ width: `${p}%` }} /></span>
      <span className="mono" style={{ width: 40, textAlign: 'right', fontSize: 13 }}>{p}%</span>
    </span>
  );
}
