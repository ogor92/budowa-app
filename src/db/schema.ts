import Dexie, { type EntityTable } from 'dexie';
import zestawienieProjektu from '../../data/zestawienie-dom-w-anyzku-7e.json';
import type { DaneProjektu } from '../projekt';
import type { InstalacjaEl } from '../lib/instalacje';

/** Etap 1: dane trzymane lokalnie w przeglądarce (IndexedDB). Kopia zapasowa: eksport JSON. */

export type Etap = 'przylacza' | 'fundamenty' | 'stan-surowy' | 'dach' | 'okna' | 'instalacje' | 'elewacja' | 'wykonczenie' | 'inne';

export interface Projekt {
  id: string;
  nazwa: string;
  region: string; // np. 'lubelskie'
  vatDomyslny: 8 | 23;
  robocizna: boolean;
  utworzono: string; // ISO
  /** Budżet całkowity w groszach (brak = nie ustawiono). */
  budzetGrosze?: number;
  /** Rezerwa jako procent budżetu, np. 10. */
  rezerwaProc?: number;
  /** Karta projektu (powierzchnie, konstrukcja, pomieszczenia, koszty biura, zestawienie). Brak = stary rekord. */
  dane?: DaneProjektu;
}

/** Plan etapu w budżecie i harmonogramie. Miesiące w formacie yyyy-mm. */
export interface PlanEtapu {
  id: string; // `${projektId}:${etap}`
  projektId: string;
  etap: Etap;
  planGrosze: number;
  start?: string;
  koniec?: string;
}

export interface Wydatek {
  id?: number;
  projektId: string;
  etap: Etap;
  kwotaGrosze: number;
  data: string; // yyyy-mm-dd
  opis: string;
}

export interface Transza {
  id?: number;
  projektId: string;
  kwotaGrosze: number;
  warunek: string;
  miesiac: string; // yyyy-mm
}

export interface PozycjaKosztorysu {
  id?: number;
  projektId: string;
  nazwa: string;
  ilosc: number;
  jednostka: string; // 'szt.', 'm²', 'worek'…
  cenaJednGrosze: number; // brutto 23%
  zapas: number; // 0.03 = 3%
  etap: Etap;
  zrodloIlosci: 'reczna' | 'kalkulator' | 'projekt';
  zrodloCeny: string;
  dataCeny: string; // ISO yyyy-mm-dd
  calcRunId?: number;
  dodano: string; // ISO
}

export interface PunktCeny {
  id?: number;
  materialId: string;
  cenaGrosze: number; // brutto 23%
  zrodlo: string;
  url?: string;
  dostawca?: string;
  data: string; // ISO yyyy-mm-dd
}

export interface UruchomienieKalkulatora {
  id?: number;
  projektId: string;
  kalkulator: string; // np. 'bloczki'
  wersjaWzoru: number;
  wejscie: unknown;
  wynik: unknown;
  data: string;
}

/* ───────────── Rzut 2D (współrzędne w metrach, oś ściany) ───────────── */

export interface Punkt { x: number; y: number }
export type TypSciany = 'zewn' | 'nosna' | 'dzialowa';
export interface Sciana { id: string; a: Punkt; b: Punkt; typ: TypSciany }
export interface Otwor { id: string; scianaId: string; /** położenie środka wzdłuż ściany, 0–1 */ t: number; typ: 'okno' | 'drzwi'; szer: number; wys: number; /** Drzwi: strona otwierania (1/-1 względem normalnej ściany; brak = auto) i zawias (0 = od a, 1 = od b). */ kierunek?: 1 | -1; zawias?: 0 | 1 }
export interface Pokoj { id: string; nazwa: string; punkty: Punkt[] }
export interface Podklad { obraz: string; szerPx: number; wysPx: number; /** metry na piksel obrazu */ mNaPx: number; x: number; y: number; krycie: number; widoczny: boolean; nazwa: string; /** Napisy z warstwy tekstu PDF (środek, piksele obrazu) – do nazw pokoi przy „Rozpoznaj”. */ teksty?: { t: string; x: number; y: number }[] }
/** Schody (rysunek): obrys, linie stopni, linia biegu (od wejścia do wyjścia, ze strzałką). `ciecie` – na kondygnacji dolnej stopnie od tego indeksu są nad płaszczyzną cięcia (przerywane). */
export interface Schody { id: string; obrys: Punkt[]; stopnie: [Punkt, Punkt][]; bieg: Punkt[]; balustrada?: [Punkt, Punkt][]; ciecie?: number; /** Widoczna część (otwór w stropie na kondygnacji górnej); brak = całe. */ widok?: Punkt[] }
export type Kondygnacja = 'parter' | 'poddasze';
export type RodzajMebla = 'lozko2' | 'lozko1' | 'szafa' | 'nocna' | 'komoda' | 'biurko' | 'regal' | 'sofa' | 'fotel' | 'stol' | 'rtv'
  | 'kSzafka' | 'kSzuflady' | 'kZlew' | 'kPlyta' | 'kLodowka' | 'krzeslo';
/** Mebel na rzucie: środek (m), szerokość (oś lokalna x), głębokość (oś lokalna y, tył przy y = −gł/2), wysokość (m), obrót zgodnie z ruchem wskazówek. */
export interface Mebel {
  id: string; rodzaj: RodzajMebla; x: number; y: number; szer: number; gl: number; wys: number; obrot: 0 | 90 | 180 | 270;
  /** Cena za sztukę do kosztorysu (grosze, brutto 23%) i data jej wpisania (yyyy-mm-dd); brak = bez ceny (od 0.18). */
  cenaGrosze?: number; dataCeny?: string;
}
export interface Rzut {
  id: string; // `${projektId}:${kondygnacja}`
  projektId: string;
  kondygnacja: Kondygnacja;
  sciany: Sciana[];
  otwory: Otwor[];
  pokoje: Pokoj[];
  podklad?: Podklad;
  /** Schody narysowane na tej kondygnacji (rzut z karty). */
  schody?: Schody[];
  /** Wysokość ścian kondygnacji (m). */
  wysokosc: number;
  /** Poddasze: ścianka kolankowa (m), kąt dachu (°), kierunek kalenicy. */
  kolankowa?: number;
  kat?: number;
  kalenica?: 'pozioma' | 'pionowa';
  /** Instalacja elektryczna kondygnacji: gniazda, włączniki, światło, obwody, rozdzielnica. */
  elektryka?: InstalacjaEl;
  /** Instalacja wodno-kanalizacyjna kondygnacji: przybory, pion, wyjście, źródło wody. */
  wodkan?: import('../lib/wodkan').InstalacjaWK;
  /** Meble na tej kondygnacji (warstwa Meble, od 0.15). */
  meble?: Mebel[];
}

export const db = new Dexie('budowa-app') as Dexie & {
  projekty: EntityTable<Projekt, 'id'>;
  pozycje: EntityTable<PozycjaKosztorysu, 'id'>;
  ceny: EntityTable<PunktCeny, 'id'>;
  kalkulacje: EntityTable<UruchomienieKalkulatora, 'id'>;
  planEtapow: EntityTable<PlanEtapu, 'id'>;
  wydatki: EntityTable<Wydatek, 'id'>;
  transze: EntityTable<Transza, 'id'>;
  rzuty: EntityTable<Rzut, 'id'>;
};

db.version(1).stores({
  projekty: 'id',
  pozycje: '++id, projektId, etap',
  ceny: '++id, materialId, data',
  kalkulacje: '++id, projektId, kalkulator',
});

// v2: budżet i harmonogram (nowe tabele; stare dane bez zmian).
db.version(2).stores({
  planEtapow: 'id, projektId',
  wydatki: '++id, projektId, etap, data',
  transze: '++id, projektId, miesiac',
});

// v3: rzut 2D.
db.version(3).stores({
  rzuty: 'id, projektId',
});

// v4: zmiana projektu z „Dom w anyżku 10” (test) na „Dom w anyżku 7 (E)” – przenieś dane pod nowe id.
const STARE = 'dom-w-anyzku-10', NOWE = 'dom-w-anyzku-7e';
db.version(4).stores({}).upgrade(async (tx) => {
  for (const t of ['pozycje', 'kalkulacje', 'wydatki', 'transze']) {
    await tx.table(t).where('projektId').equals(STARE).modify({ projektId: NOWE });
  }
  // Tabele, w których id zawiera id projektu: przepisz rekordy.
  for (const t of ['planEtapow', 'rzuty']) {
    const stare = await tx.table(t).where('projektId').equals(STARE).toArray();
    if (!stare.length) continue;
    await tx.table(t).bulkDelete(stare.map((r) => r.id));
    await tx.table(t).bulkPut(stare.map((r) => ({ ...r, id: String(r.id).replace(STARE, NOWE), projektId: NOWE })));
  }
  const p = await tx.table('projekty').get(STARE);
  if (p) {
    await tx.table('projekty').delete(STARE);
    await tx.table('projekty').put({ ...p, id: NOWE, nazwa: 'Dom w anyżku 7 (E)' });
  }
});

// v5: nowe etapy „Okna i drzwi zewn. (SSZ)”, „Elewacja”, „Przyłącza i teren” – pozycje z zestawienia projektu
// i z kalkulatora elewacji przechodzą do nowych etapów (dopasowanie po nazwie). Ręczne pozycje zostają bez zmian.
db.version(5).stores({}).upgrade(async (tx) => {
  const etapPoNazwie = new Map(zestawienieProjektu.pozycje.filter((z) => z.etap === 'okna' || z.etap === 'elewacja').map((z) => [z.nazwa, z.etap as Etap]));
  const elewacjaKalk = /^(Płyta styropianowa EPS|Styropian|Klej do styropianu|Klej do siatki|Siatka z włókna|Łącznik do styropianu|Tynk silikonowy)/;
  await tx.table('pozycje').toCollection().modify((p: PozycjaKosztorysu) => {
    if (p.zrodloIlosci === 'projekt') { const e = etapPoNazwie.get(p.nazwa); if (e) p.etap = e; }
    else if (p.zrodloIlosci === 'kalkulator' && p.etap === 'stan-surowy' && elewacjaKalk.test(p.nazwa)) p.etap = 'elewacja';
  });
});
