/** Draws the icons and the link preview picture in public/. Run it again after changing the site's name: node scripts/images.mjs */
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { FORMATS } from '../src/lib/formats.ts';
import { SITE } from '../src/lib/site.ts';

const icon = readFileSync('public/icon.svg', 'utf8');
const font = readFileSync('src/fonts/archivo-ui.woff2').toString('base64');
const browser = await chromium.launch();

async function shot(width, height, html, transparent = false) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<style>@font-face{font-family:A;src:url(data:font/woff2;base64,${font});font-weight:400 780;font-stretch:100% 118%}*{box-sizing:border-box}body{margin:0;font-family:A}svg{display:block;width:100%;height:100%}</style>${html}`);
  await page.evaluate(() => document.fonts.ready);
  const png = await page.screenshot({ omitBackground: transparent });
  await page.close();
  return png;
}

// Phones cut icons into circles and rounded squares, so the yellow reaches the edges and the letter keeps its distance.
const framed = (n) => shot(n, n, `<div style="height:100vh;padding:11%;background:#ffd21f">${icon}</div>`);
writeFileSync('public/apple-touch-icon.png', await framed(180));
for (const n of [192, 512]) writeFileSync(`public/icon-${n}.png`, await framed(n));

const small = await Promise.all([16, 32, 48].map(async (n) => [n, await shot(n, n, icon, true)]));
const head = Buffer.alloc(6 + 16 * small.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(small.length, 4);
let offset = head.length;
small.forEach(([n, png], i) => {
  const at = 6 + 16 * i;
  head.writeUInt8(n, at);
  head.writeUInt8(n, at + 1);
  head.writeUInt16LE(1, at + 4);
  head.writeUInt16LE(32, at + 6);
  head.writeUInt32LE(png.length, at + 8);
  head.writeUInt32LE(offset, at + 12);
  offset += png.length;
});
writeFileSync('public/favicon.ico', Buffer.concat([head, ...small.map(([, png]) => png)]));

const tag = (name, color) => `<span style="padding:12px 26px 10px 18px;background:${color};color:#fff;font-size:34px;font-weight:750;font-stretch:118%;clip-path:polygon(0 0,calc(100% - 16px) 0,100% 16px,100% 100%,0 100%)">${name}</span>`;
writeFileSync('public/og.png', await shot(1200, 630, `
  <div style="height:630px;padding:64px 72px;background:#ffd21f;color:#17201d;display:flex;flex-direction:column;justify-content:space-between">
    <div style="display:flex;align-items:center;gap:18px;font-size:40px;font-weight:780;font-stretch:116%"><div style="width:64px;height:64px;padding:7px;background:#17201d;border-radius:14px">${icon}</div>${SITE.name}</div>
    <div style="font-size:98px;line-height:1.02;font-weight:780;font-stretch:112%;letter-spacing:-0.025em">Convert files.<br>Nothing is uploaded.</div>
    <div style="display:flex;gap:16px">${[['HEIC', '#0d766a'], ['MP4', '#6b3fc6'], ['MP3', '#b8400c'], ['PDF', '#1f5dc0'], ['XLSX', '#3b741c']].map(([n, c]) => tag(n, c)).join('')}<span style="align-self:center;font-size:32px;font-weight:600">+ ${Object.keys(FORMATS).length - 5} more</span></div>
  </div>`));
await browser.close();
