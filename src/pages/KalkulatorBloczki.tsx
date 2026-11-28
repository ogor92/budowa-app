import { useState } from 'react';
import { liczBloczki, TYPY_BLOCZKOW, WERSJA_WZORU, ZAPRAWA_KG_NA_M2 } from '../calculators/bloczki';
import { bruttoAtVat, fmtPl, fmtZl, nettoFrom23, parsePl } from '../lib/num';
import { db } from '../db/schema';
import { PROJEKT } from '../projekt';
import { IconChevron, IconSearch, IconSpark } from '../ui/icons';

const GRUPY: { nazwa: string; pozycje: string[] }[] = [
  { nazwa: 'Ściany', pozycje: ['Bloczki i pustaki', 'Ścianka G-K', 'Docieplenie elewacji'] },
  { nazwa: 'Dach', pozycje: ['Powierzchnia dachu', 'Ocieplenie poddasza'] },
  { nazwa: 'Fundamenty', pozycje: ['Beton na fundamenty'] },
  { nazwa: 'Wykończenie', pozycje: ['Powierzchnia użytkowa', 'Sufit podwieszany', 'Panele', 'Płytki', 'Farba'] },
];

export function KalkulatorBloczki({ poZapisie }: { poZapisie: () => void }) {
  const [dl, setDl] = useState('42,00');
  const [wys, setWys] = useState('2,80');
  const [otw, setOtw] = useState('18,50');
  const [typId, setTypId] = useState('gb24');
  const [zapas, setZapas] = useState(0.03);
  const [vat, setVat] = useState<8 | 23>(23);
  const [zaaw, setZaaw] = useState(false);
  const [obliczenie, setObliczenie] = useState(false);
  const [toast, setToast] = useState<number[] | null>(null);

  const wejscie = { dlugoscM: parsePl(dl), wysokoscM: parsePl(wys), otworyM2: otw.trim() === '' ? 0 : parsePl(otw), typId, zapas };
  const w = liczBloczki(wejscie);
  const ok = Object.keys(w.bledy).length === 0 && w.typ;
  const brutto = bruttoAtVat(w.razemBrutto23Grosze, vat);

  async function dodaj() {
    if (!ok || !w.typ) return;
    const teraz = new Date().toISOString();
    const calcRunId = await db.kalkulacje.add({ projektId: PROJEKT.id, kalkulator: 'bloczki', wersjaWzoru: WERSJA_WZORU, wejscie, wynik: w, data: teraz });
    const id1 = await db.pozycje.add({ projektId: PROJEKT.id, nazwa: w.typ.nazwa, ilosc: w.sztuki, jednostka: 'szt.', cenaJednGrosze: w.typ.cenaGrosze, zapas, etap: 'stan-surowy', zrodloIlosci: 'kalkulator', zrodloCeny: w.typ.zrodloCeny, dataCeny: w.typ.dataCeny, calcRunId, dodano: teraz });
    const id2 = await db.pozycje.add({ projektId: PROJEKT.id, nazwa: 'Zaprawa cienkowarstwowa 25 kg', ilosc: w.worki, jednostka: 'worek', cenaJednGrosze: 25 * 89, zapas: 0, etap: 'stan-surowy', zrodloIlosci: 'kalkulator', zrodloCeny: 'Baukit (mediana sklepów)', dataCeny: '2026-10-01', calcRunId, dodano: teraz });
    poZapisie();
    setToast([id1 as number, id2 as number]);
    window.setTimeout(() => setToast(null), 8000);
  }

  async function cofnij() {
    if (toast == null) return;
    await db.pozycje.bulkDelete(toast);
    setToast(null);
    poZapisie();
  }

  const pole = (label: string, value: string, set: (v: string) => void, unit: string, blad?: string) => (
    <label className="field">
      <span className="field-label">{label}</span>
      <span className={`input${blad ? ' invalid' : ''}`}>
        <input type="text" inputMode="decimal" value={value} onChange={(e) => set(e.target.value)} aria-invalid={!!blad} />
        <span className="unit">{unit}</span>
      </span>
      {blad && <span className="field-error">{blad}</span>}
    </label>
  );

  return (
    <>
      <aside className="calc-list" aria-label="Lista kalkulatorów">
        <label className="input"><IconSearch /><input type="text" placeholder="Szukaj kalkulatora" aria-label="Szukaj kalkulatora" /></label>
        {GRUPY.map((g) => (
          <div key={g.nazwa} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div className="eyebrow" style={{ padding: '12px 12px 4px' }}>{g.nazwa}</div>
            {g.pozycje.map((p) => (
              <button key={p} type="button" className="calc-item" aria-current={p === 'Bloczki i pustaki' ? 'page' : undefined} disabled={p !== 'Bloczki i pustaki'} title={p !== 'Bloczki i pustaki' ? 'Wkrótce' : undefined}>{p}</button>
            ))}
          </div>
        ))}
      </aside>

      <main className="calc-main">
        <div className="calc-form">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <h1 className="h-calc">Bloczki i pustaki</h1>
            <p className="lead">Liczy sztuki na ściany z zapasem i worki zaprawy cienkowarstwowej.</p>
          </div>

          <section className="card">
            <h2>Wymiary</h2>
            <div className="fields">
              {pole('Długość ścian', dl, setDl, 'm', w.bledy.dlugoscM)}
              {pole('Wysokość ścian', wys, setWys, 'm', w.bledy.wysokoscM)}
              {pole('Okna i drzwi razem', otw, setOtw, 'm²', w.bledy.otworyM2)}
              <div className="field">
                <span className="field-label">Ściana netto</span>
                <span className="readout">{fmtPl(w.scianaNettoM2, 2)}<span className="unit">m²</span></span>
              </div>
            </div>

            <div className="divider" />

            <h2>Materiał</h2>
            <div className="fields">
              <label className="field">
                <span className="field-label">Rodzaj bloczka</span>
                <select className="select" value={typId} onChange={(e) => setTypId(e.target.value)}>
                  {TYPY_BLOCZKOW.map((t) => <option key={t.id} value={t.id}>{t.nazwa}</option>)}
                </select>
              </label>
              <div className="field">
                <span className="field-label">Cena za sztukę</span>
                <span className="readout">{w.typ ? fmtZl(w.typ.cenaGrosze) : '–'}<span className="unit">Baukit, paź 2026</span></span>
              </div>
            </div>

            <button type="button" className="btn link" style={{ alignSelf: 'flex-start', height: 32, fontSize: 14 }} aria-expanded={zaaw} onClick={() => setZaaw(!zaaw)}>Zaawansowane<IconChevron up={zaaw} /></button>
            {zaaw && (
              <div className="fields">
                <div className="field">
                  <span className="field-label">Zapas na straty</span>
                  <div className="row" style={{ gap: 8 }}>
                    {[0.03, 0.05].map((z) => <button key={z} type="button" className="pill" aria-pressed={zapas === z} onClick={() => setZapas(z)}>{z * 100}%</button>)}
                  </div>
                </div>
                <div className="field">
                  <span className="field-label">Zaprawa</span>
                  <span className="mono" style={{ height: 32, display: 'flex', alignItems: 'center' }}>{ZAPRAWA_KG_NA_M2} kg/m², worki 25 kg</span>
                </div>
              </div>
            )}
          </section>
        </div>

        <section className="card result" aria-label="Wynik">
          <span className="eyebrow">Wynik</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="stat-value">{fmtPl(w.sztuki, 0)} szt.</span>
            <span className="muted">{w.typ?.nazwa}</span>
          </div>
          <dl className="result-list">
            <dt>Zaprawa</dt><dd>{w.worki} worków</dd>
            <dt>Bloczki</dt><dd>{fmtZl(w.kosztBloczkowGrosze)}</dd>
            <dt>Zaprawa</dt><dd>{fmtZl(w.kosztZaprawyGrosze)}</dd>
            <dt>Netto</dt><dd>{fmtZl(nettoFrom23(w.razemBrutto23Grosze))}</dd>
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
            <span className="mono" style={{ fontSize: 20, fontWeight: 600 }}>{fmtZl(brutto)}</span>
          </div>
          <span className="muted" style={{ fontSize: 12, lineHeight: '18px' }}>{vat === 23 ? 'Materiał kupiony samodzielnie.' : 'Usługa z materiałem, dom do 300 m².'}</span>
          <button type="button" className="btn link" style={{ alignSelf: 'flex-start' }} aria-expanded={obliczenie} onClick={() => setObliczenie(!obliczenie)}>{obliczenie ? 'Ukryj obliczenie' : 'Pokaż obliczenie'}</button>
          {obliczenie && ok && w.typ && (
            <div className="steps">
              {`${fmtPl(wejscie.dlugoscM)} × ${fmtPl(wejscie.wysokoscM)} − ${fmtPl(wejscie.otworyM2)} = ${fmtPl(w.scianaNettoM2)} m²\n`}
              {`${fmtPl(w.scianaNettoM2)} × ${fmtPl(w.typ.sztNaM2)} szt./m² × ${fmtPl(1 + zapas)} = ${w.sztuki} szt.\n`}
              {`${fmtPl(w.scianaNettoM2)} × ${ZAPRAWA_KG_NA_M2} kg = ${fmtPl(w.zaprawaKg, 1)} kg → ${w.worki} × 25 kg`}
            </div>
          )}
          <button type="button" className="btn primary big" disabled={!ok} onClick={dodaj}>Dodaj do kosztorysu</button>
          <button type="button" className="btn link" style={{ alignSelf: 'center', height: 32 }} disabled title="Asystent AI – etap 8"><IconSpark />Zapytaj asystenta o ten wynik</button>
        </section>
      </main>

      {toast != null && (
        <div className="toast" role="status">Dodano 2 pozycje do kosztorysu<button type="button" onClick={cofnij}>Cofnij</button></div>
      )}
    </>
  );
}
