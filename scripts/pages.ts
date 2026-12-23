import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { build, type Plugin } from 'vite';
import { HEADERS } from './headers.ts';

/** Everything that handles files only ever runs in the browser. */
const withoutWorkspace: Plugin = {
  name: 'without-workspace',
  enforce: 'pre',
  resolveId: (id) => (id.endsWith('/workspace.ts') ? '\0workspace' : undefined),
  load: (id) => (id === '\0workspace' ? 'export {}' : undefined),
};

/**
 * Renders every page to finished HTML at build time, so it shows before any script has loaded.
 * Also writes the service worker and the headers file.
 */
export function pages(): Plugin {
  return {
    name: 'pages',
    apply: (config, { command }) => command === 'build' && !config.build?.ssr,
    async closeBundle() {
      const out = 'node_modules/.cache/pages';
      await build({
        configFile: false, logLevel: 'error', plugins: [withoutWorkspace, svelte()],
        build: { ssr: 'src/entry-server.ts', outDir: out, emptyOutDir: true },
      });
      const { page, slugs } = (await import(`${pathToFileURL(`${out}/entry-server.js`).href}?${Date.now()}`)) as typeof import('../src/entry-server.ts');

      let shell = readFileSync('dist/index.html', 'utf8');
      const styles = /<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/.exec(shell)!;
      // The styles go into the page itself. The disabled link is not downloaded; it tells later chunks the styles are there.
      shell = shell.replace(styles[0], () => `<style>${readFileSync(`dist${styles[1]}`, 'utf8')}</style><link rel="stylesheet" href="${styles[1]}" disabled>`);

      for (const slug of ['', ...slugs]) {
        const { head, body } = page(slug);
        const html = shell.replace('<!--head-->', () => head).replace('<div id="app">', `<div id="app" data-page="${slug}">`).replace('<!--body-->', () => body);
        if (slug) mkdirSync(`dist/${slug}`, { recursive: true });
        writeFileSync(slug ? `dist/${slug}/index.html` : 'dist/index.html', html);
      }

      const assets = readdirSync('dist/assets').map((f) => `/assets/${f}`);
      const small = assets.filter((f) => /\/(index|workspace|archivo-ui|convert\.worker|image|data)-/.test(f));
      const home = readFileSync('dist/index.html', 'utf8');
      const version = createHash('sha256').update(home + assets.join()).digest('hex').slice(0, 12);
      writeFileSync('dist/sw.js', readFileSync('scripts/sw.js', 'utf8')
        .replace('__VERSION__', version)
        .replace("'__SMALL__'", JSON.stringify(['/', '/icon.svg', ...small]).slice(1, -1))
        .replace("'__ASSETS__'", JSON.stringify(assets).slice(1, -1)));
      writeFileSync('dist/_headers', `/*\n${Object.entries(HEADERS).map(([k, v]) => `  ${k}: ${v}`).join('\n')}\n\n/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n\n/pdfjs-*\n  Cache-Control: public, max-age=31536000, immutable\n`);
    },
  };
}
