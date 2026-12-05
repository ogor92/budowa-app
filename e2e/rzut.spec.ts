import { test, expect, type Page } from '@playwright/test';

// Rzut wbudowanego projektu (Dom w anyżku 7 (E)) w prawdziwej przeglądarce:
// wzór z karty wstawia się sam, brak błędów w konsoli, napisy nie nachodzą na siebie.
// Zrzuty: test-results/zrzuty/ (do obejrzenia).

async function otworzRzut(page: Page, kondygnacja: 'parter' | 'poddasze', bledy: string[]) {
  page.on('console', (m) => { if (m.type() === 'error') bledy.push(m.text()); });
  page.on('pageerror', (e) => bledy.push(e.message));
  await page.goto(`./#/rzut/${kondygnacja}`);
  await expect(page.getByRole('tab', { name: kondygnacja === 'parter' ? 'Parter' : 'Poddasze' })).toHaveAttribute('aria-selected', 'true', { timeout: 20_000 });
  await page.waitForTimeout(1500); // dopasowanie widoku
}

/** Pary napisów SVG rzutu, których prostokąty nachodzą na siebie (więcej niż 2 px). */
async function nachodzaceNapisy(page: Page) {
  return page.evaluate(() => {
    const svg = [...document.querySelectorAll('svg')].sort((a, b) => b.getBoundingClientRect().width * b.getBoundingClientRect().height - a.getBoundingClientRect().width * a.getBoundingClientRect().height)[0];
    const t = [...svg.querySelectorAll('text')].filter((e) => e.textContent?.trim() && getComputedStyle(e).display !== 'none' && Number(getComputedStyle(e).opacity) > 0.2)
      .map((e) => ({ tekst: e.textContent!.trim(), r: e.getBoundingClientRect() }));
    const wynik: string[] = [];
    for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) {
      const a = t[i].r, b = t[j].r;
      const dx = Math.min(a.right, b.right) - Math.max(a.left, b.left), dy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (dx > 2 && dy > 2) wynik.push(`„${t[i].tekst}” × „${t[j].tekst}”`);
    }
    return { liczba: t.length, wynik };
  });
}

for (const k of ['parter', 'poddasze'] as const) {
  test(`rzut z karty – ${k}`, async ({ page }) => {
    const bledy: string[] = [];
    await otworzRzut(page, k, bledy);
    await page.screenshot({ path: `test-results/zrzuty/rzut-${k}.png` });
    expect(bledy, bledy.join('\n')).toEqual([]);
    // Wzór z karty wstawiony sam (bez okienka „Wgraj zrzut”).
    await expect(page.getByText('Wczytaj rzut z projektu')).toHaveCount(0);
    const n = await nachodzaceNapisy(page);
    expect(n.liczba).toBeGreaterThan(20);
    expect(n.wynik, n.wynik.join('\n')).toEqual([]);
  });
}

test('Parter i Poddasze mają osobną historię cofania', async ({ page }) => {
  const bledy: string[] = [];
  await otworzRzut(page, 'parter', bledy);
  const zestawienie = () => page.locator('text=Zestawienie · parter').locator('xpath=..').innerText();
  const przed = await zestawienie();
  // Nowa ściana na parterze (narzędzie Ściana, przeciągnięcie w pustym miejscu obok rzutu).
  await page.keyboard.press('w');
  const plotno = page.locator('svg').filter({ has: page.locator('text') }).first();
  const b = (await plotno.boundingBox())!;
  await page.mouse.move(b.x + 60, b.y + b.height - 120);
  await page.mouse.down();
  await page.mouse.move(b.x + 160, b.y + b.height - 120, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(600);
  const po = await zestawienie();
  expect(po).not.toEqual(przed);
  // Poddasze: Ctrl+Z nie może cofnąć ściany narysowanej na parterze.
  await page.getByRole('tab', { name: 'Poddasze' }).click();
  await page.waitForTimeout(800);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(800);
  await page.getByRole('tab', { name: 'Parter' }).click();
  await page.waitForTimeout(1200);
  expect(await zestawienie()).toEqual(po);
  expect(bledy, bledy.join('\n')).toEqual([]);
});

test('Meble: łóżko wstawione przy ścianie, zmiana rozmiaru, kontrole przejść', async ({ page }) => {
  const bledy: string[] = [];
  await otworzRzut(page, 'poddasze', bledy);
  // pokój 2.1 (lewy górny) – położenie numeru odczytane na warstwie Ściany (na warstwie Meble numerów nie ma)
  const nr = (await page.locator('svg text', { hasText: /^2\.1$/ }).first().boundingBox())!;
  await page.getByRole('tab', { name: 'Meble' }).click();
  await page.getByRole('button', { name: /Łóżko podwójne/ }).click();
  // klik ~0,4 m od lewej ściany – łóżko obraca się wezgłowiem do niej
  await page.mouse.click(nr.x + nr.width / 2 - 75, nr.y + 40);
  await page.waitForTimeout(400);
  const panel = page.getByRole('complementary', { name: 'Właściwości' });
  await expect(panel.getByRole('heading', { name: 'Łóżko podwójne' })).toBeVisible();
  await expect(panel.getByRole('button', { name: '160×200' })).toHaveAttribute('aria-pressed', 'true');
  await expect(panel.getByText(/Wezgłowie: 1,41 m – można usiąść/)).toBeVisible();
  await panel.getByRole('button', { name: '180×200' }).click();
  await expect(panel.getByRole('button', { name: '180×200' })).toHaveAttribute('aria-pressed', 'true');
  await expect(panel.getByText(/Przejście z lewej: \d+ cm/)).toBeVisible();
  await page.screenshot({ path: 'test-results/zrzuty/meble-poddasze.png' });
  // Podgląd 3D pokoju: łóżko jako prawdziwy model (GLB), meble w pokoju, wysokości, widoki; potem powrót do rzutu
  const model = page.waitForResponse((r) => r.url().endsWith('/meble/lozko2.glb'));
  await panel.getByRole('button', { name: 'Podgląd 3D pokoju' }).click();
  expect((await model).status()).toBe(200);
  await expect(panel.getByText('180×200')).toBeVisible();
  await expect(panel.getByText('Ścianka kolankowa 1,41 m, dach 40° – skos z karty projektu.')).toBeVisible();
  await expect(page.locator('.p3d-miara', { hasText: '1,41 m' })).toBeVisible();
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'test-results/zrzuty/pokoj-3d.png' });
  await page.getByRole('button', { name: 'Z wejścia' }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/zrzuty/pokoj-3d-wejscie.png' });
  await page.getByRole('button', { name: 'Z góry' }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/zrzuty/pokoj-3d-gora.png' });
  await panel.getByRole('button', { name: 'Wróć do rzutu' }).click();
  await page.mouse.click(nr.x + nr.width / 2 - 75 + 40, nr.y + 40);
  await expect(panel.getByRole('heading', { name: 'Łóżko podwójne' })).toBeVisible();
  // R obraca, Ctrl+Z cofa, Delete usuwa
  await page.keyboard.press('r');
  await expect(panel.getByRole('button', { name: '0°', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Delete');
  await expect(panel.getByRole('heading', { name: 'Brak mebli' })).toBeVisible();
  expect(bledy, bledy.join('\n')).toEqual([]);
});

test('Ściany: zaznaczony pokój → podgląd 3D pokoju i powrót', async ({ page }) => {
  const bledy: string[] = [];
  await otworzRzut(page, 'poddasze', bledy);
  const nr = (await page.locator('svg text', { hasText: /^2\.1$/ }).first().boundingBox())!;
  await page.mouse.click(nr.x + nr.width / 2, nr.y + 60);
  const panel = page.getByRole('complementary', { name: 'Właściwości' });
  await panel.getByRole('button', { name: 'Podgląd 3D pokoju' }).click();
  await expect(page.locator('.p3d-head')).toBeVisible();
  await expect(panel.getByText('Ścianka kolankowa 1,41 m, dach 40° – skos z karty projektu.')).toBeVisible();
  await page.screenshot({ path: 'test-results/zrzuty/pokoj-3d-ze-scian.png' });
  await panel.getByRole('button', { name: 'Wróć do rzutu' }).click();
  await expect(page.locator('.p3d-head')).toHaveCount(0);
  expect(bledy, bledy.join('\n')).toEqual([]);
});

test('Meble: cena przy meblu → kosztorys (etap Wykończenie)', async ({ page }) => {
  const bledy: string[] = [];
  await otworzRzut(page, 'poddasze', bledy);
  const nr = (await page.locator('svg text', { hasText: /^2\.1$/ }).first().boundingBox())!;
  await page.getByRole('tab', { name: 'Meble' }).click();
  await page.getByRole('button', { name: /Łóżko podwójne/ }).click();
  await page.mouse.click(nr.x + nr.width / 2 - 75, nr.y + 40);
  const panel = page.getByRole('complementary', { name: 'Właściwości' });
  const cena = panel.getByLabel('Cena za sztukę brutto');
  await cena.fill('1999,50');
  await cena.press('Enter');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/zrzuty/meble-cena.png' });
  await page.mouse.click(400, 640); // puste miejsce obok budynku – odznacza mebel
  await expect(panel.getByText('1 z 1')).toBeVisible();
  await panel.getByRole('button', { name: 'Dodaj do kosztorysu' }).click();
  await expect(panel.getByText('✓ dodano')).toBeVisible();
  await page.screenshot({ path: 'test-results/zrzuty/meble-kosztorys.png' });
  await page.goto('./#/kosztorys');
  const wiersz = page.getByRole('row', { name: /Łóżko podwójne 160 × 200 – meble, poddasze/ });
  await expect(wiersz).toHaveCount(1); // jedna pozycja (drugi napis to ukryty wydruk)
  await expect(wiersz).toContainText('1 999,50');
  await page.screenshot({ path: 'test-results/zrzuty/kosztorys-meble.png' });
  expect(bledy, bledy.join('\n')).toEqual([]);
});

test('Meble: kuchnia – szafki w rzędzie przy ścianie, 3D kuchni', async ({ page }) => {
  const bledy: string[] = [];
  await otworzRzut(page, 'parter', bledy);
  const kuch = (await page.locator('svg text', { hasText: 'Kuchnia' }).first().boundingBox())!;
  await page.getByRole('tab', { name: 'Meble' }).click();
  await page.getByRole('button', { name: 'Kuchnia', exact: true }).click();
  const x = kuch.x + kuch.width / 2 - 66, y0 = kuch.y + kuch.height / 2; // ok. 25 cm od lewej ściany, z dala od górnej
  for (const [n, dy] of [['Zlew w szafce', 0], ['Płyta z piekarnikiem', 30], ['Szafka z szufladami', 56], ['Lodówka', -34]] as [string, number][]) {
    await page.getByRole('button', { name: new RegExp(n) }).click();
    await page.mouse.click(x, y0 + dy);
    await page.waitForTimeout(150);
  }
  const panel = page.getByRole('complementary', { name: 'Właściwości' });
  await expect(panel.getByRole('heading', { name: 'Lodówka' })).toBeVisible();
  await expect(panel.getByRole('button', { name: '270°' })).toHaveAttribute('aria-pressed', 'true'); // tyłem do lewej ściany
  await expect(panel.getByText(/Nachodzi/)).toHaveCount(0);
  await page.screenshot({ path: 'test-results/zrzuty/kuchnia-rzut.png' });
  await panel.getByRole('button', { name: 'Podgląd 3D pokoju' }).click();
  await expect(page.locator('.p3d-head')).toContainText('Kuchnia');
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'test-results/zrzuty/kuchnia-3d.png' });
  expect(bledy, bledy.join('\n')).toEqual([]);
});

test('3D całego poddasza: ściany ze skosem dachu', async ({ page }) => {
  const bledy: string[] = [];
  await otworzRzut(page, 'poddasze', bledy);
  await page.getByRole('tab', { name: '3D' }).click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/zrzuty/poddasze-3d.png' });
  expect(bledy, bledy.join('\n')).toEqual([]);
});
