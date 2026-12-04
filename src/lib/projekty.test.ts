// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { db } from '../db/schema';
import { idZNazwy, JEST_PROJEKT, PROJEKT, pusteDane, zaladujProjekt } from '../projekt';
import { dodajWbudowany, usunProjekt, usunWszystko, utworzProjekt, zmienNazwe } from './projekty';

describe('projekty', () => {
  it('id z nazwy: bez polskich znaków, unikalne', () => {
    expect(idZNazwy('Dom w anyżku 10', [])).toBe('dom-w-anyzku-10');
    expect(idZNazwy('Sowa 16 – bez garażu', ['sowa-16-bez-garazu'])).toBe('sowa-16-bez-garazu-2');
    expect(idZNazwy('???', [])).toBe('projekt');
  });

  it('pierwsze uruchomienie zakłada wbudowany projekt; nowy, zmiana nazwy, usuwanie jednego i wszystkiego', async () => {
    await zaladujProjekt();
    expect(JEST_PROJEKT).toBe(true);
    expect(PROJEKT.id).toBe('dom-w-anyzku-7e');
    expect(PROJEKT.zestawienie?.pozycje.length).toBe(133);

    const { id: _, ...d } = pusteDane('', 'Sowa 16');
    const id = await utworzProjekt(d);
    expect(id).toBe('sowa-16');
    await db.pozycje.add({ projektId: id, nazwa: 'Bloczek', ilosc: 1, jednostka: 'szt.', cenaJednGrosze: 100, zapas: 0, etap: 'stan-surowy', zrodloIlosci: 'reczna', zrodloCeny: '', dataCeny: '', dodano: '' });
    await db.pozycje.add({ projektId: 'dom-w-anyzku-7e', nazwa: 'Cement', ilosc: 1, jednostka: 'worek', cenaJednGrosze: 100, zapas: 0, etap: 'fundamenty', zrodloIlosci: 'reczna', zrodloCeny: '', dataCeny: '', dodano: '' });
    await db.rzuty.put({ id: `${id}:parter`, projektId: id, kondygnacja: 'parter', sciany: [], otwory: [], pokoje: [], wysokosc: 2.8 });

    await zmienNazwe(id, 'Sowa 16 bez garażu');
    expect((await db.projekty.get(id))?.dane?.nazwa).toBe('Sowa 16 bez garażu');

    await usunProjekt(id);
    expect(await db.projekty.get(id)).toBeUndefined();
    expect(await db.pozycje.where('projektId').equals(id).count()).toBe(0);
    expect(await db.rzuty.get(`${id}:parter`)).toBeUndefined();
    expect(await db.pozycje.where('projektId').equals('dom-w-anyzku-7e').count()).toBe(1);

    await usunWszystko();
    expect(await db.projekty.count()).toBe(0);
    expect(await db.pozycje.count()).toBe(0);
    // Po usunięciu wszystkiego program nie zakłada sam projektu – pokazuje ekran powitalny.
    await zaladujProjekt();
    expect(JEST_PROJEKT).toBe(false);

    await dodajWbudowany();
    await zaladujProjekt();
    expect(JEST_PROJEKT).toBe(true);
    expect(PROJEKT.nazwa).toBe('Dom w anyżku 7 (E)');
  });
});

describe('import projektu z dokładnym rzutem', () => {
  it('Dom w anyżku 7 (E) z linku Archon dostaje od razu rzut z karty (parter i poddasze)', async () => {
    const d = { ...pusteDane('x', 'Dom w anyżku 7 (E) OZE'), url: 'https://www.archon.pl/projekty-domow/projekt-dom-w-anyzku-7-e-oze-mb6d28f8ec3c93' };
    const { id: _pomin, ...bezId } = d;
    const id = await utworzProjekt(bezId);
    const rz = await db.rzuty.where('projektId').equals(id).toArray();
    expect(rz.map((r) => r.kondygnacja).sort()).toEqual(['parter', 'poddasze']);
    for (const r of rz) { expect(r.sciany.length).toBeGreaterThan(10); expect(r.schody?.length).toBe(1); }
  });
});
