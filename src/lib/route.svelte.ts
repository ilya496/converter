import { findPair, type Pair } from './pairs.ts';

const read = () => (typeof location === 'undefined' ? '' : location.pathname.replace(/^\/|\/$/g, ''));

class Route {
  slug = $state(read());
  pair: Pair | null = $derived(findPair(this.slug));
  constructor() {
    if (typeof window !== 'undefined') addEventListener('popstate', () => (this.slug = read()));
  }
  go(path: string) {
    history.pushState(null, '', path);
    this.slug = read();
    scrollTo(0, 0);
  }
}
export const route = new Route();

/** Lets plain links switch pages without reloading, so added files are kept. */
export function onLinkClick(e: MouseEvent) {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element).closest?.('a');
  if (!a || a.origin !== location.origin || a.target || a.hasAttribute('download') || a.pathname === location.pathname) return;
  if (a.pathname !== '/' && !findPair(a.pathname.replace(/^\/|\/$/g, ''))) return;
  e.preventDefault();
  route.go(a.pathname);
}
