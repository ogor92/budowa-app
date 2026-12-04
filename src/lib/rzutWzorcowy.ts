import type { Kondygnacja, Otwor, Pokoj, Punkt, Rzut, Schody, Sciana, TypSciany } from '../db/schema';
import { dlugosc } from './rzut';
import { schodyU } from './schody';

/*
 * Dokładne rzuty z karty projektu (nie z rozpoznawania pikseli).
 * Dom w anyżku 7 (E), Archon: wymiary w cm z rzutów na archon.pl (parter 900 × 1200 z wcięciem 80 cm przy wejściu,
 * poddasze 900 × 1200). Ściany zewn. 44 cm (24 + 20), działowe 12 cm, nośna przy łazience parteru 24 cm.
 * Wymiary pomieszczeń w świetle konstrukcji (bez tynku) – metraże z karty są po tynku, więc wychodzą o 2–4% mniejsze.
 * Końce ścian dochodzą do lica ściany poprzecznej (ściana jest przedłużana o pół swojej grubości), żeby nic nie wystawało.
 * Położenie drzwi wewnętrznych odczytane z rysunku (± kilka cm) – do przesunięcia w programie.
 */

type S = [number, number, number, number, TypSciany]; // x1, y1, x2, y2 (oś ściany, cm), typ
type O = [number, 'okno' | 'drzwi', number, number, number]; // indeks ściany, typ, środek wzdłuż osi od a (cm), szer, wys (cm)
type P = [string, number[]]; // nazwa, [x, y, x, y, …] lico (cm)

interface Szablon { sciany: S[]; otwory: O[]; pokoje: P[]; schody?: Schody[] }


/*
 * Schody dwubiegowe zabiegowe (U): wejście z korytarza przy x = 5,21 m, bieg dolny w prawo nad spiżarnią (pas 4,98–5,98),
 * zwrot przy ścianie zewn. (8,56), bieg górny w lewo (pas 3,98–4,98) do wyjścia na poddaszu przy x = 5,82 (korytarz).
 * Odczyt z rzutu parteru Archon (strzałka biegu, linia cięcia, spiżarnia pod biegiem); 9 + 4 + 7 stopni ≈ 16 cm przy 3,05 m.
 */
const SCHODY = (ciecie?: number) => schodyU({ xStart: 5.21, xKoniec: 5.82, xSciana: 8.56, yGora0: 3.98, yDol0: 4.98, yDol1: 5.98, stopnieDol: 9, zabiegowe: 4, stopnieGora: 7, ciecie, id: 'schody' });

const PARTER: Szablon = {
  sciany: [
    /* 0 */ [22, 22, 878, 22, 'zewn'],
    /* 1 */ [878, 22, 878, 1098, 'zewn'],
    /* 2 */ [878, 1098, 414, 1098, 'zewn'],
    /* 3 */ [414, 1098, 414, 1178, 'zewn'],
    /* 4 */ [414, 1178, 22, 1178, 'zewn'],
    /* 5 */ [22, 1178, 22, 22, 'zewn'],
    /* 6 */ [878, 1098, 878, 1178, 'zewn'], // ścianka przy wejściu (wysunięcie 80 cm)
    /* 7 */ [498, 44, 498, 392, 'dzialowa'], // salon | pokój
    /* 8 */ [498, 392, 856, 392, 'dzialowa'], // pokój | korytarz, spiżarnia
    /* 9 */ [632, 398, 632, 498, 'dzialowa'], // spiżarnia (lewa) – niżej spiżarnia jest pod biegiem schodów
    /* 10 */ [595, 604, 856, 604, 'dzialowa'], // spiżarnia | łazienka
    /* 11 */ [595, 610, 595, 777, 'nosna'], // korytarz | łazienka (24)
    /* 12 */ [404, 777, 595, 777, 'nosna'], // korytarz | wiatrołap (24)
    /* 13 */ [398, 771, 398, 1076, 'dzialowa'], // kuchnia | wiatrołap
    /* 14 */ [607, 801, 856, 801, 'dzialowa'], // łazienka | kotłownia
    /* 15 */ [601, 789, 601, 1076, 'dzialowa'], // wiatrołap | kotłownia
  ],
  otwory: [
    [0, 'drzwi', 258, 300, 230], // tarasowe salon (131–429 lica)
    [0, 'drzwi', 637, 180, 230], // tarasowe pokój (569–749)
    [5, 'drzwi', 1178 - 571, 350, 230], // tarasowe boczne salonu, środek y = 571
    [5, 'okno', 1178 - 1118, 100, 140], // kuchnia, ściana lewa, środek y = 1118
    [4, 'okno', 414 - 152, 260, 140], // kuchnia, ściana dolna (okno narożne z oknem 100 z boku), środek x = 152
    [1, 'okno', 652 - 22, 80, 140], // łazienka
    [2, 'drzwi', 878 - 532, 105, 210], // wejście
    [2, 'drzwi', 878 - 746, 90, 210], // kotłownia z zewnątrz
    [8, 'drzwi', 567 - 498, 90, 200], // pokój
    [9, 'drzwi', 449 - 398, 80, 200], // spiżarnia
    [11, 'drzwi', 664 - 610, 80, 200], // łazienka
    [12, 'drzwi', 527 - 404, 80, 200], // wiatrołap
    [15, 'drzwi', 960 - 789, 80, 200], // kotłownia
  ],
  pokoje: [
    ['Wiatrołap', [404, 789, 595, 789, 595, 1076, 404, 1076]],
    ['Korytarz', [404, 610, 583, 610, 583, 765, 404, 765]],
    ['Kuchnia', [44, 765, 392, 765, 392, 1156, 44, 1156]],
    ['Salon + jadalnia', [44, 44, 492, 44, 492, 598, 404, 598, 404, 765, 44, 765]],
    ['Korytarz', [504, 398, 582, 398, 582, 498, 504, 498]],
    ['Pokój', [504, 44, 856, 44, 856, 386, 504, 386]],
    ['Spiżarnia', [638, 398, 856, 398, 856, 598, 638, 598]],
    ['Łazienka', [607, 610, 856, 610, 856, 795, 607, 795]],
    ['Kotłownia', [607, 807, 856, 807, 856, 1076, 607, 1076]],
  ],
  schody: [SCHODY(7)],
};

const PODDASZE: Szablon = {
  sciany: [
    /* 0 */ [22, 22, 878, 22, 'zewn'],
    /* 1 */ [878, 22, 878, 1178, 'zewn'],
    /* 2 */ [878, 1178, 22, 1178, 'zewn'],
    /* 3 */ [22, 1178, 22, 22, 'zewn'],
    /* 4 */ [450, 44, 450, 392, 'dzialowa'], // pokój | pokój
    /* 5 */ [44, 392, 856, 392, 'dzialowa'],
    /* 6 */ [323, 398, 323, 593, 'dzialowa'], // pralnia (prawa)
    /* 7 */ [44, 599, 427, 599, 'dzialowa'], // pralnia | garderoba
    /* 8 */ [427, 605, 427, 763, 'dzialowa'], // garderoba (prawa)
    /* 9 */ [44, 763, 427, 763, 'dzialowa'], // garderoba | pokój
    /* 10 */ [396, 769, 396, 1156, 'dzialowa'], // pokój | pokój
    /* 11 */ [402, 878, 856, 878, 'dzialowa'], // korytarz | pokój
    /* 12 */ [576, 610, 576, 872, 'dzialowa'], // łazienka (lewa)
    /* 13 */ [576, 604, 856, 604, 'dzialowa'], // schody | łazienka
  ],
  otwory: [
    [0, 'okno', 279 - 22, 180, 230],
    [0, 'okno', 621 - 22, 180, 230],
    [2, 'okno', 878 - 618, 180, 230],
    [2, 'okno', 878 - 282, 180, 230],
    [3, 'okno', 1178 - 505, 78, 118], // pralnia
    [1, 'okno', 760 - 22, 78, 118], // łazienka
    [5, 'drzwi', 383 - 44, 80, 200],
    [5, 'drzwi', 547 - 44, 80, 200],
    [6, 'drzwi', 505 - 398, 80, 200], // pralnia
    [8, 'drzwi', 700 - 605, 80, 200], // garderoba
    [10, 'drzwi', 826 - 769, 80, 200], // pokój lewy dolny
    [11, 'drzwi', 516 - 402, 80, 200], // pokój prawy dolny
    [12, 'drzwi', 755 - 610, 80, 200], // łazienka
  ],
  pokoje: [
    ['Pokój', [44, 44, 444, 44, 444, 386, 44, 386]],
    ['Pokój', [456, 44, 856, 44, 856, 386, 456, 386]],
    ['Pralnia', [44, 398, 317, 398, 317, 593, 44, 593]],
    ['Garderoba', [44, 605, 421, 605, 421, 757, 44, 757]],
    ['Pokój', [44, 769, 390, 769, 390, 1156, 44, 1156]],
    ['Pokój', [402, 884, 856, 884, 856, 1156, 402, 1156]],
    ['Łazienka', [582, 610, 856, 610, 856, 872, 582, 872]],
    ['Schody', [582, 398, 856, 398, 856, 598, 582, 598]],
    ['Korytarz', [329, 398, 582, 398, 582, 598, 570, 598, 570, 872, 402, 872, 402, 769, 433, 769, 433, 593, 329, 593]],
  ],
  // Na poddaszu widać schody tylko w otworze stropu (pokój „Schody”); od korytarza balustrada.
  schody: [{ ...SCHODY(), widok: [{ x: 5.82, y: 3.98 }, { x: 8.56, y: 3.98 }, { x: 8.56, y: 5.98 }, { x: 5.82, y: 5.98 }], balustrada: [[{ x: 5.82, y: 4.98 }, { x: 7.56, y: 4.98 }], [{ x: 5.82, y: 4.98 }, { x: 5.82, y: 5.98 }]] }],
};

const SZABLONY: Record<string, Partial<Record<Kondygnacja, Szablon>>> = { 'dom-w-anyzku-7e': { parter: PARTER, poddasze: PODDASZE } };

/** Projekt: id wbudowanego albo ten sam projekt wczytany z linku (kod produktu Archon w adresie albo nazwa). */
type ProjektRef = string | { id: string; url?: string; nazwa?: string };
export function kluczSzablonu(p: ProjektRef): string | null {
  const d = typeof p === 'string' ? { id: p } : p;
  if (SZABLONY[d.id]) return d.id;
  if (d.url?.includes('mb6d28f8ec3c93') || /any[żz]ku\s*7\s*\(?\s*e\b/i.test(d.nazwa ?? '')) return 'dom-w-anyzku-7e';
  return null;
}

export const maRzutWzorcowy = (p: ProjektRef, k: Kondygnacja) => { const kl = kluczSzablonu(p); return !!(kl && SZABLONY[kl]?.[k]); };

/** Rzut z karty projektu (ściany, otwory, pokoje w metrach). Zachowuje wysokość i dane poddasza z bieżącego rzutu. */
export function rzutWzorcowy(p: ProjektRef, k: Kondygnacja, baza: Rzut): Rzut | null {
  const kl = kluczSzablonu(p);
  const sz = kl ? SZABLONY[kl]?.[k] : undefined;
  if (!sz) return null;
  const m = (v: number) => Math.round(v) / 100;
  const sciany: Sciana[] = sz.sciany.map(([x1, y1, x2, y2, typ], i) => ({ id: `w${k[0]}${i}`, a: { x: m(x1), y: m(y1) }, b: { x: m(x2), y: m(y2) }, typ }));
  const otwory: Otwor[] = sz.otwory.map(([si, typ, s, szer, wys], i) => {
    const sc = sciany[si];
    return { id: `o${k[0]}${i}`, scianaId: sc.id, t: Math.round((s / 100 / dlugosc(sc.a, sc.b)) * 1e4) / 1e4, typ, szer: szer / 100, wys: wys / 100 };
  });
  const pokoje: Pokoj[] = sz.pokoje.map(([nazwa, xy], i) => {
    const punkty: Punkt[] = [];
    for (let j = 0; j < xy.length; j += 2) punkty.push({ x: m(xy[j]), y: m(xy[j + 1]) });
    return { id: `p${k[0]}${i}`, nazwa, punkty };
  });
  return { ...baza, sciany, otwory, pokoje, schody: sz.schody ?? [], podklad: baza.podklad ? { ...baza.podklad, widoczny: false } : undefined };
}
