import { render } from 'svelte/server';
import App from './App.svelte';
import Rest from './components/Rest.svelte';
import { describe } from './lib/guide.ts';
import { allPairs } from './lib/pairs.ts';
import { route } from './lib/route.svelte.ts';

/** Every page for search engines. The page for wrong addresses, "404", is not one of them. */
export const slugs = ['', 'conversions', 'privacy', ...allPairs().map((p) => p.slug)];

const DESCRIPTIONS: Record<string, string> = {
  home: 'Convert images, video, audio, documents and spreadsheets for free. Everything runs in your browser, so your files are never uploaded. No account needed.',
  conversions: `All ${allPairs().length} file conversions in one list: images, video, audio, documents and data. Free, and your files are never uploaded.`,
  privacy: 'Your files never leave your device. What this site stores, what it does not, and which other companies are involved.',
  missing: 'This page does not exist.',
};

export function page(slug: string) {
  route.slug = slug;
  const { head, body } = render(App);
  return { head, body, rest: render(Rest).body, kind: route.kind, description: route.pair ? describe(route.pair) : DESCRIPTIONS[route.kind] };
}
