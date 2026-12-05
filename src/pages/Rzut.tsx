import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { db, type Kondygnacja, type Mebel, type RodzajMebla, type Otwor, type Podklad, type Punkt, type Rzut, type Sciana, type TypSciany } from '../db/schema';
import { PROJEKT } from '../projekt';
import { fmtPl, parsePl } from '../lib/num';
import {
  dlugosc, dlugoscSciany, nowyId, obrysOtworu, obrysSciany, poleWielokata, poprawPolozenie, przyciagnij, punktWWielokacie,
  rzutNaOdcinek, skalaZDlugosci, skalaZPowierzchni, TYPY_SCIAN, wKierunku, zestawienie,
} from '../lib/rzut';
import { ustawWartosciKalkulatora } from './Kalkulator';
import { utworzKopie } from '../lib/kopia';
import { zapiszPlik } from '../lib/zapisz';
import { jasnoscZRgba, podkladPoRozpoznaniu, rozpoznajRzut, WYMIAR_MAX, WYMIAR_MIN } from '../lib/rozpoznajRzut';
import type { Idz } from '../App';
import { czynnikiZKarty, NAZWY_URZ, polozenie, pokojPrzy, trasy as liczTrasy, typPomieszczenia, WYS_DOMYSLNA, zaproponuj as proponujEl, zestawienieEl, type CzynnikiEl, type InstalacjaEl, type RodzajUrz, type Urzadzenie } from '../lib/instalacje';
import { PanelElektryki } from '../ui/PanelElektryki';
import { WidokSciany } from '../ui/WidokSciany';
import { czynnikiWKZKarty, dlLamanej, kanalizacja as liczKan, kontrole as kontroleWK, najblizszeWyjscie, NAZWY_PRZ, punktPrz, punktWyjscia, punktZrodla, SKROT_PRZ, uzasadnienieWK, woda as liczWode, zaproponujWK, zestawienieWK, type CzynnikiWK, type InstalacjaWK, type RodzajPrz } from '../lib/wodkan';
import { PanelWodKan } from '../ui/PanelWodKan';
import { PanelMebli, PanelPokoju3D } from '../ui/PanelMebli';
import { Pokoj3D } from '../ui/Pokoj3D';
import { dosun, KATEGORIE_MEBLI, kontroleMebla, MEBLE, dopisekMebli, nowyMebel, pozycjeMebli, pudelkoMebla, punktMebla, rogiMebla, bokMebla } from '../lib/meble';
import { Kondygnacja3D } from '../ui/Kondygnacja3D';
import { bezSierot } from '../lib/spojnosc';
import { BEZ_NAZWY, brakujaceZKarty, wierszeKarty } from '../lib/nazwyPokoi';
import { KosztorysNaZywo } from '../ui/KosztorysNaZywo';
import { maRzutWzorcowy, rzutWzorcowy } from '../lib/rzutWzorcowy';
import { warstwyScianyZewn, lancuchyWymiarow, punktEtykiety, pudelkoPunktow, type Pudelko, linieDachu, numeryPomieszczen, obrysBudynku, osieKonstrukcyjne, skrzydloDrzwi, stronaDrzwi } from '../lib/rysunek';

import { NARZ_EL, KLAW_EL, PODP_EL, PUSTA_EL, NARZ_WK, KLAW_WK, PODP_WK, PUSTA_WK, IKONY, NARZEDZIA, PODPOWIEDZI, SIATKA, kartaPomieszczen, nazwaWPokoju, KOLEJNOSC, PROG_PX, nowyRzut, type Narzedzie, type Wybor, type Przeciaganie, type NarzEl, type NarzWK } from './rzutStale';

export function RzutDomu({ kondygnacja, idz, poZapisie }: { kondygnacja: Kondygnacja; idz: Idz; poZapisie: () => void }) {
  const [rz, setRz] = useState<Rzut | null>(null);
  const historia = useRef<Rzut[]>([]);
  const przyszlosc = useRef<Rzut[]>([]);
  const [narz, setNarz] = useState<Narzedzie>('zaznacz');
  const [typSciany, setTypSciany] = useState<TypSciany>('zewn');
  const [widok, setWidok] = useState({ zoom: 48, x: 40, y: 40 });
  const [lancuch, setLancuch] = useState<Punkt[]>([]);
  const [kursor, setKursor] = useState<Punkt | null>(null);
  const [wpis, setWpis] = useState('');
  const [wybor, setWybor] = useState<Wybor>(null);
  const [przec, setPrzec] = useState<Przeciaganie | null>(null);
  const [skalaTryb, setSkalaTryb] = useState<'dlugosc' | 'powierzchnia'>('powierzchnia');
  const [skalaWartosc, setSkalaWartosc] = useState('');
  const [rozmiar, setRozmiar] = useState({ w: 0, h: 0 });
  const [shift, setShift] = useState(false);
  const plotno = useRef<HTMLDivElement>(null);
  const plikRef = useRef<HTMLInputElement>(null);
  const [wczytuje, setWczytuje] = useState(false);
  /** Początek zaznaczania prostokąta przeciąganiem (Rozpoznaj, Skala). */
  const zaznStart = useRef<{ cx: number; cy: number; q: Punkt } | null>(null);
  /** Id rzutu na ekranie – żeby wynik „Rozpoznaj” nie trafił do innej kondygnacji. */
  const aktualnyId = useRef('');
  /** Nowy zrzut wybrany, gdy na kondygnacji jest już rzut – czeka na decyzję (zapisać poprzedni?). */
  const [nowyPlik, setNowyPlik] = useState<File | null>(null);
  const [zapisujeKopie, setZapisujeKopie] = useState(false);
  const [blad, setBlad] = useState('');
  const [pytajWyczysc, setPytajWyczysc] = useState(false);
  const [warstwa, setWarstwa] = useState<'sciany' | 'el' | 'wk' | 'meble'>('sciany');
  /** Warstwa Meble: wybrany mebel z katalogu do wstawienia (albo zaznaczanie), zaznaczony mebel, kategoria katalogu. */
  const [narzMb, setNarzMb] = useState<'zaznacz' | RodzajMebla>('zaznacz');
  const [wybMb, setWybMb] = useState<string | null>(null);
  const [katMb, setKatMb] = useState(0);
  const [narzWK, setNarzWK] = useState<NarzWK>('zaznacz');
  const [wybPrz, setWybPrz] = useState<string | null>(null);
  /** Które branże widać na rzucie (aktywna warstwa zawsze; pozostałe przygaszone jak kalka). */
  const [pokaz, setPokaz] = useState({ kon: true, el: true, woda: true, kan: true, meble: true });
  const [widok3d, setWidok3d] = useState(false);
  /** Podgląd 3D jednego pokoju (id pokoju); null = 3D całej kondygnacji. */
  const [pokoj3d, setPokoj3d] = useState<string | null>(null);
  useEffect(() => { setPokoj3d(null); }, [kondygnacja]);
  const kluczMebli = JSON.stringify(rz?.meble ?? []);
  useEffect(() => { setDodanoMb(false); }, [kluczMebli, kondygnacja]);
  /** Rysunek: linie dachu, osie; podkład (zrzut z karty) widoczny pod ścianami tylko na życzenie – rzut ma być czysty. */
  const [rys, setRys] = useState({ dach: false, osie: false, podklad: false });
  const [czynnikiWK, setCzynnikiWKStan] = useState<CzynnikiWK>(() => PROJEKT.wodkan ?? czynnikiWKZKarty(PROJEKT.konstrukcja));
  const [dodanoWK, setDodanoWK] = useState(false);
  const [dodanoMb, setDodanoMb] = useState(false);
  async function setCzynnikiWK(c: CzynnikiWK) {
    setCzynnikiWKStan(c); setDodanoWK(false);
    PROJEKT.wodkan = c;
    const rek = await db.projekty.get(PROJEKT.id);
    if (rek) { await db.projekty.update(PROJEKT.id, { dane: { ...(rek.dane ?? PROJEKT), wodkan: c } }); poZapisieRef.current(); }
  }
  const [narzEl, setNarzEl] = useState<NarzEl>('zaznacz');
  const [wybUrz, setWybUrz] = useState<string | null>(null);
  const [scianaEl, setScianaEl] = useState<{ id: string; strona: 1 | -1 } | null>(null);
  const [filtrObw, setFiltrObw] = useState<string | null>(null);
  const [czynniki, setCzynnikiStan] = useState<CzynnikiEl>(() => PROJEKT.instalacjaEl ?? czynnikiZKarty(PROJEKT.konstrukcja));
  const [dodanoEl, setDodanoEl] = useState(false);
  async function setCzynniki(c: CzynnikiEl) {
    setCzynnikiStan(c);
    PROJEKT.instalacjaEl = c;
    const rek = await db.projekty.get(PROJEKT.id);
    if (rek) { await db.projekty.update(PROJEKT.id, { dane: { ...(rek.dane ?? PROJEKT), instalacjaEl: c } }); poZapisieRef.current(); }
  }
  const kartaWym = PROJEKT.wymiaryM;
  const [rozWym, setRozWym] = useState<[string, string]>([kartaWym.szerokosc ? fmtPl(kartaWym.szerokosc, 2) : '', kartaWym.dlugosc ? fmtPl(kartaWym.dlugosc, 2) : '']);
  const [rozpoznaje, setRozpoznaje] = useState(false);
  /** Wymiary do skali: z karty projektu (bez wpisywania); pola pokazujemy, gdy karty brak albo po „Zmień”. */
  const [edytujWym, setEdytujWym] = useState(!(kartaWym.szerokosc > 0 && kartaWym.dlugosc > 0));
  const [raport, setRaport] = useState<{ sciany: number; okna: number; drzwi: number; pokoje: number; nazwane: number; ostrzezenia: string[] } | null>(null);

  /* ── wczytanie i zapis ── */
  useEffect(() => {
    let ok = true;
    db.rzuty.get(`${PROJEKT.id}:${kondygnacja}`).then((r) => { if (ok) { zapisany.current = null; const baza = r ? bezSierot(r) : nowyRzut(kondygnacja); setRz(baza); historia.current = []; przyszlosc.current = []; setWybor(null); setLancuch([]); if (!baza.sciany.length && !baza.pokoje.length && maRzutWzorcowy(PROJEKT, kondygnacja)) { setRz(rzutWzorcowy(PROJEKT, kondygnacja, baza)); } else if (r?.podklad && !r.sciany.length && !r.pokoje.length) setNarz('rozpoznaj'); } });
    setRaport(null);
    return () => { ok = false; };
  }, [kondygnacja]);

  const zapisTimer = useRef<number>(0);
  const poZapisieRef = useRef(poZapisie);
  poZapisieRef.current = poZapisie;
  const zapisany = useRef<Rzut | null>(null);
  /** Rzut zmieniony, ale jeszcze niezapisany (zapis 400 ms po ostatniej zmianie). */
  const doZapisu = useRef<Rzut | null>(null);
  const zapiszTeraz = useCallback(async () => {
    const r = doZapisu.current; if (!r) return;
    window.clearTimeout(zapisTimer.current);
    doZapisu.current = null;
    try { await db.rzuty.put(r); zapisany.current = r; poZapisieRef.current(); }
    catch (e) {
      doZapisu.current = doZapisu.current ?? r;
      setBlad(`Nie udało się zapisać rzutu${(e as Error)?.name === 'QuotaExceededError' ? ' – brak miejsca na dysku dla programu' : ''}. Zapisz kopię w Ustawieniach, zanim zamkniesz program.`);
    }
  }, []);
  useEffect(() => {
    if (!rz) return;
    if (zapisany.current === null) { zapisany.current = rz; return; } // świeżo wczytany – nie zapisuj
    if (rz === zapisany.current) return;
    doZapisu.current = rz;
    window.clearTimeout(zapisTimer.current);
    zapisTimer.current = window.setTimeout(zapiszTeraz, 400);
  }, [rz, zapiszTeraz]);
  // Zamknięcie okna, przejście do innej aplikacji, zmiana ekranu albo kondygnacji – zapisz od razu, bez czekania.
  useEffect(() => {
    const ukryto = () => { if (document.visibilityState === 'hidden') void zapiszTeraz(); };
    const wyjscie = () => { void zapiszTeraz(); };
    document.addEventListener('visibilitychange', ukryto);
    window.addEventListener('pagehide', wyjscie);
    return () => { document.removeEventListener('visibilitychange', ukryto); window.removeEventListener('pagehide', wyjscie); void zapiszTeraz(); };
  }, [zapiszTeraz, kondygnacja]);

  const zmien = useCallback((f: (r: Rzut) => Rzut) => {
    setRz((r) => { if (!r) return r; historia.current.push(r); if (historia.current.length > 100) historia.current.shift(); przyszlosc.current = []; return bezSierot(f(r)); });
  }, []);
  const cofnij = useCallback(() => setRz((r) => { const p = historia.current.pop(); if (!p || !r) return r; przyszlosc.current.push(r); return p; }), []);
  const ponow = useCallback(() => setRz((r) => { const n = przyszlosc.current.pop(); if (!n || !r) return r; historia.current.push(r); return n; }), []);

  /* ── rozmiar płótna ── */
  useLayoutEffect(() => {
    const el = plotno.current; if (!el) return;
    const ro = new ResizeObserver(() => setRozmiar({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setRozmiar({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, [rz === null]);

  /* ── przeliczenia widoku ── */
  const ek = (p: Punkt) => ({ x: p.x * widok.zoom + widok.x, y: p.y * widok.zoom + widok.y });
  const swiat = (cx: number, cy: number): Punkt => {
    const r = plotno.current!.getBoundingClientRect();
    return { x: (cx - r.left - widok.x) / widok.zoom, y: (cy - r.top - widok.y) / widok.zoom };
  };
  const sciezka = (pts: Punkt[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${ek(p).x.toFixed(1)} ${ek(p).y.toFixed(1)}`).join('') + 'Z';

  const dopasuj = useCallback((tylkoRzut = false) => {
    if (!rz) return;
    const pts: Punkt[] = rz.sciany.flatMap((s) => [s.a, s.b]).concat(rz.pokoje.flatMap((p) => p.punkty));
    if (rz.podklad?.widoczny && !(tylkoRzut && pts.length) && (!rz.sciany.length || rys.podklad)) { const p = rz.podklad; pts.push({ x: p.x, y: p.y }, { x: p.x + p.szerPx * p.mNaPx, y: p.y + p.wysPx * p.mNaPx }); }
    if (!pts.length) { setWidok({ zoom: 48, x: 40, y: 40 }); return; }
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    // Na górze pływa pasek branż i powiększenia (64 px) – rzut mieści się pod nim, z równym marginesem po bokach i u dołu.
    // Z wymiarami (dwa rzędy łańcuchów + napisy) margines większy, żeby wymiary nie wchodziły pod paski.
    const GORA = 72, M = rz.sciany.length ? 96 + (rys.dach ? 0.6 * 48 : 0) : 56;
    const DOL = rz.sciany.length ? 56 : 0; // pasek „Brakuje na rzucie” nie zasłania dolnych wymiarów
    const zoom = Math.max(8, Math.min(200, Math.min((rozmiar.w - 2 * M) / Math.max(1, maxX - minX), (rozmiar.h - GORA - DOL - 2 * M) / Math.max(1, maxY - minY))));
    setWidok({ zoom, x: (rozmiar.w - (maxX - minX) * zoom) / 2 - minX * zoom, y: GORA + (rozmiar.h - GORA - DOL - (maxY - minY) * zoom) / 2 - minY * zoom });
  }, [rz, rozmiar, rys.podklad, rys.dach]);
  const dopasowano = useRef(false);
  /** Użytkownik sam przesunął albo przybliżył – wtedy zmiana rozmiaru okna nie dopasowuje widoku. */
  const reczny = useRef(false);
  useEffect(() => { if (dopasowano.current && !reczny.current && rozmiar.w > 100) dopasuj(true); }, [rozmiar.w, rozmiar.h]); // eslint-disable-line react-hooks/exhaustive-deps
  const [doDopasowania, setDoDopasowania] = useState<false | true | 'rzut'>(false);
  useEffect(() => { if (doDopasowania) { setDoDopasowania(false); dopasuj(doDopasowania === 'rzut'); } }, [doDopasowania, dopasuj]);
  useEffect(() => { if (rz && !dopasowano.current && rozmiar.w > 100) { dopasowano.current = true; dopasuj(true); } }, [rz, rozmiar, dopasuj]);
  useEffect(() => { dopasowano.current = false; reczny.current = false; }, [kondygnacja]);

  /* ── przyciąganie ── */
  const konce = rz ? rz.sciany.flatMap((s) => [s.a, s.b]) : [];
  const przyc = (q: Punkt, poprzedni?: Punkt) => przyciagnij(q, { poprzedni, orto: !shift, siatka: shift ? 0 : SIATKA, konce: shift ? [] : konce, prog: PROG_PX / widok.zoom });

  /* ── trafienia ── */
  function trafienie(q: Punkt): Wybor {
    if (!rz) return null;
    for (const o of rz.otwory) { const s = rz.sciany.find((x) => x.id === o.scianaId); if (s && punktWWielokacie(q, obrysOtworu(o, s))) return { rodzaj: 'otwor', id: o.id }; }
    for (const s of [...rz.sciany].reverse()) if (punktWWielokacie(q, obrysSciany(s))) return { rodzaj: 'sciana', id: s.id };
    for (const p of [...rz.pokoje].reverse()) if (punktWWielokacie(q, p.punkty)) return { rodzaj: 'pokoj', id: p.id };
    return null;
  }
  function najblizszaSciana(q: Punkt): { s: Sciana; t: number } | null {
    if (!rz) return null;
    let best: { s: Sciana; t: number; d: number } | null = null;
    for (const s of rz.sciany) { const r = rzutNaOdcinek(q, s.a, s.b); const lim = TYPY_SCIAN[s.typ].grubosc / 2 + 12 / widok.zoom; if (r.odl <= lim && (!best || r.odl < best.d)) best = { s, t: r.t, d: r.odl }; }
    return best;
  }

  /* ── akcje ── */
  function zakonczLancuch() { setLancuch([]); setWpis(''); }

  function dodajSciane(a: Punkt, b: Punkt) {
    if (dlugosc(a, b) < 0.05) return;
    const s: Sciana = { id: nowyId(), a, b, typ: typSciany };
    zmien((r) => ({ ...r, sciany: [...r.sciany, s] }));
    setWybor({ rodzaj: 'sciana', id: s.id });
  }

  /** Prostokąt: 4 ściany wybranego typu, narożniki wspólne (przesuwają się razem). */
  function dodajProstokat(a: Punkt, b: Punkt) {
    if (Math.abs(b.x - a.x) < 0.3 || Math.abs(b.y - a.y) < 0.3) return;
    const n = [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }];
    const nowe: Sciana[] = n.map((p, i) => ({ id: nowyId(), a: p, b: n[(i + 1) % 4], typ: typSciany }));
    zmien((r) => ({ ...r, sciany: [...r.sciany, ...nowe] }));
    setWybor(null);
  }

  function wyczysc() {
    zmien((r) => ({ ...r, sciany: [], otwory: [], pokoje: [] }));
    setWybor(null); zakonczLancuch(); setRaport(null); setPytajWyczysc(false);
  }

  function zamknijPokoj(pkt: Punkt[]) {
    if (pkt.length < 3 || poleWielokata(pkt) < 0.1) { zakonczLancuch(); return; }
    const id = nowyId();
    zmien((r) => ({ ...r, pokoje: [...r.pokoje, { id, nazwa: `Pokój ${r.pokoje.length + 1}`, punkty: pkt }] }));
    setWybor({ rodzaj: 'pokoj', id });
    zakonczLancuch();
  }

  function zastosujSkale() {
    if (!rz?.podklad || lancuch.length < 2) return;
    const v = parsePl(skalaWartosc);
    if (!(v > 0)) return;
    const [p1, p2] = lancuch;
    const nowa = skalaTryb === 'dlugosc' ? skalaZDlugosci(rz.podklad.mNaPx, dlugosc(p1, p2), v) : skalaZPowierzchni(rz.podklad.mNaPx, Math.abs((p2.x - p1.x) * (p2.y - p1.y)), v);
    const f = nowa / rz.podklad.mNaPx;
    // Skaluj podkład względem pierwszego klikniętego punktu, żeby nie „uciekał” spod kursora.
    zmien((r) => ({ ...r, podklad: { ...r.podklad!, mNaPx: nowa, x: p1.x + (r.podklad!.x - p1.x) * f, y: p1.y + (r.podklad!.y - p1.y) * f } }));
    setSkalaWartosc('');
    zakonczLancuch();
    setNarz('zaznacz');
    setDoDopasowania(true);
  }

  function klik(q0: Punkt) {
    if (!rz) return;
    if (narz === 'sciana' || narz === 'prostokat') {
      // Rysowanie przeciąganiem: wciśnięcie = początek, puszczenie (onUp) = koniec.
      setLancuch([przyc(q0)]);
    } else if (narz === 'pokoj') {
      const q = przyc(q0, lancuch.at(-1));
      if (lancuch.length >= 3 && dlugosc(q, lancuch[0]) <= PROG_PX / widok.zoom) zamknijPokoj(lancuch);
      else setLancuch([...lancuch, q]);
    } else if (narz === 'okno' || narz === 'drzwi') {
      const n = najblizszaSciana(q0);
      if (!n) return;
      const zewn = n.s.typ === 'zewn';
      const szer = narz === 'okno' ? 1.2 : zewn ? 1.0 : 0.9, wys = narz === 'okno' ? 1.5 : zewn ? 2.1 : 2.0;
      const o: Otwor = { id: nowyId(), scianaId: n.s.id, t: poprawPolozenie(n.t, szer, dlugoscSciany(n.s)), typ: narz, szer, wys };
      zmien((r) => ({ ...r, otwory: [...r.otwory, o] }));
      setWybor({ rodzaj: 'otwor', id: o.id });
    } else if (narz === 'wymiar') {
      const q = przyc(q0, lancuch.length === 1 ? lancuch[0] : undefined);
      setLancuch(lancuch.length === 1 ? [lancuch[0], q] : [q]);
    } else if (narz === 'skala' || narz === 'rozpoznaj') {
      const q = { x: q0.x, y: q0.y };
      if (lancuch.length === 1) { setLancuch([lancuch[0], q]); if (narz === 'rozpoznaj') rozpoznaj([lancuch[0], q]); }
      else setLancuch([q]);
    }
  }

  /* ── wskaźnik ── */
  function onDown(e: React.PointerEvent) {
    if (!rz) return;
    // Przyciski w okienku na płótnie (np. „Wgraj zrzut”) – nie przechwytuj wskaźnika, bo kliknięcie by nie doszło.
    if ((e.target as HTMLElement).closest('.ed-empty button, .ed-float')) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const q = swiat(e.clientX, e.clientY);
    if (warstwa === 'meble' && e.button === 0) {
      const t = trafMebel(q);
      if (t) { setWybMb(t.id); historia.current.push(rz); przyszlosc.current = []; setPrzec({ rodzaj: 'mebel', id: t.id, dx: q.x - t.x, dy: q.y - t.y }); return; }
      if (narzMb !== 'zaznacz') { wstawMebel(narzMb, q); return; }
      setWybMb(null);
      setPrzec({ rodzaj: 'przesun', x0: e.clientX, y0: e.clientY, pan0: { x: widok.x, y: widok.y } });
      return;
    }
    if (warstwa === 'wk' && e.button === 0) {
      const t = trafPrz(q);
      if (narzWK === 'zaznacz' || t) {
        if (t) { setWybPrz(t); historia.current.push(rz); przyszlosc.current = []; setPrzec({ rodzaj: 'prz', id: t }); return; }
        setWybPrz(null);
        const l = najblizszeLico(q, 0.6);
        if (l) { setScianaEl({ id: l.s.id, strona: l.strona }); return; }
        setPrzec({ rodzaj: 'przesun', x0: e.clientX, y0: e.clientY, pan0: { x: widok.x, y: widok.y } });
        return;
      }
      klikWK(q); return;
    }
    if (warstwa === 'el' && e.button === 0) {
      const t = trafUrz(q);
      if (narzEl === 'zaznacz' || t) {
        if (t) { setWybUrz(t); historia.current.push(rz); przyszlosc.current = []; setPrzec({ rodzaj: 'urz', id: t }); return; }
        setWybUrz(null);
        const l = najblizszeLico(q, 0.6);
        if (l) { setScianaEl({ id: l.s.id, strona: l.strona }); return; }
        setPrzec({ rodzaj: 'przesun', x0: e.clientX, y0: e.clientY, pan0: { x: widok.x, y: widok.y } });
        return;
      }
      klikEl(q); return;
    }
    if (e.button === 1 || e.button === 2 || (e.button === 0 && narz === 'zaznacz')) {
      if (e.button === 0) {
        // Uchwyt końca zaznaczonej ściany?
        if (wybor?.rodzaj === 'sciana') {
          const s = rz.sciany.find((x) => x.id === wybor.id);
          for (const k of ['a', 'b'] as const) {
            if (s && dlugosc(q, s[k]) <= 8 / widok.zoom) {
              const z = s[k];
              const ids = rz.sciany.flatMap((x) => (['a', 'b'] as const).filter((kk) => dlugosc(x[kk], z) < 1e-6).map((kk) => ({ id: x.id, koniec: kk })));
              historia.current.push(rz); przyszlosc.current = [];
              setPrzec({ rodzaj: 'koniec', z, ids });
              return;
            }
          }
        }
        const t = trafienie(q);
        if (t?.rodzaj === 'otwor' && wybor?.rodzaj === 'otwor' && wybor.id === t.id) { historia.current.push(rz); przyszlosc.current = []; setPrzec({ rodzaj: 'otwor', id: t.id }); return; }
        setWybor(t);
        if (t) return;
      }
      setPrzec({ rodzaj: 'przesun', x0: e.clientX, y0: e.clientY, pan0: { x: widok.x, y: widok.y } });
      return;
    }
    if (e.button === 0) {
      if ((narz === 'rozpoznaj' || narz === 'skala') && lancuch.length !== 1) zaznStart.current = { cx: e.clientX, cy: e.clientY, q };
      klik(q);
    }
  }

  function onMove(e: React.PointerEvent) {
    if (!rz) return;
    const q = swiat(e.clientX, e.clientY);
    if (przec?.rodzaj === 'przesun') { reczny.current = true; setWidok((w) => ({ ...w, x: przec.pan0.x + e.clientX - przec.x0, y: przec.pan0.y + e.clientY - przec.y0 })); return; }
    if (przec?.rodzaj === 'koniec') {
      const inne = rz.sciany.flatMap((s) => (['a', 'b'] as const).filter((k) => !przec.ids.some((i) => i.id === s.id && i.koniec === k)).map((k) => s[k]));
      const p = przyciagnij(q, { orto: false, siatka: e.shiftKey ? 0 : SIATKA, konce: e.shiftKey ? [] : inne, prog: PROG_PX / widok.zoom });
      setRz((r) => r && ({ ...r, sciany: r.sciany.map((s) => { const m = przec.ids.filter((i) => i.id === s.id); return m.length ? m.reduce((acc, i) => ({ ...acc, [i.koniec]: p }), s) : s; }) }));
      return;
    }
    if (przec?.rodzaj === 'mebel') {
      setRz((r) => {
        if (!r?.meble) return r;
        return { ...r, meble: r.meble.map((m) => {
          if (m.id !== przec.id) return m;
          const nowy = { ...m, x: q.x - przec.dx, y: q.y - przec.dy };
          return e.shiftKey ? nowy : dosun(nowy, r, { obracaj: false });
        }) };
      });
      return;
    }
    if (przec?.rodzaj === 'prz') {
      const l = najblizszeLico(q); if (!l) return;
      setRz((r) => r?.wodkan ? { ...r, wodkan: { ...r.wodkan, przybory: r.wodkan.przybory.map((x) => (x.id === przec.id ? { ...x, scianaId: l.s.id, t: Math.round(l.t * 1000) / 1000, strona: l.strona } : x)) } } : r);
      setDodanoWK(false);
      return;
    }
    if (przec?.rodzaj === 'urz') {
      setRz((r) => {
        if (!r?.elektryka) return r;
        const u = r.elektryka.urzadzenia.find((x) => x.id === przec.id); if (!u) return r;
        let zm: Partial<Urzadzenie>;
        if (u.rodzaj === 'sw') zm = { x: q.x, y: q.y };
        else { const l = najblizszeLico(q); if (!l) return r; zm = { scianaId: l.s.id, t: Math.round(l.t * 1000) / 1000, strona: l.strona }; }
        return { ...r, elektryka: { ...r.elektryka, urzadzenia: r.elektryka.urzadzenia.map((x) => (x.id === u.id ? { ...x, ...zm } : x)) } };
      });
      return;
    }
    if (przec?.rodzaj === 'otwor') {
      setRz((r) => {
        if (!r) return r;
        const o = r.otwory.find((x) => x.id === przec.id); const s = o && r.sciany.find((x) => x.id === o.scianaId);
        if (!o || !s) return r;
        const t = poprawPolozenie(rzutNaOdcinek(q, s.a, s.b).t, o.szer, dlugoscSciany(s));
        return { ...r, otwory: r.otwory.map((x) => (x.id === o.id ? { ...x, t } : x)) };
      });
      return;
    }
    setKursor(narz === 'sciana' || narz === 'pokoj' || narz === 'wymiar' ? przyc(q, lancuch.at(-1)) : narz === 'prostokat' ? przyc(q) : q);
  }

  function onUp(e: React.PointerEvent) {
    setPrzec(null);
    if (e.button === 0 && (narz === 'sciana' || narz === 'prostokat') && lancuch.length === 1) {
      const a = lancuch[0], q = swiat(e.clientX, e.clientY);
      if (narz === 'sciana') dodajSciane(a, przyc(q, a)); else dodajProstokat(a, przyc(q));
      zakonczLancuch();
      return;
    }
    // Zaznaczanie przeciąganiem: puszczenie przycisku kończy prostokąt (Rozpoznaj od razu liczy).
    const st = zaznStart.current; zaznStart.current = null;
    if (st && Math.hypot(e.clientX - st.cx, e.clientY - st.cy) > 8 && (narz === 'rozpoznaj' || narz === 'skala')) {
      const q = swiat(e.clientX, e.clientY);
      setLancuch([st.q, q]);
      if (narz === 'rozpoznaj') rozpoznaj([st.q, q]);
    }
  }

  function onWheel(e: React.WheelEvent) {
    reczny.current = true;
    const r = plotno.current!.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    const f = Math.exp(-e.deltaY * 0.0015);
    setWidok((w) => { const zoom = Math.max(8, Math.min(400, w.zoom * f)); const k = zoom / w.zoom; return { zoom, x: mx - (mx - w.x) * k, y: my - (my - w.y) * k }; });
  }

  /* ── klawiatura ── */
  useEffect(() => {
    function key(e: KeyboardEvent) {
      const el = e.target as HTMLElement;
      const wPolu = el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA');
      if (e.key === 'Shift') setShift(true);
      if (wPolu) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? ponow() : cofnij(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); ponow(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (narz === 'sciana' && lancuch.length && /^[0-9.,]$/.test(e.key)) { setWpis((w) => w + e.key); e.preventDefault(); return; }
      if (e.key === 'Backspace' && wpis) { setWpis((w) => w.slice(0, -1)); e.preventDefault(); return; }
      if (e.key === 'Enter') {
        if (narz === 'sciana' && lancuch.length && wpis && kursor) { const l = parsePl(wpis); if (l > 0) dodajSciane(lancuch.at(-1)!, wKierunku(lancuch.at(-1)!, kursor, l)); setWpis(''); }
        else if (narz === 'pokoj' && lancuch.length >= 3) zamknijPokoj(lancuch);
        return;
      }
      if (e.key === 'Escape') { if (lancuch.length) zakonczLancuch(); else { setWybor(null); setNarz('zaznacz'); } return; }
      // Tylko Delete – Backspace po wpisaniu nazwy pokoju usuwał pokój.
      if (warstwa === 'meble') {
        if (e.key === 'Delete' && wybMb) { usunMebel(wybMb); e.preventDefault(); }
        if (e.key.toLowerCase() === 'r' && wybMb) { const m = rz?.meble?.find((x) => x.id === wybMb); if (m) zmienMebel(m.id, { obrot: ((m.obrot + 90) % 360) as Mebel['obrot'] }); }
        if (e.key.toLowerCase() === 'v') setNarzMb('zaznacz');
        if (e.key === 'Escape') { setWybMb(null); setNarzMb('zaznacz'); }
        return;
      }
      if (warstwa === 'wk') {
        const kw = (Object.keys(KLAW_WK) as NarzWK[]).find((k) => KLAW_WK[k].toLowerCase() === e.key.toLowerCase());
        if (kw && !e.ctrlKey && !e.metaKey && !e.altKey) { setNarzWK(kw); return; }
        if (e.key === 'Delete' && wybPrz) { usunPrz(wybPrz); e.preventDefault(); }
        if (e.key === 'Escape') { setWybPrz(null); setNarzWK('zaznacz'); }
        return;
      }
      if (warstwa === 'el') {
        const ke = (Object.keys(KLAW_EL) as NarzEl[]).find((k) => KLAW_EL[k]!.toLowerCase() === e.key.toLowerCase());
        if (ke && !e.ctrlKey && !e.metaKey && !e.altKey) { setNarzEl(ke); return; }
        if (e.key === 'Delete' && wybUrz) { usunUrz(wybUrz); e.preventDefault(); }
        if (e.key === 'Escape') { setWybUrz(null); setNarzEl('zaznacz'); }
        return;
      }
      if (e.key === 'Delete' && wybor) { usunWybor(); e.preventDefault(); return; }
      const n = NARZEDZIA.find(([, , k]) => k.toLowerCase() === e.key.toLowerCase());
      if (n) { setNarz(n[0]); zakonczLancuch(); }
    }
    function keyUp(e: KeyboardEvent) { if (e.key === 'Shift') setShift(false); }
    window.addEventListener('keydown', key); window.addEventListener('keyup', keyUp);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('keyup', keyUp); };
  });

  function usunWybor() {
    if (!wybor) return;
    if (wybor.rodzaj === 'sciana') zmien((r) => ({ ...r, sciany: r.sciany.filter((s) => s.id !== wybor.id), otwory: r.otwory.filter((o) => o.scianaId !== wybor.id) }));
    if (wybor.rodzaj === 'otwor') zmien((r) => ({ ...r, otwory: r.otwory.filter((o) => o.id !== wybor.id) }));
    if (wybor.rodzaj === 'pokoj') zmien((r) => ({ ...r, pokoje: r.pokoje.filter((p) => p.id !== wybor.id) }));
    setWybor(null);
  }

  /* ── warstwa Elektryka: edycja ── */
  const zmienEl = (f: (e: InstalacjaEl) => InstalacjaEl) => { zmien((r) => ({ ...r, elektryka: f(r.elektryka ?? PUSTA_EL) })); setDodanoEl(false); };
  /** Najbliższe lico ściany do punktu (do 0,8 m od osi): ściana, położenie t i strona. */
  function najblizszeLico(q: Punkt, max = 0.8): { s: Sciana; t: number; strona: 1 | -1 } | null {
    if (!rz) return null;
    let best: { s: Sciana; t: number; strona: 1 | -1; d: number } | null = null;
    for (const s of rz.sciany) {
      const r = rzutNaOdcinek(q, s.a, s.b);
      if (r.odl > max || r.t <= 0 || r.t >= 1) continue;
      const ux = s.b.x - s.a.x, uy = s.b.y - s.a.y;
      const strona: 1 | -1 = ux * (q.y - s.a.y) - uy * (q.x - s.a.x) >= 0 ? 1 : -1;
      if (!best || r.odl < best.d) best = { s, t: r.t, strona, d: r.odl };
    }
    return best;
  }
  /** Obwód dla nowego punktu: ten sam rodzaj w tym samym pokoju albo nowy. */
  function obwodDla(e: InstalacjaEl, rodzaj: RodzajUrz, pokojId: string | null, nazwaPokoju: string): { obwod: string; obwody: InstalacjaEl['obwody'] } {
    const swiatlo = rodzaj === 'sw' || rodzaj === 'wl' || rodzaj === 'wl2';
    if (!swiatlo && rodzaj !== 'ded' && rodzaj !== 'sila') {
      const ten = e.urzadzenia.find((u) => !['sw', 'wl', 'wl2', 'ded', 'sila'].includes(u.rodzaj) && pokojId && (() => { const p = polozenie(u, rz!.sciany); const pk = rz!.pokoje.find((x) => x.id === pokojId); return p && pk && punktWWielokacie(p, pk.punkty); })());
      if (ten) return { obwod: ten.obwod, obwody: e.obwody };
    }
    if (swiatlo) { const o = e.obwody.find((x) => x.przewod === '3×1,5' && /światł|Oświetl/i.test(x.nazwa)); if (o) return { obwod: o.id, obwody: e.obwody }; }
    const nr = Math.max(0, ...e.obwody.map((o) => Number(o.id.slice(1)) || 0)) + 1;
    const kolory = ['#C9A227', '#2B8A3E', '#2B59C3', '#0E7490', '#7C3AED', '#DB2777', '#C2410C', '#4D7C0F', '#9333EA', '#0F766E', '#BE123C', '#1D4ED8'];
    const o = { id: `O${nr}`, nazwa: swiatlo ? 'Oświetlenie' : rodzaj === 'sila' ? `Gniazdo 400 V – ${nazwaPokoju}` : rodzaj === 'ded' ? `Gniazdo dedykowane – ${nazwaPokoju}` : `Gniazda – ${nazwaPokoju}`, zab: swiatlo ? 'B10' : rodzaj === 'sila' ? 'B16 3F' : 'B16', przewod: (swiatlo ? '3×1,5' : rodzaj === 'sila' ? '5×2,5' : '3×2,5') as InstalacjaEl['obwody'][number]['przewod'], kolor: kolory[(nr - 1) % kolory.length] };
    return { obwod: o.id, obwody: [...e.obwody, o] };
  }
  function klikEl(q: Punkt) {
    if (!rz) return;
    if (narzEl === 'sw') {
      const pk = rz.pokoje.find((p) => punktWWielokacie(q, p.punkty));
      if (!pk) { setBlad('Punkt światła wstaw w pokoju (najpierw narysuj albo rozpoznaj pokoje).'); return; }
      setBlad('');
      const nid = nowyId();
      zmienEl((e) => { const { obwod, obwody } = obwodDla(e, 'sw', pk.id, pk.nazwa); return { ...e, obwody, urzadzenia: [...e.urzadzenia, { id: nid, rodzaj: 'sw', x: q.x, y: q.y, z: 0, obwod }] }; });
      setWybUrz(nid); return;
    }
    const l = najblizszeLico(q);
    if (!l) { setBlad('Kliknij bliżej ściany, po stronie pokoju.'); return; }
    setBlad('');
    if (narzEl === 'rg') { zmienEl((e) => ({ ...e, rg: { scianaId: l.s.id, t: l.t, strona: l.strona } })); return; }
    const rodzaj = narzEl as RodzajUrz;
    const pk = pokojPrzy(l.s, l.t, l.strona, rz.pokoje);
    const z = rodzaj === 'gn' && pk && typPomieszczenia(pk.nazwa) === 'kuchnia' ? 1.1 : WYS_DOMYSLNA[rodzaj];
    const nid = nowyId();
    zmienEl((e) => { const { obwod, obwody } = obwodDla(e, rodzaj, pk?.id ?? null, pk?.nazwa ?? 'bez pokoju'); return { ...e, obwody, urzadzenia: [...e.urzadzenia, { id: nid, rodzaj, scianaId: l.s.id, t: Math.round(l.t * 1000) / 1000, strona: l.strona, z, obwod }] }; });
    setWybUrz(nid);
  }
  function trafUrz(q: Punkt): string | null {
    if (!rz?.elektryka) return null;
    const prog = 10 / widok.zoom;
    let best: { id: string; d: number } | null = null;
    for (const u of rz.elektryka.urzadzenia) { const p = polozenie(u, rz.sciany); if (!p) continue; const d = dlugosc(p, q); if (d <= prog && (!best || d < best.d)) best = { id: u.id, d }; }
    return best?.id ?? null;
  }
  function usunUrz(id: string) { zmienEl((e) => { const urzadzenia = e.urzadzenia.filter((u) => u.id !== id); return { ...e, urzadzenia, obwody: e.obwody.filter((o) => urzadzenia.some((u) => u.obwod === o.id)) }; }); setWybUrz(null); }
  async function elDoKosztorysu() {
    if (!rz) return;
    const k = rz.kondygnacja;
    const dopisek = `, ${k}`;
    const pozycje = zestawienieEl(trasyEl, instEl, rz, czynniki);
    const stare = await db.pozycje.where('projektId').equals(PROJEKT.id).filter((p) => p.zrodloIlosci === 'kalkulator' && /– (instalacja elektryczna|kable w podłodze)/.test(p.nazwa) && p.nazwa.endsWith(dopisek)).toArray();
    const teraz = new Date().toISOString();
    await db.transaction('rw', db.pozycje, async () => {
      // Ceny wpisane wcześniej zostają przy tej samej pozycji.
      const cena = new Map(stare.map((p) => [p.nazwa, p]));
      await db.pozycje.bulkDelete(stare.map((p) => p.id!));
      await db.pozycje.bulkAdd(pozycje.map((z) => { const n = `${z.nazwa}${dopisek}`; const st = cena.get(n); return { projektId: PROJEKT.id, nazwa: n, ilosc: z.ilosc, jednostka: z.jednostka, cenaJednGrosze: st?.cenaJednGrosze ?? 0, zapas: 0, etap: 'instalacje' as const, zrodloIlosci: 'kalkulator' as const, zrodloCeny: st?.zrodloCeny ?? 'brak ceny', dataCeny: st?.dataCeny ?? '', dodano: teraz }; }));
    });
    setDodanoEl(true); poZapisie();
  }

  /* ── warstwa Woda i kanalizacja: edycja ── */
  const zmienWK = (f: (w: InstalacjaWK) => InstalacjaWK) => { zmien((r) => ({ ...r, wodkan: f(r.wodkan ?? PUSTA_WK) })); setDodanoWK(false); };
  function klikWK(q: Punkt) {
    if (!rz) return;
    if (narzWK === 'pion') {
      if (!rz.pokoje.some((p) => punktWWielokacie(q, p.punkty))) { setBlad('Pion wstaw w pomieszczeniu (najlepiej w łazience przy WC).'); return; }
      setBlad(''); zmienWK((w) => ({ ...w, pion: { x: Math.round(q.x * 100) / 100, y: Math.round(q.y * 100) / 100 } })); return;
    }
    const l = najblizszeLico(q);
    if (!l) { setBlad('Kliknij bliżej ściany.'); return; }
    if (narzWK === 'wyjscie') {
      if (l.s.typ !== 'zewn') { setBlad('Wyjście kanalizacji wstaw na ścianie zewnętrznej.'); return; }
      setBlad(''); zmienWK((w) => ({ ...w, wyjscie: { scianaId: l.s.id, t: Math.round(l.t * 1000) / 1000 } })); return;
    }
    setBlad('');
    if (narzWK === 'zrodlo') { zmienWK((w) => ({ ...w, zrodlo: { scianaId: l.s.id, t: Math.round(l.t * 1000) / 1000, strona: l.strona } })); return; }
    const rodzaj = narzWK as RodzajPrz;
    const id = nowyId();
    zmienWK((w) => {
      const n: InstalacjaWK = { ...w, przybory: [...w.przybory, { id, rodzaj, scianaId: l.s.id, t: Math.round(l.t * 1000) / 1000, strona: l.strona }] };
      // pierwszy WC bez pionu: pion obok, na parterze od razu wyjście
      if (rodzaj === 'wc' && !n.pion) { const p = punktPrz(n.przybory.at(-1)!, rz.sciany, 0.12)!; n.pion = { x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 }; if (rz.kondygnacja === 'parter' && !n.wyjscie) { const wy = najblizszeWyjscie(n.pion, rz.sciany); if (wy) n.wyjscie = wy; } }
      return n;
    });
    setWybPrz(id);
  }
  /* ── warstwa Meble: edycja ── */
  function trafMebel(q: Punkt): Mebel | null {
    const lista = rz?.meble ?? [];
    for (let i = lista.length - 1; i >= 0; i--) { const b = pudelkoMebla(lista[i]); if (q.x >= b.x0 && q.x <= b.x1 && q.y >= b.y0 && q.y <= b.y1) return lista[i]; }
    return null;
  }
  function wstawMebel(rodzaj: RodzajMebla, q: Punkt) {
    if (!rz) return;
    const m = dosun(nowyMebel(rodzaj, q, nowyId()), rz, { obracaj: true });
    zmien((r) => ({ ...r, meble: [...(r.meble ?? []), m] }));
    setWybMb(m.id); setNarzMb('zaznacz');
  }
  /** Meble kondygnacji → kosztorys (etap Wykończenie): pozycje „… – meble, <kondygnacja>” zastępowane; cena z mebla, a bez niej – zostaje ta z kosztorysu. */
  async function mebleDoKosztorysu() {
    if (!rz) return;
    const dopisek = dopisekMebli(rz.kondygnacja);
    const stare = await db.pozycje.where('projektId').equals(PROJEKT.id).filter((p) => p.zrodloIlosci === 'kalkulator' && p.nazwa.endsWith(dopisek)).toArray();
    const teraz = new Date().toISOString();
    await db.transaction('rw', db.pozycje, async () => {
      const stara = new Map(stare.map((p) => [p.nazwa, p]));
      await db.pozycje.bulkDelete(stare.map((p) => p.id!));
      await db.pozycje.bulkAdd(pozycjeMebli(rz.meble ?? [], rz.kondygnacja).map((z) => {
        const st = stara.get(z.nazwa);
        const cena = z.cenaGrosze != null ? { cenaJednGrosze: z.cenaGrosze, zrodloCeny: 'cena własna (przy meblu na rzucie)', dataCeny: z.dataCeny } : { cenaJednGrosze: st?.cenaJednGrosze ?? 0, zrodloCeny: st?.zrodloCeny ?? 'brak ceny', dataCeny: st?.dataCeny ?? '' };
        return { projektId: PROJEKT.id, nazwa: z.nazwa, ilosc: z.ilosc, jednostka: 'szt.', ...cena, zapas: 0, etap: 'wykonczenie' as const, zrodloIlosci: 'kalkulator' as const, dodano: teraz };
      }));
    });
    setDodanoMb(true); poZapisie();
  }
  function zmienMebel(id: string, z: Partial<Mebel>) { zmien((r) => ({ ...r, meble: (r.meble ?? []).map((m) => (m.id === id ? { ...m, ...z } : m)) })); }
  function usunMebel(id: string) { zmien((r) => ({ ...r, meble: (r.meble ?? []).filter((m) => m.id !== id) })); setWybMb(null); }

  function trafPrz(q: Punkt): string | null {
    if (!rz?.wodkan) return null;
    const prog = 12 / widok.zoom;
    let best: { id: string; d: number } | null = null;
    for (const p of rz.wodkan.przybory) { const c = punktPrz(p, rz.sciany, 0.25); if (!c) continue; const d = dlugosc(c, q); if (d <= prog && (!best || d < best.d)) best = { id: p.id, d }; }
    return best?.id ?? null;
  }
  function usunPrz(id: string) { zmienWK((w) => ({ ...w, przybory: w.przybory.filter((p) => p.id !== id) })); setWybPrz(null); }
  async function zaproponujWod() {
    if (!rz) return;
    const inna = await db.rzuty.get(`${PROJEKT.id}:${rz.kondygnacja === 'parter' ? 'poddasze' : 'parter'}`);
    zmienWK(() => zaproponujWK(rz, inna?.wodkan?.pion));
    setWybPrz(null);
  }
  async function wkDoKosztorysu() {
    if (!rz) return;
    const dopisek = `, ${rz.kondygnacja}`;
    const stare = await db.pozycje.where('projektId').equals(PROJEKT.id).filter((p) => p.zrodloIlosci === 'kalkulator' && p.nazwa.includes('– instalacja wod-kan') && p.nazwa.endsWith(dopisek)).toArray();
    const teraz = new Date().toISOString();
    await db.transaction('rw', db.pozycje, async () => {
      const cena = new Map(stare.map((p) => [p.nazwa, p]));
      await db.pozycje.bulkDelete(stare.map((p) => p.id!));
      await db.pozycje.bulkAdd(zestWK.map((z) => { const n = `${z.nazwa}${dopisek}`; const st = cena.get(n); return { projektId: PROJEKT.id, nazwa: n, ilosc: z.ilosc, jednostka: z.jednostka, cenaJednGrosze: st?.cenaJednGrosze ?? 0, zapas: 0, etap: 'instalacje' as const, zrodloIlosci: 'kalkulator' as const, zrodloCeny: st?.zrodloCeny ?? 'brak ceny', dataCeny: st?.dataCeny ?? '', dodano: teraz }; }));
    });
    setDodanoWK(true); poZapisie();
  }

  /* ── rozpoznawanie rzutu z podkładu ── */
  async function rozpoznaj(pkt?: [Punkt, Punkt]) {
    const p = rz?.podklad;
    const zazn = pkt ?? (lancuch.length >= 2 ? [lancuch[0], lancuch[1]] as [Punkt, Punkt] : null);
    if (!p || !zazn || rozpoznaje || !rz) return;
    const idStart = rz.id;
    const wym = rozWym.map(parsePl);
    if (wym.some((v) => !(v >= WYMIAR_MIN && v <= WYMIAR_MAX))) { setBlad(`Wymiary budynku wpisz w metrach, od ${WYMIAR_MIN} do ${WYMIAR_MAX} m (np. 9,00 i 12,00).`); return; }
    setRozpoznaje(true); setBlad(''); setRaport(null);
    try {
      await new Promise((ok) => setTimeout(ok, 30)); // pokaż kręciołek przed liczeniem
      const img = await new Promise<HTMLImageElement>((ok, err) => { const i = new Image(); i.onload = () => ok(i); i.onerror = err; i.src = p.obraz; });
      // Zaznaczenie (metry) → piksele obrazu podkładu, przycięte do obrazu.
      const [a, b] = zazn;
      const x0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - p.x) / p.mNaPx)), y0 = Math.max(0, Math.floor((Math.min(a.y, b.y) - p.y) / p.mNaPx));
      const x1 = Math.min(p.szerPx, Math.ceil((Math.max(a.x, b.x) - p.x) / p.mNaPx)), y1 = Math.min(p.wysPx, Math.ceil((Math.max(a.y, b.y) - p.y) / p.mNaPx));
      if (x1 - x0 < 40 || y1 - y0 < 40) { setBlad('Zaznaczenie jest za małe albo poza podkładem.'); return; }
      // Duże wycinki zmniejszamy (ok. 130 px na metr wystarcza na ściany 12 cm).
      const f = Math.min(1, 1600 / Math.max(x1 - x0, y1 - y0));
      const c = document.createElement('canvas'); c.width = Math.round((x1 - x0) * f); c.height = Math.round((y1 - y0) * f);
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, x0, y0, x1 - x0, y1 - y0, 0, 0, c.width, c.height);
      const px = ctx.getImageData(0, 0, c.width, c.height).data;
      const lum = jasnoscZRgba(px);
      // Poddasze: nazwy dopasowujemy do powierzchni podłogi (w nawiasach na karcie), nie do Pu.
      const karta = kartaPomieszczen(kondygnacja);
      const napisy = (p.teksty ?? []).map((n) => ({ t: n.t, x: (n.x - x0) * f, y: (n.y - y0) * f })).filter((n) => n.x >= 0 && n.y >= 0 && n.x < c.width && n.y < c.height);
      const w = rozpoznajRzut({ w: c.width, h: c.height, lum }, { wymiary: [wym[0], wym[1]], pokojeKarta: karta, napisy });
      if (aktualnyId.current !== idStart) return;
      if (!w.sciany.length) { setRaport({ sciany: 0, okna: 0, drzwi: 0, pokoje: 0, nazwane: 0, ostrzezenia: w.ostrzezenia }); return; }
      // Podkład przycinamy do zaznaczenia: dalej widać tylko ten rzut, nie całą kartę.
      const cw = document.createElement('canvas'); cw.width = x1 - x0; cw.height = y1 - y0;
      const cctx = cw.getContext('2d')!; cctx.fillStyle = '#fff'; cctx.fillRect(0, 0, cw.width, cw.height);
      cctx.drawImage(img, x0, y0, cw.width, cw.height, 0, 0, cw.width, cw.height);
      const przyciety: Podklad = {
        ...p, obraz: cw.toDataURL('image/jpeg', 0.9), szerPx: cw.width, wysPx: cw.height,
        teksty: p.teksty?.map((n) => ({ ...n, x: n.x - x0, y: n.y - y0 })).filter((n) => n.x >= 0 && n.y >= 0 && n.x < cw.width && n.y < cw.height),
      };
      // W trakcie liczenia można było przełączyć kondygnację – wtedy nie zapisuj wyniku do innego rzutu.
      if (aktualnyId.current !== idStart) return;
      zmien((r) => (r.id !== idStart ? r : { ...r, sciany: w.sciany, otwory: w.otwory, pokoje: w.pokoje, podklad: podkladPoRozpoznaniu(przyciety, { x: 0, y: 0 }, f, w) }));
      setRaport({
        sciany: w.sciany.length, okna: w.otwory.filter((o) => o.typ === 'okno').length, drzwi: w.otwory.filter((o) => o.typ === 'drzwi').length,
        pokoje: w.pokoje.length, nazwane: w.pokoje.filter((x) => !/^Pomieszczenie \d+$/.test(x.nazwa)).length, ostrzezenia: w.ostrzezenia,
      });
      zakonczLancuch();
      setNarz('zaznacz');
      setDoDopasowania('rzut');
    } catch (e) {
      setBlad(`Nie udało się rozpoznać rzutu: ${String(e)}`);
    } finally {
      setRozpoznaje(false);
    }
  }

  /* ── podkład ── */
  /** Nowy zrzut zastępuje cały rzut tej kondygnacji – jeśli coś już jest, najpierw pytamy, czy zapisać kopię. */
  function wybranoPlik(f: File | undefined) {
    if (!f || !rz) return;
    if (rz.sciany.length || rz.pokoje.length || rz.otwory.length || rz.podklad) setNowyPlik(f);
    else wczytajPodklad(f);
  }

  async function zapiszIWgraj() {
    if (!nowyPlik) return;
    setZapisujeKopie(true); setBlad('');
    try {
      const k = await utworzKopie();
      const wynik = await zapiszPlik(`budowa-kopia-${k.data.slice(0, 10)}-przed-nowym-rzutem.json`, JSON.stringify(k, null, 2), { name: 'Kopia JSON', extensions: ['json'] }, 'application/json');
      if (!wynik) return; // anulowano okno zapisu – nic nie usuwamy
      const f = nowyPlik; setNowyPlik(null);
      await wczytajPodklad(f);
    } catch (e) {
      setBlad(`Nie udało się zapisać kopii: ${String(e)}. Poprzedni rzut został bez zmian.`);
    } finally {
      setZapisujeKopie(false);
    }
  }

  async function wczytajPodklad(f: File | undefined) {
    if (!f) return;
    setWczytuje(true); setBlad('');
    try {
      let obraz: string;
      let nazwa = f.name;
      let teksty: Podklad['teksty'];
      if (f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')) {
        const pdfjs = await import('pdfjs-dist');
        const { default: worker } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
        pdfjs.GlobalWorkerOptions.workerSrc = worker;
        const pdf = await pdfjs.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise;
        const strona = await pdf.getPage(1);
        // 288 dpi (skala 4, maks. 5000 px): ściany działowe 12 cm mają wtedy ok. 7 px – potrzebne do „Rozpoznaj”.
        const v1 = strona.getViewport({ scale: 1 });
        // Limit też liczby pikseli (Safari na iPadzie: płótno do 16,7 Mpx).
        const vp = strona.getViewport({ scale: Math.min(4, 5000 / Math.max(v1.width, v1.height), Math.sqrt(16e6 / (v1.width * v1.height))) });
        const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
        await strona.render({ canvas: c, canvasContext: c.getContext('2d')!, viewport: vp }).promise;
        obraz = c.toDataURL('image/jpeg', 0.9);
        // Warstwa tekstu (nazwy pomieszczeń) z położeniem w pikselach obrazu.
        try {
          const tc = await strona.getTextContent();
          teksty = [];
          for (const it of tc.items) {
            if (!('str' in it) || !/\p{L}{2,}/u.test(it.str)) continue;
            const m = pdfjs.Util.transform(vp.transform, it.transform);
            const wys = Math.hypot(m[2], m[3]);
            for (const [i, slowo] of it.str.split(/\s+/).entries()) {
              if (!slowo) continue;
              // Proporcjonalne położenie słowa w napisie (wystarcza do sprawdzenia, w którym pokoju leży).
              const czesc = it.str.length ? (it.str.indexOf(slowo, i ? 1 : 0) + slowo.length / 2) / it.str.length : 0.5;
              teksty.push({ t: slowo, x: m[4] + it.width * vp.scale * czesc, y: m[5] - wys / 2 });
            }
            if (teksty.length > 3000) break;
          }
        } catch { teksty = undefined; }
        nazwa = `${f.name}, str. 1${pdf.numPages > 1 ? ` z ${pdf.numPages}` : ''}`;
      } else {
        obraz = await new Promise<string>((ok, err) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = err; r.readAsDataURL(f); });
      }
      const img = await new Promise<HTMLImageElement>((ok, err) => { const i = new Image(); i.onload = () => ok(i); i.onerror = err; i.src = obraz; });
      const p: Podklad = { obraz, szerPx: img.naturalWidth, wysPx: img.naturalHeight, mNaPx: 15 / img.naturalWidth, x: 0, y: 0, krycie: 0.5, widoczny: true, nazwa, ...(teksty?.length ? { teksty } : {}) };
      // Nowy zrzut = nowy rzut: poprzednie ściany, otwory i pokoje tej kondygnacji znikają (Ctrl+Z cofa).
      zmien((r) => ({ ...r, podklad: p, sciany: [], otwory: [], pokoje: [] }));
      setWybor(null); setRaport(null);
      setDoDopasowania(true);
      setNarz('rozpoznaj'); setLancuch([]);
    } catch (e) {
      setBlad(`Nie udało się wczytać pliku: ${String(e)}`);
    } finally {
      setWczytuje(false);
    }
  }

  if (!rz) return <main className="editor" />;

  aktualnyId.current = rz.id;
  const zest = zestawienie(rz);
  const instEl = rz.elektryka ?? PUSTA_EL;
  const pokazEl = warstwa === 'el' || (pokaz.el && instEl.urzadzenia.length > 0);
  const trasyEl = pokazEl ? liczTrasy(instEl, rz, czynniki) : [];
  const zestEl = warstwa === 'el' ? zestawienieEl(trasyEl, instEl, rz, czynniki) : [];
  const pok3d = widok3d && pokoj3d ? rz.pokoje.find((p) => p.id === pokoj3d) : undefined;
  const trasyEl3d = widok3d && pokaz.el && !pokazEl ? liczTrasy(instEl, rz, czynniki) : trasyEl;
  const scianaWidoku = scianaEl ? rz.sciany.find((x) => x.id === scianaEl.id) : undefined;
  const kartaK = kartaPomieszczen(rz.kondygnacja);
  const brakuje = rz.pokoje.length ? brakujaceZKarty(kartaK, rz.pokoje) : [];
  const instWK = rz.wodkan ?? PUSTA_WK;
  const kan = liczKan(instWK, rz);
  const wod = liczWode(instWK, rz, czynnikiWK);
  const zestWK = warstwa === 'wk' ? zestawienieWK(instWK, kan, wod, rz) : [];
  const wybranyPrz = wybPrz ? instWK.przybory.find((p) => p.id === wybPrz) ?? null : null;
  const wybraneUrz = wybUrz ? instEl.urzadzenia.find((u) => u.id === wybUrz) ?? null : null;
  const wybranaSciana = wybor?.rodzaj === 'sciana' ? rz.sciany.find((s) => s.id === wybor.id) : undefined;
  const wybranyOtwor = wybor?.rodzaj === 'otwor' ? rz.otwory.find((o) => o.id === wybor.id) : undefined;
  const wybranyPokoj = wybor?.rodzaj === 'pokoj' ? rz.pokoje.find((p) => p.id === wybor.id) : undefined;
  const poddasze = rz.kondygnacja === 'poddasze';
  const fz = (v: number, m = 2) => fmtPl(v, m);
  const zoomPct = Math.round((widok.zoom / 48) * 100);
  const pusto = !rz.sciany.length && !rz.pokoje.length && !rz.podklad;
  const numery = numeryPomieszczen(rz.pokoje, kondygnacja);

  /* ── podgląd rysowania ── */
  const ost = lancuch.at(-1);
  const podglad = kursor && ost && (narz === 'sciana' || narz === 'pokoj' || narz === 'prostokat' || ((narz === 'wymiar' || narz === 'skala' || narz === 'rozpoznaj') && lancuch.length === 1));
  const prostokat = (narz === 'skala' && skalaTryb === 'powierzchnia') || narz === 'rozpoznaj' || narz === 'prostokat';
  const podgladKoniec = narz === 'sciana' && wpis && kursor && ost && parsePl(wpis) > 0 ? wKierunku(ost, kursor, parsePl(wpis)) : kursor;

  return (
    <main className="editor">
      <div className="tool-rail" role="toolbar" aria-label="Narzędzia">
        <span className="rail-head eyebrow">Narzędzia</span>
        <div className="layer-sw" role="tablist" aria-label="Warstwa">
          <button type="button" role="tab" className="tool" aria-selected={warstwa === 'sciany'} aria-pressed={warstwa === 'sciany'} title="Ściany, okna, pokoje" onClick={() => { setWarstwa('sciany'); setWybUrz(null); setWybPrz(null); setWybMb(null); setScianaEl(null); }}>
            <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M2 2h12v12H2zM2 8h6V2" /></svg>Ściany
          </button>
          <button type="button" role="tab" className="tool" aria-selected={warstwa === 'el'} aria-pressed={warstwa === 'el'} title="Instalacja elektryczna" onClick={() => { setWarstwa('el'); setWybor(null); setWybPrz(null); setWybMb(null); setNarz('zaznacz'); zakonczLancuch(); }}>
            <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M9 1.5L3.5 9H8l-1 5.5L12.5 7H8z" /></svg>Elektr.
          </button>
          <button type="button" role="tab" className="tool" aria-selected={warstwa === 'wk'} aria-pressed={warstwa === 'wk'} title="Woda i kanalizacja" onClick={() => { setWarstwa('wk'); setWybor(null); setWybUrz(null); setWybMb(null); setNarz('zaznacz'); zakonczLancuch(); }}>
            <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M8 2C8 2 3.5 7.5 3.5 10a4.5 4.5 0 009 0C12.5 7.5 8 2 8 2z" /></svg>Woda
          </button>
          <button type="button" role="tab" className="tool meble" aria-selected={warstwa === 'meble'} aria-pressed={warstwa === 'meble'} title="Meble" onClick={() => { setWarstwa('meble'); setWybor(null); setWybUrz(null); setWybPrz(null); setScianaEl(null); setNarz('zaznacz'); zakonczLancuch(); }}>
            <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M2 13V5h12v8M2 9h12M4.5 5V3.5h7V5" /></svg>Meble
          </button>
        </div>
        <span className="rail-sep" aria-hidden="true" />
        {warstwa === 'meble' && <>
          <div className="mb-cats" role="group" aria-label="Kategoria mebli">
            {KATEGORIE_MEBLI.map(([n], i) => <button key={n} type="button" aria-pressed={katMb === i} onClick={() => setKatMb(i)}>{n}</button>)}
          </div>
          <button type="button" className="tool" aria-pressed={narzMb === 'zaznacz'} title="Zaznacz (V)" onClick={() => setNarzMb('zaznacz')}>
            <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d={IKONY.zaznacz} /></svg>
            <span className="tool-n">Zaznacz</span><kbd>V</kbd>
          </button>
          {KATEGORIE_MEBLI[katMb][1].map((r) => {
            const t = MEBLE[r], [sz, gl] = t.rozmiary[t.domyslny], k = 12 / Math.max(sz, gl);
            return (
              <button key={r} type="button" className="tool mb-item" aria-pressed={narzMb === r} title={`${t.nazwa} – kliknij w pokoju`} onClick={() => { setNarzMb(r); setWybMb(null); }}>
                <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="var(--meble)" strokeWidth="1.4" aria-hidden="true"><rect x={8 - (sz * k) / 2} y={8 - (gl * k) / 2} width={sz * k} height={gl * k} rx="1.5" /></svg>
                <span className="tool-n">{t.nazwa}<span className="mb-wym">{t.opis(sz, gl).replace('materac ', '')}</span></span>
              </button>
            );
          })}
        </>}
        {warstwa === 'wk' && NARZ_WK.map(([id, nazwa, ik]) => (
          <button key={id} type="button" className="tool" aria-pressed={narzWK === id} title={id in NAZWY_PRZ ? NAZWY_PRZ[id as RodzajPrz] : nazwa} onClick={() => { setNarzWK(id); setBlad(''); }}>
            <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d={ik} /></svg>
            <span className="tool-n">{nazwa}</span><kbd>{KLAW_WK[id]}</kbd>
          </button>
        ))}
        {warstwa === 'el' && NARZ_EL.map(([id, nazwa, ik]) => (
          <button key={id} type="button" className="tool" aria-pressed={narzEl === id} title={id === 'zaznacz' ? nazwa : NAZWY_URZ[id as RodzajUrz] ?? nazwa} onClick={() => { setNarzEl(id); setBlad(''); }}>
            <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d={ik} /></svg>
            <span className="tool-n">{nazwa}</span>{KLAW_EL[id] && <kbd>{KLAW_EL[id]}</kbd>}
          </button>
        ))}
        {warstwa === 'sciany' && NARZEDZIA.map(([id, nazwa, k]) => (
          <button key={id} type="button" className="tool" aria-pressed={narz === id} title={`${nazwa} (${k})`} onClick={() => { setNarz(id); zakonczLancuch(); }}>
            <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true" strokeDasharray={id === 'pokoj' ? '2 2' : undefined}><path d={IKONY[id]} /></svg>
            <span className="tool-n">{nazwa}</span><kbd>{k}</kbd>
          </button>
        ))}
      </div>

      <div className="ed-center">
        <div className="ed-top">
          <div className="row" style={{ gap: 8 }}>
            <div className="seg" role="tablist" aria-label="Kondygnacja">
              {(['parter', 'poddasze'] as const).map((k) => <button key={k} type="button" role="tab" aria-selected={kondygnacja === k} aria-pressed={kondygnacja === k} onClick={() => idz('rzut', k)}>{k === 'parter' ? 'Parter' : 'Poddasze'}</button>)}
            </div>
            <div className="seg" role="tablist" aria-label="Widok">
              <button type="button" role="tab" aria-selected={!widok3d} aria-pressed={!widok3d} onClick={() => { setWidok3d(false); setPokoj3d(null); }}><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M2 2h12v12H2zM2 8h6V2" /></svg>Rzut</button>
              <button type="button" role="tab" aria-selected={widok3d} aria-pressed={widok3d} disabled={!rz.sciany.length} onClick={() => { setWidok3d(true); setPokoj3d(null); setScianaEl(null); }}><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M8 1.5l6 3.25v6.5L8 14.5l-6-3.25v-6.5zM8 8l6-3.25M8 8v6.5M8 8L2 4.75" /></svg>3D</button>
            </div>
            <span className="ed-sep" aria-hidden="true" />
            <button type="button" className="btn small" disabled={!historia.current.length} title="Cofnij (Ctrl+Z)" onClick={cofnij}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M5 3L2 6l3 3M2 6h8a4 4 0 010 8H7" /></svg><span className="lbl">Cofnij</span>
            </button>
            <button type="button" className="btn small" disabled={!przyszlosc.current.length} title="Ponów (Ctrl+Y)" onClick={ponow}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M11 3l3 3-3 3M14 6H6a4 4 0 000 8h3" /></svg><span className="lbl">Ponów</span>
            </button>
            <button type="button" className="btn small danger" disabled={!rz.sciany.length && !rz.pokoje.length && !rz.otwory.length} title={`Usuń wszystko z rzutu: ${poddasze ? 'poddasze' : 'parter'}`} onClick={() => setPytajWyczysc(true)}>Wyczyść</button>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className={`btn small${wczytuje ? ' busy' : ''}`} disabled={wczytuje} title={rz.podklad ? `Podkład: ${rz.podklad.nazwa}` : undefined} onClick={() => plikRef.current?.click()}>{wczytuje && <span className="spinner" aria-hidden="true" />}{rz.podklad ? 'Zmień zrzut' : 'Wgraj zrzut'}</button>
            {maRzutWzorcowy(PROJEKT, kondygnacja) && <button type="button" className="btn small" title="Wstaw dokładny rzut narysowany z wymiarów karty projektu (zastępuje obecny; Cofnij przywraca)" onClick={() => { zmien((r) => rzutWzorcowy(PROJEKT, kondygnacja, r) ?? r); setRys((x) => ({ ...x, podklad: false })); setNarz('zaznacz'); zakonczLancuch(); setWybor(null); reczny.current = false; setDoDopasowania('rzut'); }}>Rzut z karty</button>}
            <input ref={plikRef} type="file" hidden accept="image/*,application/pdf" onChange={(e) => { wybranoPlik(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
        </div>

        <div className="ed-stage">
        {!pok3d && <div className="ed-float l" role="group" aria-label="Widoczne branże">
          {([['kon', 'Konstrukcja', 'var(--wall-edge)'], ['el', 'Elektryka', 'var(--amber)'], ['woda', 'Woda', 'var(--woda-zimna)'], ['kan', 'Kanalizacja', 'var(--kanal)'], ['meble', 'Meble', 'var(--meble)']] as const).map(([k, n, c]) => (
            <button key={k} type="button" className="lpill" aria-pressed={pokaz[k]} style={{ '--c': c } as React.CSSProperties} title={pokaz[k] ? `Ukryj: ${n}` : `Pokaż: ${n}`} onClick={() => setPokaz((p) => ({ ...p, [k]: !p[k] }))}><i />{n}</button>
          ))}
          {!widok3d && rz.sciany.length > 0 && <span className="lsep" aria-hidden="true" />}
          {!widok3d && rz.sciany.length > 0 && ([['dach', 'Dach'], ['osie', 'Osie'], ...(rz.podklad ? [['podklad', 'Podkład']] : [])] as ['dach' | 'osie' | 'podklad', string][]).map(([k, n]) => (
            <button key={k} type="button" className="lpill" aria-pressed={rys[k]} style={{ '--c': 'var(--text-2)' } as React.CSSProperties} title={k === 'podklad' ? (rys.podklad ? 'Ukryj zrzut z karty pod rzutem' : 'Pokaż zrzut z karty pod rzutem (do porównania)') : rys[k] ? `Ukryj: ${n.toLowerCase()}` : `Pokaż: ${n.toLowerCase()}`} onClick={() => setRys((r) => ({ ...r, [k]: !r[k] }))}><i />{n}</button>
          ))}
        </div>}
        {!widok3d && warstwa === 'sciany' && brakuje.length > 0 && (
          <div className="ed-float b" role="status"><b>Brakuje na rzucie:</b><span>{brakuje.map(([n, a]) => `${n} ${fz(a)} m²`).join(' · ')}</span><span className="muted">narysuj narzędziem <b className="acc">Pokój (P)</b></span></div>
        )}
        {!widok3d && <div className="ed-float r" role="group" aria-label="Powiększenie">
          <button type="button" aria-label="Pomniejsz" onClick={() => (reczny.current = true) && setWidok((w) => ({ ...w, zoom: Math.max(8, w.zoom / 1.25), x: rozmiar.w / 2 - (rozmiar.w / 2 - w.x) / 1.25, y: rozmiar.h / 2 - (rozmiar.h / 2 - w.y) / 1.25 }))}>−</button>
          <span className="zoom-pct">{zoomPct}%</span>
          <button type="button" aria-label="Powiększ" onClick={() => (reczny.current = true) && setWidok((w) => ({ ...w, zoom: Math.min(400, w.zoom * 1.25), x: rozmiar.w / 2 - (rozmiar.w / 2 - w.x) * 1.25, y: rozmiar.h / 2 - (rozmiar.h / 2 - w.y) * 1.25 }))}>+</button>
          <button type="button" onClick={() => { reczny.current = false; dopasuj(); }}>Dopasuj</button>
        </div>}
        {widok3d && pok3d && <Pokoj3D rz={rz} pok={pok3d} />}
        {widok3d && !pok3d && <Kondygnacja3D rz={rz} el={pokaz.el ? instEl : null} trasy={pokaz.el ? trasyEl3d : []} wk={instWK} kan={pokaz.kan ? kan : null} woda={pokaz.woda ? wod : null} kon={pokaz.kon} czynniki={czynniki} meble={pokaz.meble || warstwa === 'meble' ? rz.meble ?? [] : []} />}
        <div ref={plotno} className="ed-canvas" style={{ display: widok3d ? 'none' : undefined, cursor: przec?.rodzaj === 'przesun' ? 'grabbing' : narz === 'zaznacz' ? 'default' : 'crosshair', '--gm': `${widok.zoom}px`, '--gs': `${widok.zoom / 10}px`, '--gx': `${widok.x}px`, '--gy': `${widok.y}px` } as React.CSSProperties}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => { zaznStart.current = null; setPrzec(null); }} onPointerLeave={() => setKursor(null)} onWheel={onWheel}
          onContextMenu={(e) => e.preventDefault()}>
          <svg width={rozmiar.w} height={rozmiar.h} role="img" aria-label={`Rzut: ${kondygnacja}`}>
            {rz.podklad?.widoczny && (!rz.sciany.length || rys.podklad || narz === 'rozpoznaj' || narz === 'skala') && (
              <image href={rz.podklad.obraz} x={ek(rz.podklad).x} y={ek(rz.podklad).y} width={rz.podklad.szerPx * rz.podklad.mNaPx * widok.zoom} height={rz.podklad.wysPx * rz.podklad.mNaPx * widok.zoom} opacity={rz.podklad.krycie} preserveAspectRatio="none" />
            )}
            {(rys.dach || rys.osie) && rz.sciany.length > 0 && (() => {
              const ob = obrysBudynku(rz.sciany); if (!ob) return null;
              const linie = [
                ...(rys.dach ? linieDachu(ob, PROJEKT.konstrukcja.dach, rz.kalenica ?? PROJEKT.kalenica).map((o) => ({ ...o, d: '8 6' })) : []),
                ...(rys.osie ? osieKonstrukcyjne(rz.sciany).map((o) => ({ ...o, d: '18 5 3 5' })) : []),
              ];
              return <g style={{ pointerEvents: 'none' }}>{linie.map((o, i) => { const a = ek(o.a), b = ek(o.b); return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} style={{ stroke: 'var(--text-2)', strokeWidth: 0.75, strokeDasharray: o.d, opacity: 0.6 }} />; })}</g>;
            })()}
            {rz.pokoje.map((p) => (
              <path key={p.id} d={sciezka(p.punkty)} style={{ fill: wybranyPokoj?.id === p.id ? 'var(--accent-soft)' : 'var(--room-fill)', stroke: wybranyPokoj?.id === p.id ? 'var(--accent)' : BEZ_NAZWY.test(p.nazwa) && warstwa === 'sciany' ? 'var(--amber)' : 'none', strokeWidth: 2, strokeDasharray: '6 4' }} />
            ))}
            {(rz.schody ?? []).map((q) => {
              // Schody: stopnie, linia biegu ze strzałką; na parterze stopnie nad płaszczyzną cięcia przerywane + linia cięcia.
              const kol = 'var(--text-2)';
              const st = q.stopnie.map(([a, b], i) => { const A = ek(a), B = ek(b); const nad = q.ciecie !== undefined && i > q.ciecie; return <line key={i} x1={A.x} y1={A.y} x2={B.x} y2={B.y} style={{ stroke: kol, strokeWidth: 1, strokeDasharray: nad ? '4 4' : undefined, opacity: nad ? 0.6 : 1 }} />; });
              const bieg = q.bieg.map(ek); const n = bieg.length;
              const kier = Math.atan2(bieg[n - 1].y - bieg[n - 2].y, bieg[n - 1].x - bieg[n - 2].x), g = 9;
              const grot = `M${bieg[n - 1].x} ${bieg[n - 1].y}L${bieg[n - 1].x - g * Math.cos(kier - 0.4)} ${bieg[n - 1].y - g * Math.sin(kier - 0.4)}L${bieg[n - 1].x - g * Math.cos(kier + 0.4)} ${bieg[n - 1].y - g * Math.sin(kier + 0.4)}Z`;
              const cc = q.ciecie !== undefined ? q.stopnie[q.ciecie] : null;
              const ciecie = cc && (() => { const a = ek(cc[0]), b = ek(cc[1]); const dx = 0.18 * widok.zoom; return <line x1={b.x - dx} y1={b.y} x2={a.x + dx} y2={a.y} style={{ stroke: 'var(--text)', strokeWidth: 2 }} />; })();
              return (
                <g key={q.id} clipPath={q.widok ? `url(#sch-${q.id})` : undefined} style={{ pointerEvents: 'none', opacity: pokaz.kon || warstwa === 'sciany' ? 1 : 0.3 }}>
                  {q.widok && <clipPath id={`sch-${q.id}`}><path d={sciezka(q.widok)} /></clipPath>}
                  <path d={sciezka(q.obrys)} style={{ fill: 'var(--room-fill)', stroke: kol, strokeWidth: 1 }} />
                  {st}
                  {(q.balustrada ?? []).map(([a, b], i) => { const A = ek(a), B = ek(b); return <line key={`b${i}`} x1={A.x} y1={A.y} x2={B.x} y2={B.y} style={{ stroke: kol, strokeWidth: 2 }} />; })}
                  {ciecie}
                  <polyline points={bieg.map((p) => `${p.x},${p.y}`).join(' ')} style={{ fill: 'none', stroke: 'var(--text)', strokeWidth: 1 }} />
                  <circle cx={bieg[0].x} cy={bieg[0].y} r={3} style={{ fill: 'var(--text)' }} />
                  <path d={grot} style={{ fill: 'var(--text)' }} />
                </g>
              );
            })}
            {rz.sciany.length > 0 && (() => {
              // Ściany jak jeden rysunek: najpierw obrys wszystkich (kontur na zewnątrz), potem wypełnienia bez konturu –
              // styki ścian nie mają linii w środku. Mur (zewn. 24 cm i nośne) ciemny, działowe jaśniejsze, ocieplenie kreskowane.
              const ob = obrysBudynku(rz.sciany);
              const sr = ob ? { x: (ob.x0 + ob.x1) / 2, y: (ob.y0 + ob.y1) / 2 } : { x: 0, y: 0 };
              const sort = [...rz.sciany].sort((a, b) => KOLEJNOSC[a.typ] - KOLEJNOSC[b.typ]);
              const zewn = sort.filter((s) => s.typ === 'zewn').map((s) => ({ s, w: warstwyScianyZewn(s, sr, 0.2, rz.pokoje) }));
              const wyb = (s: Sciana) => wybranaSciana?.id === s.id;
              return (
                <g style={{ opacity: pokaz.kon || warstwa === 'sciany' ? 1 : 0.3 }}>
                  <defs>
                    <pattern id="rz-eps" patternUnits="userSpaceOnUse" width={6} height={6} patternTransform="rotate(45)">
                      <rect width={6} height={6} style={{ fill: 'var(--wall-eps-bg)' }} /><line x1={0} y1={0} x2={0} y2={6} style={{ stroke: 'var(--wall-eps-line)', strokeWidth: 1.2 }} />
                    </pattern>
                  </defs>
                  <g style={{ filter: 'var(--glow)' }}>{sort.map((s) => <path key={`k${s.id}`} d={sciezka(obrysSciany(s))} style={{ fill: 'var(--wall-edge)', stroke: 'var(--wall-edge)', strokeWidth: 2, strokeLinejoin: 'miter' }} />)}</g>
                  {sort.filter((s) => s.typ !== 'zewn').map((s) => <path key={s.id} d={sciezka(obrysSciany(s))} style={{ fill: wyb(s) ? 'var(--accent)' : `var(--wall-${s.typ})` }} />)}
                  {zewn.map(({ s, w }) => <path key={`m${s.id}`} d={sciezka(w.mur)} style={{ fill: wyb(s) ? 'var(--accent)' : 'var(--wall-zewn)' }} />)}
                  {zewn.map(({ s, w }) => <path key={`e${s.id}`} d={sciezka(w.eps)} style={{ fill: wyb(s) ? 'var(--accent-soft)' : 'url(#rz-eps)' }} />)}
                </g>
              );
            })()}
            {rz.otwory.map((o) => {
              const s = rz.sciany.find((x) => x.id === o.scianaId); if (!s) return null;
              const pts = obrysOtworu(o, s); const a = ek(pts[0]), b = ek(pts[1]), c = ek(pts[2]), d = ek(pts[3]);
              const wyb = wybranyOtwor?.id === o.id;
              const mid1 = { x: (a.x + d.x) / 2, y: (a.y + d.y) / 2 }, mid2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
              return (
                <g key={o.id}>
                  {o.typ === 'okno' ? <>
                    <path d={sciezka(pts)} style={{ fill: 'var(--bg)', stroke: wyb ? 'var(--accent)' : 'var(--wall-edge)', strokeWidth: wyb ? 2.5 : 1 }} />
                    <line x1={mid1.x} y1={mid1.y} x2={mid2.x} y2={mid2.y} style={{ stroke: wyb ? 'var(--accent)' : 'var(--wall-edge)', strokeWidth: 1 }} />
                  </> : o.szer >= 1.5 ? (() => {
                    // szerokie drzwi (tarasowe HS) – przesuwne: dwa skrzydła przy licach, bez łuku
                    const kol = wyb ? 'var(--accent)' : 'var(--wall-edge)';
                    const q = (u: number, v: number) => ({ x: a.x + (b.x - a.x) * u + (d.x - a.x) * v, y: a.y + (b.y - a.y) * u + (d.y - a.y) * v });
                    const l1a = q(0, 0.4), l1b = q(0.55, 0.4), l2a = q(0.45, 0.6), l2b = q(1, 0.6);
                    return <>
                      <path d={sciezka(pts)} style={{ fill: 'var(--bg)', stroke: kol, strokeWidth: wyb ? 2.5 : 1 }} />
                      <line x1={l1a.x} y1={l1a.y} x2={l1b.x} y2={l1b.y} style={{ stroke: kol, strokeWidth: 1.5 }} />
                      <line x1={l2a.x} y1={l2a.y} x2={l2b.x} y2={l2b.y} style={{ stroke: kol, strokeWidth: 1.5 }} />
                    </>;
                  })() : (() => {
                    const k = skrzydloDrzwi(o, s, rz.pokoje); const z = ek(k.zawias), sk = ek(k.skrzydlo), l = ek(k.luk), r = k.r * widok.zoom;
                    // kierunek łuku: od końca skrzydła do drugiego boku otworu, krótszą drogą
                    const zg = (sk.x - z.x) * (l.y - z.y) - (sk.y - z.y) * (l.x - z.x) > 0 ? 1 : 0;
                    const kol = wyb ? 'var(--accent)' : 'var(--text)';
                    return <>
                      <path d={sciezka(pts)} style={{ fill: 'var(--bg)', stroke: wyb ? 'var(--accent)' : 'none', strokeWidth: 2 }} />
                      <line x1={z.x} y1={z.y} x2={sk.x} y2={sk.y} style={{ stroke: kol, strokeWidth: 1.5 }} />
                      <path d={`M${sk.x} ${sk.y}A${r} ${r} 0 0 ${zg} ${l.x} ${l.y}`} style={{ fill: 'none', stroke: kol, strokeWidth: 1, opacity: 0.7 }} />
                    </>;
                  })()}
                  {pokaz.kon && warstwa === 'sciany' && widok.zoom >= 30 && s.typ === 'zewn' && (() => {
                    // opis otworu jak na karcie (szerokość/wysokość w cm) – tylko w ścianach zewnętrznych, od środka budynku (na zewnątrz są wymiary)
                    const l2 = dlugoscSciany(s) || 1; const ux = (s.b.x - s.a.x) / l2, uy = (s.b.y - s.a.y) / l2;
                    const st = (() => { const ob = obrysBudynku(rz.sciany); const c0 = { x: s.a.x + (s.b.x - s.a.x) * o.t, y: s.a.y + (s.b.y - s.a.y) * o.t }; if (!ob) return 1; const sx = (ob.x0 + ob.x1) / 2 - c0.x, sy = (ob.y0 + ob.y1) / 2 - c0.y; return (-uy * sx + ux * sy) > 0 ? 1 : -1; })();
                    const d = TYPY_SCIAN[s.typ].grubosc / 2 + 14 / widok.zoom;
                    const c0 = { x: s.a.x + (s.b.x - s.a.x) * o.t, y: s.a.y + (s.b.y - s.a.y) * o.t };
                    const p = ek({ x: c0.x - uy * d * st, y: c0.y + ux * d * st });
                    const pion = Math.abs(ux) < 0.5;
                    return <text x={p.x} y={p.y + 4} textAnchor="middle" transform={pion ? `rotate(-90 ${p.x} ${p.y})` : undefined} style={{ fill: 'var(--text-2)', fontSize: 11, fontFamily: 'var(--mono)', pointerEvents: 'none' }}>{Math.round(o.szer * 100)}/{Math.round(o.wys * 100)}</text>;
                  })()}
                </g>
              );
            })}
            {pokaz.kon && rz.sciany.length > 0 && (() => {
              // Wymiary jak na karcie projektu (cm): na każdym boku łańcuch (narożniki + okna/drzwi), dalej wymiar całkowity.
              const ob = obrysBudynku(rz.sciany); if (!ob) return null;
              const A = ek({ x: ob.x0, y: ob.y0 }), B = ek({ x: ob.x1, y: ob.y1 });
              const od = (rys.dach ? 0.6 * widok.zoom : 0) + 28, krok = 26;
              const st = { stroke: 'var(--wall-edge)', strokeWidth: 1, opacity: 0.75 } as const;
              const pom = { stroke: 'var(--wall-edge)', strokeWidth: 0.75, opacity: 0.35, strokeDasharray: '4 4' } as const;
              const tx = { fill: 'var(--text-2)', fontSize: 11, fontFamily: 'var(--mono)' } as const;
              const cm = (v: number) => String(Math.round(v * 100));
              const out: React.ReactNode[] = [];
              for (const l of lancuchyWymiarow(rz.sciany, rz.otwory)) {
                const poz = l.bok === 'gora' || l.bok === 'dol', zn = l.bok === 'gora' || l.bok === 'lewo' ? -1 : 1;
                const brzeg = l.bok === 'gora' ? A.y : l.bok === 'dol' ? B.y : l.bok === 'lewo' ? A.x : B.x;
                const rzedy: [number, number[]][] = l.punkty.length > 2 ? [[brzeg + zn * od, l.punkty], [brzeg + zn * (od + krok), [l.punkty[0], l.punkty.at(-1)!]]] : [[brzeg + zn * od, l.punkty]];
                const lin = (u1: number, v1: number, u2: number, v2: number, styl: React.CSSProperties, k: string) => out.push(poz ? <line key={k} x1={u1} y1={v1} x2={u2} y2={v2} style={styl} /> : <line key={k} x1={v1} y1={u1} x2={v2} y2={u2} style={styl} />);
                const dalej = rzedy.at(-1)![0];
                for (const v of l.punkty) { const u = poz ? ek({ x: v, y: 0 }).x : ek({ x: 0, y: v }).y; lin(u, brzeg + zn * 6, u, dalej + zn * 6, pom, `${l.bok}e${v}`); }
                rzedy.forEach(([pos, pts], ri) => {
                  const u = pts.map((v) => (poz ? ek({ x: v, y: 0 }).x : ek({ x: 0, y: v }).y));
                  lin(u[0], pos, u.at(-1)!, pos, st, `${l.bok}${ri}`);
                  u.forEach((q, i) => out.push(poz ? <line key={`${l.bok}${ri}t${i}`} x1={q - 5} y1={pos + 5} x2={q + 5} y2={pos - 5} style={{ ...st, strokeWidth: 1.5 }} /> : <line key={`${l.bok}${ri}t${i}`} x1={pos - 5} y1={q + 5} x2={pos + 5} y2={q - 5} style={{ ...st, strokeWidth: 1.5 }} />));
                  for (let i = 0; i + 1 < pts.length; i++) {
                    const dl = pts[i + 1] - pts[i], sr = (u[i] + u[i + 1]) / 2, txt = cm(dl);
                    if (Math.abs(u[i + 1] - u[i]) < txt.length * 7 + 4) continue; // za ciasno na napis
                    out.push(poz ? <text key={`${l.bok}${ri}x${i}`} x={sr} y={pos - 5} textAnchor="middle" style={tx}>{txt}</text>
                      : <text key={`${l.bok}${ri}x${i}`} x={pos - 5} y={sr} textAnchor="middle" transform={`rotate(-90 ${pos - 5} ${sr})`} style={tx}>{txt}</text>);
                  }
                });
              }
              return <g style={{ pointerEvents: 'none' }}>{out}</g>;
            })()}
            {wybranaSciana && (['a', 'b'] as const).map((k) => { const p = ek(wybranaSciana[k]); return <rect key={k} x={p.x - 5} y={p.y - 5} width={10} height={10} style={{ fill: 'var(--surface)', stroke: 'var(--accent)', strokeWidth: 2, cursor: 'move' }} />; })}
            {(warstwa === 'meble' || pokaz.meble) && (rz.meble ?? []).length > 0 && (() => {
              // Meble: obrys, szczegóły wg rodzaju, nazwa; zaznaczony – strefy przejść z odległościami.
              const sc = (pts: Punkt[]) => sciezka(pts);
              const lok = (m: Mebel, x0: number, y0: number, x1: number, y1: number) => sc([punktMebla(m, x0, y0), punktMebla(m, x1, y0), punktMebla(m, x1, y1), punktMebla(m, x0, y1)]);
              const el: React.ReactNode[] = [];
              for (const m of rz.meble ?? []) {
                const wyb = warstwa === 'meble' && m.id === wybMb, a = m.szer / 2, b = m.gl / 2;
                const blad = warstwa === 'meble' && kontroleMebla(m, rz).some((k) => !k.ok && !k.bok);
                const kres = { fill: 'none', stroke: 'var(--meble)', strokeWidth: 1 };
                const szczegoly: React.ReactNode[] = [];
                if (m.rodzaj === 'lozko2' || m.rodzaj === 'lozko1') {
                  const pod = m.rodzaj === 'lozko2' && m.szer >= 1.1 ? [[-a + 0.08, -0.04], [0.04, a - 0.08]] : [[-a + 0.08, a - 0.08]];
                  pod.forEach(([x0, x1], i) => szczegoly.push(<path key={`p${i}`} d={lok(m, x0, -b + 0.08, x1, -b + 0.4)} style={kres} />));
                  const l1 = ek(punktMebla(m, -a, -b + 0.52)), l2 = ek(punktMebla(m, a, -b + 0.52));
                  szczegoly.push(<line key="k" x1={l1.x} y1={l1.y} x2={l2.x} y2={l2.y} style={kres} />);
                } else if (['szafa', 'komoda', 'rtv', 'regal', 'kSzafka', 'kSzuflady', 'kZlew', 'kPlyta', 'kLodowka'].includes(m.rodzaj)) {
                  const l1 = ek(punktMebla(m, -a, b - 0.06)), l2 = ek(punktMebla(m, a, b - 0.06));
                  szczegoly.push(<line key="f" x1={l1.x} y1={l1.y} x2={l2.x} y2={l2.y} style={kres} />);
                  if (m.rodzaj === 'kSzuflady') for (const y of [-b / 3, b / 3]) { const p1 = ek(punktMebla(m, -a + 0.06, y)), p2 = ek(punktMebla(m, a - 0.06, y)); szczegoly.push(<line key={`s${y}`} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} style={{ ...kres, strokeDasharray: '3 3' }} />); }
                  if (m.rodzaj === 'kZlew') szczegoly.push(<path key="z" d={lok(m, -a + 0.08, -b + 0.1, a - 0.08, b - 0.14)} style={kres} />);
                  if (m.rodzaj === 'kPlyta') for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const c = ek(punktMebla(m, (x * a) / 2, (y * (b - 0.03)) / 2 - 0.03)); szczegoly.push(<circle key={`p${x}${y}`} cx={c.x} cy={c.y} r={0.09 * widok.zoom} style={kres} />); }
                  if (m.rodzaj === 'kLodowka') { const p1 = ek(punktMebla(m, -a, -b)), p2 = ek(punktMebla(m, a, b - 0.06)); szczegoly.push(<line key="x" x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} style={kres} />); }
                } else if (m.rodzaj === 'krzeslo') {
                  szczegoly.push(<path key="o" d={lok(m, -a, -b, a, -b + 0.08)} style={kres} />);
                } else if (m.rodzaj === 'sofa' || m.rodzaj === 'fotel') {
                  szczegoly.push(<path key="o" d={lok(m, -a, -b, a, -b + 0.2)} style={kres} />);
                  szczegoly.push(<path key="l" d={lok(m, -a, -b + 0.2, -a + 0.16, b)} style={kres} />);
                  szczegoly.push(<path key="r" d={lok(m, a - 0.16, -b + 0.2, a, b)} style={kres} />);
                } else if (m.rodzaj === 'stol') {
                  szczegoly.push(<path key="w" d={lok(m, -a + 0.06, -b + 0.06, a - 0.06, b - 0.06)} style={{ ...kres, strokeDasharray: '3 3' }} />);
                }
                if (wyb) for (const k of kontroleMebla(m, rz)) {
                  if (!k.bok || k.odl === undefined) continue;
                  const sb = bokMebla(m, k.bok), d = Math.min(k.odl, 1.5);
                  const pts = [sb.a, sb.b, { x: sb.b.x + sb.n.x * d, y: sb.b.y + sb.n.y * d }, { x: sb.a.x + sb.n.x * d, y: sb.a.y + sb.n.y * d }];
                  const c = ek({ x: (sb.a.x + sb.b.x) / 2 + sb.n.x * d / 2, y: (sb.a.y + sb.b.y) / 2 + sb.n.y * d / 2 });
                  el.push(<path key={`z${k.bok}`} d={sc(pts)} style={{ fill: k.ok ? 'color-mix(in srgb, var(--ok) 10%, transparent)' : 'color-mix(in srgb, var(--err) 18%, transparent)', stroke: 'none' }} />);
                  el.push(<text key={`t${k.bok}`} x={c.x} y={c.y + 4} textAnchor="middle" style={{ fill: k.ok ? 'var(--ok)' : 'var(--err)', fontSize: 11, fontFamily: 'var(--mono)', paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 3 }}>{Math.round(k.odl * 100)} cm</text>);
                }
                const sr = ek({ x: m.x, y: m.y }), dl = Math.min(m.szer, m.gl) * widok.zoom, t = MEBLE[m.rodzaj];
                const napis = wyb ? `${Math.round(m.szer * 100)} × ${Math.round(m.gl * 100)}` : t.nazwa;
                el.push(
                  <g key={m.id}>
                    <title>{t.nazwa} {Math.round(m.szer * 100)} × {Math.round(m.gl * 100)} cm</title>
                    <path d={sc(rogiMebla(m))} style={{ fill: wyb ? 'color-mix(in srgb, var(--meble) 28%, transparent)' : 'var(--meble-soft)', stroke: blad ? 'var(--err)' : wyb ? 'var(--meble-text)' : 'var(--meble)', strokeWidth: wyb ? 2.5 : 1.5 }} />
                    {szczegoly}
                    {Math.max(m.szer, m.gl) * widok.zoom > napis.length * 6.5 + 8 && dl > 14 && <text x={sr.x} y={sr.y + 4} textAnchor="middle" style={{ fill: wyb ? 'var(--text)' : 'var(--meble-text)', fontSize: wyb ? 12 : 11, fontWeight: wyb ? 600 : 500, fontFamily: wyb ? 'var(--mono)' : 'var(--font)', paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 3 }}>{napis}</text>}
                  </g>,
                );
              }
              return <g style={{ pointerEvents: 'none' }} className={warstwa === 'meble' ? undefined : 'przygaszone'}>{el}</g>;
            })()}
            {(() => {
              // Przeszkody dla napisów pokoi: schody i skrzydła drzwi z łukiem (napis ich nie zasłania).
              const przeszkody: Pudelko[] = [
                ...(rz.schody ?? []).map((q) => pudelkoPunktow(q.widok ?? q.obrys)),
                ...(warstwa === 'meble' || pokaz.meble ? (rz.meble ?? []).map(pudelkoMebla) : []),
                // strefy przejść zaznaczonego mebla (z napisami odległości)
                ...(warstwa === 'meble' && wybMb ? (() => { const m = rz.meble?.find((x) => x.id === wybMb); return m ? kontroleMebla(m, rz).flatMap((k) => { if (!k.bok || k.odl === undefined) return []; const sb = bokMebla(m, k.bok), d = Math.min(k.odl, 1.5); return [pudelkoPunktow([sb.a, sb.b, { x: sb.a.x + sb.n.x * d, y: sb.a.y + sb.n.y * d }, { x: sb.b.x + sb.n.x * d, y: sb.b.y + sb.n.y * d }])]; }) : []; })() : []),
                ...rz.otwory.flatMap((o) => {
                  const s = o.typ === 'drzwi' && o.szer < 1.5 ? rz.sciany.find((x) => x.id === o.scianaId) : undefined;
                  if (!s) return [];
                  const k = skrzydloDrzwi(o, s, rz.pokoje);
                  return [pudelkoPunktow([k.zawias, k.skrzydlo, k.luk, { x: k.skrzydlo.x + k.luk.x - k.zawias.x, y: k.skrzydlo.y + k.luk.y - k.zawias.y }])];
                }),
              ];
              // Opisy otworów (np. 180/230) przy ścianach zewnętrznych, od środka – to samo położenie co przy rysowaniu otworu.
              const ob = obrysBudynku(rz.sciany);
              if (ob && pokaz.kon && warstwa === 'sciany' && widok.zoom >= 30) for (const o of rz.otwory) {
                const s = rz.sciany.find((x) => x.id === o.scianaId); if (!s || s.typ !== 'zewn') continue;
                const l2 = dlugoscSciany(s) || 1, ux = (s.b.x - s.a.x) / l2, uy = (s.b.y - s.a.y) / l2;
                const c0 = { x: s.a.x + (s.b.x - s.a.x) * o.t, y: s.a.y + (s.b.y - s.a.y) * o.t };
                const st = (-uy * ((ob.x0 + ob.x1) / 2 - c0.x) + ux * ((ob.y0 + ob.y1) / 2 - c0.y)) > 0 ? 1 : -1;
                const d = TYPY_SCIAN[s.typ].grubosc / 2 + 14 / widok.zoom, p = { x: c0.x - uy * d * st, y: c0.y + ux * d * st };
                const wz = 28 / widok.zoom, wp = 9 / widok.zoom; // pół długości napisu wzdłuż ściany, pół wysokości
                przeszkody.push(Math.abs(ux) < 0.5 ? { x0: p.x - wp, x1: p.x + wp, y0: p.y - wz, y1: p.y + wz } : { x0: p.x - wz, x1: p.x + wz, y0: p.y - wp, y1: p.y + wp });
              }
              return rz.pokoje.map((p) => {
              const nr = numery.get(p.id);
              const maly = widok.zoom < 30;
              const pol = (Math.max(p.nazwa.length * 7.5, 72) / 2 + 4) / widok.zoom;
              const napis = { lewo: pol, prawo: pol, gora: ((warstwa === 'sciany' && nr && !maly) ? (poddasze ? 40 : 34) : 16) / widok.zoom, dol: (poddasze ? 34 : 18) / widok.zoom };
              const cm0 = punktEtykiety(p.punkty, { przeszkody, napis });
              przeszkody.push({ x0: cm0.x - napis.lewo, x1: cm0.x + napis.prawo, y0: cm0.y - napis.gora, y1: cm0.y + napis.dol }); // napisy kolejnych pokoi omijają ten
              const c = ek(cm0);
              const z = zest.pokoje.find((x) => x.pokoj.id === p.id)!;
              return (
                <g key={`l${p.id}`} style={{ pointerEvents: 'none', paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 4, strokeLinejoin: 'round' }}>
                  {warstwa === 'sciany' && BEZ_NAZWY.test(p.nazwa) ? <>
                    <circle cx={c.x} cy={c.y - 8} r={12} style={{ fill: 'var(--amber-soft)', stroke: 'var(--amber)' }} />
                    <text x={c.x} y={c.y - 3} textAnchor="middle" style={{ fill: 'var(--amber)', fontSize: 13, fontWeight: 600, fontFamily: 'var(--font)' }}>?</text>
                    <text x={c.x} y={c.y + 22} textAnchor="middle" style={{ fill: 'var(--amber)', fontSize: 12, fontFamily: 'var(--font)' }}>bez nazwy</text>
                    <text x={c.x} y={c.y + 38} textAnchor="middle" style={{ fill: 'var(--amber)', fontSize: 12, fontFamily: 'var(--mono)', opacity: 0.8 }}>{fz(z.pole)} m²</text>
                  </> : <>
                  {warstwa === 'sciany' && nr && !maly && <text x={c.x} y={c.y - (poddasze ? 28 : 22)} textAnchor="middle" style={{ fill: 'var(--wall-edge)', fontSize: 11, fontFamily: 'var(--mono)' }}>{nr}</text>}
                  <text x={c.x} y={warstwa !== 'sciany' ? c.y + 24 : c.y - (poddasze ? 8 : 2)} textAnchor="middle" style={{ fill: warstwa !== 'sciany' ? 'var(--text-2)' : 'var(--text)', fontSize: maly ? 11 : 13, fontWeight: 600, fontFamily: 'var(--font)' }}><title>{p.nazwa}</title>{nazwaWPokoju(p.nazwa, (Math.max(...p.punkty.map((q) => q.x)) - Math.min(...p.punkty.map((q) => q.x))) * widok.zoom - 16, maly ? 11 : 13)}</text>
                  {warstwa === 'sciany' && <text x={c.x} y={c.y + 14} textAnchor="middle" style={{ fill: 'var(--text-2)', fontSize: maly ? 10 : 12, fontFamily: 'var(--mono)' }}>{fz(z.pole)} m²</text>}
                  {poddasze && warstwa === 'sciany' && <text x={c.x} y={c.y + 30} textAnchor="middle" style={{ fill: 'var(--accent)', fontSize: maly ? 10 : 12, fontFamily: 'var(--mono)' }}>Pu {fz(z.pu)} m²</text>}
                  </>}
                </g>
              );
            });
            })()}
            {wybranaSciana && (() => {
              const a = ek(wybranaSciana.a), b = ek(wybranaSciana.b);
              return <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - TYPY_SCIAN[wybranaSciana.typ].grubosc * widok.zoom / 2 - 10} textAnchor="middle" style={{ fill: 'var(--accent)', fontSize: 12, fontFamily: 'var(--mono)', paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 4 }}>{fz(dlugoscSciany(wybranaSciana))} m</text>;
            })()}

            {pokazEl && (() => {
              const el: React.ReactNode[] = [];
              if (warstwa === 'el' && scianaWidoku && scianaEl) {
                const s = scianaWidoku; const g = TYPY_SCIAN[s.typ].grubosc / 2 * scianaEl.strona;
                const ux = (s.b.x - s.a.x) / dlugoscSciany(s), uy = (s.b.y - s.a.y) / dlugoscSciany(s);
                const a = ek({ x: s.a.x - uy * g, y: s.a.y + ux * g }), b = ek({ x: s.b.x - uy * g, y: s.b.y + ux * g });
                el.push(<line key="lico" x1={a.x} y1={a.y} x2={b.x} y2={b.y} style={{ stroke: 'var(--accent)', strokeWidth: 6, strokeLinecap: 'round', opacity: 0.85 }} />);
              }
              for (const t of trasyEl) {
                if (filtrObw && filtrObw !== t.obwod.id) continue;
                t.odcinki.forEach((o, i) => { const a = ek(o.a), b = ek(o.b); el.push(<line key={`${t.obwod.id}-${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} style={{ stroke: t.obwod.kolor, strokeWidth: filtrObw ? 3 : 2, strokeDasharray: o.dol ? '6 4' : undefined, opacity: filtrObw ? 1 : 0.85 }} />); });
              }
              for (const u of instEl.urzadzenia) {
                if (filtrObw && filtrObw !== u.obwod) continue;
                const p0 = polozenie(u, rz.sciany); if (!p0) continue;
                const p = ek(p0); const c = instEl.obwody.find((o) => o.id === u.obwod)?.kolor ?? 'var(--text)';
                const wyb = u.id === wybUrz; const sw = wyb ? 3 : 1.6;
                el.push(
                  <g key={u.id} transform={`translate(${p.x} ${p.y})`} style={{ cursor: 'pointer' }}>
                    <title>{NAZWY_URZ[u.rodzaj]}{u.opis ? ` – ${u.opis}` : ''}{u.rodzaj !== 'sw' ? ` · ${Math.round(u.z * 100)} cm` : ''} · {u.obwod}</title>
                    {wyb && <circle r={12} style={{ fill: 'var(--accent-soft)', stroke: 'var(--accent)', strokeWidth: 1 }} />}
                    {u.rodzaj === 'sw' ? <><circle r={7} style={{ fill: 'var(--surface)', stroke: c, strokeWidth: sw }} /><path d="M-5 -5L5 5M5 -5L-5 5" style={{ stroke: c, strokeWidth: 1.5 }} /></>
                      : u.rodzaj === 'wl' || u.rodzaj === 'wl2' ? <><rect x={-5} y={-5} width={10} height={10} style={{ fill: 'var(--surface)', stroke: c, strokeWidth: sw }} /><path d={u.rodzaj === 'wl2' ? 'M-2 -3V3M2 -3V3' : 'M0 -3V3'} style={{ stroke: c, strokeWidth: 1.3 }} /></>
                      : u.rodzaj === 'sila' ? <rect x={-7} y={-7} width={14} height={14} rx={2} style={{ fill: 'var(--surface)', stroke: c, strokeWidth: sw }} />
                      : <><circle r={6} style={{ fill: 'var(--surface)', stroke: c, strokeWidth: sw }} />{u.rodzaj === 'gn2' && <circle r={3} style={{ fill: 'none', stroke: c, strokeWidth: 1.2 }} />}{u.rodzaj === 'ded' && <path d="M0 -3V3" style={{ stroke: c, strokeWidth: 1.6 }} />}{u.rodzaj === 'gnl' && <path d="M-3 0H3" style={{ stroke: c, strokeWidth: 1.6 }} />}{u.rodzaj === 'tv' && <path d="M-3 -2H3M0 -2V3" style={{ stroke: c, strokeWidth: 1.3 }} />}</>}
                  </g>,
                );
              }
              if (instEl.rg) { const s = rz.sciany.find((x) => x.id === instEl.rg!.scianaId); if (s) { const l = dlugoscSciany(s); const g = (TYPY_SCIAN[s.typ].grubosc / 2 + 0.12) * instEl.rg.strona; const ux = (s.b.x - s.a.x) / l, uy = (s.b.y - s.a.y) / l; const p = ek({ x: s.a.x + (s.b.x - s.a.x) * instEl.rg.t - uy * g, y: s.a.y + (s.b.y - s.a.y) * instEl.rg.t + ux * g }); el.push(<g key="rg"><title>Rozdzielnica</title><rect x={p.x - 8} y={p.y - 8} width={16} height={16} rx={2} style={{ fill: 'var(--text)' }} /><text x={p.x + 12} y={p.y + 4} style={{ fill: 'var(--text)', fontSize: 11, fontWeight: 600, fontFamily: 'var(--font)', paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 3 }}>RG</text></g>); } }
              return <g className={warstwa === 'el' ? undefined : 'przygaszone'}>{el}</g>;
            })()}

            {(warstwa === 'wk' || ((pokaz.woda || pokaz.kan) && instWK.przybory.length > 0)) && (() => {
              const el: React.ReactNode[] = [];
              const napisy: React.ReactNode[] = []; // na wierzchu, nad rurami
              const pts = (p: Punkt[]) => p.map((q) => { const e = ek(q); return `${e.x},${e.y}`; }).join(' ');
              const z = widok.zoom;
              const napis = { fontSize: 11, fontFamily: 'var(--mono)', paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 3 } as const;
              if (warstwa === 'wk' && scianaWidoku && scianaEl) {
                const s = scianaWidoku; const g = TYPY_SCIAN[s.typ].grubosc / 2 * scianaEl.strona;
                const ux = (s.b.x - s.a.x) / dlugoscSciany(s), uy = (s.b.y - s.a.y) / dlugoscSciany(s);
                const a = ek({ x: s.a.x - uy * g, y: s.a.y + ux * g }), b = ek({ x: s.b.x - uy * g, y: s.b.y + ux * g });
                el.push(<line key="lico" x1={a.x} y1={a.y} x2={b.x} y2={b.y} style={{ stroke: 'var(--accent)', strokeWidth: 6, strokeLinecap: 'round', opacity: 0.85 }} />);
              }
              if (pokaz.kan) {
                if (kan.poziom.length) {
                  el.push(<polyline key="poz" points={pts(kan.poziom)} style={{ fill: 'none', stroke: 'var(--kanal)', strokeWidth: 5, strokeLinejoin: 'round' }} />);
                  // opis przy wyjściu z budynku, na zewnątrz (odcinek do studzienki)
                  const a = ek(kan.poziom.at(-2)!), b = ek(kan.poziom.at(-1)!); const pion = Math.abs(a.x - b.x) < Math.abs(a.y - b.y);
                  napisy.push(<text key="pozT" x={pion ? a.x + 14 : (a.x + b.x) / 2} y={pion ? (a.y + b.y) / 2 + 4 : a.y - 12} textAnchor={pion ? 'start' : 'middle'} style={{ ...napis, fill: 'var(--kanal)' }}>Ø110 · 2% · ↓{Math.round(kan.glWyjscie * 100)} cm</text>);
                }
                kan.podejscia.forEach((p) => el.push(<polyline key={`pk${p.p.id}`} points={pts(p.punkty)} style={{ fill: 'none', stroke: p.ok ? 'var(--kanal)' : 'var(--err)', strokeWidth: p.d >= 110 ? 4 : 2.5, strokeDasharray: '7 4', strokeLinejoin: 'round' }}><title>{NAZWY_PRZ[p.p.rodzaj]}: Ø{p.d}, {fmtPl(p.dl, 1)} m, spadek {fmtPl(p.spadekCm, 0)} cm</title></polyline>));
                if (kan.studzienka) { const q = ek(kan.studzienka); el.push(<g key="stud"><circle cx={q.x} cy={q.y} r={9} style={{ fill: 'var(--surface)', stroke: 'var(--kanal)', strokeWidth: 2 }} /><text x={q.x - 16} y={q.y + 4} textAnchor="end" style={{ ...napis, fontFamily: 'var(--font)', fontWeight: 600, fill: 'var(--kanal)' }}>studzienka</text><text x={q.x} y={q.y + 26} textAnchor="middle" style={{ ...napis, fontFamily: 'var(--font)', fill: 'var(--kanal)' }}>→ {czynnikiWK.odbiornik === 'oczyszczalnia' ? 'oczyszczalnia' : czynnikiWK.odbiornik === 'szambo' ? 'szambo' : 'sieć'}</text></g>); }
                if (instWK.pion) { const q = ek(instWK.pion); el.push(<g key="pion"><title>Pion Ø110 – wywiewka ponad dach</title><circle cx={q.x} cy={q.y} r={Math.max(5, 0.055 * z)} style={{ fill: 'var(--kanal)' }} /></g>); napisy.push(<text key="pionT" x={q.x + 12} y={q.y - 10} style={{ ...napis, fontFamily: 'var(--font)', fontWeight: 600, fill: 'var(--kanal)' }}>pion Ø110</text>); }
              }
              if (pokaz.woda) {
                wod.zimna.forEach((l, i) => el.push(<polyline key={`z${i}`} points={pts(l)} style={{ fill: 'none', stroke: 'var(--woda-zimna)', strokeWidth: 2.5, strokeLinejoin: 'round' }} />));
                wod.ciepla.forEach((l, i) => el.push(<polyline key={`c${i}`} points={pts(l)} style={{ fill: 'none', stroke: 'var(--woda-ciepla)', strokeWidth: 2.5, strokeLinejoin: 'round' }} />));
                wod.cyrkulacja.forEach((l, i) => el.push(<polyline key={`y${i}`} points={pts(l)} style={{ fill: 'none', stroke: 'var(--woda-ciepla)', strokeWidth: 1.5, strokeDasharray: '2 3', strokeLinejoin: 'round' }}><title>Cyrkulacja ciepłej wody, {fmtPl(dlLamanej(l), 1)} m</title></polyline>));
                const zr = rz.kondygnacja === 'parter' ? punktZrodla(instWK, rz.sciany) : null;
                if (zr) { const q = ek(zr); el.push(<g key="zr"><title>Wodomierz, zasobnik ciepłej wody i {wod.system === 'rozdzielacz' ? 'rozdzielacz' : 'trójnik główny'}</title><rect x={q.x - 13} y={q.y - 13} width={26} height={26} rx={13} style={{ fill: 'var(--surface)', stroke: 'var(--woda-ciepla)', strokeWidth: 2 }} /><text x={q.x} y={q.y + 4} textAnchor="middle" style={{ fontSize: 9, fontWeight: 600, fontFamily: 'var(--font)', fill: 'var(--woda-ciepla)' }}>{czynnikiWK.cwu === 'dwuf' ? 'KOC' : 'CWU'}</text><text x={q.x} y={q.y + 30} textAnchor="middle" style={{ ...napis, fontFamily: 'var(--font)', fontWeight: 600, fill: 'var(--text)' }}>{wod.system === 'rozdzielacz' ? 'rozdzielacz' : 'woda'}</text></g>); }
              }
              const wy = punktWyjscia(instWK, rz.sciany);
              if (wy && rz.kondygnacja === 'parter' && !kan.poziom.length) { const q = ek(wy); el.push(<circle key="wy" cx={q.x} cy={q.y} r={6} style={{ fill: 'var(--kanal)' }} />); }
              for (const p of instWK.przybory) {
                const c0 = punktPrz(p, rz.sciany, 0.25); if (!c0) continue;
                const q = ek(c0); const wyb = p.id === wybPrz; const bl = kan.podejscia.find((x) => x.p.id === p.id && !x.ok);
                el.push(
                  <g key={p.id} transform={`translate(${q.x} ${q.y})`} style={{ cursor: 'pointer' }}>
                    <title>{NAZWY_PRZ[p.rodzaj]}</title>
                    {wyb && <rect x={-15} y={-13} width={30} height={26} rx={5} style={{ fill: 'var(--accent-soft)', stroke: 'var(--accent)', strokeWidth: 1 }} />}
                    <rect x={-11} y={-9} width={22} height={18} rx={3} style={{ fill: 'var(--surface)', stroke: wyb ? 'var(--accent)' : bl ? 'var(--err)' : 'var(--text)', strokeWidth: wyb ? 2.5 : 1.5 }} />
                    <text y={4} textAnchor="middle" style={{ fontSize: 9, fontWeight: 600, fontFamily: 'var(--font)', fill: 'var(--text)' }}>{SKROT_PRZ[p.rodzaj]}</text>
                  </g>,
                );
              }
              return <g className={warstwa === 'wk' ? undefined : 'przygaszone'}>{el}{warstwa === 'wk' && napisy}</g>;
            })()}

            {/* podgląd rysowania */}
            {narz === 'pokoj' && lancuch.length > 0 && <polyline points={[...lancuch, ...(kursor ? [kursor] : [])].map((p) => `${ek(p).x},${ek(p).y}`).join(' ')} style={{ fill: 'none', stroke: 'var(--accent)', strokeWidth: 2, strokeDasharray: '6 4' }} />}
            {narz === 'prostokat' && ost && kursor && (() => {
              const n = [ost, { x: kursor.x, y: ost.y }, kursor, { x: ost.x, y: kursor.y }];
              const A = ek(ost), B = ek(kursor);
              const styl = { fill: 'var(--accent)', fontSize: 12, fontFamily: 'var(--mono)', paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 4 } as const;
              return (
                <g>
                  {n.map((p, i) => <path key={i} d={sciezka(obrysSciany({ id: '', a: p, b: n[(i + 1) % 4], typ: typSciany }))} style={{ fill: 'var(--accent)', fillOpacity: 0.35, stroke: 'var(--accent)', strokeWidth: 1 }} />)}
                  <text x={(A.x + B.x) / 2} y={Math.min(A.y, B.y) - TYPY_SCIAN[typSciany].grubosc * widok.zoom / 2 - 10} textAnchor="middle" style={styl}>{fz(Math.abs(kursor.x - ost.x))} m</text>
                  <text x={Math.max(A.x, B.x) + TYPY_SCIAN[typSciany].grubosc * widok.zoom / 2 + 10} y={(A.y + B.y) / 2 + 4} style={styl}>{fz(Math.abs(kursor.y - ost.y))} m</text>
                </g>
              );
            })()}
            {podglad && podgladKoniec && narz !== 'pokoj' && narz !== 'prostokat' && (
              prostokat
                ? <rect x={Math.min(ek(ost!).x, ek(kursor!).x)} y={Math.min(ek(ost!).y, ek(kursor!).y)} width={Math.abs(ek(kursor!).x - ek(ost!).x)} height={Math.abs(ek(kursor!).y - ek(ost!).y)} style={{ fill: 'var(--accent-soft)', fillOpacity: 0.5, stroke: 'var(--accent)', strokeWidth: 2, strokeDasharray: '6 4' }} />
                : narz === 'sciana'
                  ? <path d={sciezka(obrysSciany({ id: '', a: ost!, b: podgladKoniec, typ: typSciany }))} style={{ fill: 'var(--accent)', fillOpacity: 0.35, stroke: 'var(--accent)', strokeWidth: 1 }} />
                  : <line x1={ek(ost!).x} y1={ek(ost!).y} x2={ek(podgladKoniec).x} y2={ek(podgladKoniec).y} style={{ stroke: 'var(--accent)', strokeWidth: 2, strokeDasharray: '6 4' }} />
            )}
            {narz === 'sciana' && ost && podgladKoniec && (
              <text x={(ek(ost).x + ek(podgladKoniec).x) / 2} y={(ek(ost).y + ek(podgladKoniec).y) / 2 - 16} textAnchor="middle" style={{ fill: 'var(--accent)', fontSize: 12, fontFamily: 'var(--mono)', paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 4 }}>{fz(dlugosc(ost, podgladKoniec))} m</text>
            )}
            {(narz === 'wymiar' || narz === 'skala' || narz === 'rozpoznaj') && lancuch.length === 2 && (() => {
              const a = ek(lancuch[0]), b = ek(lancuch[1]);
              if (prostokat) return <rect x={Math.min(a.x, b.x)} y={Math.min(a.y, b.y)} width={Math.abs(b.x - a.x)} height={Math.abs(b.y - a.y)} style={{ fill: 'var(--accent-soft)', fillOpacity: 0.5, stroke: 'var(--accent)', strokeWidth: 2 }} />;
              return (<g><line x1={a.x} y1={a.y} x2={b.x} y2={b.y} style={{ stroke: 'var(--accent)', strokeWidth: 2 }} />{narz === 'wymiar' && <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 8} textAnchor="middle" style={{ fill: 'var(--accent)', fontSize: 13, fontWeight: 600, fontFamily: 'var(--mono)', paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 4 }}>{fz(dlugosc(lancuch[0], lancuch[1]))} m</text>}</g>);
            })()}
            {kursor && narz !== 'zaznacz' && <circle cx={ek(kursor).x} cy={ek(kursor).y} r={4} style={{ fill: 'var(--accent)' }} />}
          </svg>

          {pytajWyczysc && (
            <div className="ed-empty">
              <div role="alertdialog" aria-label={`Wyczyścić ${poddasze ? 'poddasze' : 'parter'}?`}>
                <h2>Wyczyścić {poddasze ? 'poddasze' : 'parter'}?</h2>
                <p className="lead">Usunę wszystkie ściany ({rz.sciany.length}), okna i drzwi ({rz.otwory.length}) oraz pomieszczenia ({rz.pokoje.length}). Podkład zostaje. Możesz to cofnąć przyciskiem „Cofnij”.</p>
                <div className="row">
                  <button type="button" className="btn primary danger-fill" onClick={wyczysc}>Wyczyść</button>
                  <button type="button" className="btn" onClick={() => setPytajWyczysc(false)}>Anuluj</button>
                </div>
              </div>
            </div>
          )}

          {nowyPlik && (
            <div className="ed-empty">
              <div role="alertdialog" aria-label="Zapisać poprzedni rzut?">
                <h2>Wgrać nowy zrzut?</h2>
                <p className="lead">Obecny rzut {poddasze ? 'poddasza' : 'parteru'} ({rz.sciany.length} ścian, {rz.pokoje.length} pomieszczeń) zostanie usunięty i zastąpiony plikiem <strong>{nowyPlik.name}</strong>. Zapisać go wcześniej jako kopię?</p>
                <div className="row">
                  <button type="button" className={`btn primary${zapisujeKopie ? ' busy' : ''}`} disabled={zapisujeKopie} onClick={zapiszIWgraj}>{zapisujeKopie && <span className="spinner" aria-hidden="true" />}Zapisz i wgraj</button>
                  <button type="button" className="btn" disabled={zapisujeKopie} onClick={() => { const f = nowyPlik; setNowyPlik(null); wczytajPodklad(f); }}>Wgraj bez zapisu</button>
                  <button type="button" className="btn ghost" disabled={zapisujeKopie} onClick={() => setNowyPlik(null)}>Anuluj</button>
                </div>
                <span className="muted" style={{ fontSize: 12, lineHeight: '18px' }}>Kopię przywrócisz w Ustawieniach → Przywróć z kopii.</span>
              </div>
            </div>
          )}

          {pusto && !nowyPlik && narz === 'zaznacz' && !lancuch.length && (
            <div className="ed-empty">
              <div>
                <h2>Wgraj zrzut</h2>
                <p className="lead">Wczytaj rzut z projektu: obrazek ze strony Archonu (prawy klik → „Zapisz obraz jako”) albo PDF. Potem kliknij „Rozpoznaj” – program sam narysuje ściany – albo ustaw skalę i obrysuj ręcznie.</p>
                <div className="row"><button type="button" className="btn primary" onClick={() => plikRef.current?.click()}>Wgraj zrzut</button><button type="button" className="btn ghost" onClick={() => setNarz('sciana')}>Rysuj bez podkładu</button></div>
                {poddasze && <button type="button" className="btn link" onClick={async () => {
                  const parter = await db.rzuty.get(`${PROJEKT.id}:parter`);
                  const zewn = (parter?.sciany ?? []).filter((x) => x.typ === 'zewn').map((x) => ({ ...x, id: nowyId() }));
                  if (zewn.length) { zmien((r) => ({ ...r, sciany: [...r.sciany, ...zewn] })); setDoDopasowania(true); }
                  else setBlad('Na parterze nie ma jeszcze ścian zewnętrznych.');
                }}>Skopiuj ściany zewnętrzne z parteru</button>}
              </div>
            </div>
          )}
        </div>

        </div>

        {warstwa === 'wk' && scianaWidoku && scianaEl && <WidokSciany rz={rz} inst={instEl} wk={instWK} sciana={scianaWidoku} strona={scianaEl.strona} czynniki={czynniki} zamknij={() => setScianaEl(null)} />}
        {warstwa === 'el' && scianaWidoku && scianaEl && <WidokSciany rz={rz} inst={instEl} sciana={scianaWidoku} strona={scianaEl.strona} czynniki={czynniki} zamknij={() => setScianaEl(null)} />}

        <div className="ed-status">
          {widok3d && pok3d ? <span><strong>3D pokoju:</strong> przeciągnij – obrót, kółko – przybliżenie; „Z góry” i „Z wejścia” na dole.</span> : widok3d ? <span><strong>3D:</strong> widok całej kondygnacji – przyciski nad nim włączają i wyłączają branże.</span> : warstwa === 'meble' ? <span><strong>{narzMb === 'zaznacz' ? 'Meble' : MEBLE[narzMb].nazwa}:</strong> {narzMb === 'zaznacz' ? 'kliknij mebel, żeby go zaznaczyć i przeciągnąć; R obraca, Delete usuwa.' : 'kliknij w pokoju – przy ścianie mebel sam obróci się do niej tyłem.'}</span> : warstwa === 'wk' ? <span><strong>{NARZ_WK.find((n) => n[0] === narzWK)![1]}:</strong> {PODP_WK[narzWK]}</span> : warstwa === 'el' ? <span><strong>{NARZ_EL.find((n) => n[0] === narzEl)![1]}:</strong> {PODP_EL[narzEl]}</span> : <span>
            <strong>{NARZEDZIA.find((n) => n[0] === narz)![1]}:</strong> {(narz === 'skala' || narz === 'rozpoznaj') && !rz.podklad ? 'najpierw wczytaj podkład.' : narz === 'skala' && skalaTryb === 'powierzchnia' ? 'obrysuj prostokątem pokój z podkładu (dwa narożniki), potem wpisz jego powierzchnię z tabeli.' : PODPOWIEDZI[narz]}
            {wpis && <> · długość: <span className="typed">{wpis} m</span></>}
          </span>}
          <span className="mono">{shift ? 'bez przyciągania' : '0/90° · siatka 10 cm · Shift: swobodnie'}{kursor && narz !== 'zaznacz' ? ` · ${fz(kursor.x)}; ${fz(kursor.y)}` : ''}</span>
        </div>
      </div>

      <aside className="inspector" aria-label="Właściwości">
        {blad && <p className="field-error" style={{ fontSize: 14 }}>{blad}</p>}
        {pok3d ? <PanelPokoju3D rz={rz} pok={pok3d} wroc={() => { setWidok3d(false); setPokoj3d(null); }} /> : <>
        <KosztorysNaZywo etap={warstwa === 'sciany' ? 'stan-surowy' : warstwa === 'meble' ? 'wykonczenie' : 'instalacje'} />
        {warstwa === 'meble' ? (
          <PanelMebli rz={rz} wybrany={(rz.meble ?? []).find((m) => m.id === wybMb) ?? null} zmien={zmienMebel} usun={usunMebel} pokaz3d={() => { setWidok3d(true); setPokoj3d(null); setScianaEl(null); }} pokaz3dPokoju={(p) => { setPokoj3d(p.id); setWidok3d(true); setScianaEl(null); }} doKosztorysu={mebleDoKosztorysu} dodano={dodanoMb} />
        ) : warstwa === 'wk' ? (
          <PanelWodKan rz={rz} inst={instWK} kan={kan} woda={wod} czynniki={czynnikiWK} setCzynniki={setCzynnikiWK}
            uzasadnienie={uzasadnienieWK(instWK, kan, wod, czynnikiWK, rz)} kontrole={kontroleWK(kan, instWK, rz)} zestawienie={zestWK}
            wybrane={wybranyPrz} zmienPrz={(id, z) => zmienWK((w) => ({ ...w, przybory: w.przybory.map((p) => (p.id === id ? { ...p, ...z } : p)) }))} usunPrz={usunPrz}
            zaproponuj={zaproponujWod} doKosztorysu={wkDoKosztorysu} dodano={dodanoWK} />
        ) : warstwa === 'el' ? (
          <PanelElektryki rz={rz} inst={instEl} trasy={trasyEl} zestawienie={zestEl} czynniki={czynniki} setCzynniki={setCzynniki}
            wybrane={wybraneUrz} zmienUrz={(id, z) => zmienEl((e) => ({ ...e, urzadzenia: e.urzadzenia.map((u) => (u.id === id ? { ...u, ...z } : u)), obwody: e.obwody }))} usunUrz={usunUrz}
            filtr={filtrObw} setFiltr={setFiltrObw} dodano={dodanoEl} doKosztorysu={elDoKosztorysu}
            zaproponuj={() => { zmienEl(() => proponujEl(rz)); setWybUrz(null); setFiltrObw(null); }} />
        ) : <>

        {narz === 'skala' && rz.podklad && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <span className="eyebrow accent">Skala podkładu</span>
            <div className="seg" role="group" aria-label="Sposób">
              <button type="button" aria-pressed={skalaTryb === 'powierzchnia'} onClick={() => { setSkalaTryb('powierzchnia'); setLancuch([]); }}>Z pokoju</button>
              <button type="button" aria-pressed={skalaTryb === 'dlugosc'} onClick={() => { setSkalaTryb('dlugosc'); setLancuch([]); }}>Z wymiaru</button>
            </div>
            <p className="muted" style={{ fontSize: 13, lineHeight: '20px' }}>{skalaTryb === 'powierzchnia' ? 'Obrysuj prostokątem prostokątny pokój na podkładzie (np. kuchnię) i wpisz jego powierzchnię z tabeli w projekcie.' : 'Kliknij dwa końce wymiaru opisanego na podkładzie i wpisz jego długość.'}</p>
            <label className="field">
              <span className="field-label">{skalaTryb === 'powierzchnia' ? 'Powierzchnia z tabeli' : 'Rzeczywista długość'}</span>
              <span className="input"><input value={skalaWartosc} onChange={(e) => setSkalaWartosc(e.target.value)} inputMode="decimal" disabled={lancuch.length < 2} placeholder={lancuch.length < 2 ? 'najpierw zaznacz' : ''} onKeyDown={(e) => e.key === 'Enter' && zastosujSkale()} /><span className="unit">{skalaTryb === 'powierzchnia' ? 'm²' : 'm'}</span></span>
            </label>
            <div className="row"><button type="button" className="btn" disabled={lancuch.length < 2 || !(parsePl(skalaWartosc) > 0)} onClick={zastosujSkale}>Ustaw skalę</button></div>
          </section>
        )}

        {narz === 'rozpoznaj' && rz.podklad && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <span className="eyebrow accent">Rozpoznaj rzut</span>
            <p className="muted" style={{ fontSize: 13, lineHeight: '20px' }}>Przeciągnij myszą prostokąt wokół całego rzutu {poddasze ? 'poddasza' : 'parteru'}, z zapasem. Po puszczeniu przycisku program sam znajdzie ściany, okna, drzwi i pomieszczenia, a nazwy dobierze po powierzchni z karty projektu (otwartą strefę nazwie sumą pomieszczeń, np. „Salon + jadalnia + kuchnia”).</p>
            {edytujWym ? (
              <>
                <div className="fields">
                  {(['Szerokość budynku', 'Długość budynku'] as const).map((l, i) => (
                    <label key={l} className="field"><span className="field-label">{l}</span><span className="input"><input value={rozWym[i]} inputMode="decimal" onChange={(e) => setRozWym((v) => (i ? [v[0], e.target.value] : [e.target.value, v[1]]))} /><span className="unit">m</span></span></label>
                  ))}
                </div>
                <span className="muted" style={{ fontSize: 12, lineHeight: '18px' }}>Wymiary zewnętrzne budynku (z ociepleniem) – z nich program liczy skalę rysunku.</span>
              </>
            ) : (
              <div className="row" style={{ justifyContent: 'space-between', gap: 12 }}>
                <span style={{ fontSize: 13, lineHeight: '20px' }}>Skala z karty projektu: <span className="mono" style={{ whiteSpace: 'nowrap' }}>{rozWym[0]} × {rozWym[1]} m</span></span>
                <button type="button" className="btn small" onClick={() => setEdytujWym(true)}>Zmień</button>
              </div>
            )}
            {(rz.sciany.length > 0 || rz.pokoje.length > 0) && <span className="muted" style={{ fontSize: 12, lineHeight: '18px' }}>Obecne ściany i pokoje zostaną zastąpione – Ctrl+Z cofa.</span>}
            <button type="button" className={`btn primary big${rozpoznaje ? ' busy' : ''}`} disabled={rozpoznaje || lancuch.length < 2 || !(parsePl(rozWym[0]) > 0 && parsePl(rozWym[1]) > 0)} onClick={() => rozpoznaj()}>{rozpoznaje && <span className="spinner" aria-hidden="true" />}{lancuch.length < 2 ? 'Najpierw zaznacz rzut' : 'Rozpoznaj ponownie'}</button>
          </section>
        )}

        {raport && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <span className="eyebrow accent">Wynik rozpoznania</span>
            <dl className="result-list">
              <dt>Ściany</dt><dd>{raport.sciany}</dd>
              <dt>Okna · drzwi</dt><dd>{raport.okna} · {raport.drzwi}</dd>
              <dt>Pomieszczenia</dt><dd>{raport.pokoje}</dd>
              <dt>Z nazwą</dt><dd>{raport.nazwane} z {raport.pokoje}</dd>
            </dl>
            {raport.ostrzezenia.map((o) => <p key={o} className="field-error" style={{ fontSize: 13, lineHeight: '20px' }}>{o}</p>)}
            {raport.sciany > 0 && <span className="muted" style={{ fontSize: 12, lineHeight: '18px' }}>To szkic. Porównaj z podkładem i popraw: drzwi wejściowe, przejścia bez drzwi, schody.</span>}
            <div className="row"><button type="button" className="btn small" onClick={() => setRaport(null)}>Zamknij</button></div>
          </section>
        )}

        {(narz === 'sciana' || narz === 'prostokat') && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <span className="eyebrow accent">{narz === 'sciana' ? 'Rysujesz ścianę' : 'Rysujesz prostokąt'}</span>
            <div className="wall-types" role="group" aria-label="Typ ściany">
              {(Object.keys(TYPY_SCIAN) as TypSciany[]).map((t) => (
                <button key={t} type="button" aria-pressed={typSciany === t} onClick={() => setTypSciany(t)}>
                  <span className="wt-bar"><i style={{ height: Math.round(TYPY_SCIAN[t].grubosc * 20), background: `var(--wall-${t})` }} /></span>
                  {t === 'zewn' ? 'Zewnętrzna' : t === 'nosna' ? 'Nośna' : 'Działowa'}
                  <span className="mono">{Math.round(TYPY_SCIAN[t].grubosc * 100)} cm</span>
                </button>
              ))}
            </div>
            <p className="muted" style={{ fontSize: 13, lineHeight: '20px' }}>{narz === 'sciana' ? 'Wciśnij, przeciągnij i puść. Rysuj po osi ściany – narożniki domykają się same. Prawy przycisk przesuwa widok.' : 'Przeciągnij od narożnika do narożnika – po puszczeniu powstaną 4 ściany. Wymiary w osi ścian.'}</p>
          </section>
        )}

        {wybranaSciana && (narz === 'zaznacz' || narz === 'sciana') && (() => {
          const s = wybranaSciana; const l = dlugoscSciany(s);
          const otw = rz.otwory.filter((o) => o.scianaId === s.id);
          const poleOtw = otw.reduce((a, o) => a + o.szer * o.wys, 0);
          return (
            <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span className="eyebrow accent">Zaznaczona ściana</span><h2>{s.typ === 'zewn' ? 'Ściana zewnętrzna' : s.typ === 'nosna' ? 'Ściana nośna' : 'Ściana działowa'}</h2></div>
              <label className="field"><span className="field-label">Typ</span>
                <select className="select" value={s.typ} onChange={(e) => zmien((r) => ({ ...r, sciany: r.sciany.map((x) => (x.id === s.id ? { ...x, typ: e.target.value as TypSciany } : x)) }))}>{(Object.keys(TYPY_SCIAN) as TypSciany[]).map((t) => <option key={t} value={t}>{TYPY_SCIAN[t].nazwa}</option>)}</select>
              </label>
              <div className="fields">
                <label className="field"><span className="field-label">Długość w osi</span><span className="input"><input key={`l${s.id}${l}`} defaultValue={fz(l)} inputMode="decimal" onBlur={(e) => { const v = parsePl(e.target.value); if (v > 0 && Math.abs(v - l) > 0.001) zmien((r) => ({ ...r, sciany: r.sciany.map((x) => (x.id === s.id ? { ...x, b: wKierunku(x.a, x.b, v) } : x)) })); }} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /><span className="unit">m</span></span></label>
                <div className="field"><span className="field-label">Wysokość</span><span className="readout">{fz(rz.wysokosc)}<span className="unit">m</span></span></div>
              </div>
              <dl className="result-list">
                <dt>Otwory</dt><dd>{otw.length ? `${otw.length} · ${fz(poleOtw)} m²` : 'brak'}</dd>
                <dt>Pole netto</dt><dd>{fz(Math.max(0, l * rz.wysokosc - poleOtw))} m²</dd>
              </dl>
              <div className="row"><button type="button" className="btn" onClick={usunWybor}>Usuń ścianę</button></div>
            </section>
          );
        })()}

        {wybranyOtwor && (narz === 'zaznacz' || narz === 'okno' || narz === 'drzwi') && (() => {
          const o = wybranyOtwor; const s = rz.sciany.find((x) => x.id === o.scianaId)!;
          const ustaw = (z: Partial<Otwor>) => zmien((r) => ({ ...r, otwory: r.otwory.map((x) => (x.id === o.id ? { ...x, ...z, t: poprawPolozenie(z.t ?? x.t, z.szer ?? x.szer, dlugoscSciany(s)) } : x)) }));
          const pole = (label: string, k: 'szer' | 'wys') => (
            <label className="field"><span className="field-label">{label}</span><span className="input"><input key={`${k}${o.id}${o[k]}`} defaultValue={fz(o[k] * 100, 0)} inputMode="decimal" onBlur={(e) => { const v = parsePl(e.target.value) / 100; if (v > 0 && v !== o[k]) ustaw({ [k]: v }); }} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /><span className="unit">cm</span></span></label>
          );
          return (
            <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span className="eyebrow accent">Zaznaczony otwór</span><h2>{o.typ === 'okno' ? 'Okno' : 'Drzwi'}</h2></div>
              <div className="fields">{pole('Szerokość', 'szer')}{pole('Wysokość', 'wys')}</div>
              {o.typ === 'drzwi' && <div className="row" style={{ gap: 8 }}>
                <button type="button" className="btn small" title="Drzwi otwierają się na drugą stronę ściany" onClick={() => zmien((r) => ({ ...r, otwory: r.otwory.map((x) => (x.id === o.id ? { ...x, kierunek: (stronaDrzwi(x, s, r.pokoje) === 1 ? -1 : 1) as 1 | -1 } : x)) }))}>Odwróć kierunek</button>
                <button type="button" className="btn small" title="Zawias po drugiej stronie (lewe/prawe)" onClick={() => zmien((r) => ({ ...r, otwory: r.otwory.map((x) => (x.id === o.id ? { ...x, zawias: (x.zawias === 1 ? 0 : 1) as 0 | 1 } : x)) }))}>Zmień zawias</button>
              </div>}
              <p className="muted" style={{ fontSize: 13 }}>Przeciągnij {o.typ === 'okno' ? 'okno' : 'drzwi'} wzdłuż ściany, żeby przesunąć.</p>
              <div className="row"><button type="button" className="btn" onClick={usunWybor}>Usuń</button></div>
            </section>
          );
        })()}

        {wybranyPokoj && (narz === 'zaznacz' || narz === 'pokoj') && (() => {
          const p = wybranyPokoj; const z = zest.pokoje.find((x) => x.pokoj.id === p.id)!;
          return (
            <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span className="eyebrow accent">Zaznaczony pokój</span><h2>{p.nazwa}</h2></div>
              <label className="field"><span className="field-label">Nazwa</span><span className="input"><input key={`${p.id}${p.nazwa}`} defaultValue={BEZ_NAZWY.test(p.nazwa) ? '' : p.nazwa} placeholder="wybierz z listy albo wpisz" style={{ fontFamily: 'var(--font)' }} onBlur={(e) => { const v = e.target.value.trim(); if (!v) { e.target.value = BEZ_NAZWY.test(p.nazwa) ? '' : p.nazwa; return; } if (v !== p.nazwa) zmien((r) => ({ ...r, pokoje: r.pokoje.map((x) => (x.id === p.id ? { ...x, nazwa: v } : x)) })); }} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /></span></label>
              {kartaK.length > 0 && (() => {
                const w = wierszeKarty(kartaK, rz.pokoje, p.id, z.pole);
                const zaj = w.filter((x) => x.naRzucie || x.tenPokoj).length;
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div className="row" style={{ justifyContent: 'space-between' }}><span className="eyebrow">Z karty projektu</span><span className="muted" style={{ fontSize: 12 }}>{zaj} z {w.length} na rzucie</span></div>
                    <div className="klist" role="list">
                      {w.map((x) => (
                        <button key={x.nr} type="button" role="listitem" className={`krow${x.najblizej || x.tenPokoj ? ' best' : ''}${x.naRzucie ? ' used' : ''}`} title={x.naRzucie ? 'Już jest na rzucie – możesz nadać mimo to' : 'Nadaj tę nazwę'}
                          onClick={() => zmien((r) => ({ ...r, pokoje: r.pokoje.map((q) => (q.id === p.id ? { ...q, nazwa: x.nazwa } : q)) }))}>
                          <span className="st">{x.naRzucie || x.tenPokoj ? '✓' : x.nr}</span>
                          <span className="kn"><b>{x.nazwa}</b><small>{x.tenPokoj ? 'ten pokój' : x.naRzucie ? 'już na rzucie' : x.najblizej ? 'najbliżej metrażem' : 'kliknij, żeby nadać'}</small></span>
                          <span className="km">{fz(x.pole)} m²{!x.naRzucie && x.roznica != null && <small>{x.roznica === 0 ? '=' : `${x.roznica > 0 ? '+' : '−'}${fz(Math.abs(x.roznica))}`}</small>}</span>
                        </button>
                      ))}
                    </div>
                    <span className="muted" style={{ fontSize: 12, lineHeight: '18px' }}>Numery jak w tabeli na karcie. Metraż na rzucie bywa trochę inny – liczony po osiach ścian.</span>
                  </div>
                );
              })()}
              <dl className="result-list">
                <dt>Powierzchnia podłogi</dt><dd>{fz(z.pole)} m²</dd>
                {poddasze && <><dt>Powierzchnia użytkowa</dt><dd>{fz(z.pu)} m²</dd></>}
              </dl>
              <div className="row" style={{ gap: 8 }}>
                <button type="button" className="btn" onClick={() => { setPokoj3d(p.id); setWidok3d(true); setScianaEl(null); }}>Podgląd 3D pokoju</button>
                <button type="button" className="btn" onClick={usunWybor}>Usuń pokój</button>
              </div>
            </section>
          );
        })()}

        {!(wybranyOtwor || wybranyPokoj) && narz !== 'skala' && narz !== 'sciana' && narz !== 'rozpoznaj' && !(wybor && narz === 'zaznacz') && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2>{poddasze ? 'Poddasze' : 'Parter'}</h2>
            <div className="fields">
              <UstawLiczbe label="Wysokość ścian" jedn="m" maks={10} v={rz.wysokosc} set={(v) => zmien((r) => ({ ...r, wysokosc: v }))} />
              {poddasze && <UstawLiczbe label="Ścianka kolankowa" jedn="m" maks={3} v={rz.kolankowa ?? 1} set={(v) => zmien((r) => ({ ...r, kolankowa: v }))} zero />}
              {poddasze && <UstawLiczbe label="Kąt dachu" jedn="°" maks={74} v={rz.kat ?? 40} set={(v) => zmien((r) => ({ ...r, kat: v }))} />}
            </div>
            {poddasze && (
              <div className="field"><span className="field-label">Kalenica (grzbiet dachu)</span>
                <div className="seg" role="group" aria-label="Kalenica">
                  <button type="button" aria-pressed={rz.kalenica !== 'pionowa'} onClick={() => zmien((r) => ({ ...r, kalenica: 'pozioma' }))}>Poziomo</button>
                  <button type="button" aria-pressed={rz.kalenica === 'pionowa'} onClick={() => zmien((r) => ({ ...r, kalenica: 'pionowa' }))}>Pionowo</button>
                </div>
              </div>
            )}
            {rz.podklad && (
              <div className="field"><span className="field-label">Krycie podkładu · {Math.round(rz.podklad.krycie * 100)}%</span>
                <div className="row"><input className="range" type="range" min={0.1} max={1} step={0.05} value={rz.podklad.krycie} onChange={(e) => setRz((r) => r && ({ ...r, podklad: { ...r.podklad!, krycie: Number(e.target.value) } }))} aria-label="Krycie podkładu" />
                  <button type="button" className="btn small" onClick={() => zmien((r) => ({ ...r, podklad: { ...r.podklad!, widoczny: !r.podklad!.widoczny } }))}>{rz.podklad.widoczny ? 'Ukryj' : 'Pokaż'}</button></div>
              </div>
            )}
          </section>
        )}

        {!wybor && <div className="divider" />}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2>Zestawienie · {poddasze ? 'poddasze' : 'parter'}</h2>
          <dl className="result-list">
            <dt>Pomieszczenia</dt><dd>{rz.pokoje.length} · {fz(zest.polePokoi)} m²</dd>
            {poddasze && <><dt>Powierzchnia użytkowa</dt><dd>{fz(zest.puPokoi)} m²</dd></>}
            <dt>Ściany zewnętrzne</dt><dd>{fz(zest.scianyM.zewn)} m</dd>
            {zest.scianyM.nosna > 0 && <><dt>Ściany nośne</dt><dd>{fz(zest.scianyM.nosna)} m</dd></>}
            <dt>Ściany działowe</dt><dd>{fz(zest.scianyM.dzialowa)} m</dd>
            <dt>Okna i drzwi</dt><dd>{fz(zest.otworyM2)} m²</dd>
          </dl>
          <span className="muted" style={{ fontSize: 12, lineHeight: '18px' }}>Długości ścian w osi. Do kalkulatora idą ściany zewnętrzne i otwory w nich.</span>
          <button type="button" className="btn primary big" disabled={zest.scianyM.zewn <= 0} onClick={() => {
            ustawWartosciKalkulatora('bloczki', { dlugosc: fz(zest.scianyM.zewn), wysokosc: fz(rz.wysokosc), otwory: fz(zest.otworyZewnM2), typ: 'hh24' });
            idz('kalkulatory', 'bloczki');
          }}>Policz bloczki z rzutu</button>
        </section>
        </>}
        </>}
      </aside>
    </main>
  );
}

function UstawLiczbe({ label, jedn, v, set, zero, maks }: { label: string; jedn: string; v: number; set: (v: number) => void; zero?: boolean; maks: number }) {
  const fmt = (x: number) => fmtPl(x, jedn === '°' ? 0 : 2);
  return (
    <label className="field"><span className="field-label">{label}</span><span className="input">
      <input key={v} defaultValue={fmt(v)} inputMode="decimal" onBlur={(e) => {
        const x = parsePl(e.target.value);
        // Zła albo za duża wartość – pole wraca do poprzedniej.
        if (!((zero ? x >= 0 : x > 0) && x <= maks)) { e.target.value = fmt(v); return; }
        if (x !== v) set(x);
      }} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
      <span className="unit">{jedn}</span></span></label>
  );
}
