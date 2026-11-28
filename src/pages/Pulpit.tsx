import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { PROJEKT } from '../projekt';
import { fmtPl, fmtZl } from '../lib/num';
import { mmRRRR, nadchodzaceTransze } from '../lib/budzet';
import type { Idz } from '../App';

const SZYBKIE: [string, string][] = [['bloczki', 'Bloczki i pustaki'], ['beton', 'Beton na fundamenty'], ['dach', 'Powierzchnia dachu'], ['poddasze', 'Ocieplenie poddasza'], ['elewacja', 'Docieplenie elewacji'], ['plytki', 'Płytki']];

export function Pulpit({ idz }: { idz: Idz }) {
  const pozycje = useLiveQuery(() => db.pozycje.where('projektId').equals(PROJEKT.id).toArray(), []) ?? [];
  const projekt = useLiveQuery(() => db.projekty.get(PROJEKT.id), []);
  const wydane = useLiveQuery(async () => (await db.wydatki.where('projektId').equals(PROJEKT.id).toArray()).reduce((s, w) => s + w.kwotaGrosze, 0), []) ?? 0;
  const transze = useLiveQuery(() => db.transze.where('projektId').equals(PROJEKT.id).toArray(), []) ?? [];
  const przypomnienie = nadchodzaceTransze(transze, new Date())[0];
  const budzet = projekt?.budzetGrosze ?? 0;
  const suma = pozycje.reduce((s, p) => s + Math.round(p.ilosc * p.cenaJednGrosze), 0);
  const p = PROJEKT.powierzchnie;
  const ssz = PROJEKT.szacunekArchonNetto.stanSurowyZamkniety;
  const pusty = pozycje.length === 0;

  return (
    <main className="main">
      <div className="container">
        <div className="page-head">
          <h1>Pulpit</h1>
        </div>

        <div className="grid12">
          <section className="card tall span8">
            <span className="eyebrow accent">Co dalej</span>
            {przypomnienie ? (
              <>
                <h2 className="card-title">Transza {przypomnienie.nr} za {przypomnienie.dni} dni</h2>
                <p className="lead">{fmtZl(przypomnienie.transza.kwotaGrosze)} w {mmRRRR(przypomnienie.transza.miesiac)}. Przygotuj dokumenty do odbioru: {przypomnienie.transza.warunek || 'warunek z umowy'}.</p>
                <div className="grow" />
                <div className="row"><button type="button" className="btn primary" onClick={() => idz('budzet')}>Otwórz budżet</button></div>
              </>
            ) : pusty ? (
              <>
                <h2 className="card-title">Policz bloczki na ściany zewnętrzne</h2>
                <p className="lead">Projekt ma ściany z gazobetonu H+H 24 cm. Wpisz długość ścian i otwory, a wynik trafi do kosztorysu jako pierwsza pozycja.</p>
                <div className="grow" />
                <div className="row"><button type="button" className="btn primary" onClick={() => idz('kalkulatory', 'bloczki')}>Otwórz kalkulator</button></div>
              </>
            ) : (
              <>
                <h2 className="card-title">Sprawdź kosztorys</h2>
                <p className="lead">Masz {pozycje.length} {pozycje.length === 1 ? 'pozycję' : 'pozycje'} w kosztorysie. Dodaj kolejne z kalkulatorów albo wpisz ilości z projektu.</p>
                <div className="grow" />
                <div className="row"><button type="button" className="btn primary" onClick={() => idz('kosztorys')}>Otwórz kosztorys</button></div>
              </>
            )}
          </section>

          <section className="card tall span4">
            <span className="eyebrow">Budżet</span>
            {budzet ? (
              <>
                <p className="card-title mono">{fmtPl(Math.round(budzet / 100), 0)} zł</p>
                <p className="lead">Wydane {fmtPl(Math.round(wydane / 100), 0)} zł · zostało {fmtPl(Math.round((budzet - wydane) / 100), 0)} zł.</p>
              </>
            ) : (
              <>
                <p className="card-title">Nie ustawiono</p>
                <p className="lead">Wpisz kwotę i rezerwę, a pulpit pokaże, ile zostało.</p>
              </>
            )}
            <div className="grow" />
            <div className="row"><button type="button" className="btn" onClick={() => idz('budzet')}>{budzet ? 'Otwórz budżet' : 'Ustaw budżet'}</button></div>
          </section>

          <section className="card stat span4">
            <span className="muted" style={{ fontSize: 13 }}>Powierzchnia użytkowa</span>
            <span className="stat-value">{fmtPl(p.uzytkowaM2, 2)} m²</span>
            <span className="muted" style={{ fontSize: 12 }}>parter {fmtPl(p.parterM2, 2)} · poddasze {fmtPl(p.poddaszeM2, 2)}</span>
          </section>
          <section className="card stat span4">
            <span className="muted" style={{ fontSize: 13 }}>Stan surowy zamknięty, netto</span>
            <span className="stat-value">{Math.round(ssz[0] / 1000)}–{Math.round(ssz[1] / 1000)} tys.</span>
            <span className="muted" style={{ fontSize: 12 }}>szacunek Archon, III kw. 2026</span>
          </section>
          <section className="card stat span4">
            <span className="muted" style={{ fontSize: 13 }}>Kosztorys</span>
            <span className="stat-value">{pusty ? '0 pozycji' : fmtZl(suma)}</span>
            <span className="muted" style={{ fontSize: 12 }}>{pusty ? 'dodaj pierwszą z kalkulatora' : `${pozycje.length} poz. · brutto 23%`}</span>
          </section>

          <section className="card span6">
            <h2>Projekt</h2>
            <dl className="facts">
              <dt>Ściany</dt><dd>{PROJEKT.konstrukcja.sciany}</dd>
              <dt>Strop</dt><dd>{PROJEKT.konstrukcja.strop}</dd>
              <dt>Dach</dt><dd>{PROJEKT.konstrukcja.dach}</dd>
              <dt>Kubatura</dt><dd className="mono">{fmtPl(p.kubaturaM3, 2)} m³</dd>
              <dt>Ogrzewanie</dt><dd>{PROJEKT.konstrukcja.ogrzewanie}</dd>
            </dl>
          </section>

          <section className="card span6">
            <h2>Szybkie kalkulatory</h2>
            <div className="tiles">
              {SZYBKIE.map(([id, nazwa]) => (
                <button key={id} type="button" className="tile" onClick={() => idz('kalkulatory', id)}>{nazwa}</button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
