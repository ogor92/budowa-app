import { db, type Mebel, type Otwor, type PlanEtapu, type Pokoj, type Punkt, type Sciana, type PozycjaKosztorysu, type Projekt, type PunktCeny, type Rzut, type Transza, type UruchomienieKalkulatora, type Wydatek } from '../db/schema';

export interface Kopia {
  wersja: 1 | 2;
  data: string;
  projekty: Projekt[];
  pozycje: PozycjaKosztorysu[];
  ceny: PunktCeny[];
  kalkulacje: UruchomienieKalkulatora[];
  planEtapow?: PlanEtapu[];
  wydatki?: Wydatek[];
  transze?: Transza[];
  rzuty?: Rzut[];
}

export async function utworzKopie(): Promise<Kopia> {
  return {
    wersja: 2,
    data: new Date().toISOString(),
    projekty: await db.projekty.toArray(),
    pozycje: await db.pozycje.toArray(),
    ceny: await db.ceny.toArray(),
    kalkulacje: await db.kalkulacje.toArray(),
    planEtapow: await db.planEtapow.toArray(),
    wydatki: await db.wydatki.toArray(),
    transze: await db.transze.toArray(),
    rzuty: await db.rzuty.toArray(),
  };
}

const liczba = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const punkt = (p: unknown) => !!p && typeof p === 'object' && liczba((p as Punkt).x) && liczba((p as Punkt).y);
const tablica = (v: unknown, ok: (e: never) => boolean) => Array.isArray(v) && v.every((e) => !!e && typeof e === 'object' && ok(e as never));

/** Rzut z kopii: to, czego potrzebuje edytor i obliczenia (ściany, otwory, pokoje, meble) – bez tego przywrócenie zepsułoby rzut. */
function poprawnyRzut(r: unknown): boolean {
  if (!r || typeof r !== 'object') return false;
  const z = r as Partial<Rzut>;
  return typeof z.id === 'string' && typeof z.projektId === 'string' && (z.kondygnacja === 'parter' || z.kondygnacja === 'poddasze')
    && liczba(z.wysokosc) && z.wysokosc > 0
    && tablica(z.sciany, (s: Sciana) => typeof s.id === 'string' && punkt(s.a) && punkt(s.b) && typeof s.typ === 'string')
    && tablica(z.otwory, (o: Otwor) => typeof o.scianaId === 'string' && liczba(o.t) && liczba(o.szer) && liczba(o.wys))
    && tablica(z.pokoje, (p: Pokoj) => typeof p.nazwa === 'string' && Array.isArray(p.punkty) && p.punkty.every(punkt))
    && (z.meble === undefined || tablica(z.meble, (m: Mebel) => typeof m.rodzaj === 'string' && liczba(m.x) && liczba(m.y) && liczba(m.szer) && liczba(m.gl) && liczba(m.wys) && liczba(m.obrot)));
}

/** Sprawdza plik kopii. Zwraca kopię albo opis błędu po polsku. */
export function odczytajKopie(tekst: string): Kopia | string {
  let d: unknown;
  try { d = JSON.parse(tekst); } catch { return 'To nie jest plik kopii (błędny JSON).'; }
  const k = d as Partial<Kopia>;
  if (!k || typeof k !== 'object' || (k.wersja !== 1 && k.wersja !== 2)) return 'To nie jest plik kopii programu Budowa.';
  for (const pole of ['projekty', 'pozycje', 'ceny', 'kalkulacje'] as const) {
    if (!Array.isArray(k[pole])) return `W pliku brakuje części „${pole}”.`;
  }
  if (k.wersja === 2) {
    for (const pole of ['planEtapow', 'wydatki', 'transze'] as const) {
      if (!Array.isArray(k[pole])) return `W pliku brakuje części „${pole}”.`;
    }
  }
  for (const p of k.pozycje!) {
    // NaN / Infinity zapisane w JSON wracają jako null – liczba musi być skończona
    if (typeof p.nazwa !== 'string' || !liczba(p.ilosc) || !liczba(p.cenaJednGrosze) || typeof p.projektId !== 'string') {
      return 'Plik kopii jest uszkodzony (błędna pozycja kosztorysu).';
    }
  }
  if (k.rzuty !== undefined) {
    if (!Array.isArray(k.rzuty)) return 'W pliku brakuje części „rzuty”.';
    for (const r of k.rzuty) if (!poprawnyRzut(r)) return 'Plik kopii jest uszkodzony (błędny rzut domu).';
  }
  return k as Kopia;
}

/** Zastępuje wszystkie dane danymi z kopii (w jednej transakcji – albo wszystko, albo nic). */
export async function przywrocKopie(k: Kopia) {
  await db.transaction('rw', [db.projekty, db.pozycje, db.ceny, db.kalkulacje, db.planEtapow, db.wydatki, db.transze, db.rzuty], async () => {
    await Promise.all([db.projekty.clear(), db.pozycje.clear(), db.ceny.clear(), db.kalkulacje.clear(), db.planEtapow.clear(), db.wydatki.clear(), db.transze.clear(), db.rzuty.clear()]);
    await db.projekty.bulkPut(k.projekty);
    await db.pozycje.bulkPut(k.pozycje);
    await db.ceny.bulkPut(k.ceny);
    await db.kalkulacje.bulkPut(k.kalkulacje);
    await db.planEtapow.bulkPut(k.planEtapow ?? []);
    await db.wydatki.bulkPut(k.wydatki ?? []);
    await db.transze.bulkPut(k.transze ?? []);
    await db.rzuty.bulkPut(k.rzuty ?? []);
  });
}
