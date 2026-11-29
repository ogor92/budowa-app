import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';

describe('migracje v4 i v5', () => {
  it('v4: przenosi dane pod nowe id; v5: okna i elewacja do nowych etapów', async () => {
    // Stara baza (v3) z danymi starego projektu.
    const stara = new Dexie('budowa-app');
    stara.version(1).stores({ projekty: 'id', pozycje: '++id, projektId, etap', ceny: '++id, materialId, data', kalkulacje: '++id, projektId, kalkulator' });
    stara.version(2).stores({ planEtapow: 'id, projektId', wydatki: '++id, projektId, etap, data', transze: '++id, projektId, miesiac' });
    stara.version(3).stores({ rzuty: 'id, projektId' });
    await stara.open();
    await stara.table('projekty').put({ id: 'dom-w-anyzku-10', nazwa: 'Dom w anyżku 10', budzetGrosze: 65000000 });
    await stara.table('pozycje').add({ projektId: 'dom-w-anyzku-10', nazwa: 'Bloczek', ilosc: 1, cenaJednGrosze: 1, etap: 'stan-surowy' });
    // v5: z zestawienia → nowe etapy; z kalkulatora elewacji → Elewacja; ręczna – bez zmian.
    await stara.table('pozycje').add({ projektId: 'dom-w-anyzku-10', nazwa: 'Okna z PCW', ilosc: 1, cenaJednGrosze: 0, etap: 'stan-surowy', zrodloIlosci: 'projekt' });
    await stara.table('pozycje').add({ projektId: 'dom-w-anyzku-10', nazwa: 'Zaprawa klejąca ATLAS STOPTER K-10', ilosc: 1, cenaJednGrosze: 0, etap: 'stan-surowy', zrodloIlosci: 'projekt' });
    await stara.table('pozycje').add({ projektId: 'dom-w-anyzku-10', nazwa: 'Klej do styropianu 25 kg', ilosc: 1, cenaJednGrosze: 0, etap: 'stan-surowy', zrodloIlosci: 'kalkulator' });
    await stara.table('pozycje').add({ projektId: 'dom-w-anyzku-10', nazwa: 'Okna z PCW', ilosc: 1, cenaJednGrosze: 0, etap: 'stan-surowy', zrodloIlosci: 'reczna' });
    await stara.table('wydatki').add({ projektId: 'dom-w-anyzku-10', etap: 'inne', kwotaGrosze: 100, data: '2026-11-28', opis: 'x' });
    await stara.table('planEtapow').put({ id: 'dom-w-anyzku-10:dach', projektId: 'dom-w-anyzku-10', etap: 'dach', planGrosze: 5 });
    await stara.table('rzuty').put({ id: 'dom-w-anyzku-10:parter', projektId: 'dom-w-anyzku-10', kondygnacja: 'parter', sciany: [], otwory: [], pokoje: [], wysokosc: 2.8 });
    stara.close();

    const { db } = await import('./schema');
    await db.open();
    expect(await db.projekty.get('dom-w-anyzku-10')).toBeUndefined();
    expect(await db.projekty.get('dom-w-anyzku-7e')).toMatchObject({ nazwa: 'Dom w anyżku 7 (E)', budzetGrosze: 65000000 });
    const poz = await db.pozycje.where('projektId').equals('dom-w-anyzku-7e').toArray();
    expect(poz.map((p) => `${p.nazwa}|${p.zrodloIlosci}|${p.etap}`)).toEqual([
      'Bloczek|undefined|stan-surowy',
      'Okna z PCW|projekt|okna',
      'Zaprawa klejąca ATLAS STOPTER K-10|projekt|elewacja',
      'Klej do styropianu 25 kg|kalkulator|elewacja',
      'Okna z PCW|reczna|stan-surowy',
    ]);
    expect(await db.wydatki.where('projektId').equals('dom-w-anyzku-7e').count()).toBe(1);
    expect(await db.planEtapow.get('dom-w-anyzku-7e:dach')).toMatchObject({ planGrosze: 5 });
    expect(await db.rzuty.get('dom-w-anyzku-7e:parter')).toBeTruthy();
    expect(await db.rzuty.get('dom-w-anyzku-10:parter')).toBeUndefined();
  });
});
