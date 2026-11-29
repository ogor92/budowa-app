import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Etap, type PlanEtapu, type PozycjaKosztorysu, type Projekt, type Transza, type Wydatek } from '../db/schema';
import { PROJEKT } from '../projekt';
import { fmtPl, fmtZl, parsePl, toGrosze } from '../lib/num';
import { ETAPY, nazwaEtapu, sumy } from '../lib/kosztorys';
import { dodajMiesiace, mmRRRR, nadchodzaceTransze, nrMiesiaca, opisTerminu, podsumuj, porownanieVat, RZYMSKIE, wierszeBudzetu, zakresOsi } from '../lib/budzet';
import type { Idz } from '../App';

const dzisISO = () => new Date().toISOString().slice(0, 10);
const tenMiesiac = () => dzisISO().slice(0, 7);
const zlBezGroszy = (g: number) => fmtPl(Math.round(g / 100), 0);
const idPlanu = (e: Etap) => `${PROJEKT.id}:${e}`;

async function zapiszPlan(etap: Etap, zmiana: Partial<PlanEtapu>) {
  const id = idPlanu(etap);
  const stary = await db.planEtapow.get(id);
  await db.planEtapow.put({ id, projektId: PROJEKT.id, etap, planGrosze: 0, ...stary, ...zmiana });
}

export function Budzet({ widok, idz, poZapisie }: { widok: 'budzet' | 'harmonogram'; idz: Idz; poZapisie: () => void }) {
  const dane = useLiveQuery(async () => ({
    projekt: await db.projekty.get(PROJEKT.id),
    plany: await db.planEtapow.where('projektId').equals(PROJEKT.id).toArray(),
    wydatki: await db.wydatki.where('projektId').equals(PROJEKT.id).toArray(),
    transze: await db.transze.where('projektId').equals(PROJEKT.id).toArray(),
    pozycje: await db.pozycje.where('projektId').equals(PROJEKT.id).toArray(),
  }), []);
  if (!dane) return <main className="main" />;

  const przypomnienia = nadchodzaceTransze(dane.transze, new Date());

  return (
    <main className="main">
      <div className="container">
        <div className="page-head" style={{ alignItems: 'center' }}>
          <h1>Budżet i harmonogram</h1>
          <div className="seg tabs" role="tablist" aria-label="Widok">
            <button type="button" role="tab" aria-selected={widok === 'budzet'} aria-pressed={widok === 'budzet'} onClick={() => idz('budzet')}>Budżet</button>
            <button type="button" role="tab" aria-selected={widok === 'harmonogram'} aria-pressed={widok === 'harmonogram'} onClick={() => idz('budzet', 'harmonogram')}>Harmonogram</button>
          </div>
        </div>
        {przypomnienia.map((p) => (
          <div key={p.transza.id} className="banner" role="status">
            <strong>Transza {p.nr} za {p.dni} {p.dni === 1 ? 'dzień' : 'dni'}</strong> ({fmtZl(p.transza.kwotaGrosze)}, {mmRRRR(p.transza.miesiac)}). Przygotuj dokumenty do odbioru: {p.transza.warunek || 'warunek z umowy'}.
          </div>
        ))}
        {widok === 'budzet' ? <WidokBudzetu {...dane} poZapisie={poZapisie} /> : <WidokHarmonogramu plany={dane.plany} transze={dane.transze} poZapisie={poZapisie} />}
      </div>
    </main>
  );
}

/* ───────────── Budżet ───────────── */

interface Dane { projekt: Projekt | undefined; plany: PlanEtapu[]; wydatki: Wydatek[]; transze: Transza[]; pozycje: PozycjaKosztorysu[] }

function WidokBudzetu({ projekt, plany, wydatki, transze, pozycje, poZapisie }: Dane & { poZapisie: () => void }) {
  const [edytujBudzet, setEdytujBudzet] = useState(false);
  const [nowyWydatek, setNowyWydatek] = useState(false);
  const [termin, setTermin] = useState<Etap | null>(null);
  const budzet = projekt?.budzetGrosze ?? 0;
  const rezerwaProc = projekt?.rezerwaProc ?? 10;
  const wiersze = wierszeBudzetu(plany, pozycje, wydatki);
  const s = podsumuj(budzet, rezerwaProc, wiersze);
  const kosztorysRazem = sumy(pozycje).brutto;
  const vat = porownanieVat(kosztorysRazem);
  const proc = (g: number) => (budzet > 0 ? `${Math.round((g / budzet) * 100)}% budżetu` : '');

  return (
    <div className="grid12">
      <section className="card stat span3">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="muted" style={{ fontSize: 13 }}>Budżet</span>
          <button type="button" className="btn link" style={{ height: 20 }} onClick={() => setEdytujBudzet(!edytujBudzet)}>{budzet ? 'Zmień' : 'Ustaw'}</button>
        </div>
        <span className="stat-value">{budzet ? `${zlBezGroszy(budzet)} zł` : '–'}</span>
        <span className="muted" style={{ fontSize: 12 }}>{budzet ? `w tym rezerwa ${fmtPl(rezerwaProc, rezerwaProc % 1 ? 1 : 0)}% · ${zlBezGroszy(s.rezerwa)} zł` : 'wpisz kwotę i rezerwę'}</span>
      </section>
      <section className="card stat span3">
        <span className="muted" style={{ fontSize: 13 }}>Zaplanowane na etapy</span>
        <span className="stat-value">{zlBezGroszy(s.zaplanowane)} zł</span>
        <span style={{ fontSize: 12, color: s.planWRezerwie ? 'var(--warn)' : 'var(--text-2)' }}>{s.planWRezerwie ? 'wchodzi w rezerwę' : proc(s.zaplanowane) || `${wiersze.filter((w) => w.planGrosze > 0).length} z ${wiersze.length} etapów`}</span>
      </section>
      <section className="card stat span3">
        <span className="muted" style={{ fontSize: 13 }}>Wydane</span>
        <span className="stat-value">{zlBezGroszy(s.wydane)} zł</span>
        <span className="muted" style={{ fontSize: 12 }}>{proc(s.wydane) || `${wydatki.length} wydatków`}</span>
      </section>
      <section className="card stat span3">
        <span className="muted" style={{ fontSize: 13 }}>Zostało</span>
        <span className="stat-value">{budzet ? `${zlBezGroszy(s.zostalo)} zł` : '–'}</span>
        <span style={{ fontSize: 12, color: !budzet ? 'var(--text-2)' : s.wydatkiWRezerwie ? 'var(--warn)' : 'var(--ok)' }}>{!budzet ? 'ustaw budżet' : s.wydatkiWRezerwie ? 'korzystasz z rezerwy' : 'rezerwa nienaruszona'}</span>
      </section>

      {edytujBudzet && <FormBudzetu budzet={budzet} rezerwa={rezerwaProc} zamknij={() => setEdytujBudzet(false)} poZapisie={poZapisie} />}

      <div className="span8" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {nowyWydatek && <FormWydatku zamknij={() => setNowyWydatek(false)} poZapisie={poZapisie} />}
        <section className="card" style={{ padding: 0, overflow: 'hidden', gap: 0 }}>
          <div className="row" style={{ justifyContent: 'space-between', padding: '20px 24px' }}>
            <h2>Etapy budowy</h2>
            <button type="button" className="btn primary" onClick={() => setNowyWydatek(true)}>Dodaj wydatek</button>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="table est budget">
              <colgroup><col /><col style={{ width: 144 }} /><col style={{ width: 112 }} /><col style={{ width: 120 }} /><col style={{ width: 136 }} /></colgroup>
              <thead><tr><th>Etap</th><th>Termin</th><th className="num inp">Plan, zł</th><th className="num">Kosztorys, zł</th><th className="num">Wydane, zł</th></tr></thead>
              <tbody>
                {wiersze.map((w) => (
                  <WierszEtapu key={w.etap} w={w} otwarty={termin === w.etap} przelacz={() => setTermin(termin === w.etap ? null : w.etap)} poZapisie={poZapisie} />
                ))}
              </tbody>
              <tfoot>
                <tr className="total-row" style={{ fontSize: 14 }}>
                  <td>Razem</td><td />
                  <td className="num" style={{ paddingRight: 21 }}>{zlBezGroszy(s.zaplanowane)}</td>
                  <td className="num muted">{zlBezGroszy(kosztorysRazem)}</td>
                  <td className="num"><Wydane g={s.wydane} p={s.zaplanowane > 0 ? Math.round((s.wydane / s.zaplanowane) * 100) : 0} /></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
        {wydatki.length > 0 && <ListaWydatkow wydatki={wydatki} poZapisie={poZapisie} />}
      </div>

      <div className="span4" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <KartaTransz transze={transze} poZapisie={poZapisie} />
        <section className="card" style={{ gap: 12 }}>
          <h2>VAT: sam czy z ekipą?</h2>
          {kosztorysRazem > 0 ? (
            <>
              <span className="muted" style={{ fontSize: 12 }}>Materiały z kosztorysu, cały dom</span>
              <dl className="result-list">
                <dt>Kupujesz sam (23%)</dt><dd>{fmtZl(vat.sam)}</dd>
                <dt>Ekipa z materiałem (8%)</dt><dd>{fmtZl(vat.ekipa)}</dd>
                <dt className="sum-line" style={{ fontWeight: 600, color: 'var(--text)' }}>Różnica</dt><dd className="sum-line" style={{ fontWeight: 600, color: 'var(--ok)' }}>{fmtZl(vat.roznica)}</dd>
              </dl>
              <span className="muted" style={{ fontSize: 12, lineHeight: '18px' }}>8% tylko gdy firma buduje ze swoim materiałem (dom do 300 m²) – i tylko dla materiału, który wbuduje. Ekipa zwolniona z VAT nie wystawi 8%. Ekipa zwykle dolicza marżę na materiale – porównaj całe oferty. Zwrotu VAT za materiały już nie ma.</span>
            </>
          ) : <p className="lead">Dodaj materiały do kosztorysu, a zobaczysz różnicę między VAT 23% i 8%.</p>}
        </section>
      </div>
    </div>
  );
}

/** Kwota wydana z paskiem postępu względem planu pod spodem. */
function Wydane({ g, p }: { g: number; p: number }) {
  return (
    <span className="spent" title={`${p}% planu`}>
      <span><span className="muted bar-pct">{p}%</span>{zlBezGroszy(g)}</span>
      <span className="progress spent-bar"><span className="progress-fill" style={{ width: `${Math.min(100, p)}%`, background: p > 100 ? 'var(--warn)' : undefined }} /></span>
    </span>
  );
}

function WierszEtapu({ w, otwarty, przelacz, poZapisie }: { w: ReturnType<typeof wierszeBudzetu>[number]; otwarty: boolean; przelacz: () => void; poZapisie: () => void }) {
  const [start, setStart] = useState(w.plan?.start ?? '');
  const [koniec, setKoniec] = useState(w.plan?.koniec ?? '');
  const opis = opisTerminu(w.plan?.start, w.plan?.koniec);
  return (
    <>
      <tr>
        <td>{w.nazwa}</td>
        <td><button type="button" className={`btn link term${opis ? '' : ' empty'}`} aria-expanded={otwarty} onClick={przelacz}>{opis || 'ustaw termin'}</button></td>
        <td className="num">
          <input key={`p${w.planGrosze}`} className="cell-input num" defaultValue={w.planGrosze ? fmtPl(w.planGrosze / 100, 0) : ''} placeholder="0" aria-label={`Plan: ${w.nazwa}`}
            onBlur={async (e) => { const v = e.target.value.trim() === '' ? 0 : parsePl(e.target.value); if (!(v >= 0 && v <= 1e8)) { e.target.value = w.planGrosze ? zlBezGroszy(w.planGrosze) : ''; return; } if (toGrosze(v) !== w.planGrosze) { await zapiszPlan(w.etap, { planGrosze: toGrosze(v) }); poZapisie(); } }}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
        </td>
        <td className="num muted">{w.kosztorysGrosze ? zlBezGroszy(w.kosztorysGrosze) : '–'}</td>
        <td className="num"><Wydane g={w.wydaneGrosze} p={w.procent} /></td>
      </tr>
      {otwarty && (
        <tr className="edit-row">
          <td colSpan={5}>
            <div className="row" style={{ gap: 16, flexWrap: 'wrap' }}>
              <label className="field"><span className="field-label">Od</span><input className="input-month" type="month" value={start} onChange={(e) => setStart(e.target.value)} /></label>
              <label className="field"><span className="field-label">Do</span><input className="input-month" type="month" value={koniec} min={start} onChange={(e) => setKoniec(e.target.value)} /></label>
              <div className="row" style={{ alignSelf: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={async () => { await zapiszPlan(w.etap, { start: start || undefined, koniec: (koniec && start && nrMiesiaca(koniec) >= nrMiesiaca(start) ? koniec : start) || undefined }); poZapisie(); przelacz(); }}>Zapisz termin</button>
                <button type="button" className="btn ghost" onClick={przelacz}>Anuluj</button>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function FormBudzetu({ budzet, rezerwa, zamknij, poZapisie }: { budzet: number; rezerwa: number; zamknij: () => void; poZapisie: () => void }) {
  const [kwota, setKwota] = useState(budzet ? fmtPl(budzet / 100, 0) : '');
  const [rez, setRez] = useState(String(rezerwa));
  const [blad, setBlad] = useState('');
  async function zapisz() {
    const k = parsePl(kwota), r = parsePl(rez);
    if (!(k > 0)) return setBlad('Wpisz kwotę budżetu.');
    if (!(r >= 0 && r <= 50)) return setBlad('Rezerwa: od 0 do 50%.');
    await db.projekty.update(PROJEKT.id, { budzetGrosze: toGrosze(k), rezerwaProc: r });
    poZapisie(); zamknij();
  }
  return (
    <section className="card span12">
      <h2>Budżet budowy</h2>
      <div className="row" style={{ gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <label className="field" style={{ width: 240 }}><span className="field-label">Kwota całkowita</span><span className={`input${blad.startsWith('Wpisz') ? ' invalid' : ''}`}><input value={kwota} onChange={(e) => setKwota(e.target.value)} inputMode="decimal" autoFocus onKeyDown={(e) => e.key === 'Enter' && zapisz()} /><span className="unit">zł</span></span></label>
        <label className="field" style={{ width: 160 }}><span className="field-label">Rezerwa</span><span className="input"><input value={rez} onChange={(e) => setRez(e.target.value)} inputMode="decimal" onKeyDown={(e) => e.key === 'Enter' && zapisz()} /><span className="unit">%</span></span></label>
        <div className="row" style={{ alignSelf: 'flex-end', gap: 8 }}><button type="button" className="btn" onClick={zapisz}>Zapisz</button><button type="button" className="btn ghost" onClick={zamknij}>Anuluj</button></div>
      </div>
      {blad && <span className="field-error">{blad}</span>}
      <span className="muted" style={{ fontSize: 12 }}>Zwykle 10–15% rezerwy na nieprzewidziane wydatki.</span>
    </section>
  );
}

function FormWydatku({ zamknij, poZapisie }: { zamknij: () => void; poZapisie: () => void }) {
  const [kwota, setKwota] = useState('');
  const [etap, setEtap] = useState<Etap>('inne');
  const [data, setData] = useState(dzisISO());
  const [opis, setOpis] = useState('');
  const [blad, setBlad] = useState<Record<string, string>>({});
  async function zapisz() {
    const k = parsePl(kwota);
    const b: Record<string, string> = {};
    if (!(k > 0)) b.kwota = 'Wpisz kwotę.';
    if (!opis.trim()) b.opis = 'Napisz, za co.';
    if (!data) b.data = 'Wybierz datę.';
    setBlad(b);
    if (Object.keys(b).length) return;
    await db.wydatki.add({ projektId: PROJEKT.id, etap, kwotaGrosze: toGrosze(k), data, opis: opis.trim() });
    poZapisie(); zamknij();
  }
  return (
    <section className="card">
      <h2>Nowy wydatek</h2>
      <div className="add-grid expense">
        <label className="field"><span className="field-label">Za co</span><span className={`input${blad.opis ? ' invalid' : ''}`}><input value={opis} onChange={(e) => setOpis(e.target.value)} style={{ fontFamily: 'var(--font)' }} autoFocus placeholder="np. projekt domu, mapa do celów projektowych" onKeyDown={(e) => e.key === 'Enter' && zapisz()} /></span>{blad.opis && <span className="field-error">{blad.opis}</span>}</label>
        <label className="field"><span className="field-label">Kwota brutto</span><span className={`input${blad.kwota ? ' invalid' : ''}`}><input value={kwota} onChange={(e) => setKwota(e.target.value)} inputMode="decimal" onKeyDown={(e) => e.key === 'Enter' && zapisz()} /><span className="unit">zł</span></span>{blad.kwota && <span className="field-error">{blad.kwota}</span>}</label>
        <label className="field"><span className="field-label">Etap</span><select className="select" value={etap} onChange={(e) => setEtap(e.target.value as Etap)}>{ETAPY.map((x) => <option key={x.id} value={x.id}>{x.nazwa}</option>)}</select></label>
        <label className="field"><span className="field-label">Data</span><input className="input-month" type="date" value={data} onChange={(e) => setData(e.target.value)} /></label>
      </div>
      <div className="row"><button type="button" className="btn" onClick={zapisz}>Zapisz wydatek</button><button type="button" className="btn ghost" onClick={zamknij}>Anuluj</button></div>
    </section>
  );
}

function ListaWydatkow({ wydatki, poZapisie }: { wydatki: Dane['wydatki']; poZapisie: () => void }) {
  const lista = [...wydatki].sort((a, b) => b.data.localeCompare(a.data) || (b.id ?? 0) - (a.id ?? 0));
  return (
    <section className="card" style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
      <h2 style={{ padding: '20px 24px' }}>Wydatki</h2>
      <table className="table est">
        <colgroup><col style={{ width: 120 }} /><col /><col style={{ width: 160 }} /><col style={{ width: 136 }} /><col style={{ width: 72 }} /></colgroup>
        <tbody>
          {lista.map((w) => (
            <tr key={w.id}>
              <td className="mono muted" style={{ fontSize: 13 }}>{w.data.split('-').reverse().join('.')}</td>
              <td>{w.opis}</td>
              <td className="muted">{nazwaEtapu(w.etap)}</td>
              <td className="num">{fmtZl(w.kwotaGrosze)}</td>
              <td><button type="button" className="btn link" onClick={async () => { await db.wydatki.delete(w.id!); poZapisie(); }}>Usuń</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function KartaTransz({ transze, poZapisie }: { transze: Transza[]; poZapisie: () => void }) {
  const [form, setForm] = useState(false);
  const [kwota, setKwota] = useState('');
  const [warunek, setWarunek] = useState('');
  const [miesiac, setMiesiac] = useState(tenMiesiac());
  const lista = [...transze].sort((a, b) => nrMiesiaca(a.miesiac) - nrMiesiaca(b.miesiac));
  const razem = transze.reduce((s, t) => s + t.kwotaGrosze, 0);
  const [bladT, setBladT] = useState('');
  async function dodaj() {
    const k = parsePl(kwota);
    if (!(k > 0) || !miesiac) { setBladT(!(k > 0) ? 'Wpisz kwotę transzy.' : 'Wybierz miesiąc.'); return; }
    setBladT('');
    await db.transze.add({ projektId: PROJEKT.id, kwotaGrosze: toGrosze(k), warunek: warunek.trim(), miesiac });
    setKwota(''); setWarunek(''); setForm(false); poZapisie();
  }
  return (
    <section className="card" style={{ gap: 0, paddingBottom: lista.length ? 8 : 24 }}>
      <div className="row" style={{ justifyContent: 'space-between', paddingBottom: 12 }}>
        <h2>Transze kredytu</h2>
        {lista.length > 0 ? <span className="mono muted" style={{ fontSize: 13 }}>{zlBezGroszy(razem)} zł</span> : null}
      </div>
      {lista.length === 0 && !form && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p className="lead">Budujesz bez kredytu? Zostaw puste. Z kredytem wpisz transze z umowy, a program przypomni o nich miesiąc wcześniej.</p>
          <div className="row"><button type="button" className="btn" onClick={() => setForm(true)}>Dodaj transzę</button></div>
        </div>
      )}
      {lista.map((t, i) => (
        <div key={t.id} className="tranche">
          <span className="tranche-nr mono">{i + 1}</span>
          <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}><span className="mono">{zlBezGroszy(t.kwotaGrosze)} zł</span><span className="muted" style={{ fontSize: 12 }}>{t.warunek || '—'}</span></span>
          <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}><span className="mono muted" style={{ fontSize: 12 }}>{mmRRRR(t.miesiac)}</span><button type="button" className="btn link" style={{ height: 20, fontSize: 12 }} onClick={async () => { await db.transze.delete(t.id!); poZapisie(); }}>Usuń</button></span>
        </div>
      ))}
      {lista.length > 0 && !form && <div className="tranche" style={{ gridTemplateColumns: '1fr' }}><button type="button" className="btn link" style={{ justifySelf: 'start' }} onClick={() => setForm(true)}>+ Dodaj transzę</button></div>}
      {form && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 12, borderTop: lista.length ? '1px solid var(--border)' : undefined, paddingBottom: 16 }}>
          <label className="field"><span className="field-label">Kwota</span><span className="input"><input value={kwota} onChange={(e) => setKwota(e.target.value)} inputMode="decimal" autoFocus /><span className="unit">zł</span></span></label>
          <label className="field"><span className="field-label">Warunek wypłaty</span><span className="input"><input value={warunek} onChange={(e) => setWarunek(e.target.value)} style={{ fontFamily: 'var(--font)' }} placeholder="np. po stanie surowym otwartym" /></span></label>
          <label className="field"><span className="field-label">Miesiąc</span><input className="input-month" type="month" value={miesiac} onChange={(e) => setMiesiac(e.target.value)} /></label>
          {bladT && <span className="field-error">{bladT}</span>}
          <div className="row"><button type="button" className="btn" onClick={dodaj}>Dodaj</button><button type="button" className="btn ghost" onClick={() => { setForm(false); setBladT(''); }}>Anuluj</button></div>
        </div>
      )}
    </section>
  );
}

/* ───────────── Harmonogram (Gantt) ───────────── */

function WidokHarmonogramu({ plany, transze, poZapisie }: { plany: PlanEtapu[]; transze: Transza[]; poZapisie: () => void }) {
  const os = zakresOsi(plany, transze, tenMiesiac());
  const siatka = useRef<HTMLDivElement>(null);
  const [przeciaganie, setPrzeciaganie] = useState<{ etap: Etap; start: string; koniec: string } | null>(null);
  const od = nrMiesiaca(os.od);
  const miesiace = Array.from({ length: os.ile }, (_, i) => od + i);
  const lata: { rok: number; ile: number }[] = [];
  for (const m of miesiace) { const r = Math.floor(m / 12); const l = lata.at(-1); if (l && l.rok === r) l.ile++; else lata.push({ rok: r, ile: 1 }); }
  const kolumny = { gridTemplateColumns: `232px repeat(${os.ile}, minmax(0, 1fr))` };
  const sortTr = [...transze].sort((a, b) => nrMiesiaca(a.miesiac) - nrMiesiaca(b.miesiac));

  function chwyc(e: React.PointerEvent, p: PlanEtapu, tryb: 'przesun' | 'koniec') {
    e.preventDefault(); e.stopPropagation();
    const el = siatka.current; if (!el || !p.start) return;
    const szer = (el.getBoundingClientRect().width - 232) / os.ile;
    const x0 = e.clientX; const s0 = p.start; const k0 = p.koniec ?? p.start;
    (e.target as Element).setPointerCapture(e.pointerId);
    const ruch = (ev: PointerEvent) => {
      const d = Math.round((ev.clientX - x0) / szer);
      if (tryb === 'przesun') setPrzeciaganie({ etap: p.etap, start: dodajMiesiace(s0, d), koniec: dodajMiesiace(k0, d) });
      else setPrzeciaganie({ etap: p.etap, start: s0, koniec: nrMiesiaca(dodajMiesiace(k0, d)) < nrMiesiaca(s0) ? s0 : dodajMiesiace(k0, d) });
    };
    const puszczenie = async (ev: PointerEvent) => {
      window.removeEventListener('pointermove', ruch); window.removeEventListener('pointerup', puszczenie);
      const d = Math.round((ev.clientX - x0) / szer);
      setPrzeciaganie(null);
      if (d === 0) return;
      if (tryb === 'przesun') await zapiszPlan(p.etap, { start: dodajMiesiace(s0, d), koniec: dodajMiesiace(k0, d) });
      else { const k = dodajMiesiace(k0, d); await zapiszPlan(p.etap, { koniec: nrMiesiaca(k) < nrMiesiaca(s0) ? s0 : k }); }
      poZapisie();
    };
    window.addEventListener('pointermove', ruch); window.addEventListener('pointerup', puszczenie);
  }

  return (
    <>
      <section className="card gantt" style={{ padding: 0, gap: 0, overflowX: 'auto' }}>
        <div ref={siatka} style={{ minWidth: 232 + os.ile * 40 }}>
          <div className="g-row g-head" style={kolumny}>
            <span />
            {lata.map((l) => <span key={l.rok} className="g-year" style={{ gridColumn: `span ${l.ile}` }}>{l.rok}</span>)}
            <span className="g-label muted" style={{ fontSize: 12, fontWeight: 600 }}>Etap</span>
            {miesiace.map((m) => <span key={m} className="g-month mono">{RZYMSKIE[m % 12]}</span>)}
          </div>
          {ETAPY.map((e) => {
            const p0 = plany.find((p) => p.etap === e.id);
            const p = przeciaganie?.etap === e.id && p0 ? { ...p0, start: przeciaganie.start, koniec: przeciaganie.koniec } : p0;
            const s = p?.start ? nrMiesiaca(p.start) - od : -1;
            const k = p?.start ? nrMiesiaca(p.koniec ?? p.start) - od : -1;
            return (
              <div key={e.id} className="g-row" style={kolumny}>
                <span className="g-label">{e.nazwa}</span>
                {p?.start ? (
                  <span className="g-bar" style={{ gridColumn: `${s + 2} / span ${k - s + 1}` }} onPointerDown={(ev) => chwyc(ev, p, 'przesun')} title={`${e.nazwa}: ${opisTerminu(p.start, p.koniec)} · przeciągnij, żeby przesunąć`}>
                    <span>{k - s + 1 >= 2 ? `${k - s + 1} mies.` : ''}</span>
                    <span className="g-handle" onPointerDown={(ev) => chwyc(ev, p, 'koniec')} title="Przeciągnij, żeby zmienić koniec" />
                  </span>
                ) : (
                  miesiace.map((m, i) => (
                    <button key={m} type="button" className="g-cell" style={{ gridColumn: i + 2 }} aria-label={`Ustaw ${e.nazwa} na ${RZYMSKIE[m % 12]} ${Math.floor(m / 12)}`}
                      onClick={async () => { const mm = dodajMiesiace(os.od, i); await zapiszPlan(e.id, { start: mm, koniec: mm }); poZapisie(); }} />
                  ))
                )}
              </div>
            );
          })}
          <div className="g-row" style={{ ...kolumny, borderBottom: 0 }}>
            <span className="g-label">Transze kredytu</span>
            {sortTr.length === 0 && <span className="muted" style={{ gridColumn: `2 / span ${os.ile}`, fontSize: 12, paddingLeft: 8 }}>brak – budowa bez kredytu</span>}
            {sortTr.map((t, i) => (
              <span key={t.id} className="g-tranche" style={{ gridColumn: nrMiesiaca(t.miesiac) - od + 2 }} title={`${fmtZl(t.kwotaGrosze)} · ${t.warunek}`}><span className="diamond" />T{i + 1}</span>
            ))}
          </div>
        </div>
      </section>
      <div className="row muted" style={{ fontSize: 12, gap: 24, flexWrap: 'wrap' }}>
        <span className="row" style={{ gap: 8 }}><span className="legend-bar" />etap budowy</span>
        <span className="row" style={{ gap: 8 }}><span className="diamond" />wypłata transzy (początek miesiąca)</span>
        <span>Przeciągnij pasek, żeby przesunąć termin, a jego prawą krawędź, żeby zmienić koniec. Pusty wiersz: kliknij miesiąc startu.</span>
      </div>
    </>
  );
}
