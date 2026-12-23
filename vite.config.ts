import { cpSync, readFileSync } from 'node:fs';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, type Plugin } from 'vite';
import { headers, ISOLATION } from './scripts/headers.ts';
import { packed } from './scripts/packed.ts';
import { pages } from './scripts/pages.ts';
import { adsLive, ANALYTICS } from './src/lib/site.ts';

const PDFJS = `pdfjs-${JSON.parse(readFileSync('node_modules/pdfjs-dist/package.json', 'utf8')).version}`;

/** pdf.js loads its fonts, character maps and decoders by address, so they need fixed names. */
function pdfjsAssets(): Plugin {
  return {
    name: 'pdfjs-assets',
    buildStart() {
      for (const dir of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) cpSync(`node_modules/pdfjs-dist/${dir}`, `public/${PDFJS}/${dir}`, { recursive: true });
    },
  };
}

export default defineConfig({
  plugins: [packed(), pdfjsAssets(), svelte(), pages()],
  define: { __PDFJS__: JSON.stringify(PDFJS) },
  worker: { format: 'es' },
  // These find their own workers or .wasm files relative to themselves, which pre-bundling breaks.
  optimizeDeps: { exclude: ['@ffmpeg/ffmpeg', '@jsquash/avif', '@jsquash/webp'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000, modulePreload: { polyfill: false } },
  server: { headers: ISOLATION },
  preview: { headers: headers(adsLive, ANALYTICS !== '') },
});
