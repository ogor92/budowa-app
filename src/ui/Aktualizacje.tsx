import { ADRES_INSTALATORA, JEST_APLIKACJA, WERSJA, mb, procent, sprawdzIZaktualizuj, useAktualizacje } from '../lib/aktualizacje';
import { IconCheck } from './icons';

/** Karta „Aktualizacje” w Ustawieniach. */
export function KartaAktualizacji() {
  const s = useAktualizacje();
  const p = procent(s);
  const zajety = s.faza === 'sprawdzam' || s.faza === 'pobieram' || s.faza === 'instaluje';

  return (
    <section className="card">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2>Aktualizacje</h2>
        <span className="mono muted" style={{ fontSize: 13 }}>wersja {WERSJA}</span>
      </div>

      {!JEST_APLIKACJA ? (
        <>
          <p className="lead">Wersja w przeglądarce aktualizuje się sama przy ponownym otwarciu. Program na Windows pobierzesz z GitHuba.</p>
          <div className="row"><a className="btn" href={ADRES_INSTALATORA} target="_blank" rel="noreferrer">Pobierz program na Windows</a></div>
        </>
      ) : (
        <>
          {s.faza === 'bezczynny' && <p className="lead">Kliknij, a program sam sprawdzi, pobierze i zainstaluje nową wersję.</p>}
          {s.faza === 'sprawdzam' && <p className="lead row" style={{ gap: 8 }}><span className="spinner" aria-hidden="true" />Sprawdzam, czy jest nowa wersja…</p>}
          {s.faza === 'aktualna' && <p className="lead row" style={{ gap: 8 }}><IconCheck color="var(--ok)" />Masz najnowszą wersję. Sprawdzono o {s.sprawdzono}.</p>}
          {s.faza === 'dostepna' && <p className="lead">Dostępna jest wersja <span className="mono">{s.wersja}</span>.</p>}
          {s.faza === 'blad' && <p className="field-error" style={{ fontSize: 14 }}>{s.komunikat}</p>}

          {(s.faza === 'pobieram' || s.faza === 'instaluje') && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span>{s.faza === 'pobieram' ? `Pobieram wersję ${s.wersja}…` : 'Instaluję. Program uruchomi się ponownie.'}</span>
                {s.faza === 'pobieram' && (
                  <span className="mono muted" style={{ fontSize: 13 }}>
                    {p != null ? `${p}% · ${mb(s.pobrano)} / ${mb(s.razem!)} MB` : `${mb(s.pobrano)} MB`}
                  </span>
                )}
              </div>
              <div className="progress" role="progressbar" aria-label="Postęp aktualizacji" aria-valuemin={0} aria-valuemax={100} aria-valuenow={s.faza === 'instaluje' ? 100 : p ?? undefined}>
                <div className={`progress-fill${s.faza === 'instaluje' || p == null ? ' indeterminate' : ''}`} style={p != null && s.faza === 'pobieram' ? { width: `${p}%` } : undefined} />
              </div>
            </div>
          )}

          <div className="row">
            <button type="button" className={`btn primary${zajety ? ' busy' : ''}`} disabled={zajety} aria-busy={zajety} onClick={sprawdzIZaktualizuj}>
              {zajety && <span className="spinner on-accent" aria-hidden="true" />}
              {s.faza === 'sprawdzam' ? 'Sprawdzam…' : s.faza === 'pobieram' ? 'Pobieram…' : s.faza === 'instaluje' ? 'Instaluję…' : s.faza === 'dostepna' ? `Zaktualizuj do ${s.wersja}` : 'Sprawdź i zaktualizuj'}
            </button>
          </div>
        </>
      )}
    </section>
  );
}

/** Przycisk w górnym pasku – pojawia się tylko, gdy jest nowa wersja albo trwa aktualizacja. */
export function PrzyciskAktualizacji() {
  const s = useAktualizacje();
  const p = procent(s);
  if (s.faza === 'dostepna') {
    return <button type="button" className="btn small primary" onClick={sprawdzIZaktualizuj}>Zaktualizuj do {s.wersja}</button>;
  }
  if (s.faza === 'pobieram' || s.faza === 'instaluje') {
    return (
      <span className="saved" role="status" style={{ gap: 8 }}>
        <span className="spinner" aria-hidden="true" />
        {s.faza === 'pobieram' ? `Pobieranie${p != null ? ` ${p}%` : '…'}` : 'Instalowanie…'}
        <span className="progress mini" aria-hidden="true"><span className={`progress-fill${p == null || s.faza === 'instaluje' ? ' indeterminate' : ''}`} style={p != null && s.faza === 'pobieram' ? { width: `${p}%` } : undefined} /></span>
      </span>
    );
  }
  return null;
}
