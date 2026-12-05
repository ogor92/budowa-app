import wbudowany from '../data/projekt-dom-w-anyzku-7e.json';
import zestawienieWbudowane from '../data/zestawienie-dom-w-anyzku-7e.json';
import { db, type Projekt } from './db/schema';

/** Pozycja zestawienia materiałów projektu (np. z PDF Archon). */
export interface PozycjaZestawienia { lp?: number; nazwa: string; jednostka: string; ilosc: number; etap: string; cenaGrosze: number | null; zrodloCeny: string | null; dataCeny: string | null }

/** Szacunek kosztów biura projektów: [id, nazwa, opis, min, średnio] w groszach netto. */
export interface KosztyBiura {
  zrodlo: string; okres: string; odczytano: string;
  etapy: [string, string, string, number, number][];
  razem?: [number, number];
  materialy?: [number, number]; robocizna?: [number, number]; sprzet?: [number, number];
}

/** Ilości z zestawienia biura do porównania z kalkulatorami (brak = nie znamy). */
/** Ilości z zestawienia biura. `bloczkiNaM2` – bloczek z projektu (domyślnie H+H 24: 6,4 szt./m²), `epsGrubosc` – styropian elewacji z projektu w m (domyślnie 0,2). */
export interface IlosciBiura { bloczki?: number; eps?: number; dachowka?: number; welna?: number; beton?: number; bloczkiNaM2?: number; epsGrubosc?: number }

/** Dane projektu domu: karta projektu (z PDF, ze strony biura albo wpisane ręcznie). */
export interface DaneProjektu {
  id: string;
  nazwa: string;
  zrodlo: string;
  /** Biuro projektów, np. „Archon”, „Extradom”; puste = projekt własny. */
  biuro?: string;
  url?: string;
  odczytano: string;
  wymiaryM: { szerokosc: number; dlugosc: number };
  powierzchnie: { uzytkowaM2: number; zabudowyM2: number; dachuM2: number; kubaturaM3?: number; parterM2?: number; poddaszeM2?: number; podlogM2?: number; kotlowniaM2?: number; nettoBezKotlowniM2?: number; wysokoscBudynkuM?: number };
  minDzialkaM?: string;
  konstrukcja: { sciany: string; strop: string; dach: string; ogrzewanie: string; pokrycie?: string; sciankaKolankowaCm?: number };
  kalenica?: 'pozioma' | 'pionowa';
  katDachu?: number;
  pomieszczenia: { parter?: [string, number][]; poddasze?: [string, number][] };
  podlogaPoddasza?: { opis?: string; pomieszczenia: [string, number][] };
  kosztyArchon?: KosztyBiura;
  ilosciBiura?: IlosciBiura;
  zestawienie?: { zrodlo: string; pozycje: PozycjaZestawienia[] };
  /** Czynniki prowadzenia kabli (strop, podłogówka, sufit podwieszany); brak = z karty projektu. */
  instalacjaEl?: import('./lib/instalacje').CzynnikiEl;
  wodkan?: import('./lib/wodkan').CzynnikiWK;
  uwagi?: string;
}

export const ID_WBUDOWANEGO = wbudowany.id;
/** Projekt Roberta wbudowany w program (karta i zestawienie Archon z PDF). */
export const PROJEKT_WBUDOWANY: DaneProjektu = {
  ...(wbudowany as unknown as DaneProjektu),
  biuro: 'Archon',
  katDachu: 40,
  ilosciBiura: { bloczki: 899.26, eps: 43.22, dachowka: 185.42, welna: 208.59, beton: 48.58 },
  zestawienie: zestawienieWbudowane as DaneProjektu['zestawienie'],
};
export const STARE_ID_PROJEKTU = 'dom-w-anyzku-10';

/** Bieżący projekt. Ustawiany raz przy starcie (zaladujProjekt); zmiana projektu = przeładowanie programu. */
export let PROJEKT: DaneProjektu = PROJEKT_WBUDOWANY;
/** false = w programie nie ma żadnego projektu (np. po „Usuń wszystkie dane”). */
export let JEST_PROJEKT = true;

const KLUCZ_AKTYWNY = 'budowa.aktywnyProjekt';
const KLUCZ_ZAINICJOWANO = 'budowa.zainicjowano';

const czytaj = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const zapisz = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* brak pamięci przeglądarki */ } };

/** Pusty szkielet danych projektu (projekt własny albo gdy brakuje danych w bazie). */
export function pusteDane(id: string, nazwa: string): DaneProjektu {
  return {
    id, nazwa, zrodlo: 'Projekt wpisany ręcznie', odczytano: new Date().toISOString().slice(0, 10),
    wymiaryM: { szerokosc: 0, dlugosc: 0 }, powierzchnie: { uzytkowaM2: 0, zabudowyM2: 0, dachuM2: 0 },
    konstrukcja: { sciany: '', strop: '', dach: '', ogrzewanie: '' }, pomieszczenia: {},
  };
}

/** Dane projektu z rekordu bazy (stare rekordy bez danych: wbudowany albo pusty szkielet). */
export function daneZRekordu(p: Projekt): DaneProjektu {
  if (p.dane) return { ...p.dane, id: p.id, nazwa: p.nazwa };
  if (p.id === ID_WBUDOWANEGO) return { ...PROJEKT_WBUDOWANY, nazwa: p.nazwa };
  return pusteDane(p.id, p.nazwa);
}

export function nowyRekord(dane: DaneProjektu): Projekt {
  return { id: dane.id, nazwa: dane.nazwa, region: 'lubelskie', vatDomyslny: 23, robocizna: false, utworzono: new Date().toISOString(), dane };
}

/** Wczytuje bieżący projekt przed pokazaniem programu. Pierwsze uruchomienie: zakłada projekt wbudowany. */
export async function zaladujProjekt() {
  let lista = await db.projekty.toArray();
  if (!lista.length && !czytaj(KLUCZ_ZAINICJOWANO)) {
    await db.projekty.put(nowyRekord(PROJEKT_WBUDOWANY));
    lista = await db.projekty.toArray();
  }
  zapisz(KLUCZ_ZAINICJOWANO, '1');
  if (!lista.length) { JEST_PROJEKT = false; return; }
  const id = czytaj(KLUCZ_AKTYWNY);
  const p = lista.find((x) => x.id === id) ?? [...lista].sort((a, b) => a.utworzono.localeCompare(b.utworzono))[0];
  PROJEKT = daneZRekordu(p);
  JEST_PROJEKT = true;
  // 29.11.2026: tabela pomieszczeń parteru z archon.pl (Korytarz 3,11, Spiżarnia 2,33, Kotłownia 6,49, Korytarz 1,00 zamiast „opis nieczytelny”).
  const parter = PROJEKT.pomieszczenia.parter;
  if (p.id === PROJEKT_WBUDOWANY.id && parter?.some(([n]) => /nieczytelny/.test(n))) {
    PROJEKT = { ...PROJEKT, pomieszczenia: { ...PROJEKT.pomieszczenia, parter: PROJEKT_WBUDOWANY.pomieszczenia.parter }, powierzchnie: { ...PROJEKT.powierzchnie, parterM2: PROJEKT_WBUDOWANY.powierzchnie.parterM2 } };
    await db.projekty.update(p.id, { dane: PROJEKT });
  }
  // 04.12.2026: na poddaszu łazienka była wpisana jako druga „Pralnia” (archon.pl: Łazienka 5,58 / podłoga 6,77).
  const lazienka = (l?: [string, number][]) => (l && l.filter(([n]) => n === 'Pralnia').length > 1 && !l.some(([n]) => n === 'Łazienka') ? l.map((x, i) => (i === l.findIndex(([n]) => n === 'Pralnia') ? ['Łazienka', x[1]] as [string, number] : x)) : null);
  const pp = lazienka(PROJEKT.pomieszczenia.poddasze), pl = lazienka(PROJEKT.podlogaPoddasza?.pomieszczenia);
  if (p.id === PROJEKT_WBUDOWANY.id && (pp || pl)) {
    PROJEKT = { ...PROJEKT, pomieszczenia: { ...PROJEKT.pomieszczenia, ...(pp ? { poddasze: pp } : {}) }, ...(pl && PROJEKT.podlogaPoddasza ? { podlogaPoddasza: { ...PROJEKT.podlogaPoddasza, pomieszczenia: pl } } : {}) };
    await db.projekty.update(p.id, { dane: PROJEKT });
  }
}

/** Przełącza bieżący projekt (program przeładowuje się, żeby wszystkie ekrany wzięły nowe dane). */
export function przelaczProjekt(id: string | null, strona = 'pulpit') {
  zapisz(KLUCZ_AKTYWNY, id);
  window.location.hash = `/${strona}`;
  window.location.reload();
}

/** Krótki identyfikator z nazwy, np. „Dom w anyżku 10” → „dom-w-anyzku-10”, unikalny względem istniejących. */
export function idZNazwy(nazwa: string, zajete: string[]): string {
  const baza = nazwa.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'projekt';
  let id = baza; let n = 2;
  while (zajete.includes(id)) id = `${baza}-${n++}`;
  return id;
}
