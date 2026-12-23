# Converter

A website that converts images, video, audio, documents and data files. Everything runs in the browser, so there is no server and files are never uploaded.

```sh
npm install
npm run dev      # develop
npm run build    # production site in dist/
npm run preview  # serve dist/ locally
npm test         # converts every format to every other (needs ffmpeg, ImageMagick, poppler, unzip)
```

`BROWSER=firefox npm test` runs the same tests in Firefox (first: `npx playwright install firefox`). Tests run against `dist/`, so build first.

## Hosting

`dist/` works on any static host, served from the root of a domain. Every converter has its own page, such as `/heic-to-jpg`. The ffmpeg file is 35 MB (12 MB compressed), which is over the 25 MB per-file limit of Cloudflare Pages.

## Where things are

| Path | What it does |
| --- | --- |
| `src/lib/formats.ts` | Every format, and what it can become |
| `src/lib/settings.ts` | The options shown for each target |
| `src/lib/pairs.ts` | Popular conversions, search, page titles, advice |
| `src/lib/detect.ts` | Recognises files by content, explains unsupported ones |
| `src/lib/store.svelte.ts` | Files, queue, cancelling, retrying |
| `src/lib/engines/` | Media (WebCodecs, then ffmpeg), PDF reading, choosing an engine |
| `src/lib/workers/` | Image, data, Word and PDF writing, off the main thread |
| `src/lib/doc/` | Reading and writing documents |

## License

The code in this repository is under the [MIT license](LICENSE). Its dependencies keep their own licenses. Two matter if you publish the built site, because `dist/` contains copies of them: `@ffmpeg/core` (GPL-2.0-or-later) and `heic-to` (LGPL-3.0).
