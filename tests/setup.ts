/** Three more builds next to dist/, with a made-up address: one plain, one with a made-up ad account, one with made-up statistics. Built again when dist/ is newer. */
import { execFileSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';

export const SITE = 'https://converter.example';
export const CLIENT = 'ca-pub-1234567890123456';
export const STATS = 'G-TEST123456';
export const BUILDS = {
  search: { dir: 'node_modules/.cache/dist-search', env: { VITE_SITE_URL: SITE, VITE_GA_ID: '' } },
  ads: { dir: 'node_modules/.cache/dist-ads', env: { VITE_SITE_URL: SITE, VITE_ADS_CLIENT: CLIENT, VITE_ADS_SLOTS: '1111111111,2222222222', VITE_GA_ID: '' } },
  stats: { dir: 'node_modules/.cache/dist-stats', env: { VITE_SITE_URL: SITE, VITE_GA_ID: STATS } },
};

export default function setup() {
  const age = (dir: string) => (existsSync(`${dir}/sw.js`) ? statSync(`${dir}/sw.js`).mtimeMs : 0);
  // Vite builds one thing at a time, so these cannot run side by side.
  for (const { dir, env } of Object.values(BUILDS))
    if (age(dir) < age('dist')) execFileSync('node', ['node_modules/vite/bin/vite.js', 'build', '--outDir', dir, '--emptyOutDir', '--logLevel', 'error'], { env: { ...process.env, ...env }, stdio: 'inherit' });
}
