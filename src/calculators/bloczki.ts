/**
 * Kalkulator: bloczki i pustaki.
 * Wzór (za Baukit, do weryfikacji z kartami producentów):
 *   sztuki = ceil((długość × wysokość − otwory) × szt./m² × (1 + zapas))
 *   zaprawa cienkowarstwowa = 4 kg/m², worki 25 kg
 */
export const WERSJA_WZORU = 2;

export interface TypBloczka {
  id: string;
  nazwa: string;
  sztNaM2: number;
  /** Cena brutto 23% za sztukę, w groszach. */
  cenaGrosze: number;
  zrodloCeny: string;
  dataCeny: string; // ISO yyyy-mm-dd
}

export const TYPY_BLOCZKOW: TypBloczka[] = [
  // H+H TLMB 625×240×250 z projektu Dom w anyżku 7 (E): 1 / (0,625 × 0,25) = 6,4 szt./m². Cena przeliczona z ceny gazobetonu 59×24 za m² ściany.
  { id: 'hh24', nazwa: 'H+H 24 cm (62,5×25)', sztNaM2: 6.4, cenaGrosze: Math.round((1620 * 7.06) / 6.4), zrodloCeny: 'Baukit, cena 59×24 przeliczona na m² ściany', dataCeny: '2026-10-01' },
  { id: 'gb24', nazwa: 'Gazobeton 24 cm (59×24)', sztNaM2: 7.06, cenaGrosze: 1620, zrodloCeny: 'Baukit (mediana sklepów)', dataCeny: '2026-10-01' },
  { id: 'cer25', nazwa: 'Pustak ceramiczny 25 P+W', sztNaM2: 10.72, cenaGrosze: 1021, zrodloCeny: 'Baukit (mediana sklepów)', dataCeny: '2026-10-01' },
  { id: 'sil24', nazwa: 'Silikat 24 cm', sztNaM2: 15.02, cenaGrosze: 947, zrodloCeny: 'Baukit (mediana sklepów)', dataCeny: '2026-10-01' },
];

export const ZAPRAWA_KG_NA_M2 = 4;
export const WOREK_KG = 25;
/** Klej do gazobetonu, brutto za kg, w groszach (Baukit, paź 2026). */
export const ZAPRAWA_GROSZE_ZA_KG = 89;

export interface WejscieBloczki {
  dlugoscM: number;
  wysokoscM: number;
  otworyM2: number;
  typId: string;
  zapas: number; // 0.03 = 3%
}

export interface WynikBloczki {
  bledy: Partial<Record<'dlugoscM' | 'wysokoscM' | 'otworyM2' | 'typId', string>>;
  scianaNettoM2: number;
  sztuki: number;
  zaprawaKg: number;
  worki: number;
  kosztBloczkowGrosze: number;
  kosztZaprawyGrosze: number;
  razemBrutto23Grosze: number;
  typ?: TypBloczka;
}

export function liczBloczki(w: WejscieBloczki): WynikBloczki {
  const bledy: WynikBloczki['bledy'] = {};
  const typ = TYPY_BLOCZKOW.find((t) => t.id === w.typId);

  if (!(w.dlugoscM > 0)) bledy.dlugoscM = 'Podaj długość większą od zera.';
  if (!(w.wysokoscM > 0)) bledy.wysokoscM = 'Podaj wysokość większą od zera.';
  if (!(w.otworyM2 >= 0)) bledy.otworyM2 = 'Otwory nie mogą być ujemne.';
  if (!typ) bledy.typId = 'Wybierz rodzaj bloczka.';

  const brutto = (w.dlugoscM > 0 ? w.dlugoscM : 0) * (w.wysokoscM > 0 ? w.wysokoscM : 0);
  if (!bledy.otworyM2 && brutto > 0 && w.otworyM2 >= brutto) bledy.otworyM2 = 'Otwory są większe niż ściana.';

  const pusty: WynikBloczki = {
    bledy, scianaNettoM2: 0, sztuki: 0, zaprawaKg: 0, worki: 0,
    kosztBloczkowGrosze: 0, kosztZaprawyGrosze: 0, razemBrutto23Grosze: 0, typ,
  };
  if (Object.keys(bledy).length > 0 || !typ) return pusty;

  // Zaokrąglenie do 0,01 m² usuwa szum zmiennoprzecinkowy przed ceil.
  const scianaNettoM2 = Math.round((brutto - w.otworyM2) * 100) / 100;
  const sztuki = Math.ceil(Math.round(scianaNettoM2 * typ.sztNaM2 * (1 + w.zapas) * 1000) / 1000);
  const zaprawaKg = scianaNettoM2 * ZAPRAWA_KG_NA_M2;
  const worki = Math.ceil(Math.round((zaprawaKg / WOREK_KG) * 1000) / 1000);
  const kosztBloczkowGrosze = sztuki * typ.cenaGrosze;
  const kosztZaprawyGrosze = worki * WOREK_KG * ZAPRAWA_GROSZE_ZA_KG;

  return {
    bledy, scianaNettoM2, sztuki, zaprawaKg, worki,
    kosztBloczkowGrosze, kosztZaprawyGrosze,
    razemBrutto23Grosze: kosztBloczkowGrosze + kosztZaprawyGrosze,
    typ,
  };
}
