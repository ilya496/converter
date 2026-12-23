/** Loads Google's ad script and fills the ad boxes. Only used when ads are turned on in site.ts. */
import { ADS } from './site.ts';

type Google = { adsbygoogle?: object[]; googlefc?: { callbackQueue?: unknown[]; showRevocationMessage?: () => void } };
const w = window as unknown as Google;
let watcher: IntersectionObserver | undefined;

function start() {
  const s = document.createElement('script');
  s.async = true;
  s.crossOrigin = 'anonymous';
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADS.client}`;
  // Ad blockers and lost connections: the empty boxes are taken away.
  s.onerror = () => (document.documentElement.dataset.ads = 'none');
  document.head.append(s);

  // Asks for each ad shortly before it scrolls into view, so unseen ones cost nothing.
  watcher = new IntersectionObserver((entries) => {
    for (const e of entries)
      if (e.isIntersecting) {
        watcher!.unobserve(e.target);
        (w.adsbygoogle ??= []).push({});
      }
  }, { rootMargin: '400px' });

  // Visitors in Europe can change their mind about cookies. Google's own consent message does the rest.
  document.addEventListener('click', (e) => {
    if (!(e.target as Element).closest?.('[data-privacy-choices]')) return;
    const fc = (w.googlefc ??= {});
    (fc.callbackQueue ??= []).push(() => w.googlefc?.showRevocationMessage?.());
  });
}

export function fillAds() {
  if (!watcher) start();
  for (const box of document.querySelectorAll('ins.adsbygoogle:not([data-asked])')) {
    box.setAttribute('data-asked', '');
    watcher!.observe(box);
  }
}
