import { mount } from 'svelte';
import Rest from './components/Rest.svelte';
import { adsLive } from './lib/site.ts';

let shown = false;
/** Replaces the finished HTML below the converter when the visitor moves to another page without a reload. */
export function showRest() {
  if (shown) return;
  shown = true;
  const target = document.getElementById('rest')!;
  target.replaceChildren();
  mount(Rest, { target });
  if (adsLive && import.meta.env.PROD) void import('./lib/ads.ts').then((m) => m.fillAds());
}
