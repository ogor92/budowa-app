import { describe, expect, it } from 'vitest';
import { KALKULATORY } from './index';
import { bloczki, elewacja, scianka } from './sciany';
import { dach, poddasze } from './dach';
import { beton, doPolowy } from './fundamenty';
import { dobierzPuszki, farba, fugaKgNaM2, panele, pasyPU, plytki, powierzchniaUzytkowa, sufit } from './wykonczenie';
import type { Kalkulator, Wejscie } from './types';

/** Wartości domyślne z nadpisaniami. */
function wej(k: Kalkulator, nad: Wejscie = {}): Wejscie {
  const w: Wejscie = Object.fromEntries(k.pola.map((p) => [p.id, p.domyslna]));
  return { ...w, ...nad };
}
const mat = (k: Kalkulator, w: Wejscie, id: string) => k.licz(w).materialy.find((m) => m.id === id)?.ilosc;

describe('wszystkie kalkulatory', () => {
  it.each(KALKULATORY.map((k) => [k.nazwa, k] as const))('%s: domyślne wartości liczą się bez błędów', (_n, k) => {
    const r = k.licz(wej(k));
    expect(r.bledy).toEqual({});
    expect(r.glowny).not.toBe('–');
  });
  it.each(KALKULATORY.map((k) => [k.nazwa, k] as const))('%s: zero w pierwszym polu → błąd', (_n, k) => {
    const pierwsze = k.pola.find((p) => p.typ === 'liczba' && !p.zero)!;
    expect(Object.keys(k.licz(wej(k, { [pierwsze.id]: 0 })).bledy)).toContain(pierwsze.id);
  });
  it.each(KALKULATORY.map((k) => [k.nazwa, k] as const))('%s: pusta (NaN) wartość → błąd', (_n, k) => {
    const pierwsze = k.pola.find((p) => p.typ === 'liczba')!;
    expect(k.licz(wej(k, { [pierwsze.id]: NaN })).bledy[pierwsze.id]).toBeTruthy();
  });
});

describe('bloczki (definicja)', () => {
  it('otwory równe ścianie → błąd', () => {
    expect(bloczki.licz(wej(bloczki, { dlugosc: 10, wysokosc: 2, otwory: 20 })).bledy.otwory).toBeTruthy();
  });
  it('721 szt. i 16 worków jak w kalkulatorze bazowym (gazobeton 59×24)', () => {
    expect(mat(bloczki, wej(bloczki, { typ: 'gb24' }), 'bloczek')).toBe(721);
    expect(mat(bloczki, wej(bloczki, { typ: 'gb24' }), 'zaprawa')).toBe(16);
  });
  it('H+H 62,5×25 (projekt 7E): 6,4 szt./m², ta sama cena za m² ściany', () => {
    expect(mat(bloczki, wej(bloczki), 'bloczek')).toBe(654); // 99,1 × 6,4 × 1,03 = 653,3
    const r = bloczki.licz(wej(bloczki)).materialy[0];
    expect(r.cenaGrosze).toBe(1787);
  });
});

describe('ścianka G-K', () => {
  it('3,6 × 2,5 m, CW co 60, 1 warstwa', () => {
    const w = wej(scianka);
    expect(mat(scianka, w, 'plyta')).toBe(6); // 3 kolumny × 1 rząd × 2 strony
    expect(mat(scianka, w, 'cw')).toBe(17.5); // 7 słupków × 2,5 m
    expect(mat(scianka, w, 'uw')).toBe(7.2);
    expect(mat(scianka, w, 'wkrety')).toBe(198); // (7 + 2) × 11 × 2
    expect(mat(scianka, w, 'welna')).toBe(9.45);
  });
  it('drzwi dodają 2 słupki i zmniejszają wełnę', () => {
    const w = wej(scianka, { drzwi: 1 });
    expect(mat(scianka, w, 'cw')).toBe(22.5); // 9 × 2,5
    expect(mat(scianka, w, 'welna')).toBe(7.56); // (9 − 1,8) × 1,05
  });
  it('ścianka wyższa niż płyta → pasek docinany z jednej płyty', () => {
    expect(mat(scianka, wej(scianka, { wysokosc: 2.7 }), 'plyta')).toBe(8); // (3 + 1) × 2 strony
    expect(mat(scianka, wej(scianka, { dlugosc: 4, wysokosc: 2.7 }), 'plyta')).toBe(10); // (4 + 1) × 2
    expect(mat(scianka, wej(scianka, { wysokosc: 3.0 }), 'plyta')).toBe(8); // pasek 40 cm, 6 z płyty
    expect(mat(scianka, wej(scianka, { wysokosc: 2.6 }), 'plyta')).toBe(6);
    expect(mat(scianka, wej(scianka, { wysokosc: 5.2 }), 'plyta')).toBe(12);
  });
  it('2 warstwy: więcej wkrętów', () => {
    expect(mat(scianka, wej(scianka, { warstwy: '2' }), 'wkrety')).toBe(198 + 9 * 5 * 2);
  });
  it('drzwi szersze niż ścianka → błąd', () => {
    expect(scianka.licz(wej(scianka, { dlugosc: 0.5, wysokosc: 10, drzwi: 1 })).bledy.drzwi).toBeTruthy();
  });
});

describe('docieplenie elewacji', () => {
  it('12 × 10 × 6 m, otwory 30 m², EPS 15 cm, bez szczytów (jak Baukit)', () => {
    const w = wej(elewacja, { kat: 0 });
    expect(mat(elewacja, w, 'eps')).toBe(123); // 234 × 1,05 × 0,15 / 0,3 = 122,85
    expect(mat(elewacja, w, 'klej-eps')).toBe(43); // 1053 kg
    expect(mat(elewacja, w, 'siatka')).toBe(257.4);
    expect(mat(elewacja, w, 'laczniki')).toBe(1404);
    expect(mat(elewacja, w, 'tynk')).toBe(24); // 585 kg
    expect(elewacja.licz(w).materialy.find((m) => m.id === 'eps')!.cenaGrosze).toBe(7388); // 2 m² × 36,94
  });
  it('szczyty dachu 40°: 2 × ½ × 10 × 5 × tg 40° = 41,95 m² więcej', () => {
    const w = wej(elewacja); // domyślnie 40°
    // netto = 2 × 22 × 6 + 41,95 − 30 = 275,95 m²; EPS: 275,95 × 1,05 × 0,15 / 0,3 = 144,87 → 145
    expect(elewacja.licz(w).wiersze.find((x) => x.etykieta === 'W tym szczyty dachu')!.wartosc).toBe('41,95 m²');
    expect(mat(elewacja, w, 'eps')).toBe(145);
    expect(elewacja.licz(wej(elewacja, { kat: 80 })).bledy.kat).toBeTruthy();
  });
  it('łącznik: EPS + klej + 9 cm zakotwienia, w górę do 20 mm', () => {
    expect(elewacja.licz(wej(elewacja, { grubosc: '12' })).materialy.find((m) => m.id === 'laczniki')!.nazwa).toContain('220 mm');
    expect(elewacja.licz(wej(elewacja, { grubosc: '15' })).materialy.find((m) => m.id === 'laczniki')!.nazwa).toContain('260 mm');
    expect(elewacja.licz(wej(elewacja, { grubosc: '20' })).materialy.find((m) => m.id === 'laczniki')!.nazwa).toContain('300 mm');
  });
});

describe('powierzchnia dachu', () => {
  it('dwuspadowy 12 × 10 m, 40°', () => {
    const r = dach.licz(wej(dach));
    expect(r.glowny).toBe('156,65 m²');
    expect(mat(dach, wej(dach), 'pokrycie')).toBe(164.48);
    expect(mat(dach, wej(dach), 'membrana')).toBe(3);
    expect(mat(dach, wej(dach), 'rynna')).toBe(24);
  });
  it('czterospadowy: okap 2(L+W), naddatek 12%', () => {
    const w = wej(dach, { typ: 'cztero' });
    expect(mat(dach, w, 'rynna')).toBe(44);
    expect(mat(dach, w, 'pokrycie')).toBe(175.45); // 156,65 × 1,12
  });
  it('kąt 80° → błąd', () => {
    expect(dach.licz(wej(dach, { kat: 80 })).bledy.kat).toBeTruthy();
  });
});

describe('ocieplenie poddasza', () => {
  it('10 m × (2 × 3 + 3): 15 + 10 cm, U = 1 / (0,10 + 0,25/0,035 + 0,10) × 1,10 = 0,150', () => {
    const r = poddasze.licz(wej(poddasze));
    expect(mat(poddasze, wej(poddasze), 'welna1')).toBe(21); // 94,5 / 4,5
    expect(mat(poddasze, wej(poddasze), 'welna2')).toBe(16); // 94,5 / 6 = 15,75
    expect(mat(poddasze, wej(poddasze), 'folia')).toBe(99);
    expect(r.wiersze.find((x) => x.etykieta === 'Współczynnik U (z krokwiami)')!.wartosc).toBe('0,150 W/(m²·K)');
    expect(r.ostrzezenia).toEqual([]);
  });
  it('sama warstwa 15 cm → ostrzeżenie U > 0,15', () => {
    expect(poddasze.licz(wej(poddasze, { w2: '0' })).ostrzezenia!.length).toBe(1);
  });
});

describe('beton na fundamenty', () => {
  it('zaokrąglenie do 0,5 m³', () => {
    expect(doPolowy(9.072)).toBe(9.5);
    expect(doPolowy(9.0)).toBe(9);
    expect(doPolowy(9.01)).toBe(9.5);
  });
  it('40 m × 0,6 × 0,3 + 12 m × 0,4 × 0,3, zapas 5%', () => {
    const w = wej(beton);
    expect(mat(beton, w, 'beton')).toBe(9.5); // 8,64 × 1,05 = 9,072
    expect(mat(beton, w, 'chudziak')).toBe(4); // (40 × 0,8 + 12 × 0,6) × 0,1 = 3,92
    expect(beton.licz(w).wiersze.find((x) => x.etykieta.startsWith('Gruszki'))!.wartosc).toBe('2');
    expect(beton.licz(w).materialy[0].cenaGrosze).toBe(41500);
  });
});

describe('powierzchnia użytkowa', () => {
  it('pasy dla ścianki 1 m i kąta 45°', () => {
    const p = pasyPU(3.97, 1, 45, 2);
    expect(p.zero).toBeCloseTo(0.8, 6);
    expect(p.polowa).toBeCloseTo(1.6, 6);
    expect(p.pelna).toBeCloseTo(1.57, 6);
  });
  // PN-70/B-02365: stan surowy, bez odejmowania tynku.
  it('pokój 5 × 4 m, ścianka 1 m, 45°, skosy po obu stronach', () => {
    // pasy: 0% 2 × 0,4; 50% 2 × 0,8; 100% 4 − 2 × 1,2 = 1,6 → 5 × (1,6 + 0,8) = 12,00
    expect(powierzchniaUzytkowa.licz(wej(powierzchniaUzytkowa, { kolankowa: 1, kat: 45 })).glowny).toBe('12,00 m²');
  });
  it('skos po jednej stronie', () => {
    // 0% 0,4; 50% 0,8; 100% 2,8 → 5 × (2,8 + 0,4) = 16,00
    expect(powierzchniaUzytkowa.licz(wej(powierzchniaUzytkowa, { kolankowa: 1, kat: 45, skosy: 'jedna' })).glowny).toBe('16,00 m²');
  });
  it('ścianka kolankowa ≥ 2,20 m → 100%', () => {
    expect(powierzchniaUzytkowa.licz(wej(powierzchniaUzytkowa, { kolankowa: 2.5 })).glowny).toBe('20,00 m²');
  });
  it('domyślne wartości z projektu: ścianka 1,41 m, 40°', () => {
    // pasy na stronę: d14 = 0, d22 = 0,79 / tg 40° = 0,9415 → 50% 2 × 0,9415, 100% 4 − 1,883 = 2,117 → 5 × (2,117 + 0,9415) = 15,29
    expect(powierzchniaUzytkowa.licz(wej(powierzchniaUzytkowa)).glowny).toBe('15,29 m²');
  });
});

describe('sufit podwieszany', () => {
  it('4 × 5 m – zgodnie z przykładem Baukit: 18 CD, 30 wieszaków, 7 płyt', () => {
    const w = wej(sufit);
    expect(mat(sufit, w, 'cd')).toBe(18);
    expect(mat(sufit, w, 'wieszak')).toBe(30);
    expect(mat(sufit, w, 'plyta')).toBe(7);
    expect(mat(sufit, w, 'ud')).toBe(6);
    expect(mat(sufit, w, 'lacznik')).toBe(55);
  });
});

describe('panele', () => {
  it('5 × 4 m, paczka 2,22 – jak Baukit: 10 paczek, 8 listew', () => {
    const w = wej(panele);
    expect(mat(panele, w, 'panele')).toBe(10);
    expect(mat(panele, w, 'listwa')).toBe(8);
    expect(mat(panele, w, 'podklad')).toBe(21);
  });
  it('mały pokój (< 10 m²) ma odpad 10%', () => {
    expect(panele.licz(wej(panele, { dlugosc: 3, szerokosc: 3 })).glownyOpis).toContain('10%');
  });
});

describe('płytki', () => {
  it('łazienka 2,5 × 2 m, ściany do 2 m, 60 × 60: odpad 12%, klej 5,5 kg/m²', () => {
    const r = plytki.licz(wej(plytki));
    // podłoga 5 × 1,12 / 1,44 = 3,89 → 4; ściany 16,4 × 1,12 / 1,44 = 12,76 → 13
    expect(r.glownyOpis).toBe('podłoga 4 + ściany 13, odpad 12%');
    expect(mat(plytki, wej(plytki), 'klej')).toBe(5); // 21,4 × 5,5 × 1,05 = 123,6 kg
  });
  it('mały format 30 × 30 – odpad wg układu (10%), klej 3 kg/m²', () => {
    expect(plytki.licz(wej(plytki, { format: '30x30', karton: 1.08 })).glownyOpis).toContain('odpad 10%');
    expect(mat(plytki, wej(plytki, { format: '30x30', karton: 1.08 }), 'klej')).toBe(3); // 21,4 × 3 × 1,05 = 67,4 kg
  });
  it('fuga 60 × 60, 2 × 9 mm', () => {
    expect(fugaKgNaM2(600, 600, 2, 9)).toBeCloseTo(0.096, 6);
  });
  it('tylko podłoga (wysokość 0)', () => {
    expect(plytki.licz(wej(plytki, { wysokosc: 0 })).glownyOpis).toBe('podłoga 4, odpad 12%');
  });
});

describe('farba', () => {
  it('dobór puszek', () => {
    expect(dobierzPuszki(13.8)).toEqual([1, 1, 0]);
    expect(dobierzPuszki(10)).toEqual([1, 0, 0]);
    expect(dobierzPuszki(11)).toEqual([1, 0, 1]);
    expect(dobierzPuszki(2)).toEqual([0, 0, 1]);
    expect(dobierzPuszki(7)).toEqual([0, 1, 1]);
  });
  it('pokój 4 × 3 × 2,6 m z sufitem, 2 warstwy', () => {
    const r = farba.licz(wej(farba));
    expect(r.glowny).toBe('10,0 l'); // 45,4 × 2 / 10 × 1,1 = 9,99 l
    expect(r.glownyOpis).toBe('farba lateksowa: 1 × 10 l');
  });
});
