/** Builds the converter for other websites into the finished site: /widget.js, the frame it opens, and the page where a widget is put together. */
import { cpSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { build } from 'vite';
import { headers } from './headers.ts';
import { packed } from './packed.ts';

const PDFJS = `pdfjs-${JSON.parse(readFileSync('node_modules/pdfjs-dist/package.json', 'utf8')).version}`;

export async function widget(dist: string) {
  const out = resolve(dist);
  await build({
    configFile: false, logLevel: 'error', root: 'src/widget', base: '/widget/', publicDir: false,
    plugins: [packed(), svelte({ configFile: resolve('svelte.config.js') })],
    define: { __PDFJS__: JSON.stringify(PDFJS) },
    worker: { format: 'es', plugins: () => [packed()] },
    build: {
      target: 'es2022', outDir: `${out}/widget`, emptyOutDir: true, chunkSizeWarningLimit: 4000, modulePreload: { polyfill: false },
      rollupOptions: { input: ['frame', 'builder'].map((f) => resolve(`src/widget/${f}.html`)) },
    },
  });
  await build({
    configFile: false, logLevel: 'error', publicDir: false,
    build: { target: 'es2022', outDir: out, emptyOutDir: false, lib: { entry: resolve('src/widget/element.ts'), formats: ['iife'], name: 'Pleat', fileName: () => 'widget.js' } },
  });
  // pdf.js loads these by address.
  for (const dir of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) cpSync(`node_modules/pdfjs-dist/${dir}`, `${out}/widget/${PDFJS}/${dir}`, { recursive: true });
}

/**
 * Every website may show the widget, but nothing else of this site. So its files get headers of their own in place of the usual ones ("!" removes one).
 * They are as strict as those of the site without ads and statistics, which stops the widget from sending files anywhere.
 */
export function widgetRules(usual: Record<string, string>, forever: string): string {
  const own: Record<string, string> = { ...headers(false, false), 'Cross-Origin-Resource-Policy': 'cross-origin' };
  own['Content-Security-Policy'] = own['Content-Security-Policy'].replace("frame-ancestors 'none'", 'frame-ancestors *');
  delete own['Cross-Origin-Opener-Policy'];
  return [
    '/widget.js\n  Cross-Origin-Resource-Policy: cross-origin',
    `/widget/*\n${Object.keys(usual).map((k) => `  ! ${k}\n`).join('')}${Object.entries(own).map(([k, v]) => `  ${k}: ${v}`).join('\n')}`,
    `/widget/assets/*\n${forever}`, `/widget/pdfjs-*\n${forever}`,
  ].join('\n\n');
}
