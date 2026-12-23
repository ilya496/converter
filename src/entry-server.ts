import { render } from 'svelte/server';
import App from './App.svelte';
import { allPairs } from './lib/pairs.ts';
import { route } from './lib/route.svelte.ts';

export const slugs = allPairs().map((p) => p.slug);

export function page(slug: string): { head: string; body: string } {
  route.slug = slug;
  const { head, body } = render(App);
  return { head, body };
}
