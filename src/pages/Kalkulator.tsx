import { useRef, useState } from 'react';
import { domyslneWartosci, GRUPY, KALKULATORY, kalkulator } from '../calculators';
import type { Kalkulator as K, Pole, Wejscie } from '../calculators/types';
import { bruttoAtVat, fmtPl, fmtZl, nettoFrom23, parsePl, toGrosze } from '../lib/num';
import { db } from '../db/schema';
import { PROJEKT } from '../projekt';
import { IconChevron, IconSearch, IconSpark } from '../ui/icons';

/** Stan formularzy trzymany w pamięci przez całą sesję – powrót do kalkulatora nie kasuje wpisanych wartości. */
const pamiec: Record<string, Record<string, string>> = {};
const cenyWlasne: Record<string, Record<string, string>> = {};
const dzis = () => new Date().toISOString().slice(0, 10);

/** Wpisuje wartości do formularza kalkulatora (np. ilości z rzutu). */
export function ustawWartosciKalkulatora(id: string, w: Record<string, string>) {
  pamiec[id] = { ...(pamiec[id] ?? domyslneWartosci(kalkulator(id))), ...w };
}

export function Kalkulator({ id, idzDo, poZapisie }: { id?: string; idzDo: (id: string) => void; poZapisie: () => void }) {
  const k = kalkulator(id);
  const [, odswiez] = useState(0);
  const [szukaj, setSzukaj] = useState('');
  const [vat, setVat] = useState<8 | 23>(23);
  const [zaaw, setZaaw] = useState(false);
  const [obliczenie, setObliczenie] = useState(false);
  const [toast, setToast] = useState<{ ids: number[]; ile: number } | null>(null);
  /** Blokada podwójnego kliknięcia „Dodaj do kosztorysu”. */
  const dodaje = useRef(false);

  if (!pamiec[k.id]) pamiec[k.id] = domyslneWartosci(k);
  if (!cenyWlasne[k.id]) cenyWlasne[k.id] = {};
  const wartosci = pamiec[k.id];
  const ceny = cenyWlasne[k.id];

  const ustaw = (pole: string, v: string) => { wartosci[pole] = v; odswiez((x) => x + 1); };
  const ustawCene = (m: string, v: string) => { ceny[m] = v; odswiez((x) => x + 1); };

  const wejscie: Wejscie = Object.fromEntries(k.pola.map((p) => [p.id, p.typ === 'liczba' ? (wartosci[p.id].trim() === '' && p.zero ? 0 : parsePl(wartosci[p.id])) : wartosci[p.id]]));
  const w = k.licz(wejscie);
  const ok = Object.keys(w.bledy).length === 0;

  // Cena każdego materiału: własna (wpisana) albo domyślna.
  const materialy = w.materialy.map((m) => {
    const wpis = ceny[m.id];
    const wlasna = wpis != null && wpis.trim() !== '' ? parsePl(wpis) : NaN;
    const cena = !Number.isNaN(wlasna) && wlasna >= 0 ? toGrosze(wlasna) : m.cenaGrosze;
    const zrodlo = !Number.isNaN(wlasna) && wlasna >= 0 ? 'cena własna' : m.zrodloCeny;
    return { ...m, cena, zrodlo, wartosc: cena == null ? null : Math.round(m.ilosc * cena) };
  });
  const suma23 = materialy.reduce((s, m) => s + (m.wartosc ?? 0), 0);
  const brakCen = materialy.filter((m) => m.cena == null).length;

  async function dodaj() {
    if (!ok || materialy.length === 0 || dodaje.current) return;
    dodaje.current = true;
    try { await dodajDoKosztorysu(); } finally { dodaje.current = false; }
  }
  async function dodajDoKosztorysu() {
    const teraz = new Date().toISOString();
    const calcRunId = await db.kalkulacje.add({ projektId: PROJEKT.id, kalkulator: k.id, wersjaWzoru: k.wersjaWzoru, wejscie, wynik: w, data: teraz });
    const ids: number[] = [];
    for (const m of materialy) {
      if (!(m.ilosc > 0)) continue;
      ids.push(await db.pozycje.add({
        projektId: PROJEKT.id, nazwa: m.nazwa, ilosc: m.ilosc, jednostka: m.jednostka, cenaJednGrosze: m.cena ?? 0, zapas: 0,
        etap: m.etap, zrodloIlosci: 'kalkulator', zrodloCeny: m.cena == null ? 'brak ceny' : m.zrodlo,
        dataCeny: m.zrodlo === 'cena własna' ? dzis() : m.dataCeny, calcRunId, dodano: teraz,
      }) as number);
    }
    poZapisie();
    setToast({ ids, ile: ids.length });
    window.setTimeout(() => setToast(null), 8000);
  }

  async function cofnij() {
    if (!toast) return;
    await db.pozycje.bulkDelete(toast.ids);
    setToast(null);
    poZapisie();
  }

  const lista = KALKULATORY.filter((x) => x.nazwa.toLowerCase().includes(szukaj.trim().toLowerCase()));
  const sekcja = (s: Pole['sekcja']) => k.pola.filter((p) => p.sekcja === s);

  return (
    <>
      <aside className="calc-list" aria-label="Lista kalkulatorów">
        <label className="input"><IconSearch /><input type="text" placeholder="Szukaj kalkulatora" aria-label="Szukaj kalkulatora" value={szukaj} onChange={(e) => setSzukaj(e.target.value)} /></label>
        {GRUPY.map((g) => {
          const poz = lista.filter((x) => x.grupa === g);
          if (!poz.length) return null;
          return (
            <div key={g} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div className="eyebrow" style={{ padding: '12px 12px 4px' }}>{g}</div>
              {poz.map((x) => (
                <button key={x.id} type="button" className="calc-item" aria-current={x.id === k.id ? 'page' : undefined} onClick={() => { idzDo(x.id); setZaaw(false); setObliczenie(false); }}>{x.nazwa}</button>
              ))}
            </div>
          );
        })}
      </aside>

      <main className="calc-main">
        {/* Nagłówek na całą szerokość – karta Wymiary i karta Wynik zaczynają się na tej samej wysokości. */}
        <div style={{ flex: '1 0 100%', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <h1 className="h-calc">{k.nazwa}</h1>
          <p className="lead">{k.opis}</p>
        </div>
        <div className="calc-form">

          <section className="card">
            <h2>Wymiary</h2>
            <Pola pola={sekcja('wymiary')} wartosci={wartosci} bledy={w.bledy} ustaw={ustaw} />

            {(sekcja('material').length > 0 || materialy.length > 0) && <div className="divider" />}
            {(sekcja('material').length > 0 || materialy.length > 0) && <h2>Materiał</h2>}
            {sekcja('material').length > 0 && <Pola pola={sekcja('material')} wartosci={wartosci} bledy={w.bledy} ustaw={ustaw} />}

            {materialy.length > 0 && (
              <div className="prices">
                <div className="prices-head"><span>Cena za jednostkę, brutto</span></div>
                {materialy.map((m) => (
                  <div key={m.id} className="price-row">
                    <span className="price-text">
                      <span>{m.nazwa}</span>
                      <span className="price-src">{m.cena == null ? 'brak ceny – wpisz własną' : m.zrodlo === 'cena własna' ? 'cena własna' : `${m.zrodlo}${m.dataCeny ? `, ${m.dataCeny.slice(5, 7)}.${m.dataCeny.slice(0, 4)}` : ''}`}</span>
                    </span>
                    <span className={`input price-input${m.cena == null ? ' missing' : ''}`}>
                      <input type="text" inputMode="decimal" aria-label={`Cena: ${m.nazwa}`} placeholder={m.cenaGrosze == null ? 'wpisz' : fmtPl(m.cenaGrosze / 100)} value={ceny[m.id] ?? ''} onChange={(e) => ustawCene(m.id, e.target.value)} />
                      <span className="unit">zł/{m.jednostka}</span>
                    </span>
                  </div>
                ))}
              </div>
            )}

            {sekcja('zaawansowane').length > 0 && (
              <>
                <button type="button" className="btn link" style={{ alignSelf: 'flex-start', height: 32, fontSize: 14 }} aria-expanded={zaaw} onClick={() => setZaaw(!zaaw)}>Zaawansowane<IconChevron up={zaaw} /></button>
                {zaaw && <Pola pola={sekcja('zaawansowane')} wartosci={wartosci} bledy={w.bledy} ustaw={ustaw} />}
              </>
            )}
          </section>
        </div>

        <section className="card result" aria-label="Wynik">
          <span className="eyebrow">Wynik</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="stat-value">{ok ? w.glowny : '–'}</span>
            <span className="muted">{ok ? w.glownyOpis : 'Popraw zaznaczone pola.'}</span>
          </div>
          {ok && w.wiersze.length > 0 && (
            <dl className="result-list">
              {w.wiersze.map((r) => <Wiersz key={r.etykieta} a={r.etykieta} b={r.wartosc} />)}
            </dl>
          )}
          {ok && materialy.length > 0 && (
            <>
              <div className="divider" />
              <dl className="result-list">
                {materialy.map((m) => <Wiersz key={m.id} a={m.nazwa} b={m.wartosc == null ? 'brak ceny' : fmtZl(m.wartosc)} />)}
                <Wiersz a="Netto" b={fmtZl(nettoFrom23(suma23))} />
              </dl>
              <div className="divider" />
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className="muted">VAT</span>
                <div className="seg" role="group" aria-label="Stawka VAT">
                  {([23, 8] as const).map((v) => <button key={v} type="button" aria-pressed={vat === v} onClick={() => setVat(v)}>{v}%</button>)}
                </div>
              </div>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontWeight: 600 }}>Brutto</span>
                <span className="mono" style={{ fontSize: 20, fontWeight: 600 }}>{fmtZl(bruttoAtVat(suma23, vat))}</span>
              </div>
              <span className="muted" style={{ fontSize: 12, lineHeight: '18px' }}>
                {vat === 23 ? 'Materiał kupiony samodzielnie.' : 'Usługa z materiałem, dom do 300 m².'}
                {brakCen > 0 && ` Suma bez pozycji bez ceny (${brakCen}).`}
              </span>
            </>
          )}
          {ok && (w.ostrzezenia ?? []).map((o) => <span key={o} className="warn-note">{o}</span>)}
          {ok && (
            <button type="button" className="btn link" style={{ alignSelf: 'flex-start' }} aria-expanded={obliczenie} onClick={() => setObliczenie(!obliczenie)}>{obliczenie ? 'Ukryj obliczenie' : 'Pokaż obliczenie'}</button>
          )}
          {ok && obliczenie && <div className="steps">{w.kroki.join('\n')}</div>}
          {materialy.length > 0 || !ok ? (
            <button type="button" className="btn primary big" disabled={!ok || materialy.length === 0} onClick={dodaj}>Dodaj do kosztorysu</button>
          ) : (
            <span className="muted" style={{ fontSize: 12 }}>Ten kalkulator nie dodaje materiałów do kosztorysu.</span>
          )}
          <button type="button" className="btn link" style={{ alignSelf: 'center', height: 32 }} disabled title="Asystent AI – etap 8"><IconSpark />Zapytaj asystenta o ten wynik</button>
        </section>
      </main>

      {toast && (
        <div className="toast" role="status">Dodano {toast.ile} {toast.ile === 1 ? 'pozycję' : toast.ile < 5 ? 'pozycje' : 'pozycji'} do kosztorysu<button type="button" onClick={cofnij}>Cofnij</button></div>
      )}
    </>
  );
}

function Wiersz({ a, b }: { a: string; b: string }) {
  return (<><dt>{a}</dt><dd>{b}</dd></>);
}

function Pola({ pola, wartosci, bledy, ustaw }: { pola: K['pola']; wartosci: Record<string, string>; bledy: Record<string, string>; ustaw: (id: string, v: string) => void }) {
  if (!pola.length) return null;
  return (
    <div className="fields">
      {pola.map((p) => {
        const blad = bledy[p.id];
        if (p.typ === 'liczba') {
          return (
            <label key={p.id} className="field">
              <span className="field-label">{p.etykieta}</span>
              <span className={`input${blad ? ' invalid' : ''}`}>
                <input type="text" inputMode="decimal" value={wartosci[p.id]} onChange={(e) => ustaw(p.id, e.target.value)} aria-invalid={!!blad} />
                <span className="unit">{p.jednostka}</span>
              </span>
              {blad && <span className="field-error">{blad}</span>}
            </label>
          );
        }
        if (p.wyglad === 'przyciski') {
          return (
            <div key={p.id} className="field full">
              <span className="field-label">{p.etykieta}</span>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }} role="group" aria-label={p.etykieta}>
                {p.opcje.map((o) => <button key={o.id} type="button" className="pill" aria-pressed={wartosci[p.id] === o.id} onClick={() => ustaw(p.id, o.id)}>{o.etykieta}</button>)}
              </div>
              {blad && <span className="field-error">{blad}</span>}
            </div>
          );
        }
        return (
          <label key={p.id} className="field">
            <span className="field-label">{p.etykieta}</span>
            <select className="select" value={wartosci[p.id]} onChange={(e) => ustaw(p.id, e.target.value)}>
              {p.opcje.map((o) => <option key={o.id} value={o.id}>{o.etykieta}</option>)}
            </select>
            {blad && <span className="field-error">{blad}</span>}
          </label>
        );
      })}
    </div>
  );
}
