import { fmtPl } from '../lib/num';
import { BAUKIT, DATA_BAUKIT, type Kalkulator, num, sprawdzLiczby, txt, wGore, zaokr, zBledami } from './types';

const rad = (st: number) => (st * Math.PI) / 180;

/* ───────────── Powierzchnia dachu ───────────── */

const polaDach: Kalkulator['pola'] = [
  { id: 'dlugosc', etykieta: 'Długość rzutu z okapami', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 12 },
  { id: 'szerokosc', etykieta: 'Szerokość rzutu z okapami', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 10 },
  { id: 'kat', etykieta: 'Kąt dachu', sekcja: 'wymiary', typ: 'liczba', jednostka: '°', domyslna: 40 },
  { id: 'typ', etykieta: 'Rodzaj dachu', sekcja: 'wymiary', typ: 'wybor', wyglad: 'przyciski', domyslna: 'dwu', opcje: [{ id: 'dwu', etykieta: 'Dwuspadowy' }, { id: 'cztero', etykieta: 'Czterospadowy' }] },
  { id: 'pokrycie', etykieta: 'Pokrycie', sekcja: 'material', typ: 'wybor', domyslna: 'ceramiczna', opcje: [{ id: 'ceramiczna', etykieta: 'Dachówka ceramiczna' }, { id: 'inne', etykieta: 'Inne (wpisz cenę)' }] },
];

export const dach: Kalkulator = {
  id: 'dach',
  nazwa: 'Powierzchnia dachu',
  grupa: 'Dach',
  opis: 'Pole połaci z rzutu i kąta, pokrycie z naddatkiem, membrana, kalenica, okapy i rynny.',
  wersjaWzoru: 1,
  pola: polaDach,
  licz(w) {
    const bledy = sprawdzLiczby(polaDach, w);
    const kat = num(w, 'kat');
    if (!bledy.kat && kat >= 75) bledy.kat = 'Kąt musi być mniejszy niż 75°.';
    if (Object.keys(bledy).length) return zBledami(bledy);
    const L = num(w, 'dlugosc'), W = num(w, 'szerokosc');
    const dwu = txt(w, 'typ') === 'dwu';
    if (!dwu && W > L) return zBledami({ szerokosc: 'Przy dachu czterospadowym szerokość nie może być większa niż długość.' });
    const cos = Math.cos(rad(kat));
    const pole = zaokr((L * W) / cos);
    const naddatek = dwu ? 1.05 : 1.12;
    const pokrycie = zaokr(pole * naddatek);
    const membranaM2 = zaokr(pole * 1.1);
    const rolki = wGore(membranaM2 / 75);
    const kalenica = zaokr(dwu ? L : L - W);
    const okap = zaokr(dwu ? 2 * L : 2 * (L + W));
    const polac = zaokr(W / 2 / cos);
    const wiatrownice = dwu ? zaokr(4 * polac) : 0;
    const ceramiczna = txt(w, 'pokrycie') === 'ceramiczna';
    return {
      bledy: {},
      glowny: `${fmtPl(pole)} m²`,
      glownyOpis: `połacie, dach ${dwu ? 'dwuspadowy' : 'czterospadowy'} ${fmtPl(kat, 0)}°`,
      wiersze: [
        { etykieta: 'Pokrycie z naddatkiem', wartosc: `${fmtPl(pokrycie)} m²` },
        { etykieta: 'Membrana', wartosc: `${rolki} rolki × 75 m²` },
        { etykieta: 'Kalenica', wartosc: `${fmtPl(kalenica)} m` },
        { etykieta: 'Okapy (rynny)', wartosc: `${fmtPl(okap)} m` },
        ...(dwu ? [{ etykieta: 'Wiatrownice', wartosc: `${fmtPl(wiatrownice)} m` }] : []),
      ],
      materialy: [
        { id: 'pokrycie', nazwa: ceramiczna ? 'Dachówka ceramiczna' : 'Pokrycie dachu', ilosc: pokrycie, jednostka: 'm²', cenaGrosze: ceramiczna ? 10605 : null, zrodloCeny: ceramiczna ? BAUKIT : 'brak ceny', dataCeny: ceramiczna ? DATA_BAUKIT : '', etap: 'dach' },
        { id: 'membrana', nazwa: 'Membrana dachowa, rolka 75 m²', ilosc: rolki, jednostka: 'rolka', cenaGrosze: 374 * 75, zrodloCeny: `${BAUKIT}, 3,74 zł/m²`, dataCeny: DATA_BAUKIT, etap: 'dach' },
        { id: 'rynna', nazwa: 'Rynna 125 mm', ilosc: okap, jednostka: 'm', cenaGrosze: 1466, zrodloCeny: BAUKIT, dataCeny: DATA_BAUKIT, etap: 'dach' },
      ],
      kroki: [
        `pole: ${fmtPl(L)} × ${fmtPl(W)} / cos ${fmtPl(kat, 0)}° (${fmtPl(cos, 4)}) = ${fmtPl(pole)} m²`,
        `pokrycie: ${fmtPl(pole)} × ${fmtPl(naddatek)} = ${fmtPl(pokrycie)} m²`,
        `membrana: ${fmtPl(pole)} × 1,10 = ${fmtPl(membranaM2)} m² → ${rolki} rolki`,
        dwu ? `wiatrownice: 4 × (${fmtPl(W)} / 2 / cos) = 4 × ${fmtPl(polac)} = ${fmtPl(wiatrownice)} m` : `kalenica: ${fmtPl(L)} − ${fmtPl(W)} = ${fmtPl(kalenica)} m`,
      ],
    };
  },
};

/* ───────────── Ocieplenie poddasza ───────────── */

const ROLKA_M2: Record<string, number> = { '15': 4.5, '10': 6.0 };
const WELNA_150_GROSZE_M2 = 2404;
const cenaRolki = (cm: string) => Math.round(WELNA_150_GROSZE_M2 * (Number(cm) / 15) * ROLKA_M2[cm]);

const polaPoddasze: Kalkulator['pola'] = [
  { id: 'dlugosc', etykieta: 'Długość poddasza', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 10 },
  { id: 'skos', etykieta: 'Długość skosu (jedna strona)', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 3 },
  { id: 'sufit', etykieta: 'Szerokość sufitu (jętki)', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 3, zero: true },
  { id: 'w1', etykieta: 'Warstwa 1 (między krokwiami)', sekcja: 'material', typ: 'wybor', wyglad: 'przyciski', domyslna: '15', opcje: [{ id: '15', etykieta: '15 cm' }, { id: '10', etykieta: '10 cm' }] },
  { id: 'w2', etykieta: 'Warstwa 2 (pod krokwiami)', sekcja: 'material', typ: 'wybor', wyglad: 'przyciski', domyslna: '10', opcje: [{ id: '0', etykieta: 'brak' }, { id: '10', etykieta: '10 cm' }, { id: '15', etykieta: '15 cm' }] },
  { id: 'lambda', etykieta: 'Współczynnik λ wełny', sekcja: 'zaawansowane', typ: 'wybor', wyglad: 'przyciski', domyslna: '0.035', opcje: [{ id: '0.035', etykieta: '0,035' }, { id: '0.037', etykieta: '0,037' }] },
];

export const poddasze: Kalkulator = {
  id: 'poddasze',
  nazwa: 'Ocieplenie poddasza',
  grupa: 'Dach',
  opis: 'Rolki wełny na skosy i sufit, folia paroizolacyjna i współczynnik U przegrody.',
  wersjaWzoru: 2,
  pola: polaPoddasze,
  licz(w) {
    const bledy = sprawdzLiczby(polaPoddasze, w);
    if (Object.keys(bledy).length) return zBledami(bledy);
    const L = num(w, 'dlugosc'), s = num(w, 'skos'), sufit = num(w, 'sufit');
    const w1 = txt(w, 'w1'), w2 = txt(w, 'w2'), lambda = Number(txt(w, 'lambda'));
    const pole = zaokr(L * (2 * s + sufit));
    const rolki1 = wGore((pole * 1.05) / ROLKA_M2[w1]);
    const rolki2 = w2 === '0' ? 0 : wGore((pole * 1.05) / ROLKA_M2[w2]);
    const d = (Number(w1) + Number(w2)) / 100;
    // Rsi = Rse = 0,10 (pokrycie wentylowane). Krokwie (mostki) podnoszą U – przyjmujemy +10%.
    const U = 1 / (0.1 + d / lambda + 0.1);
    const Ukr = U * 1.1;
    const folia = zaokr(pole * 1.1);
    const materialy: ReturnType<Kalkulator['licz']>['materialy'] = [
      { id: 'welna1', nazwa: `Wełna mineralna ${w1} cm, rolka ${fmtPl(ROLKA_M2[w1], 1)} m²`, ilosc: rolki1, jednostka: 'rolka', cenaGrosze: cenaRolki(w1), zrodloCeny: w1 === '15' ? `${BAUKIT}, 24,04 zł/m²` : `${BAUKIT}, cena 15 cm przeliczona na ${w1} cm`, dataCeny: DATA_BAUKIT, etap: 'wykonczenie' },
    ];
    if (rolki2) materialy.push({ id: 'welna2', nazwa: `Wełna mineralna ${w2} cm, rolka ${fmtPl(ROLKA_M2[w2], 1)} m²`, ilosc: rolki2, jednostka: 'rolka', cenaGrosze: cenaRolki(w2), zrodloCeny: w2 === '15' ? `${BAUKIT}, 24,04 zł/m²` : `${BAUKIT}, cena 15 cm przeliczona na ${w2} cm`, dataCeny: DATA_BAUKIT, etap: 'wykonczenie' });
    materialy.push({ id: 'folia', nazwa: 'Folia paroizolacyjna', ilosc: folia, jednostka: 'm²', cenaGrosze: 145, zrodloCeny: BAUKIT, dataCeny: DATA_BAUKIT, etap: 'wykonczenie' });
    return {
      bledy: {},
      glowny: `${rolki1 + rolki2} rolek`,
      glownyOpis: `wełna ${w1}${w2 !== '0' ? ` + ${w2}` : ''} cm na ${fmtPl(pole)} m²`,
      wiersze: [
        { etykieta: 'Pole ocieplenia', wartosc: `${fmtPl(pole)} m²` },
        { etykieta: `Warstwa 1 · ${w1} cm`, wartosc: `${rolki1} rolek` },
        ...(rolki2 ? [{ etykieta: `Warstwa 2 · ${w2} cm`, wartosc: `${rolki2} rolek` }] : []),
        { etykieta: 'Współczynnik U (z krokwiami)', wartosc: `${fmtPl(Ukr, 3)} W/(m²·K)` },
        { etykieta: 'Folia paroizolacyjna', wartosc: `${fmtPl(folia)} m²` },
      ],
      materialy,
      kroki: [
        `pole: ${fmtPl(L)} × (2 × ${fmtPl(s)} + ${fmtPl(sufit)}) = ${fmtPl(pole)} m²`,
        `warstwa 1: ${fmtPl(pole)} × 1,05 / ${fmtPl(ROLKA_M2[w1], 1)} m² = ${rolki1} rolek`,
        ...(rolki2 ? [`warstwa 2: ${fmtPl(pole)} × 1,05 / ${fmtPl(ROLKA_M2[w2], 1)} m² = ${rolki2} rolek`] : []),
        `U = 1 / (0,10 + ${fmtPl(d)} / ${fmtPl(lambda, 3)} + 0,10) = ${fmtPl(U, 3)}; z krokwiami ok. +10% = ${fmtPl(Ukr, 3)}`,
      ],
      ostrzezenia: Ukr > 0.15 ? [`U = ${fmtPl(Ukr, 3)} (z krokwiami) przekracza 0,15 W/(m²·K) wymagane dla dachu. Dodaj grubszą warstwę.`] : [],
    };
  },
};
