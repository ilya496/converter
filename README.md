# Converter

A website that converts images, video, audio, documents and data files. Everything runs in the browser, so there is no server and files are never uploaded.

```sh
npm install
npm run dev      # develop
npm run build    # production site in dist/
npm run preview  # serve dist/ locally
npm run bench    # measure dist/ (add `-- old-build dist` to compare two builds)
npm test         # converts every format to every other (needs ffmpeg, ImageMagick, poppler, unzip)
```

`BROWSER=firefox npm test` runs the same tests in Firefox (first: `npx playwright install firefox`). Tests run against `dist/`, so build first. Chromium tests the site with the headers below, Firefox without them, because Playwright's Firefox cannot open pages that use them.

## Hosting

`dist/` works on any static host, served from the root of a domain. Every converter has its own page, such as `/heic-to-jpg`. The largest file is 12 MB, and it is only downloaded for video and audio that the browser cannot convert by itself.

The build writes the recommended headers to `dist/_headers`, which Netlify and Cloudflare Pages read. On other hosts, copy them into the server settings. Two of them (`Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy`) let ffmpeg use several processor cores. On a host that cannot set headers, such as GitHub Pages, the service worker adds them from the second page view. Until then ffmpeg runs on one core, which is slower but works.

The contact section links to GitHub issues. To show an email address too, fill in `email` in `src/lib/site.ts`.

## Where things are

| Path | What it does |
| --- | --- |
| `src/lib/formats.ts` | Every format, and what it can become |
| `src/lib/settings.ts` | The options shown for each target |
| `src/lib/pairs.ts` | Popular conversions, search, page titles, advice |
| `src/lib/detect.ts` | Recognises files by content, explains unsupported ones |
| `src/lib/session.svelte.ts` | Loads the part that handles files, once it is needed |
| `src/lib/store.svelte.ts` | Files, queue, cancelling, retrying |
| `src/lib/engines/` | Media (WebCodecs, then ffmpeg), PDF reading, choosing an engine |
| `src/lib/workers/` | Image, data, Word and PDF writing, off the main thread |
| `src/lib/doc/` | Reading and writing documents |
| `scripts/pages.ts` | Writes every page as finished HTML, plus the service worker and headers |
| `scripts/packed.ts` | Compresses the ffmpeg files |
| `scripts/fonts.sh` | Rebuilds the small font in `src/fonts/` |

## License

The code in this repository is under the [MIT license](LICENSE). Its dependencies keep their own licenses. Two matter if you publish the built site, because `dist/` contains copies of them: `@ffmpeg/core` and `@ffmpeg/core-mt` (GPL-2.0-or-later) and `heic-to` (LGPL-3.0).
