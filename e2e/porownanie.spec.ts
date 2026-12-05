import { test, expect } from '@playwright/test';

// Porównanie z Archon – ilości: wynik kalkulatora bloczków dodany do kosztorysu pojawia się jako powierzchnia muru (m²).
test('Porównanie: mur z kalkulatora bloczków w m²', async ({ page }) => {
  const bledy: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') bledy.push(m.text()); });
  page.on('pageerror', (e) => bledy.push(e.message));
  await page.goto('./#/kalkulatory/bloczki');
  await page.getByRole('button', { name: 'Dodaj do kosztorysu' }).click();
  await page.waitForTimeout(500);
  await page.goto('./#/porownanie');
  await page.getByRole('tab', { name: 'Ilości materiałów' }).click();
  const wiersz = page.getByRole('row', { name: /Ściany z bloczków/ });
  await expect(wiersz).toContainText('140,51 m²'); // 899,26 szt. ÷ 6,4
  await expect(wiersz).not.toContainText('brak danych');
  await page.screenshot({ path: 'test-results/zrzuty/porownanie-ilosci.png' });
  expect(bledy, bledy.join('\n')).toEqual([]);
});
