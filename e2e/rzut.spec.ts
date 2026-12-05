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
