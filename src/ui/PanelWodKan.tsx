import { Fragment } from 'react';
import type { Rzut } from '../db/schema';
import { fmtPl, parsePl } from '../lib/num';
import { CIEPLA, NAZWY_PRZ, SREDNICA, zo, zw, type Cwu, type CzynnikiWK, type InstalacjaWK, type Kanalizacja, type Kontrola, type Odbiornik, type PozycjaWK, type Przybor, type SystemWody, type Woda } from '../lib/wodkan';

const Wiersz = ({ k }: { k: Kontrola }) => <div className="why-row"><span style={{ color: k.ok ? 'var(--ok)' : 'var(--warn)' }}>{k.ok ? '✓' : '!'}</span><span>{k.tekst}</span></div>;

/** Prawy panel warstwy „Woda”: zaznaczony przybór, założenia, uzasadnienie, kontrole, zestawienie. */
export function PanelWodKan({ rz, inst, kan, woda, czynniki, setCzynniki, uzasadnienie, kontrole, zestawienie, wybrane, zmienPrz, usunPrz, zaproponuj, doKosztorysu, dodano }: {
  rz: Rzut; inst: InstalacjaWK; kan: Kanalizacja; woda: Woda; czynniki: CzynnikiWK; setCzynniki: (c: CzynnikiWK) => void;
  uzasadnienie: Kontrola[]; kontrole: Kontrola[]; zestawienie: PozycjaWK[];
  wybrane: Przybor | null; zmienPrz: (id: string, z: Partial<Przybor>) => void; usunPrz: (id: string) => void;
  zaproponuj: () => void; doKosztorysu: () => void; dodano: boolean;
}) {
  const kond = rz.kondygnacja;
  const pusto = !inst.przybory.length;
  const bezPokoi = !rz.pokoje.length;
  const pod = wybrane ? kan.podejscia.find((p) => p.p.id === wybrane.id) : undefined;
  const pole = (etykieta: string, v: number, ustaw: (m: number) => void, min: number, max: number) => (
    <label className="field"><span className="field-label">{etykieta}</span><span className="input"><input key={`${wybrane!.id}${etykieta}${v}`} defaultValue={fmtPl(v * 100, 0)} inputMode="decimal"
      onBlur={(e) => { const m = parsePl(e.target.value) / 100; if (m >= min && m <= max && m !== v) ustaw(m); else e.target.value = fmtPl(v * 100, 0); }} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /><span className="unit">cm</span></span></label>
  );
  return (
    <>
      {wybrane ? (
        <section className="sec">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span className="eyebrow accent">Zaznaczony przybór</span><h2>{NAZWY_PRZ[wybrane.rodzaj]}</h2></div>
          <div className="fields">
            {pole(CIEPLA[wybrane.rodzaj] ? 'Woda zimna i ciepła' : 'Woda zimna', zw(wybrane), (m) => zmienPrz(wybrane.id, { zw: m }), 0.1, rz.wysokosc - 0.3)}
            {zo(wybrane) > 0 && pole(`Odpływ Ø${SREDNICA[wybrane.rodzaj]}`, zo(wybrane), (m) => zmienPrz(wybrane.id, { zo: m }), 0.05, 1.2)}
          </div>
          <div className="wk-checks">
            {zo(wybrane) === 0 && <Wiersz k={{ ok: true, tekst: `Odpływ Ø${SREDNICA[wybrane.rodzaj]} w posadzce – w łazience bez brodzika potrzeba 12–15 cm warstw pod płytkami.` }} />}
            {pod && <Wiersz k={{ ok: pod.ok, tekst: pod.uwaga ?? `${pod.doPionu ? 'Do pionu' : 'Do poziomu w gruncie'} ${fmtPl(pod.dl, 1)} m (max ${pod.d >= 110 ? 1 : 3} m), spadek 2% = ${fmtPl(pod.spadekCm, 0)} cm.` }} />}
          </div>
          <span className="muted" style={{ fontSize: 12, lineHeight: '18px' }}>Przeciągnij symbol wzdłuż ściany, żeby przesunąć. Delete – usuń.</span>
          <div className="row"><button type="button" className="btn" onClick={() => usunPrz(wybrane.id)}>Usuń</button></div>
        </section>
      ) : (
        <section className="sec">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span className="eyebrow accent">Woda i kanalizacja · {kond}</span><h2>{pusto ? 'Rozplanuj instalację' : `${inst.przybory.length} przyborów, ${woda.system === 'rozdzielacz' ? 'rozdzielacz' : 'trójniki'}`}</h2></div>
          <p className="muted" style={{ fontSize: 13, lineHeight: '20px', margin: 0 }}>{bezPokoi ? 'Najpierw narysuj albo rozpoznaj pokoje (warstwa Ściany) – propozycja zależy od pomieszczeń.' : pusto ? 'Program ustawi przybory w łazience, kuchni i pralni, postawi pion przy WC i poprowadzi wodę oraz kanalizację ze spadkami.' : 'Kliknij ścianę, żeby zobaczyć jej widok i 3D. Narzędziami po lewej dodasz przybory, przesuniesz pion, wyjście i kotłownię.'}</p>
          <button type="button" className="btn primary big" disabled={bezPokoi} onClick={zaproponuj}>{pusto ? 'Zaproponuj instalację wod-kan' : 'Zaproponuj od nowa'}</button>
          {!pusto && <span className="muted" style={{ fontSize: 12 }}>„Zaproponuj od nowa” zastępuje obecne przybory – Ctrl+Z cofa.</span>}
        </section>
      )}

      {!pusto && !wybrane && (
        <section className="sec">
          <h2>Sprawdzenie</h2>
          <div className="wk-checks">{kontrole.map((k) => <Wiersz key={k.tekst} k={k} />)}</div>
        </section>
      )}

      <section className="sec">
        <h2>Założenia</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label className="field"><span className="field-label">Ścieki odprowadzane do</span>
            <select className="select" style={{ width: '100%' }} value={czynniki.odbiornik} onChange={(e) => setCzynniki({ ...czynniki, odbiornik: e.target.value as Odbiornik })}>
              <option value="oczyszczalnia">przydomowej oczyszczalni</option><option value="siec">sieci kanalizacyjnej</option><option value="szambo">szamba</option>
            </select></label>
          <label className="field"><span className="field-label">Ciepła woda</span>
            <select className="select" style={{ width: '100%' }} value={czynniki.cwu} onChange={(e) => setCzynniki({ ...czynniki, cwu: e.target.value as Cwu })}>
              <option value="pc">pompa ciepła + zasobnik</option><option value="kociol">kocioł + zasobnik</option><option value="dwuf">kocioł dwufunkcyjny</option>
            </select></label>
          <label className="field"><span className="field-label">Rozprowadzenie wody</span>
            <select className="select" style={{ width: '100%' }} value={czynniki.system} onChange={(e) => setCzynniki({ ...czynniki, system: e.target.value as SystemWody })}>
              <option value="auto">program wybiera sam</option><option value="rozdzielacz">rozdzielacz</option><option value="trojniki">trójniki</option>
            </select></label>
        </div>
      </section>

      {!pusto && (
        <section className="sec">
          <h2>Dlaczego tak</h2>
          <div className="wk-checks">{uzasadnienie.map((k) => <Wiersz key={k.tekst} k={k} />)}</div>
          <div className="legend-wk">
            <span><i style={{ borderColor: 'var(--woda-zimna)' }} />woda zimna</span><span><i style={{ borderColor: 'var(--woda-ciepla)' }} />woda ciepła</span>
            <span><i style={{ borderColor: 'var(--woda-ciepla)', borderTopStyle: 'dotted', borderTopWidth: 2 }} />cyrkulacja</span><span><i style={{ borderColor: 'var(--kanal)', borderTopStyle: 'dashed' }} />kanalizacja</span>
          </div>
        </section>
      )}

      {!pusto && (
        <section className="sec">
          <h2>Zestawienie · {kond}</h2>
          <dl className="result-list">{zestawienie.map((z) => <Fragment key={z.nazwa}><dt>{z.nazwa.replace(' – instalacja wod-kan', '')}</dt><dd>{fmtPl(z.ilosc, 0)} {z.jednostka}</dd></Fragment>)}</dl>
          <span className="muted" style={{ fontSize: 12, lineHeight: '18px' }}>Długości z tras na rzucie + 10% zapasu. Projekt instalacji wykonuje projektant branży sanitarnej.</span>
          <div className="row"><button type="button" className="btn" onClick={doKosztorysu}>{dodano ? 'Zaktualizuj w kosztorysie' : 'Dodaj do kosztorysu'}</button></div>
        </section>
      )}
    </>
  );
}
