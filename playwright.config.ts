import { defineConfig } from '@playwright/test';

const PORT = process.env.PORT ?? '4179';

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  workers: 8,
  timeout: 60_000,
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}`, acceptDownloads: true },
  // Firefox is opt-in: npx playwright install firefox && BROWSER=firefox npm test
  projects: [
    process.env.BROWSER === 'firefox'
      ? {
          name: 'firefox',
          use: {
            browserName: 'firefox',
            // Firefox saves WebP, AVIF and PDF and then also opens them in a tab, which hides the download from Playwright.
            launchOptions: { firefoxUserPrefs: { 'browser.download.viewableInternally.enabledTypes': '', 'pdfjs.disabled': true } },
          },
        }
      : { name: 'chromium', use: { browserName: 'chromium' } },
  ],
  webServer: { command: `npx vite preview --port ${PORT} --strictPort`, url: `http://localhost:${PORT}`, reuseExistingServer: true },
});
