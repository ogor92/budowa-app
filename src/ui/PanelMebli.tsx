import type { Mebel, Pokoj, Rzut } from '../db/schema';
import { mebleWPokoju, opisWysokosci } from '../lib/pokoj3d';
import { fmtPl, parsePl } from '../lib/num';
import { kontroleMebla, MEBLE, pokojMebla, pozycjeMebli } from '../lib/meble';

/** Prawy panel warstwy „Meble”: zaznaczony mebel (rozmiar, wysokość, obrót, sprawdzenie) albo podsumowanie. */
export function PanelMebli({ rz, wybrany, zmien, usun, pokaz3d, pokaz3dPokoju, doKosztorysu, dodano }: {
  rz: Rzut; wybrany: Mebel | null; zmien: (id: string, z: Partial<Mebel>) => void; usun: (id: string) => void; pokaz3d: () => void; pokaz3dPokoju: (p: Pokoj) => void;
  doKosztorysu: () => void; dodano: boolean;
}) {
  const meble = rz.meble ?? [];
  if (!wybrany) {
    const zBledem = meble.filter((m) => kontroleMebla(m, rz).some((k) => !k.ok));
    return (
      <section className="sec">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span className="eyebrow meble-c">Meble · {rz.kondygnacja === 'poddasze' ? 'poddasze' : 'parter'}</span><h2>{meble.length ? `${meble.length} ${meble.length === 1 ? 'mebel' : meble.length < 5 ? 'meble' : 'mebli'}` : 'Brak mebli'}</h2></div>
        <p className="muted" style={{ fontSize: 13, lineHeight: '20px', margin: 0 }}>
          {meble.length ? 'Kliknij mebel na rzucie, żeby zmienić rozmiar albo sprawdzić przejścia.' : 'Wybierz mebel z listy po lewej i kliknij w pokoju – przy ścianie sam obróci się do niej tyłem.'}
        </p>
        {zBledem.length > 0 && (
          <div className="wk-checks">
            {zBledem.map((m) => <div key={m.id} className="why-row"><span style={{ color: 'var(--warn)' }}>!</span><span>{MEBLE[m.rodzaj].nazwa}{pokojMebla(m, rz) ? ` (${pokojMebla(m, rz)!.nazwa})` : ''} – do poprawy</span></div>)}
          </div>
        )}
        {meble.length > 0 && <div className="row"><button type="button" className="btn primary" onClick={pokaz3d}>Pokaż w 3D</button></div>}
        {meble.length > 0 && (() => {
          const poz = pozycjeMebli(meble, rz.kondygnacja), zCena = poz.filter((p) => p.cenaGrosze != null).length;
          const suma = poz.reduce((s, p) => s + (p.cenaGrosze ?? 0) * p.ilosc, 0);
          return (
            <div className="mb-check">
              <span className="mb-check-h">Kosztorys · etap Wykończenie</span>
              <div className="p3d-wiersz"><span>Pozycje z ceną</span><span className="mono">{zCena} z {poz.length}</span></div>
              <div className="p3d-wiersz"><span>Razem z ceną</span><span className="mono">{fmtPl(suma / 100, 2)} zł</span></div>
              <span className="muted" style={{ fontSize: 12, lineHeight: '18px' }}>Cenę wpisz przy meblu (kliknij go na rzucie) albo później w kosztorysie – przy aktualizacji zostaje.</span>
              <div className="row" style={{ gap: 8 }}>
                <button type="button" className="btn" style={{ whiteSpace: 'nowrap' }} onClick={doKosztorysu}>{dodano ? 'Zaktualizuj' : 'Dodaj do kosztorysu'}</button>
                {dodano && <span style={{ color: 'var(--ok)', fontSize: 13, whiteSpace: 'nowrap' }}>✓ dodano</span>}
              </div>
            </div>
          );
        })()}
      </section>
    );
  }
  const t = MEBLE[wybrany.rodzaj];
  const pok = pokojMebla(wybrany, rz);
  const kontrole = kontroleMebla(wybrany, rz);
  const lozko = wybrany.rodzaj.startsWith('lozko');
  return (
    <section className="sec">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span className="eyebrow meble-c">Mebel{pok ? ` · ${pok.nazwa}` : ''}</span>
        <h2>{t.nazwa}</h2>
      </div>
      {t.rozmiary.length > 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span className="field-label">{lozko ? 'Rozmiar materaca (cm)' : 'Rozmiar (cm)'}</span>
          <div className="mb-sizes" role="group" aria-label="Rozmiar">
            {t.rozmiary.map(([s, g]) => {
              const on = Math.abs(s - wybrany.szer) < 1e-6 && Math.abs(g - wybrany.gl) < 1e-6;
              return <button key={`${s}x${g}`} type="button" aria-pressed={on} onClick={() => zmien(wybrany.id, { szer: s, gl: g })}>{Math.round(s * 100)}×{Math.round(g * 100)}</button>;
            })}
          </div>
        </div>
      )}
      <div className="fields mb-fields">
        <label className="field"><span className="field-label">Wysokość</span><span className="input">
          <input key={`${wybrany.id}w${wybrany.wys}`} defaultValue={fmtPl(wybrany.wys * 100, 0)} inputMode="decimal" aria-label="Wysokość mebla"
            onBlur={(e) => { const m = parsePl(e.target.value) / 100; if (m >= 0.2 && m <= 3) zmien(wybrany.id, { wys: m }); else e.target.value = fmtPl(wybrany.wys * 100, 0); }}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /><span className="unit">cm</span></span></label>
        <div className="field"><span className="field-label">Obrót</span>
          <div className="seg mb-rot" role="group" aria-label="Obrót">
            {([0, 90, 180, 270] as const).map((o) => <button key={o} type="button" aria-pressed={wybrany.obrot === o} onClick={() => zmien(wybrany.id, { obrot: o })}>{o}°</button>)}
          </div>
        </div>
      </div>
      <div className="mb-check">
        <span className="mb-check-h">Sprawdzenie</span>
        {kontrole.length ? kontrole.map((k, i) => <div key={i} className="why-row"><span style={{ color: k.ok ? 'var(--ok)' : 'var(--err)' }}>{k.ok ? '✓' : '!'}</span><span>{k.tekst}</span></div>)
          : <div className="why-row"><span style={{ color: 'var(--ok)' }}>✓</span><span>Stoi w pokoju, na nic nie nachodzi.</span></div>}
      </div>
      <div className="field">
        <span className="field-label">Do kosztorysu (opcjonalnie)</span>
        <div className="row" style={{ justifyContent: 'space-between', gap: 12 }}>
          <span style={{ fontSize: 13 }}>Etap: Wykończenie</span>
          <span className="input" style={{ width: 144 }}>
            <input key={`${wybrany.id}c${wybrany.cenaGrosze ?? ''}`} defaultValue={wybrany.cenaGrosze ? fmtPl(wybrany.cenaGrosze / 100, 2) : ''} placeholder="cena" inputMode="decimal" aria-label="Cena za sztukę brutto"
              onBlur={(e) => {
                const t = e.target.value.trim();
                if (!t) { if (wybrany.cenaGrosze != null) zmien(wybrany.id, { cenaGrosze: undefined, dataCeny: undefined }); return; }
                const v = Math.round(parsePl(t) * 100);
                if (v > 0 && v <= 100_000_00) { if (v !== wybrany.cenaGrosze) zmien(wybrany.id, { cenaGrosze: v, dataCeny: new Date().toISOString().slice(0, 10) }); }
                else e.target.value = wybrany.cenaGrosze ? fmtPl(wybrany.cenaGrosze / 100, 2) : '';
              }}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /><span className="unit">zł/szt.</span></span>
        </div>
      </div>
      <span className="muted" style={{ fontSize: 12, lineHeight: '18px' }}>Przeciągnij mebel, żeby przesunąć (przy ścianie sam się dosuwa, Shift – swobodnie). R – obrót o 90°, Delete – usuń.</span>
      <div className="row" style={{ gap: 8 }}>
        {pok ? <button type="button" className="btn primary" onClick={() => pokaz3dPokoju(pok)}>Podgląd 3D pokoju</button> : <button type="button" className="btn primary" onClick={pokaz3d}>Pokaż w 3D</button>}
        <button type="button" className="btn" onClick={() => usun(wybrany.id)}>Usuń</button>
      </div>
    </section>
  );
}

/** Prawy panel przy podglądzie 3D pokoju: meble w pokoju i wysokości (skos, płaski sufit, wysokie meble). */
export function PanelPokoju3D({ rz, pok, wroc }: { rz: Rzut; pok: Pokoj; wroc: () => void }) {
  const lista = mebleWPokoju(pok, rz), wys = opisWysokosci(pok, rz);
  return (
    <section className="sec">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span className="eyebrow meble-c">Podgląd 3D · {rz.kondygnacja === 'poddasze' ? 'poddasze' : 'parter'}</span><h2>{pok.nazwa}</h2></div>
      <div className="p3d-lista">
        <span className="eyebrow meble-c">W pokoju</span>
        {lista.length ? lista.map((m) => <div key={m.nazwa + m.wymiar} className="p3d-wiersz"><span>{m.nazwa}{m.ile > 1 ? ` ×${m.ile}` : ''}</span><span className="mono">{m.wymiar}</span></div>)
          : <span className="muted" style={{ fontSize: 13, lineHeight: '20px' }}>Brak mebli – wstaw je na rzucie (zakładka Meble).</span>}
      </div>
      <div className="p3d-lista">
        <span className="eyebrow" style={{ color: 'var(--amber)' }}>Wysokości</span>
        {wys.map((w, i) => <div key={i} className="why-row"><span style={{ color: w.ok ? 'var(--ok)' : 'var(--err)' }}>{w.ok ? '✓' : '!'}</span><span>{w.tekst}</span></div>)}
      </div>
      <span className="muted" style={{ fontSize: 12, lineHeight: '18px' }}>Przeciągnij – obrót, kółko – przybliżenie. Ściana od Twojej strony jest schowana, żeby było widać wnętrze.</span>
      <div className="row"><button type="button" className="btn" onClick={wroc}>Wróć do rzutu</button></div>
    </section>
  );
}
