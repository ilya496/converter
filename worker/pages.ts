/** The few pages a short link can show instead of leading on. They stand alone, so they load at once. */
const safe = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const frame = (title: string, body: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="robots" content="noindex">
<link rel="icon" href="/favicon.ico?v=2">
<title>${safe(title)} | Pleat</title>
<style>
:root{color-scheme:light dark;--paper:light-dark(#edf0ee,#111412);--card:light-dark(#fff,#1a1e1c);--ink:light-dark(#17201d,#edf2ef);--muted:light-dark(#53605a,#a0ada6)}
*{box-sizing:border-box}
body{margin:0;min-height:100svh;display:grid;place-items:center;padding:1.5rem;background:var(--paper);color:var(--ink);font:1.05rem/1.5 system-ui,sans-serif}
main{width:min(36rem,100%);display:grid;gap:1rem;padding:clamp(1.5rem,5vw,2.75rem);background:var(--card);clip-path:polygon(0 0,calc(100% - 2.5rem) 0,100% 2.5rem,100% 100%,0 100%);position:relative}
main::after{content:"";position:absolute;top:0;right:0;width:2.5rem;height:2.5rem;background:#ffd21f;clip-path:polygon(0 0,100% 100%,0 100%)}
h1{margin:0;padding-right:2rem;font-size:clamp(1.5rem,5vw,2rem);line-height:1.15;letter-spacing:-.02em}
p{margin:0}
.to{padding:.8rem 1rem;background:var(--paper);overflow-wrap:anywhere}
.to b{font-size:1.15rem;display:block}
.row{display:flex;flex-wrap:wrap;gap:.75rem 1.25rem;align-items:center}
.go{padding:.75rem 1.4rem;background:#ffd21f;color:#17201d;font-weight:700;text-decoration:none;border-radius:6px}
a{color:inherit}
.small{color:var(--muted);font-size:.95rem}
:focus-visible{outline:3px solid light-dark(#1f5dc0,#8fb9ff);outline-offset:2px}
</style>
</head>
<body><main>${body}</main></body>
</html>`;

const home = '<p class="row"><a class="go" href="/url-shortener">Make a short link</a><a href="/">Go to Pleat</a></p>';

export const missing = () => frame('Link not found', `<h1>This short link does not exist</h1><p>Check it for typing mistakes. Short links have no capital letters.</p>${home}`);
export const gone = () => frame('Link turned off', `<h1>This short link was turned off</h1><p>The person who made it has switched it off, so it no longer leads anywhere.</p>${home}`);
export const unsafe = () => frame('Link stopped', `<h1>This short link was stopped</h1><p>It leads to a website that is known for scams or viruses. Do not enter passwords or card details there.</p>${home}`);
export const preview = (short: string, url: string) => {
  const host = new URL(url).hostname;
  return frame('Where this link leads', `<h1>Where this link leads</h1><p>${safe(short)} opens this address:</p><p class="to"><b>${safe(host)}</b>${safe(url)}</p><p class="row"><a class="go" href="${safe(url)}" rel="noopener noreferrer nofollow ugc">Open it</a><a href="mailto:contact@ilytracer.com?subject=${encodeURIComponent(`Bad short link: ${short}`)}">Report this link</a></p><p class="small">Only open it if you know and trust this website.</p>`);
};
