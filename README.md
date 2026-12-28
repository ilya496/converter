# Pleat

A website that converts images, video, audio, documents and data files, with tools for PDFs, pictures and videos: merge, split, compress, sign, read text, crop, resize, upscale, remove backgrounds and trim. All of that runs in the browser, so files are never uploaded. Only the link shortener needs a server, a small Cloudflare Worker.

```sh
npm install
npm run dev      # develop
npm run build    # production site in dist/
npm run preview  # serve dist/ locally
npm run bench    # measure dist/ (add `-- old-build dist` to compare two builds)
npm test         # converts every format to every other (needs ffmpeg, ImageMagick, poppler, qpdf, unzip)
```

`BROWSER=firefox npm test` runs the same tests in Firefox (first: `npx playwright install firefox`). Tests run against `dist/`, so build first. Chromium tests the site with the headers below, Firefox without them, because Playwright's Firefox cannot open pages that use them.

## Hosting

The site runs on Cloudflare, which builds and publishes it on every push. `wrangler.jsonc` holds the settings.

Any other static host works too, but without the link shortener, as long as it serves `heic-to-jpg.html` at `/heic-to-jpg` and `404.html` for wrong addresses, from the root of a domain. The largest file is 19 MB (Cloudflare allows 25). Large files are only downloaded when they are needed, once: 12 MB for video and audio that the browser cannot convert by itself, about 5 MB for reading text, about 45 MB for removing backgrounds, and 5 to 9 MB for upscaling, with 18 MB more for its finest setting.

The build writes the recommended headers to `dist/_headers`, which Cloudflare and Netlify read. On other hosts, copy them into the server settings. Two of them (`Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy`) let ffmpeg use several processor cores. On a host that cannot set headers, such as GitHub Pages, the service worker adds them from the second page view. Until then ffmpeg runs on one core, which is slower but works.

The contact page links to GitHub issues, and to the address in `email` in `src/lib/site.ts` if there is one.

## Short links

`/s/name` and `/api/links` are answered by `worker/index.ts`. The links are in a Durable Object, a small database that Cloudflare creates with the first publish. Everything else is delivered as finished files and does not run the script.

- **Limits.** Cloudflare's free plan allows 100,000 requests a day to the script. Above that, short links stop until midnight UTC, while the rest of the site keeps working. One visitor can make 10 links a minute and 100 a day.
- **Scams.** A link is refused if Cloudflare's [name service for families](https://developers.cloudflare.com/1.1.1.1/setup/) blocks its website, and checked again when somebody opens it more than a day later. This does not catch everything. Watch the mailbox for reports, and Google Search Console under "Security issues".
- **Removing a link.** Set a long random password once with `npx wrangler secret put ADMIN_KEY`. Then `curl -X DELETE -H "Authorization: Bearer PASSWORD" https://ilytracer.com/api/links/NAME` turns off any link. It takes up to five minutes to stop everywhere.
- **Trying it out.** `npx wrangler dev` runs the site with its server part on port 8787. `npm run dev` passes short links on to it.

## Widget

A converter that other websites can put into their pages and forms, for any formats this site can convert. Files are converted in the visitor's browser. Its credit line, "Converted on your device by Pleat", always stays.

A widget is put together at [ilytracer.com/widget/builder](https://ilytracer.com/widget/builder), which also shows its code. `npm run build` builds the widget with the site. After that, `npm run widget` shows it on this computer, together with a made-up website that uses it (`demo/`), and `npm run test:widget` tests it (`BROWSER=firefox` for Firefox).

Websites that use it depend on the address of `widget.js`, on the names of the options, events and methods below, and on the headers for `/widget/` in `dist/_headers`, which let other websites show it. Changing them breaks those websites. The rest of the site cannot be shown inside others.

```html
<script async src="https://ilytracer.com/widget.js"></script>
<input type="file" id="photos" name="photos" multiple>
<pleat-converter for="photos" from="image" to="jpg" keep="pdf" compress max-size="2MB"></pleat-converter>
```

| Option | What it does |
| --- | --- |
| `for` | The file input that gets the results. Without it, visitors download them |
| `from`, `to` | Formats, or `image`, `video`, `audio`, `document`, `data`. Without them, everything. With several in `to`, visitors choose. `to="same"` leaves the format alone |
| `keep` | Formats that are accepted and not changed |
| `compress` | Makes files smaller. `ask` gives visitors a switch, `ask-on` one that starts switched on. `compress-level` is `light`, `balanced` or `strong` |
| `max-size`, `max-input`, `max-files` | The largest result, the largest file to add, and how many. A result that cannot be made small enough is refused |
| `settings`, `visitor-settings` | Fixed settings from `src/lib/settings.ts`, such as `quality=80 size=1920`, and whether visitors can change them |
| `start` | `auto` or `click`. Usually at once, or with a button if visitors have something to choose |
| `layout`, `view`, `download` | `box` or `bar`, `tiles` or `list`, and `off` to hide the download button |
| `theme`, `accent`, `background`, `color`, `radius`, `font` | How it looks |
| `text-…` | Any text in the widget, listed in `src/widget/config.ts`. Error messages and the names of settings are only in English |

The element fires `converting` and `converted` (with `detail.files`), and has the methods `add(files)`, `convert()` and `clear()`, so a website can also hide it and draw everything itself. All options are read in `src/widget/config.ts`.

## Search engines

The site's address is `url` in `src/lib/site.ts`. The build uses it for the sitemap, the preferred address of each page and the picture for link previews. Add the site to [Google Search Console](https://search.google.com/search-console) and submit `sitemap.xml` there.

The text on each converter page comes from `src/lib/guide.ts`. It describes what the engines really do, so update it when they change. After changing the site's name, run `node scripts/images.mjs` to redraw the preview picture.

## Ads

Ads are off. Google AdSense takes two steps, both in `src/lib/site.ts`:

1. **Verify.** Fill in `ADS.client` (`ca-pub-…`). The build adds `ads.txt` and the tag Google looks for. Visitors notice nothing except an Ads section on the privacy page.
2. **Turn on.** Once Google approves the site, create two display ad units and put their numbers in `ADS.slots`. In AdSense, also publish the European consent message under "Privacy & messaging", and leave "Auto ads" off: they could land next to the download buttons, which Google punishes.

Each value can also be set as a build variable: `VITE_SITE_URL`, `VITE_ADS_CLIENT` and `VITE_ADS_SLOTS` (separated by commas).

Turning ads on changes two things. The strict security policy has to be opened up for Google's scripts. And only Chrome and Edge on computers keep the multi-threaded ffmpeg, because other browsers do not support the header that allows it next to ads.

## Statistics

Google Analytics is on when `ANALYTICS` in `src/lib/site.ts` (or `VITE_GA_ID`) holds a measurement ID (`G-…`). Every visitor is asked first. Until they allow it, nothing is requested from Google and no cookie is set. "Cookie choices" at the bottom of each page changes the answer.

Google Analytics measures by itself how long a page is in view. The site sends these events, in the order of a visit:

| Event | When | Details |
| --- | --- | --- |
| `page_view` | A page is opened | |
| `add_file` | Files are chosen, once for all of them | `file_format`, or `mixed` |
| `add_file_refused` | At least one of them cannot be used here | |
| `convert` | A conversion or tool ends | `conversion` (such as `heic-to-jpg` or `merge-pdf`), `result` (`done` or `failed`) |
| `save_result` | The result is downloaded, copied or shared | `file_format`, or `zip`, `copied`, `shared` |

File names are never sent. To see the details in reports, `conversion`, `result` and `file_format` have to be added in Google Analytics under Admin → Custom definitions. Turn off "Enhanced measurement" for the web stream in Google Analytics: it would count page views twice.

Under Admin → Consent settings, Google Analytics calls it urgent that all ad signals are "denied". That is correct as long as visitors are only asked about statistics, and the statistics are complete without them. Never set the ad signals to "granted" without asking visitors.

Once ads are on, Google shows its own consent message in Europe. Bring the two questions together then, so that nobody is asked twice.

## Where things are

| Path | What it does |
| --- | --- |
| `src/lib/formats.ts` | Every format, and what it can become |
| `src/lib/settings.ts` | The options shown for each target |
| `src/lib/pairs.ts` | Popular conversions, search, page titles, advice |
| `src/lib/guide.ts` | The text under each converter |
| `src/lib/extra.ts` | Longer help for the most used converters and tools: measured numbers, tables and step-by-step guides |
| `src/lib/tools.ts` | Every tool: its name, texts and the files it takes |
| `src/lib/toolguide.ts` | The text under each tool and group converter. Keep it true when a tool changes |
| `src/lib/hubs.ts` | Converters for a whole group of formats, such as `/video-converter` |
| `src/lib/linkrules.ts` | Which links can be shortened, for the page and the server |
| `worker/` | The server part of the link shortener |
| `src/widget/` | The converter for other websites. `element.ts` becomes `widget.js`, the rest runs in the frame that it opens |
| `src/tools/` | The tools themselves, each loaded only on its own page |
| `src/lib/bench.svelte.ts` | The files of the tool pages, and handing results from one tool to the next |
| `src/lib/languages.ts` | Languages for reading text. Each needs a `@tesseract.js-data` package |
| `src/lib/crop.ts` | Where the crop frame is and what it means, for the page and the worker |
| `src/models/` | The networks that find the subject of a photo and that enlarge pictures. `scripts/cutout-model.py` and `scripts/upscale-model.py` make these files |
| `src/lib/site.ts` | Name, address, contact, ad and statistics settings |
| `src/lib/analytics.ts` | Google Analytics, after the visitor agrees |
| `src/lib/detect.ts` | Recognises files by content, explains unsupported ones |
| `src/lib/session.svelte.ts` | Loads the part that handles files, once it is needed |
| `src/lib/store.svelte.ts` | Files, queue, cancelling, retrying |
| `src/lib/engines/` | Media (WebCodecs, then ffmpeg), cutting and shrinking video, PDF reading, text recognition, choosing an engine |
| `src/lib/workers/` | Image, data, Word and PDF work, background removal and upscaling, off the main thread. `net.ts` runs the networks |
| `src/lib/doc/` | Reading and writing documents |
| `scripts/pages.ts` | Writes every page as finished HTML, plus the sitemap, service worker and headers |
| `scripts/widget.ts` | Builds the widget, and the headers that let other websites show it |
| `scripts/packed.ts` | Compresses the large engine files |
| `scripts/fonts.sh` | Rebuilds the small font in `src/fonts/` |

## License

The code in this repository is under the [MIT license](LICENSE). Its dependencies keep their own licenses. These matter if you publish the built site, because `dist/` contains copies of them: `@ffmpeg/core` and `@ffmpeg/core-mt` (GPL-2.0-or-later), `heic-to` (LGPL-3.0), and `mediabunny` with its encoders (MPL-2.0).

Text recognition is [Tesseract](https://github.com/naptha/tesseract.js) with its language data, under the Apache License 2.0. The files in `src/models/` are made from [BiRefNet](https://github.com/ZhengPeng7/BiRefNet), under the MIT license, and from [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN), under the BSD 3-Clause license. They run with [ONNX Runtime](https://github.com/microsoft/onnxruntime) (MIT). The signature fonts Caveat and Dancing Script are under the SIL Open Font License.
