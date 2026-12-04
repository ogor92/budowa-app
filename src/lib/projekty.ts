import { maRzutWzorcowy, rzutWzorcowy } from './rzutWzorcowy';
import { db, type Podklad, type Rzut } from '../db/schema';
import { idZNazwy, nowyRekord, PROJEKT_WBUDOWANY, type DaneProjektu } from '../projekt';
import { pustyRzut } from './rzut';

/** Tabele z danymi jednego projektu (pole projektId). Ceny materiałów są wspólne dla wszystkich projektów. */
const TABELE_PROJEKTU = ['pozycje', 'kalkulacje', 'planEtapow', 'wydatki', 'transze', 'rzuty'] as const;

/** Zakłada projekt i zwraca jego id (unikalne, z nazwy). */
export async function utworzProjekt(dane: Omit<DaneProjektu, 'id'>, rzuty: Partial<Record<'parter' | 'poddasze', string>> = {}): Promise<string> {
  const zajete = (await db.projekty.toArray()).map((p) => p.id);
  const id = idZNazwy(dane.nazwa, zajete);
  const pelne: DaneProjektu = { ...dane, id };
  const nowe: Rzut[] = [];
  for (const k of ['parter', 'poddasze'] as const) {
    const obraz = rzuty[k];
    const wzor = maRzutWzorcowy(pelne, k);
    if (!obraz && !wzor) continue;
    const r = pustyRzut(id, k, pelne.kalenica ?? 'pozioma');
    const baza: Rzut = { ...r, ...(k === 'poddasze' && pelne.katDachu ? { kat: pelne.katDachu } : {}), ...(k === 'poddasze' && pelne.konstrukcja.sciankaKolankowaCm ? { kolankowa: pelne.konstrukcja.sciankaKolankowaCm / 100 } : {}), ...(obraz ? { podklad: await podkladZObrazu(obraz, `${pelne.biuro ?? 'strona'}: rzut ${k === 'parter' ? 'parteru' : 'poddasza'}`, pelne.wymiaryM.szerokosc) } : {}) };
    // Projekt, dla którego mamy dokładny rzut z wymiarów karty – od razu ten rzut (obrazek tylko jako ukryty podkład do porównania).
    nowe.push(wzor ? rzutWzorcowy(pelne, k, baza)! : baza);
  }
  await db.transaction('rw', [db.projekty, db.rzuty], async () => {
    await db.projekty.put(nowyRekord(pelne));
    if (nowe.length) await db.rzuty.bulkPut(nowe);
  });
  return id;
}

/** Podkład rzutu z obrazka (data URL). Skala wstępna: rysunek ok. 15 m szerokości – „Rozpoznaj” dopasuje ją do wymiarów. */
async function podkladZObrazu(obraz: string, nazwa: string, szerokoscM: number): Promise<Podklad> {
  const img = await new Promise<HTMLImageElement>((ok, err) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => err(new Error('nie udało się odczytać obrazka rzutu')); i.src = obraz; });
  const w = img.naturalWidth || 1000;
  return { obraz, szerPx: w, wysPx: img.naturalHeight || 1000, mNaPx: (szerokoscM > 3 ? szerokoscM * 1.6 : 15) / w, x: 0, y: 0, krycie: 0.5, widoczny: true, nazwa };
}

/** Usuwa projekt ze wszystkimi jego danymi (kosztorys, rzuty, budżet, wydatki, transze, obliczenia). */
export async function usunProjekt(id: string) {
  await db.transaction('rw', [db.projekty, ...TABELE_PROJEKTU.map((t) => db.table(t))], async () => {
    for (const t of TABELE_PROJEKTU) await db.table(t).where('projektId').equals(id).delete();
    await db.projekty.delete(id);
  });
}

/** Usuwa wszystkie dane programu: projekty, kosztorysy, rzuty, budżety, wydatki i ceny. */
export async function usunWszystko() {
  await db.transaction('rw', [db.projekty, db.ceny, ...TABELE_PROJEKTU.map((t) => db.table(t))], async () => {
    await Promise.all([db.projekty.clear(), db.ceny.clear(), ...TABELE_PROJEKTU.map((t) => db.table(t).clear())]);
  });
}

/** Przywraca wbudowany projekt (Dom w anyżku 7 (E)) – np. po usunięciu wszystkiego. */
export async function dodajWbudowany(): Promise<string> {
  const jest = await db.projekty.get(PROJEKT_WBUDOWANY.id);
  if (!jest) await db.projekty.put(nowyRekord(PROJEKT_WBUDOWANY));
  return PROJEKT_WBUDOWANY.id;
}

export async function zmienNazwe(id: string, nazwa: string) {
  const p = await db.projekty.get(id);
  if (!p || !nazwa.trim()) return;
  await db.projekty.update(id, { nazwa: nazwa.trim(), ...(p.dane ? { dane: { ...p.dane, nazwa: nazwa.trim() } } : {}) });
}
