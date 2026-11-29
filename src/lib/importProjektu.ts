import { isTauri } from '@tauri-apps/api/core';
import type { DaneProjektu, KosztyBiura } from '../projekt';

/** Import z linku działa w programie na Windows (w przeglądarce blokuje go CORS). ?demo-importu – podgląd w trybie dev. */
export const MOZNA_IMPORTOWAC = isTauri() || (import.meta.env.DEV && typeof location !== 'undefined' && location.search.includes('demo-importu'));

/** Import projektu domu ze strony biura projektów (Archon, Extradom) na podstawie linku.
 *  Parsery to czyste funkcje na HTML (testy na wycinkach stron); pobieranie – tylko w programie na Windows. */

export type Biuro = 'Archon' | 'Extradom';
export interface WynikImportu {
  dane: Omit<DaneProjektu, 'id'>;
  /** Adresy obrazków rzutów. */
  rzuty: { parter?: string; poddasze?: string };
  /** Archon: osobna strona z kosztami budowy. */
  kosztyUrl?: string;
  /** Co znaleziono – do listy w okienku importu. */
  znaleziono: { pola: number; pomParter: number; pomPoddasze: number; rzuty: number; koszty: boolean };
}

export function rozpoznajBiuro(url: string): Biuro | null {
  let host = '';
  try { host = new URL(url.trim()).hostname.toLowerCase(); } catch { return null; }
  if (host === 'archon.pl' || host.endsWith('.archon.pl')) return 'Archon';
  if (host === 'extradom.pl' || host.endsWith('.extradom.pl')) return 'Extradom';
  return null;
}

const spacje = (t: string) => t.replace(/[\s  ]+/g, ' ').trim();
/** „146,79” → 146.79; „305 500” → 305500. */
export function liczba(t: string | undefined | null): number {
  if (!t) return 0;
  const m = /-?\d[\d\s  ]*(?:[,.]\d+)?/.exec(t);
  if (!m) return 0;
  const v = Number(m[0].replace(/[\s  ]/g, '').replace(',', '.'));
  return Number.isFinite(v) ? v : 0;
}
const grosze = (t: string) => Math.round(liczba(t) * 100);
const dzisIso = () => new Date().toISOString().slice(0, 10);
const doc = (html: string) => new DOMParser().parseFromString(html, 'text/html');
/** Tekst strony bez skryptów, stylów i menu – do wyszukiwania wyrażeniami. */
function tekstStrony(d: Document): string {
  const c = d.body.cloneNode(true) as HTMLElement;
  c.querySelectorAll('script,style,noscript,nav,header,footer,template').forEach((e) => e.remove());
  return spacje(c.textContent ?? '');
}
const nazwaPokoju = (t: string) => spacje(t).replace(/^\d+[.)]\s*/, '');
const kondygnacja = (t: string): 'parter' | 'poddasze' | null => (/parter/i.test(t) ? 'parter' : /poddasz|piętr|pietr/i.test(t) ? 'poddasze' : null);
const absolutny = (href: string, baza: string) => { try { return new URL(href, baza).toString(); } catch { return ''; } };

/* ───────────── Archon ───────────── */

export function parsujArchon(html: string, url: string): WynikImportu {
  const d = doc(html);
  const nazwa = spacje(d.querySelector('h1')?.textContent ?? '').replace(/^Projekt domu\s+/i, '') || 'Projekt Archon';

  // Dane techniczne: nagłówki „Tytuł wartość” (bez dymków z objaśnieniami w JSON).
  const linie = [...d.querySelectorAll('.product-data__item .product-data__header')]
    .map((h) => spacje((h.textContent ?? '').replace(/\{"info"[\s\S]*$/, '')))
    .filter(Boolean);
  const pole = (re: RegExp) => { const l = linie.find((x) => re.test(x)); return l ? liczba(l.replace(re, '')) : 0; };
  const klucz = (re: RegExp) => { const l = linie.find((x) => re.test(x)); return l ? spacje(l.replace(re, '')) : ''; };
  const dachTxt = klucz(/^dach:\s*/i);
  const kat = liczba(/nachyleni\S*\s*(\d+)/i.exec(dachTxt)?.[1]);
  const kociol = klucz(/^(kocioł|źródło ciepła|ogrzewanie):\s*/i);
  const podl = linie.some((x) => /^ogrzewanie podłogowe/i.test(x));
  const dzialka = klucz(/^Minimalne wymiary działki\s*/i).replace(/\s*m$/, '').replace(/\s*x\s*/i, ' × ');

  const powierzchnie = {
    uzytkowaM2: pole(/^Powierzchnia użytkowa[^0-9]*/i),
    nettoBezKotlowniM2: pole(/^Powierzchnia netto[^0-9]*/i),
    kotlowniaM2: pole(/^Powierzchnia kotłowni[^0-9]*/i),
    zabudowyM2: pole(/^Powierzchnia zabudowy[^0-9]*/i),
    podlogM2: pole(/^Powierzchnia podłóg[^0-9]*/i),
    kubaturaM3: pole(/^Kubatura[^0-9]*/i),
    dachuM2: pole(/^Powierzchnia dachu[^0-9]*/i),
    wysokoscBudynkuM: pole(/^Wysokość budynku[^0-9]*/i),
  } as DaneProjektu['powierzchnie'];

  // Pomieszczenia: tabela na kondygnację, nagłówek „PARTER 78,10 (80,74)”.
  const pomieszczenia: DaneProjektu['pomieszczenia'] = {};
  const podloga: [string, number][] = [];
  for (const t of d.querySelectorAll('table')) {
    const th = [...t.querySelectorAll('thead th')].map((x) => spacje(x.textContent ?? ''));
    const k = th[0] ? kondygnacja(th[0]) : null;
    if (!k || pomieszczenia[k]) continue;
    const lista: [string, number][] = [];
    for (const tr of t.querySelectorAll('tbody tr')) {
      const td = [...tr.querySelectorAll('td')].map((x) => spacje(x.textContent ?? ''));
      if (td.length < 2 || !td[0] || !(liczba(td[1]) > 0)) continue;
      lista.push([nazwaPokoju(td[0]), liczba(td[1])]);
      if (k === 'poddasze') podloga.push([nazwaPokoju(td[0]), liczba(td[2]) || liczba(td[1])]);
    }
    if (!lista.length) continue;
    pomieszczenia[k] = lista;
    if (k === 'parter') powierzchnie.parterM2 = liczba(th[1]);
    else powierzchnie.poddaszeM2 = liczba(th[1]);
  }

  const rzuty: WynikImportu['rzuty'] = {};
  for (const img of d.querySelectorAll('img')) {
    const alt = img.getAttribute('alt') ?? '';
    const src = img.getAttribute('src') || img.getAttribute('data-src') || '';
    if (!/rzut/i.test(alt) || !src) continue;
    const k = kondygnacja(alt.replace(/^.*rzut/i, ''));
    if (k && !rzuty[k]) rzuty[k] = absolutny(src, url);
  }

  const link = [...d.querySelectorAll('a')].find((a) => /więcej o kosztach/i.test(a.textContent ?? ''));
  const kosztyUrl = link?.getAttribute('href') ? absolutny(link.getAttribute('href')!.split('#')[0], url) : undefined;

  const dane: Omit<DaneProjektu, 'id'> = {
    nazwa, biuro: 'Archon', url, zrodlo: `archon.pl – strona projektu ${nazwa}`, odczytano: dzisIso(),
    wymiaryM: { szerokosc: 0, dlugosc: 0 }, powierzchnie,
    ...(dzialka ? { minDzialkaM: dzialka } : {}),
    konstrukcja: {
      sciany: klucz(/^ściany:\s*/i), strop: klucz(/^strop:\s*/i), dach: dachTxt,
      ogrzewanie: [kociol && `kocioł ${kociol.replace(/^na\s+/i, 'na ')}`, podl && 'ogrzewanie podłogowe'].filter(Boolean).join(', '),
      ...(pole(/^ścianka kolankowa:\s*/i) ? { sciankaKolankowaCm: pole(/^ścianka kolankowa:\s*/i) } : {}),
    },
    ...(kat ? { katDachu: kat } : {}),
    pomieszczenia,
    ...(podloga.length ? { podlogaPoddasza: { opis: 'Powierzchnia podłogi pomieszczeń poddasza (w nawiasach na stronie).', pomieszczenia: podloga } } : {}),
    ...(powierzchnie.dachuM2 ? { ilosciBiura: { dachowka: powierzchnie.dachuM2 } } : {}),
  };
  return {
    dane, rzuty, kosztyUrl,
    znaleziono: { pola: linie.filter((l) => /\d/.test(l) && /^(Powierzchnia|Kubatura|Wysokość|Minimalne|ściany|strop|dach|ścianka|kocioł)/i.test(l)).length, pomParter: pomieszczenia.parter?.length ?? 0, pomPoddasze: pomieszczenia.poddasze?.length ?? 0, rzuty: Object.keys(rzuty).length, koszty: false },
  };
}

/** Dwie kwoty zapisane obok siebie ze spacjami tysięcy: „305 500 375 900” → [305500, 375900] (w groszach).
 *  Druga kwota zaczyna się od grupy krótszej niż 3 cyfry; gdy wszystkie mają po 3 – dzielimy po połowie. */
export function dwieKwoty(t: string): [number, number] | undefined {
  const g = t.trim().split(/\s+/);
  if (g.length < 2) return undefined;
  let i = g.findIndex((x, j) => j > 0 && x.length < 3);
  if (i < 0) { if (g.length % 2) return undefined; i = g.length / 2; }
  return [Number(g.slice(0, i).join('')) * 100, Number(g.slice(i).join('')) * 100];
}

/** Strona „Koszt budowy” Archon: etapy, razem, podział na materiały / robociznę / sprzęt (zł netto → grosze). */
export function parsujKosztyArchon(html: string, nazwa: string): KosztyBiura | undefined {
  const t = tekstStrony(doc(html));
  const para = (etykieta: string): [number, number] | undefined => {
    const m = new RegExp(`${etykieta}\\s*(\\d{1,3}(?: \\d{1,3})+)`, 'i').exec(t);
    return m ? dwieKwoty(m[1]) : undefined;
  };
  const ssz = para('I\\. Stan surowy zamknięty');
  const wyk = para('II\\. Roboty wykończeniowe');
  const ins = para('III\\. Szacunkowy koszt instalacji');
  if (!ssz) return undefined;
  const razem = para('zlecony\\) \\+ szacunkowy koszt instalacji');
  const okresM = /aktualnych na ([IV]+) kwarta\S* (\d{4})/i.exec(t);
  const etapy: KosztyBiura['etapy'] = [['ssz', 'I. Stan surowy zamknięty', 'fundamenty, ściany, strop, dach, okna', ssz[0], ssz[1]]];
  if (wyk) etapy.push(['wykonczenie', 'II. Roboty wykończeniowe', 'tynki, posadzki, ocieplenie, elewacja', wyk[0], wyk[1]]);
  if (ins) etapy.push(['instalacje', 'III. Instalacje', 'woda, kanalizacja, c.o., gaz, prąd – szacunek wskaźnikowy', ins[0], ins[1]]);
  const sumaEtapow: [number, number] | undefined = wyk && ins ? [ssz[0] + wyk[0] + ins[0], ssz[1] + wyk[1] + ins[1]] : undefined;
  const materialy = para('II\\. Materiały'), robocizna = para('III\\. Robocizna'), sprzet = para('I\\. Sprzęt');
  return {
    zrodlo: `archon.pl – Koszty budowy ${nazwa}, system zlecony, netto`,
    okres: okresM ? `${okresM[1]} kw. ${okresM[2]}` : '',
    odczytano: dzisIso(),
    etapy,
    ...(razem ?? sumaEtapow ? { razem: (razem ?? sumaEtapow)! } : {}),
    ...(materialy ? { materialy } : {}), ...(robocizna ? { robocizna } : {}), ...(sprzet ? { sprzet } : {}),
  };
}

/* ───────────── Extradom ───────────── */

export function parsujExtradom(html: string, url: string): WynikImportu {
  const d = doc(html);
  const nazwa = spacje(d.querySelector('h1')?.textContent ?? '').replace(/^Projekt\s+domu\s+/i, '') || 'Projekt Extradom';

  // Parametry: wiersze „nazwa | wartość”; wartość bez dopisków („- szczegóły”, reklam).
  const param = new Map<string, string>();
  for (const r of d.querySelectorAll('.details__table-row')) {
    const nEl = r.querySelector('.details__table-name');
    const n = spacje(nEl?.childNodes[0]?.textContent || nEl?.textContent || '');
    const vEl = r.querySelector('.details__table-value') ?? r.children[1];
    const v = spacje(vEl?.textContent ?? '').replace(/\s+-\s+szczegóły[\s\S]*$/i, '').replace(/\s+(Więcej szczegółów|Interesuje Cię|BUDOWA DOMU)[\s\S]*$/i, '');
    if (n && v && !param.has(n)) param.set(n, v);
  }
  const p = (re: RegExp) => { for (const [k, v] of param) if (re.test(k)) return v; return ''; };

  const pomieszczenia: DaneProjektu['pomieszczenia'] = {};
  const podloga: [string, number][] = [];
  for (const l of d.querySelectorAll('.plan__parameters[data-title]')) {
    const k = kondygnacja(l.getAttribute('data-title') ?? '');
    if (!k || pomieszczenia[k]) continue;
    const lista: [string, number][] = [];
    for (const r of l.querySelectorAll('.plan__parameter')) {
      const c = [...r.children].map((x) => spacje(x.textContent ?? ''));
      if (!/^\d+[.)]/.test(c[0] ?? '') || !(liczba(c[1]) > 0)) continue;
      lista.push([nazwaPokoju(c[0]), liczba(c[1])]);
      if (k === 'poddasze') podloga.push([nazwaPokoju(c[0]), liczba(c[2]) || liczba(c[1])]);
    }
    if (lista.length) pomieszczenia[k] = lista;
  }
  const sumaPom = (l?: [string, number][]) => (l ? Math.round(l.reduce((s, x) => s + x[1], 0) * 100) / 100 : undefined);

  const t = tekstStrony(d);
  const ssz = /Szacunkowy koszt SSZ netto\s*(\d{1,3}(?: \d{3})*)\s*zł/i.exec(t);
  const kat = liczba(p(/^Kąt nachylenia dachu/i));
  const kosztyArchon: KosztyBiura | undefined = ssz
    ? { zrodlo: `extradom.pl – ${nazwa}, szacunkowy koszt SSZ netto`, okres: '', odczytano: dzisIso(), etapy: [['ssz', 'Stan surowy zamknięty', 'szacunek ze strony projektu', grosze(ssz[1]), grosze(ssz[1])]] }
    : undefined;
  const powierzchnie: DaneProjektu['powierzchnie'] = {
    uzytkowaM2: liczba(p(/^Powierzchnia użytkowa/i)),
    zabudowyM2: liczba(p(/^Powierzchnia zabudowy/i)),
    dachuM2: liczba(p(/^Powierzchnia dachu/i)),
    ...(liczba(p(/^Wysokość budynku/i)) ? { wysokoscBudynkuM: liczba(p(/^Wysokość budynku/i)) } : {}),
    ...(sumaPom(pomieszczenia.parter) ? { parterM2: sumaPom(pomieszczenia.parter) } : {}),
    ...(sumaPom(pomieszczenia.poddasze) ? { poddaszeM2: sumaPom(pomieszczenia.poddasze) } : {}),
  };
  const dzialka = [p(/^Min\. szerokość działki/i), p(/^Min\. długość działki/i)].map(liczba);

  const dane: Omit<DaneProjektu, 'id'> = {
    nazwa, biuro: 'Extradom', url, zrodlo: `extradom.pl – strona projektu ${nazwa}`, odczytano: dzisIso(),
    wymiaryM: { szerokosc: liczba(p(/^Szerokość elewacji/i)), dlugosc: liczba(p(/^Długość elewacji/i)) },
    powierzchnie,
    ...(dzialka[0] && dzialka[1] ? { minDzialkaM: `${dzialka[0].toFixed(2).replace('.', ',')} × ${dzialka[1].toFixed(2).replace('.', ',')}` } : {}),
    konstrukcja: { sciany: p(/^Konstrukcja/i), strop: p(/^Strop/i), dach: kat ? `nachylenie ${kat}°` : '', ogrzewanie: p(/^Ogrzewanie/i) },
    ...(kat ? { katDachu: kat } : {}),
    pomieszczenia,
    ...(podloga.length ? { podlogaPoddasza: { opis: 'Powierzchnia podłogi pomieszczeń poddasza ze strony projektu.', pomieszczenia: podloga } } : {}),
    ...(kosztyArchon ? { kosztyArchon } : {}),
    ...(powierzchnie.dachuM2 ? { ilosciBiura: { dachowka: powierzchnie.dachuM2 } } : {}),
  };
  return {
    dane, rzuty: {},
    znaleziono: { pola: [...param.values()].filter((v) => /\d/.test(v)).length, pomParter: pomieszczenia.parter?.length ?? 0, pomPoddasze: pomieszczenia.poddasze?.length ?? 0, rzuty: 0, koszty: !!kosztyArchon },
  };
}

/* ───────────── pobieranie (program na Windows) ───────────── */

async function fetchTauri(url: string): Promise<Response> {
  // Poza programem (tylko podgląd deweloperski ?demo-importu) – zwykły fetch, który test podmienia.
  const f = isTauri() ? (await import('@tauri-apps/plugin-http')).fetch : window.fetch.bind(window);
  const r = await f(url, { method: 'GET', headers: { 'Accept-Language': 'pl-PL,pl;q=0.9' } });
  if (!r.ok) throw new Error(`strona odpowiedziała kodem ${r.status}`);
  return r;
}

/** Pobiera stronę projektu (i stronę kosztów Archon) i zwraca dane do podglądu. */
export async function pobierzProjekt(url: string): Promise<WynikImportu> {
  const biuro = rozpoznajBiuro(url);
  if (!biuro) throw new Error('To nie jest link do archon.pl ani extradom.pl.');
  const html = await (await fetchTauri(url)).text();
  const w = biuro === 'Archon' ? parsujArchon(html, url) : parsujExtradom(html, url);
  if (!w.dane.powierzchnie.uzytkowaM2 && !w.znaleziono.pomParter) throw new Error('Na tej stronie nie znalazłem danych projektu. Sprawdź, czy to link do konkretnego projektu domu.');
  if (biuro === 'Archon' && w.kosztyUrl) {
    try {
      const k = parsujKosztyArchon(await (await fetchTauri(w.kosztyUrl)).text(), w.dane.nazwa);
      if (k) { w.dane.kosztyArchon = k; w.znaleziono.koszty = true; }
    } catch { /* bez kosztów – reszta projektu i tak się przyda */ }
  }
  return w;
}

/** Obrazek rzutu jako data URL (do podkładu w Rzucie). */
export async function pobierzObraz(url: string): Promise<string> {
  const r = await fetchTauri(url);
  const typ = r.headers.get('content-type')?.split(';')[0] || (/\.gif$/i.test(url) ? 'image/gif' : /\.png$/i.test(url) ? 'image/png' : 'image/jpeg');
  const blob = new Blob([await r.arrayBuffer()], { type: typ });
  return await new Promise<string>((ok, err) => { const fr = new FileReader(); fr.onload = () => ok(fr.result as string); fr.onerror = err; fr.readAsDataURL(blob); });
}
