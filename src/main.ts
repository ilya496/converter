import './app.css';
import { hydrate, mount } from 'svelte';
import App from './App.svelte';
import { route } from './lib/route.svelte.ts';
import { adsLive, ANALYTICS } from './lib/site.ts';

const target = document.getElementById('app')!;
// Offline, the home page can stand in for a page that was never visited. Its content is then drawn afresh.
if (target.dataset.page === (route.kind === 'missing' ? '404' : route.slug)) hydrate(App, { target });
else {
  document.head.querySelector('title')?.remove();
  target.replaceChildren();
  mount(App, { target });
  void import('./rest.ts').then((m) => m.showRest()).catch(() => {});
}

if (import.meta.env.PROD)
  addEventListener('load', () => {
    if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js').catch(() => {});
    if (adsLive) void import('./lib/ads.ts').then((m) => m.fillAds());
    if (ANALYTICS) void import('./components/Consent.svelte').then((m) => mount(m.default, { target: document.body })).catch(() => {});
  });
