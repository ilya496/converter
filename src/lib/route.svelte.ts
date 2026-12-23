import { tick } from 'svelte';
import { findPair, pairTitle, type Pair } from './pairs.ts';
import { SITE } from './site.ts';
import { findTool, type Tool } from './tools.ts';

/** Pages that are only text, without a converter. */
const TEXTS = ['conversions', 'privacy'] as const;

const read = () => (typeof location === 'undefined' ? '' : location.pathname.replace(/^\/|\/$/g, ''));

class Route {
  slug = $state(read());
  pair: Pair | null = $derived(findPair(this.slug));
  /** One of the tools in src/tools/, such as "Merge PDF". */
  tool: Tool | null = $derived(findTool(this.slug));
  kind: 'home' | 'pair' | 'tool' | (typeof TEXTS)[number] | 'missing' = $derived(!this.slug ? 'home' : this.pair ? 'pair' : this.tool ? 'tool' : (TEXTS.find((t) => t === this.slug) ?? 'missing'));
  /** The page converts files. */
  converts = $derived(this.kind === 'home' || this.kind === 'pair');
  title = $derived.by(() => {
    switch (this.kind) {
      case 'pair': return pairTitle(this.pair!);
      case 'tool': return this.tool!.title;
      case 'conversions': return `All file conversions | ${SITE.name}`;
      case 'privacy': return `Privacy | ${SITE.name}`;
      case 'missing': return `Page not found | ${SITE.name}`;
    }
    return `Free file converter and PDF tools without uploads | ${SITE.name}`;
  });
  constructor() {
    if (typeof window !== 'undefined') addEventListener('popstate', () => (this.slug = read()));
  }
  go(path: string, hash = '') {
    history.pushState(null, '', path + hash);
    this.slug = read();
    if (hash) void tick().then(() => document.querySelector(hash)?.scrollIntoView());
    else scrollTo(0, 0);
  }
}
export const route = new Route();

/** Lets plain links switch pages without reloading, so added files are kept. */
export function onLinkClick(e: MouseEvent) {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element).closest?.('a');
  if (!a || a.origin !== location.origin || a.target || a.hasAttribute('download') || a.pathname === location.pathname) return;
  const slug = a.pathname.replace(/^\/|\/$/g, '');
  if (slug && !findPair(slug) && !findTool(slug) && !TEXTS.some((t) => t === slug)) return;
  e.preventDefault();
  route.go(a.pathname, a.hash);
}
