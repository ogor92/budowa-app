import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { PROJEKT } from '../projekt';
import { fmtPl, fmtZl, nettoFrom23 } from '../lib/num';
import type { Strona } from '../App';

const DNI_STARA_CENA = 90;

export function Kosztorys({ idz, poZapisie }: { idz: (s: Strona) => void; poZapisie: () => void }) {
  const pozycje = useLiveQuery(() => db.pozycje.where('projektId').equals(PROJEKT.id).toArray(), []);
  if (!pozycje) return <main className="main" />;
  const suma = pozycje.reduce((s, p) => s + Math.round(p.ilosc * p.cenaJednGrosze), 0);
  const dzis = Date.now();

  return (
    <main className="main">
      <div className="container">
        <div className="page-head">
          <h1>Kosztorys</h1>
          <span className="muted" style={{ fontSize: 13 }}>ceny brutto 23%, ze źródłem i datą</span>
        </div>
        {pozycje.length === 0 ? (
          <section className="card empty">
            <h2>Kosztorys jest pusty</h2>
            <p className="lead">Policz ilości w kalkulatorze i dodaj je jednym kliknięciem.</p>
            <button type="button" className="btn primary" onClick={() => idz('kalkulatory')}>Otwórz kalkulator</button>
          </section>
        ) : (
          <section className="card" style={{ padding: 0, overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr><th>Pozycja</th><th className="num">Ilość</th><th>Jedn.</th><th className="num">Cena jedn.</th><th className="num">Wartość</th><th>Źródło ceny</th><th aria-label="Akcje" /></tr>
              </thead>
              <tbody>
                {pozycje.map((p) => {
                  const stara = (dzis - Date.parse(p.dataCeny)) / 86400000 > DNI_STARA_CENA;
                  return (
                    <tr key={p.id}>
                      <td>{p.nazwa}</td>
                      <td className="num">{fmtPl(p.ilosc, 0)}</td>
                      <td>{p.jednostka}</td>
                      <td className="num">{fmtZl(p.cenaJednGrosze)}</td>
                      <td className="num">{fmtZl(Math.round(p.ilosc * p.cenaJednGrosze))}</td>
                      <td className="muted" style={{ fontSize: 12 }}>{p.zrodloCeny}, {p.dataCeny}{stara && <span style={{ color: 'var(--warn)', marginLeft: 8 }}>stara cena</span>}</td>
                      <td><button type="button" className="btn link" onClick={async () => { await db.pozycje.delete(p.id!); poZapisie(); }}>Usuń</button></td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr><td colSpan={4} style={{ fontWeight: 600 }}>Razem brutto</td><td className="num" style={{ fontWeight: 600 }}>{fmtZl(suma)}</td><td className="muted" colSpan={2}>netto {fmtZl(nettoFrom23(suma))}</td></tr>
              </tfoot>
            </table>
          </section>
        )}
      </div>
    </main>
  );
}
