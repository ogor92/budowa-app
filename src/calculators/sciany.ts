import { fmtPl } from '../lib/num';
import { liczBloczki, TYPY_BLOCZKOW, WERSJA_WZORU as WERSJA_BLOCZKI, ZAPRAWA_GROSZE_ZA_KG, ZAPRAWA_KG_NA_M2, WOREK_KG } from './bloczki';
import { BAUKIT, DATA_BAUKIT, type Kalkulator, num, sprawdzLiczby, txt, wGore, zaokr, zBledami } from './types';

/* ───────────── Bloczki i pustaki ───────────── */

const polaBloczki: Kalkulator['pola'] = [
  { id: 'dlugosc', etykieta: 'Długość ścian', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 42 },
  { id: 'wysokosc', etykieta: 'Wysokość ścian', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 2.8 },
  { id: 'otwory', etykieta: 'Okna i drzwi razem', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm²', domyslna: 18.5, zero: true },
  { id: 'typ', etykieta: 'Rodzaj bloczka', sekcja: 'material', typ: 'wybor', domyslna: 'hh24', opcje: TYPY_BLOCZKOW.map((t) => ({ id: t.id, etykieta: t.nazwa })) },
  { id: 'zapas', etykieta: 'Zapas na straty', sekcja: 'zaawansowane', typ: 'wybor', wyglad: 'przyciski', domyslna: '3', opcje: [{ id: '3', etykieta: '3%' }, { id: '5', etykieta: '5%' }] },
];

export const bloczki: Kalkulator = {
  id: 'bloczki',
  nazwa: 'Bloczki i pustaki',
  grupa: 'Ściany',
  opis: 'Liczy sztuki na ściany z zapasem i worki zaprawy cienkowarstwowej.',
  wersjaWzoru: WERSJA_BLOCZKI,
  pola: polaBloczki,
  licz(w) {
    const zapas = Number(txt(w, 'zapas')) / 100;
    const r = liczBloczki({ dlugoscM: num(w, 'dlugosc'), wysokoscM: num(w, 'wysokosc'), otworyM2: num(w, 'otwory'), typId: txt(w, 'typ'), zapas });
    const mapa: Record<string, string> = { dlugoscM: 'dlugosc', wysokoscM: 'wysokosc', otworyM2: 'otwory', typId: 'typ' };
    const bledy = Object.fromEntries(Object.entries(r.bledy).map(([k, v]) => [mapa[k], v as string]));
    if (Object.keys(bledy).length || !r.typ) return zBledami(bledy);
    return {
      bledy: {},
      glowny: `${fmtPl(r.sztuki, 0)} szt.`,
      glownyOpis: r.typ.nazwa,
      wiersze: [
        { etykieta: 'Ściana netto', wartosc: `${fmtPl(r.scianaNettoM2)} m²` },
        { etykieta: 'Zaprawa', wartosc: `${r.worki} × 25 kg` },
      ],
      materialy: [
        { id: 'bloczek', nazwa: r.typ.nazwa, ilosc: r.sztuki, jednostka: 'szt.', cenaGrosze: r.typ.cenaGrosze, zrodloCeny: r.typ.zrodloCeny, dataCeny: r.typ.dataCeny, etap: 'stan-surowy' },
        { id: 'zaprawa', nazwa: 'Zaprawa cienkowarstwowa 25 kg', ilosc: r.worki, jednostka: 'worek', cenaGrosze: WOREK_KG * ZAPRAWA_GROSZE_ZA_KG, zrodloCeny: BAUKIT, dataCeny: DATA_BAUKIT, etap: 'stan-surowy' },
      ],
      kroki: [
        `${fmtPl(num(w, 'dlugosc'))} × ${fmtPl(num(w, 'wysokosc'))} − ${fmtPl(num(w, 'otwory'))} = ${fmtPl(r.scianaNettoM2)} m²`,
        `${fmtPl(r.scianaNettoM2)} × ${fmtPl(r.typ.sztNaM2)} szt./m² × ${fmtPl(1 + zapas)} = ${r.sztuki} szt.`,
        `${fmtPl(r.scianaNettoM2)} × ${ZAPRAWA_KG_NA_M2} kg = ${fmtPl(r.zaprawaKg, 1)} kg → ${r.worki} × 25 kg`,
      ],
    };
  },
};

/* ───────────── Ścianka G-K ───────────── */

const PLYTA_GK_M2 = 1.2 * 2.6;

const polaGK: Kalkulator['pola'] = [
  { id: 'dlugosc', etykieta: 'Długość ścianki', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 3.6 },
  { id: 'wysokosc', etykieta: 'Wysokość ścianki', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 2.5 },
  { id: 'drzwi', etykieta: 'Drzwi w ściance', sekcja: 'wymiary', typ: 'liczba', jednostka: 'szt.', domyslna: 0, zero: true },
  { id: 'warstwy', etykieta: 'Płyty na stronę', sekcja: 'material', typ: 'wybor', wyglad: 'przyciski', domyslna: '1', opcje: [{ id: '1', etykieta: '1 warstwa' }, { id: '2', etykieta: '2 warstwy' }] },
  { id: 'rozstaw', etykieta: 'Rozstaw słupków CW', sekcja: 'zaawansowane', typ: 'wybor', wyglad: 'przyciski', domyslna: '60', opcje: [{ id: '60', etykieta: '60 cm' }, { id: '40', etykieta: '40 cm' }] },
];

export const scianka: Kalkulator = {
  id: 'scianka-gk',
  nazwa: 'Ścianka G-K',
  grupa: 'Ściany',
  opis: 'Płyty, profile CW i UW, wkręty i wełna na ściankę działową z płyt 120 × 260 cm.',
  wersjaWzoru: 2,
  pola: polaGK,
  licz(w) {
    const bledy = sprawdzLiczby(polaGK, w);
    if (Object.keys(bledy).length) return zBledami(bledy);
    const L = num(w, 'dlugosc'), H = num(w, 'wysokosc'), drzwi = Math.round(num(w, 'drzwi'));
    const warstwy = Number(txt(w, 'warstwy')), rozstaw = Number(txt(w, 'rozstaw')) / 100;
    if (drzwi * 0.9 >= L) return zBledami({ drzwi: 'Drzwi nie mieszczą się w ściance.' });
    const kolumny = wGore(L / 1.2);
    // Pełne rzędy płyt 260 cm + resztę wysokości docinamy z płyt (z jednej płyty kilka pasków).
    const pelneRzedy = Math.floor(zaokr(H / 2.6, 6));
    const reszta = zaokr(H - pelneRzedy * 2.6, 3);
    const paskiZPlyty = reszta > 0.001 ? Math.floor(2.6 / reszta) : 0;
    const plytyNaReszte = reszta > 0.001 ? wGore(kolumny / paskiZPlyty) : 0;
    const plytyNaWarstwe = kolumny * pelneRzedy + plytyNaReszte;
    const plyty = plytyNaWarstwe * warstwy * 2;
    const cw = wGore(L / rozstaw) + 1 + 2 * drzwi;
    const cwM = zaokr(cw * H);
    const uwM = zaokr(2 * L);
    const styki = Math.max(0, kolumny - 1);
    // Wkręty warstwy zewnętrznej co 25 cm; przy 2 warstwach dochodzi warstwa wewnętrzna co 75 cm.
    const wkrety = (cw + styki) * (wGore(H / 0.25) + 1) * 2 + (warstwy === 2 ? (cw + styki) * (wGore(H / 0.75) + 1) * 2 : 0);
    const poleNetto = Math.max(0, L * H - drzwi * 0.9 * 2.0);
    if (poleNetto <= 0) return zBledami({ drzwi: 'Drzwi zajmują całą ściankę.' });
    const welna = zaokr(poleNetto * 1.05);
    return {
      bledy: {},
      glowny: `${plyty} płyt`,
      glownyOpis: 'płyta G-K 12,5 mm, 120 × 260 cm',
      wiersze: [
        { etykieta: 'Profile CW75', wartosc: `${cw} szt. · ${fmtPl(cwM)} m` },
        { etykieta: 'Profile UW75', wartosc: `${fmtPl(uwM)} m` },
        { etykieta: 'Wkręty', wartosc: `${wkrety} szt.` },
        { etykieta: 'Wełna', wartosc: `${fmtPl(welna)} m²` },
      ],
      materialy: [
        { id: 'plyta', nazwa: 'Płyta G-K 12,5 mm (GKBI) 120×260', ilosc: plyty, jednostka: 'szt.', cenaGrosze: Math.round(1459 * PLYTA_GK_M2), zrodloCeny: `${BAUKIT}, 14,59 zł/m²`, dataCeny: DATA_BAUKIT, etap: 'wykonczenie' },
        { id: 'cw', nazwa: 'Profil CW75', ilosc: cwM, jednostka: 'm', cenaGrosze: 565, zrodloCeny: BAUKIT, dataCeny: DATA_BAUKIT, etap: 'wykonczenie' },
        { id: 'uw', nazwa: 'Profil UW75', ilosc: uwM, jednostka: 'm', cenaGrosze: 499, zrodloCeny: BAUKIT, dataCeny: DATA_BAUKIT, etap: 'wykonczenie' },
        { id: 'wkrety', nazwa: 'Wkręty do G-K', ilosc: wkrety, jednostka: 'szt.', cenaGrosze: null, zrodloCeny: 'brak ceny', dataCeny: '', etap: 'wykonczenie' },
        { id: 'welna', nazwa: 'Wełna akustyczna do ścianek', ilosc: welna, jednostka: 'm²', cenaGrosze: null, zrodloCeny: 'brak ceny', dataCeny: '', etap: 'wykonczenie' },
      ],
      kroki: [
        `płyty na warstwę: ${kolumny} kolumn × ${pelneRzedy} pełny rząd${reszta > 0.001 ? ` + pasek ${fmtPl(reszta * 100, 0)} cm (${paskiZPlyty} z płyty → ${plytyNaReszte} płyt)` : ''} = ${plytyNaWarstwe}`,
        `razem: ${plytyNaWarstwe} × ${warstwy} warstwa × 2 strony = ${plyty}`,
        `CW: ${L} / ${fmtPl(rozstaw)} m → ${wGore(L / rozstaw)} + 1${drzwi ? ` + 2 × ${drzwi} przy drzwiach` : ''} = ${cw} szt. × ${fmtPl(H)} m`,
        `wkręty: (${cw} słupków + ${styki} styków) × ${wGore(H / 0.25) + 1} × 2${warstwy === 2 ? ` + warstwa wewn. co 75 cm` : ''} = ${wkrety}`,
        `wełna: (${fmtPl(L)} × ${fmtPl(H)}${drzwi ? ` − ${drzwi} × 0,9 × 2,0` : ''}) × 1,05 = ${fmtPl(welna)} m²`,
      ],
    };
  },
};

/* ───────────── Docieplenie elewacji ───────────── */

const PACZKA_EPS_M3 = 0.3;
const polaElewacja: Kalkulator['pola'] = [
  { id: 'dlugosc', etykieta: 'Długość budynku', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 12 },
  { id: 'szerokosc', etykieta: 'Szerokość budynku', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 10 },
  { id: 'wysokosc', etykieta: 'Wysokość ocieplenia', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm', domyslna: 6 },
  { id: 'otwory', etykieta: 'Okna i drzwi razem', sekcja: 'wymiary', typ: 'liczba', jednostka: 'm²', domyslna: 30, zero: true },
  { id: 'kat', etykieta: 'Kąt dachu (szczyty na krótszych ścianach, 0 = dach płaski)', sekcja: 'wymiary', typ: 'liczba', jednostka: '°', domyslna: 40, zero: true },
  { id: 'grubosc', etykieta: 'Grubość styropianu', sekcja: 'material', typ: 'wybor', domyslna: '15', opcje: ['10', '12', '15', '20', '25'].map((g) => ({ id: g, etykieta: `${g} cm` })) },
  { id: 'rodzaj', etykieta: 'Rodzaj styropianu', sekcja: 'material', typ: 'wybor', domyslna: 'bialy', opcje: [{ id: 'bialy', etykieta: 'EPS biały' }, { id: 'grafit', etykieta: 'EPS grafitowy' }] },
];

export const elewacja: Kalkulator = {
  id: 'elewacja',
  nazwa: 'Docieplenie elewacji',
  grupa: 'Ściany',
  opis: 'Styropian, kleje, siatka, łączniki i tynk na ściany zewnętrzne prostokątnego budynku, z trójkątami szczytów dachu dwuspadowego.',
  wersjaWzoru: 2,
  pola: polaElewacja,
  licz(w) {
    const bledy = sprawdzLiczby(polaElewacja, w);
    if (Object.keys(bledy).length) return zBledami(bledy);
    const L = num(w, 'dlugosc'), W = num(w, 'szerokosc'), H = num(w, 'wysokosc'), otw = num(w, 'otwory');
    const d = Number(txt(w, 'grubosc')) / 100;
    const grafit = txt(w, 'rodzaj') === 'grafit';
    // Szczyty: dwa trójkąty nad krótszymi ścianami, podstawa = krótszy bok, wysokość = połowa × tg kąta.
    const kat = num(w, 'kat');
    if (kat >= 75) return zBledami({ kat: 'Kąt musi być mniejszy niż 75°.' });
    const krotszy = Math.min(L, W);
    const szczyty = zaokr((krotszy * krotszy * Math.tan((kat * Math.PI) / 180)) / 2);
    const netto = zaokr(2 * (L + W) * H + szczyty - otw);
    if (netto <= 0) return zBledami({ otwory: 'Otwory są większe niż ściany.' });
    const epsM2 = zaokr(netto * 1.05);
    const paczki = wGore((epsM2 * d) / PACZKA_EPS_M3);
    const klejEps = wGore((netto * 4.5) / 25);
    const klejSiatka = wGore((netto * 4.5) / 25);
    const siatka = zaokr(netto * 1.1);
    const laczniki = wGore(netto * 6);
    // Długość łącznika: styropian + klej (~1 cm) + zakotwienie w betonie komórkowym ~9 cm, w górę do 20 mm.
    const dlLacznika = Math.ceil((d * 1000 + 100) / 20) * 20;
    const tynk = wGore((netto * 2.5) / 25);
    const cenaM2_15 = grafit ? 4190 : 3694; // zł/m² przy 15 cm
    const cenaPaczki = Math.round((cenaM2_15 / 0.15) * PACZKA_EPS_M3);
    const nazwaEps = `Styropian ${grafit ? 'grafitowy' : 'biały'} ${Math.round(d * 100)} cm (paczka 0,3 m³)`;
    return {
      bledy: {},
      glowny: `${paczki} paczek`,
      glownyOpis: nazwaEps,
      wiersze: [
        { etykieta: 'Ściany netto', wartosc: `${fmtPl(netto)} m²` },
        ...(szczyty > 0 ? [{ etykieta: 'W tym szczyty dachu', wartosc: `${fmtPl(szczyty)} m²` }] : []),
        { etykieta: 'Klej do styropianu', wartosc: `${klejEps} × 25 kg` },
        { etykieta: 'Klej do siatki', wartosc: `${klejSiatka} × 25 kg` },
        { etykieta: 'Siatka', wartosc: `${fmtPl(siatka)} m²` },
        { etykieta: 'Łączniki', wartosc: `${laczniki} szt. · ${dlLacznika} mm` },
        { etykieta: 'Tynk 1,5 mm', wartosc: `${tynk} × 25 kg` },
      ],
      materialy: [
        { id: 'eps', nazwa: nazwaEps, ilosc: paczki, jednostka: 'paczka', cenaGrosze: cenaPaczki, zrodloCeny: `${BAUKIT}, cena 15 cm przeliczona na 0,3 m³`, dataCeny: DATA_BAUKIT, etap: 'stan-surowy' },
        { id: 'klej-eps', nazwa: 'Klej do styropianu 25 kg', ilosc: klejEps, jednostka: 'worek', cenaGrosze: null, zrodloCeny: 'brak ceny', dataCeny: '', etap: 'stan-surowy' },
        { id: 'klej-siatka', nazwa: 'Klej do siatki 25 kg', ilosc: klejSiatka, jednostka: 'worek', cenaGrosze: null, zrodloCeny: 'brak ceny', dataCeny: '', etap: 'stan-surowy' },
        { id: 'siatka', nazwa: 'Siatka z włókna szklanego', ilosc: siatka, jednostka: 'm²', cenaGrosze: null, zrodloCeny: 'brak ceny', dataCeny: '', etap: 'stan-surowy' },
        { id: 'laczniki', nazwa: `Łącznik do styropianu ${dlLacznika} mm`, ilosc: laczniki, jednostka: 'szt.', cenaGrosze: 191, zrodloCeny: BAUKIT, dataCeny: DATA_BAUKIT, etap: 'stan-surowy' },
        { id: 'tynk', nazwa: 'Tynk silikonowy 1,5 mm 25 kg', ilosc: tynk, jednostka: 'wiadro', cenaGrosze: 736 * 25, zrodloCeny: `${BAUKIT}, 7,36 zł/kg`, dataCeny: DATA_BAUKIT, etap: 'stan-surowy' },
      ],
      kroki: [
        `ściany: 2 × (${fmtPl(L)} + ${fmtPl(W)}) × ${fmtPl(H)} − ${fmtPl(otw)} = ${fmtPl(netto)} m²`,
        `styropian: ${fmtPl(netto)} × 1,05 = ${fmtPl(epsM2)} m² × ${fmtPl(d)} m / 0,3 m³ = ${paczki} paczek`,
        `kleje: ${fmtPl(netto)} × 4,5 kg = ${fmtPl(netto * 4.5, 1)} kg → ${klejEps} worków (każdy)`,
        `łączniki: ${fmtPl(netto)} × 6 = ${laczniki} szt., długość ${dlLacznika} mm`,
        `tynk: ${fmtPl(netto)} × 2,5 kg = ${fmtPl(netto * 2.5, 1)} kg → ${tynk} wiader`,
      ],
    };
  },
};
