import { defineConfig } from '@playwright/test';

const browser = process.env.BROWSER === 'firefox' ? 'firefox' : 'chromium';
/** Ports and folders of their own, so that both browsers can be tested at the same time. */
process.env.WIDGET_PORT ??= browser === 'firefox' ? '4197' : '4193';
process.env.WEBSITE_PORT ??= browser === 'firefox' ? '4198' : '4195';
process.env.OUT ??= `test-results/widget-${browser}-out`;
const { WIDGET_PORT, WEBSITE_PORT } = process.env;

/** The widget for other websites, in the finished build: npm run build && npm run test:widget. The site's own tests are in playwright.config.ts. */
export default defineConfig({
  testDir: 'tests/widget',
  outputDir: `test-results/widget-${browser}`,
  fullyParallel: true,
  workers: 8,
  timeout: 60_000,
  // When the widget does not even start, there is no point in waiting for all of them.
  maxFailures: 12,
  reporter: 'list',
  projects: [{ name: browser, use: { browserName: browser, acceptDownloads: true, actionTimeout: 10_000 } }],
  // A port of its own, so that a demo that is still open does not answer with an older build.
  webServer: [
    { command: `node scripts/serve.mjs dist --port ${WIDGET_PORT}`, url: `http://localhost:${WIDGET_PORT}/widget.js`, gracefulShutdown: { signal: 'SIGTERM', timeout: 1000 } },
    { command: `node tests/widget/website.mjs ${WEBSITE_PORT}`, url: `http://127.0.0.1:${WEBSITE_PORT}`, gracefulShutdown: { signal: 'SIGTERM', timeout: 1000 } },
  ],
});
