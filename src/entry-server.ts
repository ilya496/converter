import { HELP } from './lib/toolguide.ts';
import { render } from 'svelte/server';
import App from './App.svelte';
import Rest from './components/Rest.svelte';
import { describe } from './lib/guide.ts';
import { HUBS } from './lib/hubs.ts';
import { allPairs } from './lib/pairs.ts';
import { route } from './lib/route.svelte.ts';
import { TOOLS } from './lib/tools.ts';

/** Every page for search engines. The page for wrong addresses, "404", is not one of them. */
export const slugs = ['', ...TOOLS.map((t) => t.slug), ...HUBS.map((h) => h.slug), 'conversions', 'about', 'contact', 'privacy', ...allPairs().map((p) => p.slug)];

const DESCRIPTIONS: Record<string, string> = {
  home: 'Convert images, video, audio and documents, merge and sign PDFs, compress photos. Free, no watermarks, no account, and no file is ever uploaded.',
  conversions: `All ${allPairs().length} file conversions in one list: images, video, audio, documents and data. Free, no watermarks, and your files are never uploaded.`,
  about: 'Why this converter works inside your browser instead of uploading your files, what it can do, what it costs and who runs it.',
  contact: 'Report a file that did not convert, ask for a format, report a harmful short link or ask a question, by email or on GitHub.',
  privacy: 'Your files never leave your device. What this site stores, what it does not, and which other companies are involved.',
  missing: 'This page does not exist.',
};

export function page(slug: string) {
  route.slug = slug;
  const { head, body } = render(App);
  return { head, body, rest: render(Rest).body, kind: route.kind, description: route.pair ? describe(route.pair) : route.tool || route.hub ? HELP[slug].description : DESCRIPTIONS[route.kind] };
}
