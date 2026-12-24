import { cpSync, readFileSync } from 'node:fs';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defaultClientConditions, defineConfig, type Plugin } from 'vite';
import { headers, ISOLATION } from './scripts/headers.ts';
import { packed } from './scripts/packed.ts';
import { pages } from './scripts/pages.ts';
import { LANGUAGES } from './src/lib/languages.ts';
import { adsLive, ANALYTICS } from './src/lib/site.ts';

const PDFJS = `pdfjs-${JSON.parse(readFileSync('node_modules/pdfjs-dist/package.json', 'utf8')).version}`;

const OCR = `ocr-${JSON.parse(readFileSync('node_modules/tesseract.js/package.json', 'utf8')).version}`;

/** pdf.js loads its fonts, character maps and decoders by address, so they need fixed names. */
function fixedNames(): Plugin {
  return {
    name: 'fixed-names',
    buildStart() {
      for (const dir of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) cpSync(`node_modules/pdfjs-dist/${dir}`, `public/${PDFJS}/${dir}`, { recursive: true });
      // The same goes for text recognition: its worker picks one of three engines, and one file for each language.
      cpSync('node_modules/tesseract.js/dist/worker.min.js', `public/${OCR}/worker.min.js`);
      for (const kind of ['relaxedsimd-lstm', 'simd-lstm', 'lstm']) cpSync(`node_modules/tesseract.js-core/tesseract-core-${kind}.wasm.js`, `public/${OCR}/tesseract-core-${kind}.wasm.js`);
      for (const l of Object.keys(LANGUAGES)) cpSync(`node_modules/@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`, `public/${OCR}/${l}.traineddata.gz`);
    },
  };
}

export default defineConfig({
  plugins: [packed(), fixedNames(), svelte(), pages()],
  define: { __PDFJS__: JSON.stringify(PDFJS), __OCR__: JSON.stringify(OCR) },
  // The cutout engine is handed its .wasm file unpacked, so the version that carries its own copy is not needed.
  resolve: { conditions: ['onnxruntime-web-use-extern-wasm', ...defaultClientConditions] },
  worker: { format: 'es', plugins: () => [packed()] },
  // These find their own workers or .wasm files relative to themselves, which pre-bundling breaks.
  optimizeDeps: { exclude: ['@ffmpeg/ffmpeg', '@jsquash/avif', '@jsquash/webp'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000, modulePreload: { polyfill: false } },
  // Short links need the server part: run `npx wrangler dev` next to `npm run dev`.
  server: { headers: ISOLATION, proxy: { '/api/': 'http://localhost:8787', '/s/': 'http://localhost:8787' } },
  preview: { headers: headers(adsLive, ANALYTICS !== '') },
});
