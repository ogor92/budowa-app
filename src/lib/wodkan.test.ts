import { describe, expect, it } from 'vitest';
import type { Rzut } from '../db/schema';
import { czynnikiWKZKarty, kanalizacja, kontrole, najblizszeWyjscie, uzasadnienieWK, woda, wybierzSystem, zaproponujWK, zestawienieWK, type CzynnikiWK, type InstalacjaWK } from './wodkan';

/* Dom 6 × 4 m (osie ścian, zewn. 44 cm, działowe 12 cm): kotłownia 0–2, łazienka 2–4, kuchnia 4–6 (x). */
const rz: Rzut = {
  id: 'p:parter', projektId: 'p', kondygnacja: 'parter', wysokosc: 2.8,
  sciany: [
    { id: 'n', a: { x: 0, y: 0 }, b: { x: 6, y: 0 }, typ: 'zewn' },
    { id: 'e', a: { x: 6, y: 0 }, b: { x: 6, y: 4 }, typ: 'zewn' },
    { id: 's', a: { x: 6, y: 4 }, b: { x: 0, y: 4 }, typ: 'zewn' },
    { id: 'w', a: { x: 0, y: 4 }, b: { x: 0, y: 0 }, typ: 'zewn' },
    { id: 'd1', a: { x: 2, y: 0 }, b: { x: 2, y: 4 }, typ: 'dzialowa' },
    { id: 'd2', a: { x: 4, y: 0 }, b: { x: 4, y: 4 }, typ: 'dzialowa' },
  ],
  otwory: [],
  pokoje: [
    { id: 'k', nazwa: 'Kotłownia', punkty: [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 4 }, { x: 0, y: 4 }] },
    { id: 'l', nazwa: 'Łazienka', punkty: [{ x: 2, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }, { x: 2, y: 4 }] },
    { id: 'u', nazwa: 'Kuchnia', punkty: [{ x: 4, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 4 }, { x: 4, y: 4 }] },
  ],
};
const c: CzynnikiWK = { odbiornik: 'oczyszczalnia', cwu: 'pc', system: 'auto' };

/* Ręcznie: pion (3; 3,5). WC na ścianie s, t 0,4 → odpływ (3,6; 3,68). Umywalka na d2, t 0,5 → (3,84; 2). Zlew na n, t 5/6 → (5; 0,32).
 * Wyjście na ścianie w (0; 3,5). Źródło wody na ścianie w, t 0,5 → (0,42; 2). */
const inst: InstalacjaWK = {
  pion: { x: 3, y: 3.5 },
  wyjscie: { scianaId: 'w', t: 0.125 },
  zrodlo: { scianaId: 'w', t: 0.5, strona: 1 },
  przybory: [
    { id: 'wc', rodzaj: 'wc', scianaId: 's', t: 0.4, strona: 1 },
    { id: 'um', rodzaj: 'um', scianaId: 'd2', t: 0.5, strona: 1 },
    { id: 'zl', rodzaj: 'zl', scianaId: 'n', t: 5 / 6, strona: 1 },
  ],
};

describe('kanalizacja', () => {
  const k = kanalizacja(inst, rz);
  it('podejścia: długości, spadek 2%, kontrola 1 m / 3 m', () => {
    const [wc, um, zl] = k.podejscia;
    expect(wc.d).toBe(110); expect(wc.dl).toBeCloseTo(0.78, 2); expect(wc.spadekCm).toBeCloseTo(1.6, 1); expect(wc.ok).toBe(true);
    expect(um.d).toBe(40); expect(um.dl).toBeCloseTo(2.34, 2); expect(um.ok).toBe(true);
    expect(zl.d).toBe(50); expect(zl.dl).toBeCloseTo(5.18, 2); expect(zl.ok).toBe(false);
    expect(zl.uwaga).toMatch(/zawór napowietrzający/);
  });
  it('poziom w gruncie: od pionu prostopadle do ściany, 3 m, głębokość 35 → 41 cm, studzienka 1,5 m za ścianą', () => {
    expect(k.dlPoziomu).toBeCloseTo(3, 5);
    expect(k.glPion).toBe(0.35);
    expect(k.glWyjscie).toBe(0.41);
    expect(k.studzienka).toEqual({ x: -1.5, y: 3.5 });
  });
  it('daleki przybór wymusza głębszy start poziomu', () => {
    const daleko = { ...inst, przybory: [{ id: 'zl', rodzaj: 'zl' as const, scianaId: 'n', t: 5 / 6, strona: 1 as const }] };
    const d = kanalizacja({ ...daleko, przybory: [...daleko.przybory, { id: 'x', rodzaj: 'um', scianaId: 'e', t: 0.1, strona: 1 }] }, rz);
    // umywalka przy ścianie e (5,68; 0,4): do pionu 2,68 + 3,1 = 5,78 m → 0,25 + 0,1156 = 0,3656 → 0,37
    expect(d.glPion).toBe(0.37);
  });
  it('poddasze: podejście z dużym spadkiem nie mieści się w podłodze', () => {
    const p = kanalizacja({ pion: inst.pion, przybory: [{ id: 'um', rodzaj: 'um', scianaId: 'd2', t: 0.1, strona: 1 }] }, { ...rz, kondygnacja: 'poddasze' });
    // (3,84; 0,4) → pion: 0,84 + 3,1 = 3,94 m > 3 m
    expect(p.podejscia[0].ok).toBe(false);
    expect(p.poziom).toEqual([]);
  });
});

describe('woda', () => {
  it('trójniki dla 2 grup i 5 punktów; długości z łańcucha + pionowe podejścia', () => {
    const w = woda(inst, rz, c);
    expect(w.system).toBe('trojniki');
    expect(w.grupy.map((g) => g.pokoj).sort()).toEqual(['Kuchnia', 'Łazienka']);
    // poziomo 3,37 + 1,82 + 4,66 = 9,85; pionowo 1,2 + 0,7 + 0,65; do źródła 1 m
    expect(w.dlZimna).toBe(13.4);
    // ciepła: 3,37 + 2,84 + 0,7 + 0,65 + 1
    expect(w.dlCiepla).toBe(8.6);
    expect(w.dlCyrkulacja).toBe(7.2);
    expect(woda(inst, rz, { ...c, cwu: 'dwuf' }).dlCyrkulacja).toBe(0);
  });
  it('wybór systemu', () => {
    expect(wybierzSystem(3, 5, c)).toBe('rozdzielacz');
    expect(wybierzSystem(2, 8, c)).toBe('rozdzielacz');
    expect(wybierzSystem(2, 7, c)).toBe('trojniki');
    expect(wybierzSystem(3, 9, { ...c, system: 'trojniki' })).toBe('trojniki');
    expect(woda(inst, rz, { ...c, system: 'rozdzielacz' }).zimna).toHaveLength(2);
  });
});

describe('propozycja, uzasadnienie, zestawienie', () => {
  it('czynniki z karty', () => {
    expect(czynnikiWKZKarty({ ogrzewanie: 'pompa ciepła powietrze-woda' }).cwu).toBe('pc');
    expect(czynnikiWKZKarty({ ogrzewanie: 'kocioł gazowy dwufunkcyjny' }).cwu).toBe('dwuf');
  });
  it('propozycja parteru: WC + umywalka + prysznic w łazience, zlew i zmywarka, pralka w kotłowni, pion, wyjście, źródło', () => {
    const p = zaproponujWK(rz);
    const ile = (r: string) => p.przybory.filter((x) => x.rodzaj === r).length;
    expect([ile('wc'), ile('um'), ile('pr'), ile('wa'), ile('zl'), ile('zm'), ile('pk')]).toEqual([1, 1, 1, 1, 1, 1, 1]);
    expect(p.pion!.x).toBeGreaterThan(2); expect(p.pion!.x).toBeLessThan(4);
    expect(rz.sciany.find((s) => s.id === p.wyjscie!.scianaId)!.typ).toBe('zewn');
    expect(p.zrodlo).toBeDefined();
    expect(rz.pokoje[0].punkty.length).toBe(4);
  });
  it('poddasze: pion z parteru, bez źródła i wyjścia', () => {
    const p = zaproponujWK({ ...rz, kondygnacja: 'poddasze' }, { x: 3, y: 3.5 });
    expect(p.pion).toEqual({ x: 3, y: 3.5 });
    expect(p.wyjscie).toBeUndefined(); expect(p.zrodlo).toBeUndefined();
    expect(p.przybory.some((x) => x.rodzaj === 'pk')).toBe(false);
  });
  it('wyjście najbliżej pionu', () => {
    expect(najblizszeWyjscie({ x: 3, y: 3.5 }, rz.sciany)).toEqual({ scianaId: 's', t: 0.5 });
  });
  it('uzasadnienie, kontrole i zestawienie', () => {
    const k = kanalizacja(inst, rz), w = woda(inst, rz, c);
    const u = uzasadnienieWK(inst, k, w, c, rz).map((x) => x.tekst).join(' ');
    expect(u).toMatch(/trójniki/); expect(u).toMatch(/41 cm/); expect(u).toMatch(/Oczyszczalnia/);
    expect(kontrole(k, inst, rz).some((x) => !x.ok && /Zlewozmywak/.test(x.tekst))).toBe(true);
    const z = zestawienieWK(inst, k, w, rz);
    const ile = (r: RegExp) => z.find((x) => r.test(x.nazwa))?.ilosc;
    expect(ile(/woda zimna/)).toBe(15); // 13,4 × 1,1
    expect(ile(/cyrkulacja/)).toBe(8); // 7,2 × 1,1 = 7,92
    expect(ile(/Otulina/)).toBe(18); // (8,6 + 7,2) × 1,1 = 17,38
    // Ø110: WC 0,78 + 0,23 + 0,35; pion 2,8 + 0,3 + 0,35; poziom 3 + 1 → 8,81 × 1,1 = 9,69
    expect(ile(/Ø110 kanal/)).toBe(10);
    expect(ile(/Ø40/)).toBe(4); // 2,34 + 0,55 + 0,35 = 3,24 × 1,1 = 3,56
    expect(z.every((x) => x.nazwa.endsWith('– instalacja wod-kan'))).toBe(true);
  });
  it('rozdzielacz: zimna – obwód na każdą grupę, ciepła – tylko grupy z ciepłą wodą (pralka w kotłowni: sama zimna)', () => {
    const z3 = { ...inst, przybory: [...inst.przybory, { id: 'pk', rodzaj: 'pk' as const, scianaId: 'n', t: 1 / 6, strona: 1 as const }] };
    const w = woda(z3, rz, { ...c, system: 'rozdzielacz' });
    expect(w.grupy).toHaveLength(3);
    const z = zestawienieWK(z3, kanalizacja(z3, rz), w, rz).filter((x) => /Rozdzielacz/.test(x.nazwa)).map((x) => [x.nazwa.replace(' – instalacja wod-kan', ''), x.ilosc]);
    expect(z).toEqual([['Rozdzielacz wody zimnej 3-obwodowy z zaworami', 1], ['Rozdzielacz wody ciepłej 2-obwodowy z zaworami', 1]]);
  });
});
