import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import type { Plugin } from 'vite';

/**
 * `import { url, size } from 'x.wasm?packed'` ships a file gzipped, to be unpacked in the browser.
 * Many hosts send .wasm files uncompressed, and some refuse files over 25 MB.
 */
export function packed(): Plugin {
  const PREFIX = '\0packed:';
  let serve = false;
  return {
    name: 'packed',
    enforce: 'pre',
    configResolved(c) { serve = c.command === 'serve'; },
    async resolveId(id, importer) {
      if (!id.endsWith('?packed')) return;
      const found = await this.resolve(id.slice(0, -7), importer, { skipSelf: true });
      return found && PREFIX + found.id.split('?')[0] + '.js';
    },
    load(id) {
      if (!id.startsWith(PREFIX)) return;
      const path = id.slice(PREFIX.length, -3);
      if (serve) return `import url from ${JSON.stringify(path + '?url')}; export { url }; export const size = ${statSync(path).size};`;
      const raw = readFileSync(path);
      const cache = 'node_modules/.cache/packed';
      const file = `${cache}/${createHash('sha256').update(raw).digest('hex').slice(0, 16)}`;
      if (!existsSync(file)) {
        mkdirSync(cache, { recursive: true });
        writeFileSync(file, gzipSync(raw, { level: 9 }));
      }
      const source = readFileSync(file);
      // Not named .gz: some servers would then unpack it themselves.
      const ref = this.emitFile({ type: 'asset', name: `${path.includes('core-mt') ? 'ffmpeg-threads' : path.includes('ffmpeg') ? 'ffmpeg' : path.endsWith('.onnx') ? (path.includes('upscale') ? 'upscale-graph' : 'cutout-graph') : 'cutout-engine'}.bin`, source });
      return `export const url = import.meta.ROLLUP_FILE_URL_${ref}; export const size = ${source.length};`;
    },
  };
}
