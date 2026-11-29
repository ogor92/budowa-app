// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { dwieKwoty, liczba, parsujArchon, parsujExtradom, parsujKosztyArchon, rozpoznajBiuro } from './importProjektu';

/* Wycinki stron w takim układzie, jak na archon.pl i extradom.pl (29.11.2026, Dom w anyżku 10, Sowa 16 bez garażu). */
const info = '{"info":"","payload":"Objaśnienie {pola} z nawiasami"}';
const dana = (t: string) => `<div class="product-data__item embedded-json__item"><div class="product-data__header collapsed">${t} <span>${info}</span></div><div class="product-data__content"></div></div>`;
const ARCHON = `<html><body><nav><a>Projekty domów do 70 m2 powierzchni zabudowy</a></nav>
<h1>Projekt domu Dom w anyżku 10</h1>
<div class="product-data technical-data-item">
${dana('<div class="product-data__title">Powierzchnia netto domu<br>bez kotłowni</div> 146,96 <span class="inline-block">m²</span>')}
${dana('<div class="product-data__title">Powierzchnia kotłowni</div> 5,57 m²')}
${dana('<div class="product-data__title">Powierzchnia użytkowa (bez schodów)</div> 146,79 m²')}
${dana('<div class="product-data__title">Powierzchnia zabudowy</div> 108,42 m²')}
${dana('<div class="product-data__title">Powierzchnia podłóg</div> 164,04 m²')}
${dana('<div class="product-data__title">Kubatura</div> 752,12 m³')}
${dana('<div class="product-data__title">Powierzchnia dachu</div> 185,42 m²')}
${dana('<div class="product-data__title">Wysokość budynku</div> 8,85 m')}
${dana('<div class="product-data__title">Minimalne wymiary działki</div> 17,0 x 20,0 m')}
${dana('ściany: bloczek z betonu komórkowego H+H 24 cm, styropian Termo Organika 20 cm, tynk')}
${dana('strop: płyta żelbetowa')}
${dana('ścianka kolankowa: 141 cm')}
${dana('dach: dwuspadowy z okapami, nachylenie 40 st. , więźba drewniana, dachówka ceramiczna')}
${dana('kocioł: na pellet + alternatywnie gazowy')}
${dana('ogrzewanie podłogowe: zastosowano we wszystkich pomieszczeniach mieszkalnych')}
</div>
<table class="table table-striped"><thead><tr><th>PARTER<br></th><th title="powierzchnia użytkowa">78,10</th><th> (80,74) </th></tr></thead><tbody>
<tr><td>1. Wiatrołap</td><td>5,70</td><td></td></tr><tr><td>4. Salon + Jadalnia</td><td>30,79</td><td></td></tr><tr><td>7. Spiżarnia</td><td>2,44</td><td>(5,08)</td></tr>
</tbody></table>
<table class="table"><thead><tr><th>PODDASZE</th><th>74,43</th><th>(83,30)</th></tr></thead><tbody>
<tr><td>1. Korytarz</td><td>8,60</td><td></td></tr><tr><td>2. Łazienka</td><td>5,33</td><td>(6,52)</td></tr>
</tbody></table>
<img alt="gotowy projekt Dom w anyżku 10 rzut parteru" src="https://assets.archon.pl/images/products/md9c/parter__11815.gif">
<img alt="gotowy projekt Dom w anyżku 10 rzut poddasza" data-src="/images/poddasze.gif">
<a href="/projekty-domow/projekt-dom-w-anyzku-10-md9c-koszt-budowy-7#product-heading">Więcej o kosztach</a>
</body></html>`;

const KOSZTY = `<html><body><p>Koszty budowy netto (systemem zleconym) na podstawie aktualnych na III kwartał 2026 kosztorysów szczegółowych</p>
<div>I. Stan surowy zamknięty</div>
<div>305&nbsp;500</div>
<div>375&nbsp;900</div>
<div>II. Roboty wykończeniowe</div>
<div>226 900</div>
<div>273 500</div>
<div>III. Szacunkowy koszt instalacji</div>
<div>63 900</div>
<div>77 900</div>
<p>koszt robót budowlanych (system zlecony) + szacunkowy koszt instalacji</p><div>596 300</div>
<div>727 200</div>
<div>I. Sprzęt 14 300 21 500</div>
<div>II. Materiały 254 700 327 800</div>
<div>III. Robocizna 263 400 300 000</div></body></html>`;

const wiersz = (n: string, v: string) => `<div class="details__table-row"><div class="details__table-name-wrap"><div class="details__table-name">${n}<span class="tooltip">Objaśnienie 12 m</span></div></div><div class="details__table-value">${v}</div></div>`;
const pokoje = (tytul: string, rows: [string, string, string][]) => `<div class="layer__plans-room plan__parameters" data-title="${tytul}">
<div class="plan__parameter"><div class="plan__parameter-col1">Powierzchnia (m²)</div>
<div>pomieszczenia</div>
<div>podłogi</div></div>
${rows.map(([a, b, c]) => `<div class="plan__parameter"><div class="plan__parameter-col1">${a}</div><div class="plan__parameter-col2">${b}</div><div class="plan__parameter-col3">${c}</div></div>`).join('')}
<div class="plan__parameter"><div class="plan__parameter-col1">Razem</div>
<div>77,20</div>
<div>77,20</div></div></div>`;
const EXTRADOM = `<html><body><h1>Projekt
  domu
  Sowa 16 bez garażu
  WRL1047</h1>
<p>Powierzchnia zabudowy 105,95 m² Konstrukcja Murowana Szacunkowy koszt SSZ netto 343 000 zł Pokaż więcej</p>
${wiersz('Powierzchnia użytkowa', '136,30 m²')}${wiersz('Powierzchnia zabudowy', '105,95 m²')}${wiersz('Powierzchnia dachu', '155,20 m²')}
${wiersz('Kąt nachylenia dachu', '40°')}${wiersz('Wysokość budynku', '8,45 m')}${wiersz('Szerokość elewacji', '11,07 m')}${wiersz('Długość elewacji', '9,57 m')}
${wiersz('Min. szerokość działki', '19,07 m')}${wiersz('Min. długość działki', '17,57 m')}
<div class="details__table-row"><div class="details__table-name-wrap"><div class="details__table-name">Ogrzewanie główne</div></div>
<div>Paliwo stałe (OZE) - szczegóły Interesuje Cię inne źródło ogrzewania?</div></div>
<div class="details__table-row"><div class="details__table-name-wrap"><div class="details__table-name">Konstrukcja</div></div>
<div>Murowana BUDOWA DOMU Możesz zlecić budowę</div></div>
<div class="details__table-row"><div class="details__table-name-wrap"><div class="details__table-name">Strop</div></div>
<div>Gęstożebrowy</div></div>
${pokoje('Parter', [['1. Wiatrołap', '4,10', ''], ['3. Pokój dzienny + jadalnia', '27,20', ''], ['8. Kotłownia', '7,10', '']])}
${pokoje('Poddasze', [['1. Korytarz', '6,40', '7,10'], ['2. Pokój', '12,30', '15,60']])}
</body></html>`;

describe('import projektu z linku', () => {
  it('rozpoznaje biuro po adresie', () => {
    expect(rozpoznajBiuro('https://www.archon.pl/projekty-domow/x')).toBe('Archon');
    expect(rozpoznajBiuro('https://extradom.pl/projekt-domu-sowa')).toBe('Extradom');
    expect(rozpoznajBiuro('https://archon.pl.oszust.com/x')).toBeNull();
    expect(rozpoznajBiuro('nie link')).toBeNull();
  });

  it('liczby z polskim zapisem', () => {
    expect(liczba('146,79 m²')).toBe(146.79);
    expect(liczba('305 500 zł')).toBe(305500);
    expect(liczba('')).toBe(0);
    expect(dwieKwoty('305 500 375 900')).toEqual([30550000, 37590000]);
    expect(dwieKwoty('63 900 77 900')).toEqual([6390000, 7790000]);
    expect(dwieKwoty('985 000 1 105 000')).toEqual([98500000, 110500000]);
    expect(dwieKwoty('305 500 375')).toBeUndefined();
  });

  it('Archon: dane techniczne, pomieszczenia, rzuty, link do kosztów', () => {
    const w = parsujArchon(ARCHON, 'https://www.archon.pl/projekty-domow/projekt-dom-w-anyzku-10-md9c');
    expect(w.dane.nazwa).toBe('Dom w anyżku 10');
    expect(w.dane.powierzchnie).toMatchObject({ uzytkowaM2: 146.79, nettoBezKotlowniM2: 146.96, kotlowniaM2: 5.57, zabudowyM2: 108.42, kubaturaM3: 752.12, dachuM2: 185.42, wysokoscBudynkuM: 8.85, parterM2: 78.1, poddaszeM2: 74.43 });
    expect(w.dane.minDzialkaM).toBe('17,0 × 20,0');
    expect(w.dane.konstrukcja).toMatchObject({ strop: 'płyta żelbetowa', sciankaKolankowaCm: 141, ogrzewanie: 'kocioł na pellet + alternatywnie gazowy, ogrzewanie podłogowe' });
    expect(w.dane.konstrukcja.sciany).toMatch(/^bloczek z betonu komórkowego H\+H 24 cm/);
    expect(w.dane.katDachu).toBe(40);
    expect(w.dane.pomieszczenia.parter).toEqual([['Wiatrołap', 5.7], ['Salon + Jadalnia', 30.79], ['Spiżarnia', 2.44]]);
    expect(w.dane.podlogaPoddasza?.pomieszczenia).toEqual([['Korytarz', 8.6], ['Łazienka', 6.52]]);
    expect(w.rzuty).toEqual({ parter: 'https://assets.archon.pl/images/products/md9c/parter__11815.gif', poddasze: 'https://www.archon.pl/images/poddasze.gif' });
    expect(w.kosztyUrl).toBe('https://www.archon.pl/projekty-domow/projekt-dom-w-anyzku-10-md9c-koszt-budowy-7');
    expect(w.znaleziono).toMatchObject({ pomParter: 3, pomPoddasze: 2, rzuty: 2 });
  });

  it('Archon: strona kosztów budowy', () => {
    const k = parsujKosztyArchon(KOSZTY, 'Dom w anyżku 10')!;
    expect(k.okres).toBe('III kw. 2026');
    expect(k.etapy.map((e) => [e[0], e[3], e[4]])).toEqual([['ssz', 30550000, 37590000], ['wykonczenie', 22690000, 27350000], ['instalacje', 6390000, 7790000]]);
    expect(k.razem).toEqual([59630000, 72720000]);
    expect(k.materialy).toEqual([25470000, 32780000]);
    expect(k.robocizna).toEqual([26340000, 30000000]);
    expect(k.sprzet).toEqual([1430000, 2150000]);
    expect(parsujKosztyArchon('<html><body>nic</body></html>', 'x')).toBeUndefined();
  });

  it('Extradom: parametry, wymiary, pomieszczenia, koszt SSZ', () => {
    const w = parsujExtradom(EXTRADOM, 'https://www.extradom.pl/projekt-domu-sowa-16-bez-garazu-WRL1047');
    expect(w.dane.nazwa).toBe('Sowa 16 bez garażu WRL1047');
    expect(w.dane.wymiaryM).toEqual({ szerokosc: 11.07, dlugosc: 9.57 });
    expect(w.dane.powierzchnie).toMatchObject({ uzytkowaM2: 136.3, zabudowyM2: 105.95, dachuM2: 155.2, wysokoscBudynkuM: 8.45, parterM2: 38.4, poddaszeM2: 18.7 });
    expect(w.dane.katDachu).toBe(40);
    expect(w.dane.konstrukcja).toMatchObject({ sciany: 'Murowana', strop: 'Gęstożebrowy', ogrzewanie: 'Paliwo stałe (OZE)' });
    expect(w.dane.minDzialkaM).toBe('19,07 × 17,57');
    expect(w.dane.pomieszczenia.parter).toEqual([['Wiatrołap', 4.1], ['Pokój dzienny + jadalnia', 27.2], ['Kotłownia', 7.1]]);
    expect(w.dane.podlogaPoddasza?.pomieszczenia).toEqual([['Korytarz', 7.1], ['Pokój', 15.6]]);
    expect(w.dane.kosztyArchon?.etapy[0].slice(3)).toEqual([34300000, 34300000]);
    expect(w.dane.kosztyArchon?.razem).toBeUndefined();
  });
});
