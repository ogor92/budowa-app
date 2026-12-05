import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Etap, type PozycjaKosztorysu } from '../db/schema';
import { PROJEKT } from '../projekt';
import { fmtPl, fmtZl, parsePl, toGrosze } from '../lib/num';
import { brakCeny, ETAPY, grupuj, JEDNOSTKI, miesiacRok, opisZapasu, pozycjeZProjektu, sumy, wartoscPozycji } from '../lib/kosztorys';
import { kosztorysXlsx } from '../lib/eksportExcel';
import { zapiszPlik } from '../lib/zapisz';
import { Wydruk } from '../ui/Wydruk';
import type { Idz } from '../App';

const DNI_STARA_CENA = 90;
const dzis = () => new Date().toISOString().slice(0, 10);

export function Kosztorys({ idz, poZapisie }: { idz: Idz; poZapisie: () => void }) {
  const pozycje = useLiveQuery(() => db.pozycje.where('projektId').equals(PROJEKT.id).toArray(), []);
  const [komunikat, setKomunikat] = useState<string | null>(null);
  const [eksportuje, setEksportuje] = useState(false);
  const [reset, odswiez] = useState(0);
  // Blokada podwójnego kliknięcia (inaczej zestawienie dodawało się dwa razy).
  const trwa = useRef(false);
  const [potwierdzUsun, setPotwierdzUsun] = useState(false);
  if (!pozycje) return <main className="main" />;
  const grupy = grupuj(pozycje);
  const s = sumy(pozycje);
  const teraz = Date.now();
  let lp = 0;

  const pokaz = (t: string) => { setKomunikat(t); window.setTimeout(() => setKomunikat(null), 5000); };
  const zProjektu = pozycje.filter((p) => p.zrodloIlosci === 'projekt');

  async function wczytajZestawienie() {
    if (trwa.current) return;
    trwa.current = true;
    try { await wczytaj(); } finally { trwa.current = false; }
  }
  async function wczytaj() {
    if ((await db.pozycje.where('projektId').equals(PROJEKT.id).filter((p) => p.zrodloIlosci === 'projekt').count()) > 0) return;
    const nowe = pozycjeZProjektu(PROJEKT.id, new Date().toISOString(), PROJEKT.zestawienie?.pozycje ?? []);
    if (!nowe.length) return;
    await db.pozycje.bulkAdd(nowe);
    poZapisie();
    pokaz(`Dodano ${nowe.length} pozycji z zestawienia projektu. Ceny ma ${nowe.filter((x) => !brakCeny(x)).length} z nich – resztę uzupełnisz z ofert.`);
  }
  async function usunZestawienie() {
    // Pierwsze kliknięcie pyta, drugie (w ciągu 5 s) usuwa.
    if (!potwierdzUsun) { setPotwierdzUsun(true); window.setTimeout(() => setPotwierdzUsun(false), 5000); return; }
    setPotwierdzUsun(false);
    await db.pozycje.bulkDelete(zProjektu.map((p) => p.id!));
    poZapisie();
    pokaz('Usunięto pozycje z zestawienia projektu.');
  }

  async function zmien(p: PozycjaKosztorysu, pole: 'ilosc' | 'cena', tekst: string) {
    if (pole === 'cena' && tekst.trim() === '') return;
    const v = parsePl(tekst);
    if (Number.isNaN(v) || v < 0 || v > 1e7 || (pole === 'ilosc' && v === 0)) { odswiez((x) => x + 1); return; } // zła wartość – pole wraca do poprzedniej
    if (pole === 'ilosc' && v !== p.ilosc && v > 0) await db.pozycje.update(p.id!, { ilosc: v });
    if (pole === 'cena' && (toGrosze(v) !== p.cenaJednGrosze || brakCeny(p))) await db.pozycje.update(p.id!, { cenaJednGrosze: toGrosze(v), zrodloCeny: 'cena własna', dataCeny: dzis() });
    poZapisie();
  }

  async function excel() {
    setEksportuje(true);
    try {
      const plik = await kosztorysXlsx(PROJEKT.nazwa, pozycje!);
      const wynik = await zapiszPlik(`Kosztorys ${PROJEKT.nazwa} ${dzis()}.xlsx`, plik, { name: 'Excel', extensions: ['xlsx'] }, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      if (wynik) pokaz(wynik === 'pobrano' ? 'Plik Excel pobrany.' : `Zapisano: ${wynik}`);
    } catch (e) {
      pokaz(`Nie udało się zapisać: ${String(e)}`);
    } finally {
      setEksportuje(false);
    }
  }

  return (
    <main className="main">
      <div className="container">
        <div className="page-head">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <h1>Kosztorys</h1>
            <span className="muted" style={{ fontSize: 13 }}>Ceny brutto 23%, ze źródłem i datą. Kliknij ilość lub cenę, żeby ją zmienić.</span>
          </div>
          {pozycje.length > 0 && (
            <div className="row">
              {zProjektu.length ? <button type="button" className="btn ghost" style={potwierdzUsun ? { color: 'var(--err)' } : undefined} onClick={usunZestawienie}>{potwierdzUsun ? `Na pewno usunąć ${zProjektu.length} pozycji?` : 'Usuń zestawienie z projektu'}</button> : PROJEKT.zestawienie?.pozycje.length ? <button type="button" className="btn" onClick={wczytajZestawienie}>Wczytaj zestawienie z projektu</button> : null}
              <button type="button" className={`btn${eksportuje ? ' busy' : ''}`} disabled={eksportuje} onClick={excel}>{eksportuje && <span className="spinner" aria-hidden="true" />}Excel</button>
              <button type="button" className="btn" onClick={() => window.print()}>Drukuj / PDF</button>
            </div>
          )}
        </div>

        {pozycje.length === 0 ? (
          <section className="card empty">
            <h2>Kosztorys jest pusty</h2>
            {PROJEKT.zestawienie?.pozycje.length ? <>
              <p className="lead">Wczytaj {PROJEKT.zestawienie.pozycje.length} pozycji z zestawienia materiałów projektu {PROJEKT.nazwa} albo policz ilości w kalkulatorach.</p>
              <div className="row"><button type="button" className="btn primary" onClick={wczytajZestawienie}>Wczytaj zestawienie z projektu</button><button type="button" className="btn" onClick={() => idz('kalkulatory')}>Otwórz kalkulatory</button></div>
            </> : <>
              <p className="lead">Projekt {PROJEKT.nazwa} nie ma jeszcze zestawienia materiałów. Policz ilości w kalkulatorach albo dodaj pozycje ręcznie poniżej.</p>
              <div className="row"><button type="button" className="btn primary" onClick={() => idz('kalkulatory')}>Otwórz kalkulatory</button></div>
            </>}
          </section>
        ) : (
          <section className="card" style={{ padding: 0, overflowX: 'auto' }}>
            <table className="table est">
              <colgroup>
                <col style={{ width: 56 }} /><col /><col style={{ width: 120 }} /><col style={{ width: 72 }} /><col style={{ width: 144 }} /><col style={{ width: 144 }} /><col style={{ width: 72 }} />
              </colgroup>
              <thead>
                <tr><th>Lp.</th><th>Pozycja</th><th className="num inp">Ilość</th><th>Jedn.</th><th className="num inp">Cena jedn.</th><th className="num">Wartość</th><th aria-label="Akcje" /></tr>
              </thead>
              {grupy.map((g) => (
                <tbody key={g.etap}>
                  <tr className="group-row"><td colSpan={5}>{g.nazwa}</td><td className="num">{fmtZl(g.suma)}</td><td /></tr>
                  {g.pozycje.map((p) => {
                    lp++;
                    const stara = !!p.dataCeny && (teraz - Date.parse(p.dataCeny)) / 86400000 > DNI_STARA_CENA;
                    const bez = brakCeny(p);
                    return (
                      <tr key={p.id}>
                        <td className="muted">{lp}</td>
                        <td>
                          <div>{p.nazwa}</div>
                          <div className="cell-sub">
                            {p.zrodloIlosci === 'kalkulator' ? 'kalkulator' : p.zrodloIlosci === 'projekt' ? 'z projektu' : 'wpisane ręcznie'} · {bez ? <span className="warn-text">brak ceny – wpisz</span> : `${p.zrodloCeny}${p.dataCeny ? `, ${miesiacRok(p.dataCeny)}` : ''}`}
                            {stara && !bez && <span className="warn-text"> · stara cena</span>}
                            {!!p.zapas && <span> · {opisZapasu(p, fmtPl)} {p.jednostka}</span>}
                          </div>
                        </td>
                        <td className="num"><input key={`i${p.id}-${p.ilosc}-${reset}`} className="cell-input num" defaultValue={fmtPl(p.ilosc, p.ilosc % 1 ? 2 : 0)} aria-label={`Ilość: ${p.nazwa}`} onBlur={(e) => zmien(p, 'ilosc', e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /></td>
                        <td>{p.jednostka}</td>
                        <td className="num"><input key={`c${p.id}-${p.cenaJednGrosze}-${p.zrodloCeny}-${reset}`} className={`cell-input num${bez ? ' missing' : ''}`} defaultValue={bez ? '' : fmtPl(p.cenaJednGrosze / 100)} placeholder="wpisz" aria-label={`Cena: ${p.nazwa}`} onBlur={(e) => zmien(p, 'cena', e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /></td>
                        <td className="num">{bez ? '–' : fmtZl(wartoscPozycji(p))}</td>
                        <td><button type="button" className="btn link del" onClick={async () => { await db.pozycje.delete(p.id!); poZapisie(); }}>Usuń</button></td>
                      </tr>
                    );
                  })}
                </tbody>
              ))}
              <tfoot>
                <tr><td /><td className="muted">Netto</td><td colSpan={3} /><td className="num">{fmtZl(s.netto)}</td><td /></tr>
                <tr><td /><td className="muted">VAT 23%</td><td colSpan={3} /><td className="num">{fmtZl(s.vat)}</td><td /></tr>
                <tr className="total-row"><td /><td>Razem brutto</td><td colSpan={3} /><td className="num">{fmtZl(s.brutto)}</td><td /></tr>
              </tfoot>
            </table>
          </section>
        )}

        <NowaPozycja poZapisie={poZapisie} />
      </div>
      {komunikat && <div className="toast" role="status">{komunikat}</div>}
      <Wydruk pozycje={pozycje} />
    </main>
  );
}

function NowaPozycja({ poZapisie }: { poZapisie: () => void }) {
  const [nazwa, setNazwa] = useState('');
  const [ilosc, setIlosc] = useState('');
  const [jedn, setJedn] = useState('szt.');
  const [cena, setCena] = useState('');
  const [etap, setEtap] = useState<Etap>('stan-surowy');
  const [blad, setBlad] = useState<Record<string, string>>({});

  const trwa = useRef(false);
  async function dodaj() {
    if (trwa.current) return;
    trwa.current = true;
    try { await dodajPozycje(); } finally { trwa.current = false; }
  }
  async function dodajPozycje() {
    const il = parsePl(ilosc), c = cena.trim() === '' ? NaN : parsePl(cena);
    const b: Record<string, string> = {};
    if (!nazwa.trim()) b.nazwa = 'Wpisz nazwę.';
    if (!(il > 0)) b.ilosc = 'Wpisz ilość.';
    if (cena.trim() !== '' && !(c >= 0)) b.cena = 'Wpisz cenę albo zostaw puste.';
    setBlad(b);
    if (Object.keys(b).length) return;
    const bez = Number.isNaN(c);
    await db.pozycje.add({
      projektId: PROJEKT.id, nazwa: nazwa.trim(), ilosc: il, jednostka: jedn, cenaJednGrosze: bez ? 0 : toGrosze(c), zapas: 0, etap,
      zrodloIlosci: 'reczna', zrodloCeny: bez ? 'brak ceny' : 'cena własna', dataCeny: bez ? '' : dzis(), dodano: new Date().toISOString(),
    });
    setNazwa(''); setIlosc(''); setCena('');
    poZapisie();
  }

  const pole = (label: string, id: string, value: string, set: (v: string) => void, unit?: string, mono = true) => (
    <label className="field">
      <span className="field-label">{label}</span>
      <span className={`input${blad[id] ? ' invalid' : ''}`}>
        <input type="text" inputMode={mono ? 'decimal' : 'text'} value={value} onChange={(e) => set(e.target.value)} style={mono ? undefined : { fontFamily: 'var(--font)' }} onKeyDown={(e) => e.key === 'Enter' && dodaj()} />
        {unit && <span className="unit">{unit}</span>}
      </span>
      {blad[id] && <span className="field-error">{blad[id]}</span>}
    </label>
  );

  return (
    <section className="card">
      <h2>Dodaj pozycję ręcznie</h2>
      <div className="add-grid">
        {pole('Nazwa', 'nazwa', nazwa, setNazwa, undefined, false)}
        {pole('Ilość', 'ilosc', ilosc, setIlosc)}
        <label className="field">
          <span className="field-label">Jedn.</span>
          <select className="select" value={jedn} onChange={(e) => setJedn(e.target.value)}>{JEDNOSTKI.map((j) => <option key={j}>{j}</option>)}</select>
        </label>
        {pole('Cena jedn. brutto', 'cena', cena, setCena, 'zł')}
        <label className="field">
          <span className="field-label">Etap</span>
          <select className="select" value={etap} onChange={(e) => setEtap(e.target.value as Etap)}>{ETAPY.map((e) => <option key={e.id} value={e.id}>{e.nazwa}</option>)}</select>
        </label>
      </div>
      <div className="row"><button type="button" className="btn" onClick={dodaj}>Dodaj pozycję</button></div>
    </section>
  );
}
