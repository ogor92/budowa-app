import { defineConfig, devices } from '@playwright/test';

// Testy w prawdziwej przeglądarce (rzut, wygląd). Uruchomienie: npm run test:e2e
// Zrzuty ekranu lądują w test-results/zrzuty – Claude je ogląda, żeby sprawdzić rysunek.
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  fullyParallel: false,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5173/',
    viewport: { width: 1600, height: 960 },
    colorScheme: 'dark',
    locale: 'pl-PL',
    // Lokalnie (sesja Claude) jest systemowy Chrome; w CI – chromium z `npx playwright install`.
    ...(process.env.PW_CHROME ? { launchOptions: { executablePath: process.env.PW_CHROME } } : {}),
  },
  projects: [
    { name: 'pc', use: { ...devices['Desktop Chrome'], viewport: { width: 1600, height: 960 } } },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173/',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
