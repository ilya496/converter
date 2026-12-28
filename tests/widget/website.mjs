/** A website that shows whatever HTML is in its address: /?html=…&isolated. A real server, because browsers treat made-up answers as public pages, which may not load anything from this computer. */
import http from 'node:http';

http.createServer((req, res) => {
  const { searchParams: q } = new URL(req.url, 'http://x');
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', ...(q.has('isolated') ? { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' } : {}) });
  res.end(`<!doctype html>${q.get('html') ?? ''}`);
}).listen(Number(process.argv[2]), '127.0.0.1');
