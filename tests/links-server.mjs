/**
 * Runs the real server part of the link shortener with an empty database, for links.spec.ts.
 * Instead of Cloudflare's name service it asks a made-up one, so the tests need no internet and can invent dangerous websites.
 * node tests/links-server.mjs PORT
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { join, resolve } from 'node:path';

const port = Number(process.argv[2]);
const dir = resolve(`node_modules/.cache/links-${port}`);
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });

const asked = new Map();
const names = http.createServer((req, res) => {
  const host = new URL(req.url, 'http://x').searchParams.get('name') ?? '';
  const times = (asked.get(host) ?? 0) + 1;
  asked.set(host, times);
  if (host.startsWith('silent.')) return res.writeHead(500).end();
  const bad = host.startsWith('scam.') || (host.startsWith('turns-bad.') && times > 1);
  res.setHeader('Content-Type', 'application/dns-json');
  res.end(JSON.stringify(host.startsWith('nowhere.') ? { Status: 3 } : { Status: 0, Answer: [{ name: host, type: 1, TTL: 60, data: bad ? '0.0.0.0' : '192.0.2.1' }] }));
});
await new Promise((ok) => names.listen(0, '127.0.0.1', ok));

// The same settings as the real site, except that starting does not build it again.
const { build, ...config } = JSON.parse(readFileSync('wrangler.jsonc', 'utf8').replace(/^\s*\/\/.*$/gm, ''));
writeFileSync(join(dir, 'wrangler.json'), JSON.stringify({ ...config, main: resolve(config.main), assets: { ...config.assets, directory: resolve(config.assets.directory) } }));
const child = spawn('node_modules/.bin/wrangler', [
  'dev', '--config', join(dir, 'wrangler.json'), '--port', String(port), '--inspector-port', String(port + 20), '--persist-to', join(dir, 'state'), '--log-level', 'error', '--show-interactive-dev-session', 'false',
  '--var', `RESOLVER:http://127.0.0.1:${names.address().port}/`, '--var', 'RECHECK:1500', '--var', 'ADMIN_KEY:owner-of-the-site',
], { stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => child.kill('SIGTERM'));
child.on('exit', (code) => process.exit(code ?? 0));
