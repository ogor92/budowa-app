import type { PozycjaKosztorysu } from '../db/schema';
import { PROJEKT } from '../projekt';
import { fmtPl, fmtZl } from '../lib/num';
import { brakCeny, grupuj, miesiacRok, opisZapasu, sumy, wartoscPozycji } from '../lib/kosztorys';
import { WERSJA } from '../lib/aktualizacje';

/** Układ wydruku kosztorysu (A4) – widoczny tylko przy drukowaniu, wg zaakceptowanej makiety. */
export function Wydruk({ pozycje }: { pozycje: PozycjaKosztorysu[] }) {
  const grupy = grupuj(pozycje);
  const s = sumy(pozycje);
  let lp = 0;
  return (
    <div className="print-only print-page">
      <header className="pr-head">
        <div className="pr-title">
          <span className="pr-eyebrow">Kosztorys materiałów</span>
          <h1>{PROJEKT.nazwa}</h1>
        </div>
        <dl className="pr-meta">
          <dt>Data</dt><dd className="mono">{new Date().toLocaleDateString('pl-PL')}</dd>
          <dt>Pow. użytkowa</dt><dd className="mono">{fmtPl(PROJEKT.powierzchnie.uzytkowaM2)} m²</dd>
          <dt>Ceny</dt><dd>brutto, VAT 23%</dd>
        </dl>
      </header>

      <table className="pr-table">
        <thead>
          <tr><th className="c-lp">Lp.</th><th>Pozycja</th><th className="r c-il">Ilość</th><th className="c-j">Jedn.</th><th className="r c-c">Cena jedn.</th><th className="r c-w">Wartość</th></tr>
        </thead>
        {grupy.map((g) => (
          <tbody key={g.etap}>
            <tr className="pr-group"><td colSpan={5}>{g.nazwa}</td><td className="r mono">{fmtZl(g.suma)}</td></tr>
            {g.pozycje.map((p) => {
              lp++;
              const bez = brakCeny(p);
              return (
                <tr key={p.id} className="pr-item">
                  <td>{lp}</td>
                  <td>
                    <div>{p.nazwa}</div>
                    <div className="pr-sub">{p.zrodloIlosci === 'kalkulator' ? 'kalkulator' : p.zrodloIlosci === 'projekt' ? 'z projektu' : 'wpisane ręcznie'} · {bez ? 'brak ceny' : `${p.zrodloCeny}${p.dataCeny ? `, ${miesiacRok(p.dataCeny)}` : ''}`}{p.zapas ? ` · ${opisZapasu(p, fmtPl)} ${p.jednostka}` : ''}</div>
                  </td>
                  <td className="r mono">{fmtPl(p.ilosc, p.ilosc % 1 ? 2 : 0)}</td>
                  <td>{p.jednostka}</td>
                  <td className="r mono">{bez ? '–' : fmtZl(p.cenaJednGrosze)}</td>
                  <td className="r mono">{bez ? '–' : fmtZl(wartoscPozycji(p))}</td>
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>

      <div className="pr-sum-wrap">
        <dl className="pr-sum">
          <dt>Netto</dt><dd className="mono">{fmtZl(s.netto)}</dd>
          <dt>VAT 23%</dt><dd className="mono">{fmtZl(s.vat)}</dd>
          <dt className="pr-total">Razem brutto</dt><dd className="mono pr-total">{fmtZl(s.brutto)}</dd>
        </dl>
      </div>

      <footer className="pr-foot">
        <span>Ceny orientacyjne – przed zakupem porównaj z ofertami hurtowni. Wygenerowano: Budowa v{WERSJA}</span>
      </footer>
    </div>
  );
}
