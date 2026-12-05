import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { PROJEKT } from '../projekt';
import { fmtPl, fmtZl } from '../lib/num';
import { wartoscPozycji } from '../lib/kosztorys';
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
  const suma = pozycje.reduce((s, p) => s + wartoscPozycji(p), 0);
  const p = PROJEKT.powierzchnie;
  const ka = PROJEKT.kosztyArchon;
  const kosztBiura = ka ? (ka.razem ?? (ka.etapy[0] ? [ka.etapy[0][3], ka.etapy[0][4]] : null)) : null;
  const tysZl = (g: number) => fmtPl(Math.round(g / 100000), 0);
  const tekst = (v: string) => v || '–';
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
                <h2 className="card-title">Zacznij kosztorys</h2>
                <p className="lead">{PROJEKT.zestawienie ? `Wczytaj zestawienie materiałów z projektu ${PROJEKT.biuro ?? ''} do kosztorysu albo policz ilości w kalkulatorach.` : 'Policz ilości w kalkulatorach albo wpisz pozycje ręcznie.'}</p>
                <div className="grow" />
                <div className="row"><button type="button" className="btn primary" onClick={() => idz('kosztorys')}>Otwórz kosztorys</button></div>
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
            <span className="muted" style={{ fontSize: 12 }}>{p.parterM2 && p.poddaszeM2 ? `parter ${fmtPl(p.parterM2, 2)} · poddasze ${fmtPl(p.poddaszeM2, 2)}` : `zabudowa ${p.zabudowyM2 ? `${fmtPl(p.zabudowyM2, 2)} m²` : '–'}`}</span>
          </section>
          <section className="card stat span4">
            <span className="muted" style={{ fontSize: 13 }}>Porównanie z {PROJEKT.biuro || 'biurem'}</span>
            <span className="stat-value">{kosztBiura ? (kosztBiura[0] === kosztBiura[1] ? `${tysZl(kosztBiura[0])} tys. zł` : `${tysZl(kosztBiura[0])}–${tysZl(kosztBiura[1])} tys. zł`) : '–'}</span>
            <button type="button" className="btn link" style={{ alignSelf: 'flex-start', height: 18, padding: 0, fontSize: 12 }} onClick={() => idz('porownanie')}>{kosztBiura ? `szacunek ${PROJEKT.kosztyArchon?.razem ? 'netto' : 'SSZ netto'} · porównaj z kosztorysem` : 'brak szacunku biura'}</button>
          </section>
          <section className="card stat span4">
            <span className="muted" style={{ fontSize: 13 }}>Kosztorys</span>
            <span className="stat-value">{pusty ? '0 pozycji' : fmtZl(suma)}</span>
            <span className="muted" style={{ fontSize: 12 }}>{pusty ? 'dodaj pierwszą z kalkulatora' : `${pozycje.length} poz. · brutto 23%`}</span>
          </section>

          <section className="card span8">
            <h2>Projekt</h2>
            <dl className="facts">
              <dt>Wymiary</dt><dd className="mono">{PROJEKT.wymiaryM.szerokosc ? `${fmtPl(PROJEKT.wymiaryM.szerokosc, 2)} × ${fmtPl(PROJEKT.wymiaryM.dlugosc, 2)} m` : 'nie wpisano'}{p.dachuM2 ? ` · dach ${fmtPl(p.dachuM2, 2)} m²` : ''}</dd>
              <dt>Ściany</dt><dd>{tekst(PROJEKT.konstrukcja.sciany)}</dd>
              <dt>Strop</dt><dd>{tekst(PROJEKT.konstrukcja.strop)}</dd>
              <dt>Dach</dt><dd>{tekst(PROJEKT.konstrukcja.dach)}</dd>
              <dt>Kubatura</dt><dd className="mono">{p.kubaturaM3 ? `${fmtPl(p.kubaturaM3, 2)} m³` : '–'}</dd>
              <dt>Ogrzewanie</dt><dd>{tekst(PROJEKT.konstrukcja.ogrzewanie)}</dd>
            </dl>
          </section>

          <section className="card span4">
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
