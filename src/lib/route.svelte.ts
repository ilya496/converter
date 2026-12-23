import { findPair, type Pair } from './pairs.ts';

class Route {
  slug = $state(read());
  pair: Pair | null = $derived(findPair(this.slug));
  constructor() {
    addEventListener('popstate', () => (this.slug = read()));
  }
  go(path: string) {
    history.pushState(null, '', path);
    this.slug = read();
    scrollTo(0, 0);
  }
}
function read() {
  return location.pathname.replace(/^\/|\/$/g, '');
}
export const route = new Route();

/** Lets plain links switch pages without reloading, so added files are kept. */
export function onLinkClick(e: MouseEvent) {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element).closest?.('a');
  if (!a || a.origin !== location.origin || a.target || a.hasAttribute('download') || a.pathname === location.pathname) return;
  if (a.pathname !== '/' && !findPair(a.pathname.slice(1))) return;
  e.preventDefault();
  route.go(a.pathname);
}
