import Dexie, { type EntityTable } from 'dexie';

/** Etap 1: dane trzymane lokalnie w przeglądarce (IndexedDB). Kopia zapasowa: eksport JSON. */

export type Etap = 'fundamenty' | 'stan-surowy' | 'dach' | 'wykonczenie' | 'instalacje' | 'inne';

export interface Projekt {
  id: string;
  nazwa: string;
  region: string; // np. 'lubelskie'
  vatDomyslny: 8 | 23;
  robocizna: boolean;
  utworzono: string; // ISO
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
  zrodloIlosci: 'reczna' | 'kalkulator';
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

export const db = new Dexie('budowa-app') as Dexie & {
  projekty: EntityTable<Projekt, 'id'>;
  pozycje: EntityTable<PozycjaKosztorysu, 'id'>;
  ceny: EntityTable<PunktCeny, 'id'>;
  kalkulacje: EntityTable<UruchomienieKalkulatora, 'id'>;
};

db.version(1).stores({
  projekty: 'id',
  pozycje: '++id, projektId, etap',
  ceny: '++id, materialId, data',
  kalkulacje: '++id, projektId, kalkulator',
});
