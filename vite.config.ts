import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { allPairs, pageMeta } from './src/lib/pairs.ts';

/** pdf.js loads its fonts, character maps and decoders by URL at runtime. */
function pdfjsAssets(): Plugin {
  return {
    name: 'pdfjs-assets',
    buildStart() {
      for (const dir of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
        cpSync(`node_modules/pdfjs-dist/${dir}`, `public/pdfjs/${dir}`, { recursive: true });
      }
    },
  };
}

/** Writes a real HTML file for every converter, so /heic-to-jpg works on any static host. */
function converterPages(): Plugin {
  return {
    name: 'converter-pages',
    apply: 'build',
    closeBundle() {
      const html = readFileSync('dist/index.html', 'utf8');
      for (const pair of allPairs()) {
        const { title, description } = pageMeta(pair);
        mkdirSync(`dist/${pair.slug}`, { recursive: true });
        writeFileSync(
          `dist/${pair.slug}/index.html`,
          html
            .replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
            .replace(/(name="description" content=")[^"]*/, `$1${description}`),
        );
      }
    },
  };
}

export default defineConfig({
  plugins: [pdfjsAssets(), svelte(), converterPages()],
  worker: { format: 'es' },
  // These locate their own workers or .wasm files relative to themselves, which pre-bundling breaks.
  optimizeDeps: { exclude: ['@ffmpeg/ffmpeg', '@jsquash/avif', '@jsquash/webp'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
});
