import { defineConfig } from '@playwright/test';

const firefox = process.env.BROWSER === 'firefox';
/**
 * Chromium tests the site as it runs on a host that sets our headers (multi-threaded engine, strict security policy).
 * Firefox tests it on a host that does not, because Playwright's Firefox cannot open pages with those headers.
 */
const PORT = firefox ? 4178 : 4179;
/** The link shortener with its server part. */
process.env.LINKS_PORT ??= firefox ? '4186' : '4187';

export default defineConfig({
  globalSetup: './tests/setup.ts',
  testDir: 'tests',
  // The widget has tests of its own, see playwright.widget.config.ts.
  testIgnore: 'widget/**',
  fullyParallel: true,
  workers: 8,
  timeout: 60_000,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`, acceptDownloads: true, serviceWorkers: 'block',
    // The question about statistics is already answered, so it is not in the way. publish.spec.ts tests it.
    storageState: { cookies: [], origins: [{ origin: `http://localhost:${PORT}`, localStorage: [{ name: 'statistics', value: JSON.stringify({ ok: false, at: Date.now() }) }] }] },
  },
  // Firefox is opt-in: npx playwright install firefox && BROWSER=firefox npm test
  projects: [
    firefox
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
  webServer: [
    {
      command: `node scripts/serve.mjs dist --port ${PORT}${firefox ? ' --plain' : ''}`,
      url: `http://localhost:${PORT}`, reuseExistingServer: true, gracefulShutdown: { signal: 'SIGTERM', timeout: 1000 },
    },
    {
      command: `node tests/links-server.mjs ${process.env.LINKS_PORT}`,
      url: `http://localhost:${process.env.LINKS_PORT}/robots.txt`, gracefulShutdown: { signal: 'SIGTERM', timeout: 3000 },
    },
  ],
});
