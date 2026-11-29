import { Fragment } from 'react';
import type { Rzut } from '../db/schema';
import { NAZWY_URZ, uzasadnienie, type CzynnikiEl, type InstalacjaEl, type PozycjaZestawieniaEl, type Strop, type TrasaObwodu, type Urzadzenie } from '../lib/instalacje';
import { fmtPl, parsePl } from '../lib/num';

/** Prawy panel warstwy „Elektryka”: propozycja, czynniki tras, zaznaczone urządzenie, obwody, zestawienie. */
export function PanelElektryki({ rz, inst, trasy, zestawienie, czynniki, setCzynniki, wybrane, zmienUrz, usunUrz, filtr, setFiltr, zaproponuj, doKosztorysu, dodano }: {
  rz: Rzut; inst: InstalacjaEl; trasy: TrasaObwodu[]; zestawienie: PozycjaZestawieniaEl[];
  czynniki: CzynnikiEl; setCzynniki: (c: CzynnikiEl) => void;
  wybrane: Urzadzenie | null; zmienUrz: (id: string, z: Partial<Urzadzenie>) => void; usunUrz: (id: string) => void;
  filtr: string | null; setFiltr: (id: string | null) => void;
  zaproponuj: () => void; doKosztorysu: () => void; dodano: boolean;
}) {
  const kond = rz.kondygnacja;
  const pusto = !inst.urzadzenia.length;
  const bezPokoi = !rz.pokoje.length;
  return (
    <>
      {wybrane ? (
        <section className="sec">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span className="eyebrow accent">Zaznaczone</span><h2>{NAZWY_URZ[wybrane.rodzaj]}{wybrane.opis ? ` – ${wybrane.opis}` : ''}</h2></div>
          <div className="fields">
            {wybrane.rodzaj !== 'sw' && (
              <label className="field"><span className="field-label">Wysokość montażu</span><span className="input"><input key={`${wybrane.id}${wybrane.z}`} defaultValue={fmtPl(wybrane.z * 100, 0)} inputMode="decimal"
                onBlur={(e) => { const v = parsePl(e.target.value) / 100; if (v >= 0.1 && v <= rz.wysokosc - 0.2 && v !== wybrane.z) zmienUrz(wybrane.id, { z: v }); else e.target.value = fmtPl(wybrane.z * 100, 0); }} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /><span className="unit">cm</span></span></label>
            )}
            <label className="field"><span className="field-label">Obwód</span>
              <select className="select" value={wybrane.obwod} onChange={(e) => zmienUrz(wybrane.id, { obwod: e.target.value })}>{inst.obwody.map((o) => <option key={o.id} value={o.id}>{o.id} · {o.nazwa}</option>)}</select>
            </label>
          </div>
          <span className="muted" style={{ fontSize: 12, lineHeight: '18px' }}>Przeciągnij symbol wzdłuż ściany, żeby przesunąć. Delete – usuń.</span>
          <div className="row"><button type="button" className="btn" onClick={() => usunUrz(wybrane.id)}>Usuń</button></div>
        </section>
      ) : (
        <section className="sec">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span className="eyebrow accent">Elektryka · {kond}</span><h2>{pusto ? 'Rozplanuj instalację' : `${inst.urzadzenia.length} punktów, ${inst.obwody.length} obwodów`}</h2></div>
          <p className="muted" style={{ fontSize: 13, lineHeight: '20px', margin: 0 }}>{bezPokoi ? 'Najpierw narysuj albo rozpoznaj pokoje (warstwa Ściany) – propozycja zależy od pomieszczeń.' : pusto ? 'Program rozmieści gniazda, włączniki i światło według pomieszczeń, podzieli je na obwody i poprowadzi kable.' : 'Kliknij ścianę, żeby zobaczyć jej widok i 3D. Narzędziami po lewej dodasz kolejne punkty.'}</p>
          <button type="button" className="btn primary big" disabled={bezPokoi} onClick={zaproponuj}>{pusto ? 'Zaproponuj instalację' : 'Zaproponuj od nowa'}</button>
          {!pusto && <span className="muted" style={{ fontSize: 12 }}>„Zaproponuj od nowa” zastępuje obecne punkty – Ctrl+Z cofa.</span>}
        </section>
      )}

      <section className="sec">
        <h2>Jak prowadzić kable</h2>
        <div className="facts">
          <label className="facts-row"><span>Strop</span>
            <select className="select" value={czynniki.strop} onChange={(e) => setCzynniki({ ...czynniki, strop: e.target.value as Strop })} style={{ width: 200 }}>
              <option value="monolityczny">monolityczny (płyta)</option><option value="gestozebrowy">gęstożebrowy (Teriva)</option><option value="drewniany">drewniany</option>
            </select></label>
          <label className="facts-chk"><input type="checkbox" checked={czynniki.podlogowka} onChange={(e) => setCzynniki({ ...czynniki, podlogowka: e.target.checked })} />Ogrzewanie podłogowe</label>
          <label className="facts-chk"><input type="checkbox" checked={czynniki.podwieszany} onChange={(e) => setCzynniki({ ...czynniki, podwieszany: e.target.checked })} />Sufit podwieszany / rekuperacja</label>
        </div>
        <div className="why">{uzasadnienie(czynniki, kond).map((w) => <div key={w.tekst} className="why-row"><span style={{ color: w.ok ? 'var(--ok)' : 'var(--warn)' }}>{w.ok ? '✓' : '!'}</span><span>{w.tekst}</span></div>)}</div>
        <div className="legend-kable"><span><i />górą (sufit, strop)</span><span><i className="d" />dołem (podłoga)</span></div>
      </section>

      {!pusto && (
        <section className="sec">
          <h2>Obwody</h2>
          <div>
            {trasy.map((t) => (
              <button key={t.obwod.id} type="button" className="obw" aria-pressed={filtr === t.obwod.id} onClick={() => setFiltr(filtr === t.obwod.id ? null : t.obwod.id)}>
                <i style={{ background: t.obwod.kolor }} /><span className="mono">{t.obwod.id}</span><span className="obw-n">{t.obwod.nazwa}<small>{t.obwod.zab} · {t.obwod.przewod} · {t.urzadzen} pkt</small></span><span className="mono">{fmtPl(Math.round(t.dlPoziomo + t.dlPionowo), 0)} m</span>
              </button>
            ))}
          </div>
          <span className="muted" style={{ fontSize: 12 }}>Kliknij obwód, żeby zobaczyć tylko jego kabel. Wszystkie obwody gniazd i łazienki przez wyłącznik różnicowoprądowy 30 mA.</span>
        </section>
      )}

      {!pusto && (
        <section className="sec">
          <h2>Zestawienie · {kond}</h2>
          <dl className="result-list">{zestawienie.map((z) => <Fragment key={z.nazwa}><dt>{z.nazwa.replace(/ – instalacja elektryczna| – kable w podłodze/, '')}</dt><dd>{fmtPl(z.ilosc, 0)} {z.jednostka}</dd></Fragment>)}</dl>
          <span className="muted" style={{ fontSize: 12, lineHeight: '18px' }}>Długości z tras na rzucie + 10% zapasu. Projekt instalacji zatwierdza elektryk z uprawnieniami.</span>
          <div className="row"><button type="button" className="btn" onClick={doKosztorysu}>{dodano ? 'Zaktualizuj w kosztorysie' : 'Dodaj do kosztorysu'}</button></div>
        </section>
      )}
    </>
  );
}
