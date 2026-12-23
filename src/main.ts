import './app.css';
import { hydrate, mount } from 'svelte';
import App from './App.svelte';
import { route } from './lib/route.svelte.ts';

const target = document.getElementById('app')!;
// Offline, the home page can stand in for a page that was never visited. Its content is then drawn afresh.
if (target.dataset.page === route.slug) hydrate(App, { target });
else {
  document.head.querySelector('title')?.remove();
  target.replaceChildren();
  mount(App, { target });
}

if (import.meta.env.PROD && 'serviceWorker' in navigator)
  addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').catch(() => {}));
