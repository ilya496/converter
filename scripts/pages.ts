import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { build, type Plugin } from 'vite';
import { ADS, adsLive, ANALYTICS, SITE } from '../src/lib/site.ts';
import { headers, isolation } from './headers.ts';
import { widget, widgetRules } from './widget.ts';

/** Everything that handles files only ever runs in the browser. */
const withoutWorkspace: Plugin = {
  name: 'without-workspace',
  enforce: 'pre',
  resolveId: (id) => (/\/workspace\.ts$|\/tools\/\w+\.svelte$/.test(id) ? '\0workspace' : undefined),
  load: (id) => (id === '\0workspace' ? 'export {}' : undefined),
};

/** Typing mistakes here would only show up weeks later, in Google's reports. */
function checkSite() {
  if (SITE.url && !/^https:\/\/[a-z0-9.-]+$/i.test(SITE.url)) throw new Error(`The site address should look like https://example.com, not "${SITE.url}".`);
  if (ADS.client && !/^ca-pub-\d{16}$/.test(ADS.client)) throw new Error(`The AdSense client should look like ca-pub-1234567890123456, not "${ADS.client}".`);
  if (ADS.slots.some((s) => !/^\d{10}$/.test(s))) throw new Error('AdSense ad unit numbers have 10 digits.');
  if (ADS.slots.length && !ADS.client) throw new Error('Ad units need the AdSense client too.');
  if (ANALYTICS && !/^G-[A-Z0-9]{6,12}$/.test(ANALYTICS)) throw new Error(`The Google Analytics ID should look like G-AB12CD34EF, not "${ANALYTICS}".`);
  if (!SITE.url) console.warn('\nThe site has no address yet (url in src/lib/site.ts), so there is no sitemap and links to it show no picture.');
}

const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** What search engines and link previews read. Visitors never see it, so it is not part of the app's script. */
function headTags(slug: string, kind: string, title: string, description: string): string {
  const meta = (name: string, content: string) => `<meta ${name.startsWith('og:') ? 'property' : 'name'}="${name}" content="${attr(content)}" />`;
  const tags = [meta('description', description)];
  if (kind === 'missing') return [...tags, meta('robots', 'noindex')].join('\n    ');
  tags.push(meta('og:type', 'website'), meta('og:site_name', SITE.name), meta('og:title', title), meta('og:description', description));
  if (ADS.client) tags.push(meta('google-adsense-account', ADS.client));
  if (SITE.url) {
    const url = `${SITE.url}/${slug}`;
    tags.push(`<link rel="canonical" href="${url}" />`, meta('og:url', url), meta('og:image', `${SITE.url}/og.png`), meta('og:image:width', '1200'), meta('og:image:height', '630'), meta('twitter:card', 'summary_large_image'));
    const app = {
      '@type': 'WebApplication', name: kind === 'pair' || kind === 'tool' || kind === 'hub' ? title.split(':')[0] : SITE.name, url, description,
      applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript',
      isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    };
    const crumbs = (steps: [string, string][]) => ({
      '@type': 'BreadcrumbList',
      itemListElement: steps.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE.url}/${path}` })),
    });
    const graph =
      kind === 'home' ? [{ '@type': 'WebSite', name: SITE.name, url }, app]
      : kind === 'pair' ? [app, crumbs([['All conversions', 'conversions'], [title.split(' converter')[0], slug]])]
      : kind === 'hub' ? [app, crumbs([['All conversions', 'conversions'], [title.split(':')[0], slug]])]
      : kind === 'tool' ? [app, crumbs([['Tools', '#tools'], [title.split(':')[0], slug]])]
      : [];
    if (graph.length) tags.push(`<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`);
  }
  return tags.join('\n    ');
}

/**
 * Renders every page to finished HTML at build time, so it shows before any script has loaded.
 * Also writes everything that lists or describes the pages: sitemap, service worker, headers and so on.
 */
export function pages(): Plugin {
  let dist = 'dist';
  return {
    name: 'pages',
    apply: (config, { command }) => command === 'build' && !config.build?.ssr,
    configResolved(config) {
      dist = config.build.outDir;
      checkSite();
    },
    async closeBundle() {
      const out = `node_modules/.cache/pages-${createHash('sha256').update(dist).digest('hex').slice(0, 8)}`;
      await build({
        configFile: false, logLevel: 'error', plugins: [withoutWorkspace, svelte()],
        build: { ssr: 'src/entry-server.ts', outDir: out, emptyOutDir: true },
      });
      const { page, slugs } = (await import(`${pathToFileURL(`${out}/entry-server.js`).href}?${Date.now()}`)) as typeof import('../src/entry-server.ts');

      const assets = readdirSync(`${dist}/assets`).map((f) => `/assets/${f}`);
      let shell = readFileSync(`${dist}/index.html`, 'utf8');
      const main = /<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/.exec(shell)!;
      // The styles go into the page itself. The disabled links are not downloaded; they tell later chunks the styles are there.
      const styles = [main[1], ...assets.filter((f) => /\/rest-.*\.css$/i.test(f))];
      shell = shell.replace(main[0], () => `<style>${styles.map((f) => readFileSync(dist + f, 'utf8')).join('')}</style>${styles.map((f) => `<link rel="stylesheet" href="${f}" disabled>`).join('')}`);

      const versions = createHash('sha256').update(assets.join());
      for (const slug of [...slugs, '404']) {
        const { head, body, rest, kind, description } = page(slug);
        const title = /<title>(.*?)<\/title>/.exec(head)![1];
        const html = shell
          .replace('<!--head-->', () => `${head}\n    ${headTags(slug, kind, title, description)}`)
          .replace('<div id="app">', `<div id="app" data-page="${slug}">`).replace('<!--body-->', () => body).replace('<!--rest-->', () => rest);
        // Hosts serve heic-to-jpg.html as /heic-to-jpg. A folder with an index.html would add a redirect to every link.
        writeFileSync(`${dist}/${slug || 'index'}.html`, html);
        versions.update(html);
      }

      // What every visitor gets on the first visit, for working offline: these files, and all files they cannot start without.
      const small = new Set(assets.filter((f) => /\/(index|rest|workspace|archivo-ui|convert\.worker|image|data)-/i.test(f)));
      for (const f of small) if (f.endsWith('.js')) for (const [, name] of readFileSync(dist + f, 'utf8').matchAll(/(?:from|import)\s*["']\.\/([^"']+\.js)["']/g)) small.add(`/assets/${name}`);
      // A script does not start without its styles, which have the same name apart from the hash.
      const chunk = (f: string) => f.replace(/-.{8}\.(js|css)$/, '');
      const scripts = new Set([...small].filter((f) => f.endsWith('.js')).map(chunk));
      for (const f of assets) if (f.endsWith('.css') && scripts.has(chunk(f))) small.add(f);
      writeFileSync(`${dist}/sw.js`, readFileSync('scripts/sw.js', 'utf8')
        .replace('__VERSION__', versions.digest('hex').slice(0, 12))
        .replace("'__ISOLATION__'", JSON.stringify(isolation(adsLive)))
        .replace("'__SMALL__'", JSON.stringify(['/', '/icon.svg', ...small]).slice(1, -1))
        .replace("'__ASSETS__'", JSON.stringify(assets).slice(1, -1)));

      await widget(dist);
      const forever = '  Cache-Control: public, max-age=31536000, immutable', usual = headers(adsLive, ANALYTICS !== '');
      writeFileSync(`${dist}/_headers`, `/*\n${Object.entries(usual).map(([k, v]) => `  ${k}: ${v}`).join('\n')}\n\n/assets/*\n${forever}\n\n/pdfjs-*\n${forever}\n\n/ocr-*\n${forever}\n\n${widgetRules(usual, forever)}\n`);
      writeFileSync(`${dist}/robots.txt`, `User-agent: *\nAllow: /\n\n# Short links lead to other people's websites, which should not show up as part of this one.\nUser-agent: Googlebot\nUser-agent: Bingbot\nDisallow: /s/\n${SITE.url ? `\nSitemap: ${SITE.url}/sitemap.xml\n` : ''}`);
      if (SITE.url)
        writeFileSync(`${dist}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${slugs.map((s) => `<url><loc>${SITE.url}/${s}</loc></url>`).join('\n')}\n</urlset>\n`);
      // The networks that the tools use may only be passed on together with their license texts.
      writeFileSync(`${dist}/licenses.txt`, readFileSync('src/models/LICENSE', 'utf8'));
      // Tells advertisers that Google may sell this site's ads.
      if (ADS.client) writeFileSync(`${dist}/ads.txt`, `google.com, ${ADS.client.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`);
      writeFileSync(`${dist}/manifest.webmanifest`, JSON.stringify({
        name: SITE.name, short_name: SITE.name, start_url: '/', display: 'standalone', background_color: '#edf0ee', theme_color: '#ffd21f',
        icons: [192, 512].map((n) => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'any maskable' })),
      }));
    },
  };
}
