/**
 * Serves a finished build the way a good static host does: compressed, with the headers from dist/_headers.
 * node scripts/serve.mjs [folder] [--port 4179] [--plain]   (--plain imitates a host that cannot set headers)
 */
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import http from 'node:http';
import { extname, join, normalize } from 'node:path';
import { pathToFileURL } from 'node:url';
import { brotliCompressSync, constants } from 'node:zlib';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain',
  '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.woff2': 'font/woff2',
};

/** Reads the format shared by Netlify and Cloudflare Pages. */
function readRules(root) {
  const rules = [];
  const file = join(root, '_headers');
  if (!existsSync(file)) return rules;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (line.startsWith('/')) rules.push({ prefix: line.trim().replace(/\*$/, ''), headers: [] });
    else if (line.trim()) rules.at(-1).headers.push([line.slice(0, line.indexOf(':')).trim(), line.slice(line.indexOf(':') + 1).trim()]);
  }
  return rules;
}

export function serve(root, port, plain = false) {
  const rules = plain ? [] : readRules(root);
  const packed = new Map();
  const server = http.createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = join(root, normalize(path));
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!file.startsWith(normalize(root)) || !existsSync(file)) return res.writeHead(404).end('Not found');
    for (const r of rules) if (path.startsWith(r.prefix)) for (const [k, v] of r.headers) res.setHeader(k, v);
    const type = TYPES[extname(file)] ?? 'application/octet-stream';
    res.setHeader('Content-Type', type);
    if (/text|json|svg/.test(type) && /\bbr\b/.test(req.headers['accept-encoding'] ?? '')) {
      if (!packed.has(file)) packed.set(file, brotliCompressSync(readFileSync(file), { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }));
      return res.writeHead(200, { 'Content-Encoding': 'br', 'Content-Length': packed.get(file).length }).end(packed.get(file));
    }
    res.setHeader('Content-Length', statSync(file).size);
    createReadStream(file).pipe(res);
  });
  return new Promise((ok) => server.listen(port, () => ok(server)));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const port = args.includes('--port') ? Number(args[args.indexOf('--port') + 1]) : 4179;
  const root = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--port') ?? 'dist';
  await serve(root, port, args.includes('--plain'));
  console.log(`http://localhost:${port}`);
}
