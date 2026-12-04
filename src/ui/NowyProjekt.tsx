import { maRzutWzorcowy } from '../lib/rzutWzorcowy';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MOZNA_IMPORTOWAC, pobierzObraz, pobierzProjekt, rozpoznajBiuro, type WynikImportu } from '../lib/importProjektu';
import { utworzProjekt } from '../lib/projekty';
import { przelaczProjekt, pusteDane } from '../projekt';
import { fmtPl, parsePl } from '../lib/num';

export type TrybNowego = 'link' | 'pusty';

/** Okienko „Nowy projekt”: z linku (Archon, Extradom) albo pusty. Po utworzeniu przełącza program na nowy projekt. */
export function NowyProjekt({ tryb, zamknij }: { tryb: TrybNowego; zamknij: () => void }) {
  const okno = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') zamknij(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [zamknij]);

  // Okno w <body>: pasek górny ma rozmycie tła, które „zamyka” w sobie elementy fixed (okno było ucięte).
  return createPortal(
    <div className="modal-backdrop" onPointerDown={(e) => { if (e.target === e.currentTarget) zamknij(); }}>
      <div ref={okno} className="card modal" role="dialog" aria-modal="true" aria-label={tryb === 'link' ? 'Wczytaj projekt z linku' : 'Nowy pusty projekt'}>
        {tryb === 'link' ? <ZLinku zamknij={zamknij} /> : <Pusty zamknij={zamknij} />}
      </div>
    </div>,
    document.body,

  );
}

function ZLinku({ zamknij }: { zamknij: () => void }) {
  const [url, setUrl] = useState('');
  const [stan, setStan] = useState<'wpisz' | 'pobieram' | 'gotowe' | 'tworze'>('wpisz');
  const [blad, setBlad] = useState('');
  const [wynik, setWynik] = useState<WynikImportu | null>(null);
  const [obrazy, setObrazy] = useState<Partial<Record<'parter' | 'poddasze', string>>>({});
  const [wybor, setWybor] = useState({ pomieszczenia: true, rzuty: true, koszty: true });
  const aplikacja = MOZNA_IMPORTOWAC;
  const biuro = rozpoznajBiuro(url);

  async function pobierz() {
    if (!biuro) { setBlad('Wklej link do projektu ze strony archon.pl albo extradom.pl.'); return; }
    setStan('pobieram'); setBlad(''); setWynik(null); setObrazy({});
    try {
      const w = await pobierzProjekt(url.trim());
      const o: typeof obrazy = {};
      for (const k of ['parter', 'poddasze'] as const) {
        const u = w.rzuty[k];
        if (u) { try { o[k] = await pobierzObraz(u); } catch { /* bez tego rzutu */ } }
      }
      setWynik(w); setObrazy(o); setStan('gotowe');
    } catch (e) {
      setBlad(`Nie udało się wczytać projektu: ${e instanceof Error ? e.message : String(e)}`);
      setStan('wpisz');
    }
  }

  async function utworz() {
    if (!wynik) return;
    setStan('tworze'); setBlad('');
    try {
      const d = { ...wynik.dane };
      if (!wybor.pomieszczenia) { d.pomieszczenia = {}; delete d.podlogaPoddasza; }
      if (!wybor.koszty) delete d.kosztyArchon;
      const rzuty = wybor.rzuty ? obrazy : {};
      const id = await utworzProjekt(d, rzuty);
      przelaczProjekt(id, Object.keys(rzuty).length ? 'rzut' : 'pulpit');
    } catch (e) {
      setBlad(`Nie udało się utworzyć projektu: ${e instanceof Error ? e.message : String(e)}`);
      setStan('gotowe');
    }
  }

  const z = wynik?.znaleziono;
  const d = wynik?.dane;
  const ileRzutow = Object.keys(obrazy).length;
  const kosztyOpis = d?.kosztyArchon ? (d.kosztyArchon.razem ? `cały dom ${tys(d.kosztyArchon.razem[0])}–${tys(d.kosztyArchon.razem[1])} tys. zł netto` : `SSZ ${tys(d.kosztyArchon.etapy[0][3])} tys. zł netto`) : '';

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span className="eyebrow">Nowy projekt</span>
        <h1 style={{ fontSize: 24, lineHeight: '32px' }}>Wczytaj projekt z linku</h1>
      </div>
      <label className="field"><span className="field-label">Link do projektu</span>
        <span className={`input${blad && stan === 'wpisz' ? ' invalid' : ''}`}><input value={url} onChange={(e) => { setUrl(e.target.value); setBlad(''); if (stan === 'gotowe') { setStan('wpisz'); setWynik(null); } }} placeholder="https://www.archon.pl/projekty-domow/…" autoFocus onKeyDown={(e) => e.key === 'Enter' && stan === 'wpisz' && aplikacja && pobierz()} /></span>
      </label>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <span className={`tag${biuro === 'Archon' ? ' on' : ''}`}>archon.pl</span>
        <span className={`tag${biuro === 'Extradom' ? ' on' : ''}`}>extradom.pl</span>
        <span className="muted" style={{ fontSize: 12 }}>inne strony – później</span>
      </div>
      {!aplikacja && <p className="warn-note">Wczytywanie z linku działa w programie na Windows – przeglądarka blokuje pobieranie cudzych stron. Tutaj możesz założyć pusty projekt.</p>}

      {stan === 'pobieram' && <div className="row muted" style={{ gap: 8, fontSize: 13 }}><span className="spinner" aria-hidden="true" />Pobieram stronę projektu i rzuty…</div>}

      {wynik && z && d && (
        <>
          <div className="imp-steps">
            <Krok ok={z.pola > 0} tekst="Dane techniczne – powierzchnie, dach, ściany, ogrzewanie" ile={`${z.pola} pól`} />
            <Krok ok={z.pomParter + z.pomPoddasze > 0} tekst="Pomieszczenia z metrażami" ile={`parter ${z.pomParter} · poddasze ${z.pomPoddasze}`} />
            <Krok ok={ileRzutow > 0} tekst={ileRzutow ? 'Rzuty (obrazki)' : `Rzuty – ${d.biuro === 'Extradom' ? 'Extradom nie udostępnia obrazków rzutów; wgrasz zrzut w Rzucie' : 'nie znalazłem na stronie'}`} ile={ileRzutow ? String(ileRzutow) : ''} />
            <Krok ok={!!d.kosztyArchon} tekst={d.kosztyArchon ? 'Szacunek kosztów budowy' : 'Szacunek kosztów – brak na stronie'} ile={d.kosztyArchon?.okres || ''} />
            <Krok ok={false} tekst="Zestawienie materiałów – na stronie tylko plik do pobrania; ilości policzysz w kalkulatorach" ile="" />
          </div>
          <h2>Co wczytać do nowego projektu</h2>
          <div className="choices">
            <label className="choice"><input type="checkbox" checked disabled /><span><b>Dane projektu</b><small>{d.nazwa} · Pu {fmtPl(d.powierzchnie.uzytkowaM2, 2)} m²{d.katDachu ? ` · dach ${d.katDachu}°` : ''}{d.powierzchnie.dachuM2 ? `, ${fmtPl(d.powierzchnie.dachuM2, 2)} m²` : ''}</small></span></label>
            <label className="choice"><input type="checkbox" checked={wybor.pomieszczenia} disabled={!(z.pomParter + z.pomPoddasze)} onChange={(e) => setWybor({ ...wybor, pomieszczenia: e.target.checked })} /><span><b>Pomieszczenia</b><small>do nazw pokoi w Rzucie i liczenia Pu poddasza</small></span></label>
            <label className="choice"><input type="checkbox" checked={wybor.rzuty && ileRzutow > 0} disabled={!ileRzutow} onChange={(e) => setWybor({ ...wybor, rzuty: e.target.checked })} /><span><b>Rzuty jako podkład</b><small>{wynik && maRzutWzorcowy({ id: '', url: wynik.dane.url, nazwa: wynik.dane.nazwa }, 'parter') ? 'ten projekt ma w programie dokładny rzut z wymiarów karty – wstawię go od razu' : 'podkład do odrysowania; „Rozpoznaj” daje tylko szkic do poprawy'}</small></span></label>
            <label className="choice"><input type="checkbox" checked={wybor.koszty && !!d.kosztyArchon} disabled={!d.kosztyArchon} onChange={(e) => setWybor({ ...wybor, koszty: e.target.checked })} /><span><b>Koszty {d.biuro}</b><small>{kosztyOpis || 'brak na stronie'}</small></span></label>
          </div>
          {ileRzutow > 0 && (
            <div className="plans">
              {(['parter', 'poddasze'] as const).map((k) => (
                <figure key={k} className="plan">{obrazy[k] ? <img src={obrazy[k]} alt={`Rzut ${k === 'parter' ? 'parteru' : 'poddasza'}`} /> : <span className="muted">brak rzutu</span>}<figcaption>{k === 'parter' ? 'Parter' : 'Poddasze'}</figcaption></figure>
              ))}
            </div>
          )}
        </>
      )}

      {blad && <p className="field-error" style={{ fontSize: 13 }}>{blad}</p>}
      <span className="muted" style={{ fontSize: 12, lineHeight: '18px' }}>Pobieram tylko tę jedną stronę, którą podasz (i jej stronę kosztów) – tak jak przy oglądaniu w przeglądarce.</span>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="btn ghost" onClick={zamknij}>Anuluj</button>
        <button type="button" className={`btn${wynik ? '' : ' primary'}${stan === 'pobieram' ? ' busy' : ''}`} disabled={!aplikacja || !url.trim() || stan === 'pobieram' || stan === 'tworze'} onClick={pobierz}>{stan === 'pobieram' && <span className="spinner" aria-hidden="true" />}{wynik ? 'Pobierz ponownie' : 'Pobierz dane'}</button>
        {wynik && <button type="button" className={`btn primary${stan === 'tworze' ? ' busy' : ''}`} disabled={stan === 'tworze'} onClick={utworz}>{stan === 'tworze' && <span className="spinner on-accent" aria-hidden="true" />}Utwórz projekt</button>}
      </div>
    </>
  );
}

function Pusty({ zamknij }: { zamknij: () => void }) {
  const [nazwa, setNazwa] = useState('');
  const [szer, setSzer] = useState('');
  const [dl, setDl] = useState('');
  const [blad, setBlad] = useState('');
  const [tworze, setTworze] = useState(false);
  async function utworz() {
    const s = szer.trim() ? parsePl(szer) : 0, l = dl.trim() ? parsePl(dl) : 0;
    if (!nazwa.trim()) return setBlad('Wpisz nazwę projektu.');
    const ok = (v: number) => v === 0 || (v >= 3 && v <= 40);
    if (!(ok(s) && ok(l))) return setBlad('Wymiary budynku: od 3 do 40 m (albo zostaw puste).');
    setTworze(true);
    const d = pusteDane('', nazwa.trim());
    d.wymiaryM = { szerokosc: s, dlugosc: l };
    const { id: _, ...bezId } = d;
    const id = await utworzProjekt(bezId);
    przelaczProjekt(id, 'pulpit');
  }
  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span className="eyebrow">Nowy projekt</span>
        <h1 style={{ fontSize: 24, lineHeight: '32px' }}>Pusty projekt</h1>
      </div>
      <p className="lead">Własny dom albo projekt spoza Archon i Extradom. Dane i rzut uzupełnisz później.</p>
      <label className="field"><span className="field-label">Nazwa projektu</span><span className={`input${blad.startsWith('Wpisz') ? ' invalid' : ''}`}><input value={nazwa} onChange={(e) => setNazwa(e.target.value)} style={{ fontFamily: 'var(--font)' }} placeholder="np. Dom w Zagrodach" autoFocus onKeyDown={(e) => e.key === 'Enter' && utworz()} /></span></label>
      <div className="fields">
        <label className="field"><span className="field-label">Szerokość budynku (opcjonalnie)</span><span className="input"><input value={szer} onChange={(e) => setSzer(e.target.value)} inputMode="decimal" /><span className="unit">m</span></span></label>
        <label className="field"><span className="field-label">Długość budynku (opcjonalnie)</span><span className="input"><input value={dl} onChange={(e) => setDl(e.target.value)} inputMode="decimal" /><span className="unit">m</span></span></label>
      </div>
      {blad && <p className="field-error" style={{ fontSize: 13 }}>{blad}</p>}
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="btn ghost" onClick={zamknij}>Anuluj</button>
        <button type="button" className={`btn primary${tworze ? ' busy' : ''}`} disabled={tworze} onClick={utworz}>Utwórz projekt</button>
      </div>
    </>
  );
}

function Krok({ ok, tekst, ile }: { ok: boolean; tekst: string; ile: string }) {
  return (
    <div className="imp-step">
      <span style={{ color: ok ? 'var(--ok)' : 'var(--text-2)' }} aria-hidden="true">{ok ? '✓' : '–'}</span>
      <span className={ok ? undefined : 'muted'}>{tekst}</span>
      <span className="mono muted">{ile}</span>
    </div>
  );
}

const tys = (g: number) => fmtPl(Math.round(g / 100000), 0);
