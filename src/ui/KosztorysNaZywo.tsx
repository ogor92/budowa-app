import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { PROJEKT } from '../projekt';
import { grupuj } from '../lib/kosztorys';
import { fmtZl } from '../lib/num';

/** Kolor etapu na pasku i w wierszach – instalacje bursztynowe jak elektryka na rzucie. */
const KOLOR: Record<string, string> = {
  fundamenty: 'var(--text-2)', 'stan-surowy': 'var(--wall-edge)', dach: '#A78BFA', okna: 'var(--woda-zimna)', instalacje: 'var(--amber)',
  elewacja: 'var(--ok)', wykonczenie: 'var(--woda-ciepla)', przylacza: 'var(--kanal)', inne: 'var(--text-2)',
};

/** Karta „Kosztorys na żywo”: suma brutto, ile pozycji ma cenę, największe etapy (z bazy, odświeża się sama). */
export function KosztorysNaZywo({ etap }: { etap?: string }) {
  const pozycje = useLiveQuery(() => db.pozycje.where('projektId').equals(PROJEKT.id).toArray(), []);
  if (!pozycje) return null;
  if (!pozycje.length) return (
    <section className="live-cost" aria-label="Kosztorys na żywo"><span className="eyebrow">Kosztorys na żywo</span><span className="lc-sub">Kosztorys jest pusty – „Dodaj do kosztorysu” w panelu poniżej przeniesie tu zestawienie instalacji.</span></section>
  );
  const grupy = grupuj(pozycje);
  const suma = grupy.reduce((a, g) => a + g.suma, 0);
  const zCena = pozycje.filter((p) => p.cenaJednGrosze > 0).length;
  const razem = PROJEKT.kosztyArchon?.razem;
  const tys = (g: number) => Math.round(g / 100 / 1000).toLocaleString('pl-PL');
  const pokaz = [...grupy].sort((a, b) => b.suma - a.suma).slice(0, 5);
  const ten = etap ? grupy.find((g) => g.etap === etap) : undefined;
  if (ten && !pokaz.includes(ten)) pokaz[pokaz.length - 1] = ten;
  return (
    <section className="live-cost" aria-label="Kosztorys na żywo">
      <span className="eyebrow">Kosztorys na żywo<span className="mono" style={{ fontWeight: 400, letterSpacing: 0, textTransform: 'none', color: 'var(--text-2)' }}>brutto</span></span>
      <span className="lc-big">{fmtZl(suma)}</span>
      <span className="lc-sub">wycenione {zCena} z {pozycje.length} pozycji{razem ? ` · szacunek ${PROJEKT.biuro ?? 'biura'} ${tys(razem[0])}–${tys(razem[1])} tys. netto` : ''}</span>
      <span className="lc-bar" aria-hidden="true"><i style={{ width: `${pozycje.length ? Math.round((zCena / pozycje.length) * 100) : 0}%` }} /></span>
      {pokaz.length > 0 && (
        <div className="lc-rows">
          {pokaz.map((g) => (
            <div key={g.etap} className="lc-row" style={g.etap === etap ? { fontWeight: 600 } : undefined}><i style={{ background: KOLOR[g.etap] ?? 'var(--text-2)' }} /><span>{g.nazwa}</span><span>{fmtZl(g.suma)}</span></div>
          ))}
        </div>
      )}
    </section>
  );
}
