import type { Rzut } from '../db/schema';

/**
 * Instalacje „wiszą” na ścianach (id ściany). Po usunięciu ściany, „Wyczyść” albo ponownym „Rozpoznaj” (nowe id)
 * punkty bez ściany byłyby niewidoczne, a nadal liczyłyby się w zestawieniu – usuwamy je razem ze ścianą.
 * Zwraca ten sam obiekt, gdy nic nie trzeba usuwać.
 */
export function bezSierot(rz: Rzut): Rzut {
  const ids = new Set(rz.sciany.map((s) => s.id));
  const jest = (id?: string) => id != null && ids.has(id);
  let wynik = rz;
  const el = rz.elektryka;
  if (el) {
    const urzadzenia = el.urzadzenia.filter((u) => (u.scianaId == null ? u.x != null && u.y != null : jest(u.scianaId)));
    const rgZla = el.rg && !jest(el.rg.scianaId);
    if (urzadzenia.length !== el.urzadzenia.length || rgZla) {
      const { rg, ...reszta } = el;
      wynik = { ...wynik, elektryka: { ...reszta, urzadzenia, obwody: el.obwody.filter((o) => urzadzenia.some((u) => u.obwod === o.id)), ...(rg && !rgZla ? { rg } : {}) } };
    }
  }
  const wk = rz.wodkan;
  if (wk) {
    const przybory = wk.przybory.filter((p) => jest(p.scianaId));
    const zrodloZle = wk.zrodlo && !jest(wk.zrodlo.scianaId), wyjscieZle = wk.wyjscie && !jest(wk.wyjscie.scianaId);
    if (przybory.length !== wk.przybory.length || zrodloZle || wyjscieZle) {
      const { zrodlo, wyjscie, ...reszta } = wk;
      wynik = { ...wynik, wodkan: { ...reszta, przybory, ...(zrodlo && !zrodloZle ? { zrodlo } : {}), ...(wyjscie && !wyjscieZle ? { wyjscie } : {}) } };
    }
  }
  return wynik;
}
