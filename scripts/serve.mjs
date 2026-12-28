/**
 * Serves a finished build the way Cloudflare does: compressed, with the headers from dist/_headers,
 * name.html at /name, and 404.html for anything else.
 * node scripts/serve.mjs [folder] [--port 4179] [--plain]   (--plain imitates a host that cannot set headers)
 */
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import http from 'node:http';
import { extname, join, normalize } from 'node:path';
import { pathToFileURL } from 'node:url';
import { brotliCompressSync, constants } from 'node:zlib';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain',
  '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.png': 'image/png', '.ico': 'image/x-icon', '.xml': 'application/xml', '.webmanifest': 'application/manifest+json',
};

/** Reads the format shared by Netlify and Cloudflare Pages. */
function readRules(root) {
  const rules = [];
  const file = join(root, '_headers');
  if (!existsSync(file)) return rules;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (line.startsWith('/')) rules.push({ prefix: line.trim().replace(/\*$/, ''), headers: [] });
    // "! Name" takes away what an earlier rule has set.
    else if (line.trim().startsWith('!')) rules.at(-1).headers.push([line.trim().slice(1).trim(), null]);
    else if (line.trim()) rules.at(-1).headers.push([line.slice(0, line.indexOf(':')).trim(), line.slice(line.indexOf(':') + 1).trim()]);
  }
  return rules;
}

export function serve(root, port, plain = false) {
  const rules = plain ? [] : readRules(root);
  const packed = new Map();
  const server = http.createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const isFile = (f) => f.startsWith(normalize(root)) && existsSync(f) && statSync(f).isFile();
    const at = (p) => join(root, normalize(p));
    const bare = path.replace(/\/$|\.html$/, '');
    if (path !== '/' && bare !== path && isFile(at(`${bare}.html`))) return res.writeHead(307, { Location: bare === '/index' ? '/' : bare }).end();
    let file = path === '/' ? at('/index.html') : isFile(at(path)) ? at(path) : at(`${path}.html`);
    if (!isFile(file)) {
      res.statusCode = 404;
      file = at('/404.html');
      if (!isFile(file)) return res.end('Not found');
    }
    for (const r of rules) if (path.startsWith(r.prefix)) for (const [k, v] of r.headers) if (v === null) res.removeHeader(k); else res.setHeader(k, v);
    const type = TYPES[extname(file)] ?? 'application/octet-stream';
    res.setHeader('Content-Type', type);
    if (/text|json|svg|xml/.test(type) && /\bbr\b/.test(req.headers['accept-encoding'] ?? '')) {
      if (!packed.has(file)) packed.set(file, brotliCompressSync(readFileSync(file), { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }));
      return res.writeHead(res.statusCode, { 'Content-Encoding': 'br', 'Content-Length': packed.get(file).length }).end(packed.get(file));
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
