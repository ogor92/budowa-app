import { describe, expect, it } from 'vitest';
import type { Rzut } from '../db/schema';
import { czynnikiZKarty, droga, naLicu, naScianie, polozenie, trasy, typPomieszczenia, uzasadnienie, zaproponuj, zestawienieEl } from './instalacje';

/* Dom 6 × 4 m (osie ścian): kuchnia 0–3 m, pokój 3–6 m, ścianka działowa z drzwiami, kotłownia nie ma – rozdzielnica w pokoju? nie: dodajemy korytarz. */
const rz: Rzut = {
  id: 'p:parter', projektId: 'p', kondygnacja: 'parter', wysokosc: 2.8,
  sciany: [
    { id: 'n', a: { x: 0, y: 0 }, b: { x: 9, y: 0 }, typ: 'zewn' },
    { id: 'e', a: { x: 9, y: 0 }, b: { x: 9, y: 4 }, typ: 'zewn' },
    { id: 's', a: { x: 9, y: 4 }, b: { x: 0, y: 4 }, typ: 'zewn' },
    { id: 'w', a: { x: 0, y: 4 }, b: { x: 0, y: 0 }, typ: 'zewn' },
    { id: 'd1', a: { x: 3, y: 0 }, b: { x: 3, y: 4 }, typ: 'dzialowa' },
    { id: 'd2', a: { x: 6, y: 0 }, b: { x: 6, y: 4 }, typ: 'dzialowa' },
  ],
  otwory: [
    { id: 'o1', scianaId: 'd1', t: 0.5, typ: 'drzwi', szer: 0.9, wys: 2 },
    { id: 'o2', scianaId: 'd2', t: 0.5, typ: 'drzwi', szer: 0.9, wys: 2 },
    { id: 'o3', scianaId: 'n', t: 0.15, typ: 'okno', szer: 1.2, wys: 1.5 },
  ],
  pokoje: [
    { id: 'k', nazwa: 'Kuchnia', punkty: [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 4 }, { x: 0, y: 4 }] },
    { id: 'p', nazwa: 'Pokój', punkty: [{ x: 3, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 4 }, { x: 3, y: 4 }] },
    { id: 'h', nazwa: 'Korytarz', punkty: [{ x: 6, y: 0 }, { x: 9, y: 0 }, { x: 9, y: 4 }, { x: 6, y: 4 }] },
  ],
};
const c = czynnikiZKarty({ strop: 'płyta żelbetowa', ogrzewanie: 'kocioł gazowy' });

describe('instalacja elektryczna', () => {
  it('czynniki z karty i typy pomieszczeń', () => {
    expect(c).toEqual({ strop: 'monolityczny', podlogowka: false, podwieszany: false });
    expect(czynnikiZKarty({ strop: 'gęstożebrowy Teriva', ogrzewanie: 'kocioł na pellet, ogrzewanie podłogowe' })).toEqual({ strop: 'gestozebrowy', podlogowka: true, podwieszany: false });
    expect(['Salon + Jadalnia + Kuchnia', 'Łazienka', 'Kotłownia', 'Wiatrołap', 'Pokój 2', 'Hol', 'Schody'].map(typPomieszczenia)).toEqual(['kuchnia', 'lazienka', 'kotlownia', 'wiatrolap', 'pokoj', 'korytarz', 'schody']);
  });

  it('droga kabla: nisko – podłogą, wysoko i światło – górą, sufit podwieszany – zawsze górą', () => {
    expect(droga({ z: 0.3, rodzaj: 'gn' }, c, 'parter')).toBe('dol');
    expect(droga({ z: 1.1, rodzaj: 'gn' }, c, 'parter')).toBe('gora');
    expect(droga({ z: 0, rodzaj: 'sw' }, c, 'parter')).toBe('gora');
    expect(droga({ z: 0.3, rodzaj: 'gn' }, { ...c, podwieszany: true }, 'parter')).toBe('gora');
    expect(uzasadnienie({ ...c, podlogowka: true }, 'parter').some((x) => !x.ok && /podłogowe/.test(x.tekst))).toBe(true);
  });

  it('lico ściany po obu stronach', () => {
    const d1 = rz.sciany[4];
    expect(naLicu(d1, 0.5, 1, 0)).toEqual({ x: 2.94, y: 2 }); // strona 1 = w lewo od a→b (w dół osi y → x maleje)
    expect(naLicu(d1, 0.5, -1, 0)).toEqual({ x: 3.06, y: 2 });
  });

  it('propozycja: kuchnia z blatem i urządzeniami, włącznik przy drzwiach, światło w każdym pokoju', () => {
    const inst = zaproponuj(rz);
    const kuch = inst.urzadzenia.filter((u) => { const p = polozenie(u, rz.sciany)!; return p.x < 3; });
    expect(kuch.filter((u) => u.rodzaj === 'gn' && u.z === 1.1)).toHaveLength(4);
    expect(kuch.some((u) => u.rodzaj === 'sila')).toBe(true);
    expect(kuch.filter((u) => u.rodzaj === 'ded').map((u) => u.opis).sort()).toEqual(['piekarnik', 'zmywarka']);
    expect(inst.urzadzenia.filter((u) => u.rodzaj === 'sw')).toHaveLength(3);
    const wl = inst.urzadzenia.filter((u) => u.rodzaj === 'wl');
    expect(wl).toHaveLength(3);
    // włącznik kuchni przy drzwiach w ściance d1, 20 cm od ościeża (0,45 + 0,2 od środka drzwi)
    const wk = wl.find((u) => polozenie(u, rz.sciany)!.x < 3)!;
    expect(wk.scianaId).toBe('d1');
    expect(Math.abs(wk.t! * 4 - 2)).toBeCloseTo(0.65, 2);
    // urządzenia nie wchodzą w okno (n, t 0,15 → x 1,35 ± 0,6 + 0,15)
    for (const u of inst.urzadzenia.filter((x) => x.scianaId === 'n')) expect(Math.abs(u.t! * 9 - 1.35)).toBeGreaterThan(0.74);
    // każde urządzenie ma istniejący obwód, rozdzielnica w korytarzu
    expect(inst.urzadzenia.every((u) => inst.obwody.some((o) => o.id === u.obwod))).toBe(true);
    expect(inst.obwody.find((o) => o.przewod === '5×2,5')?.nazwa).toBe('Płyta indukcyjna');
    expect(inst.rg).toBeTruthy();
    expect(polozenie({ id: 'x', rodzaj: 'gn', z: 1.5, obwod: '', scianaId: inst.rg!.scianaId, t: inst.rg!.t, strona: inst.rg!.strona }, rz.sciany)!.x).toBeGreaterThan(6);
  });

  it('trasy i zestawienie: długości, peszel tylko dla tras w podłodze', () => {
    const inst = zaproponuj(rz);
    const tr = trasy(inst, rz, c);
    expect(tr).toHaveLength(inst.obwody.length);
    for (const t of tr) { expect(t.dlPoziomo).toBeGreaterThan(0); expect(t.dlPionowo).toBeGreaterThan(0); expect(t.odcinki.length).toBeGreaterThan(0); }
    const zest = zestawienieEl(tr, inst, rz, c);
    const nazwy = zest.map((z) => z.nazwa);
    expect(nazwy).toContain('Przewód YDYp 3×1,5 – instalacja elektryczna');
    expect(nazwy).toContain('Przewód YDYp 5×2,5 – instalacja elektryczna');
    expect(nazwy.some((n) => /peszel/.test(n))).toBe(true);
    const zSufitem = zestawienieEl(trasy(inst, rz, { ...c, podwieszany: true }), inst, rz, { ...c, podwieszany: true });
    expect(zSufitem.some((z) => /peszel/.test(z.nazwa))).toBe(false);
    // długość prosta: obwód płyty – z RG do jednego gniazda
    const plyta = tr.find((t) => t.obwod.przewod === '5×2,5')!;
    expect(plyta.urzadzen).toBe(1);
    expect(plyta.dlPionowo).toBeCloseTo(1.5 + 0.4, 5); // RG 1,5 m do podłogi + 0,3 + 0,1 do gniazda
  });

  it('urządzenia na licu ściany do widoku ściany', () => {
    const inst = zaproponuj(rz);
    const w = rz.sciany[3];
    const lista = naScianie(inst, w, 1);
    expect(lista.length).toBeGreaterThan(0);
    expect(lista.every((x, i) => i === 0 || x.s >= lista[i - 1].s)).toBe(true);
  });
});
