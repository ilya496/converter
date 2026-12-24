/** Google Analytics. Nothing is requested from Google and no cookie is set until the visitor agrees in Consent.svelte. */
import { ANALYTICS } from './site.ts';
import { track } from './track.ts';

const KEY = 'statistics';
/** How long an answer counts, and how long the cookies last. */
const DAYS = 180;
const DAY = 86_400;

const w = window as unknown as { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void } & Record<`ga-disable-${string}`, boolean>;
let loaded = false;
let previous = '';

/** The visitor's answer, or null if they have not been asked in the last months. */
export function answer(): boolean | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { ok: boolean; at: number } | null;
    return saved && Date.now() - saved.at < DAYS * DAY * 1000 ? saved.ok === true : null;
  } catch {
    return false; // The browser does not let this site store anything, so do not keep asking.
  }
}

export function saveAnswer(ok: boolean) {
  try { localStorage.setItem(KEY, JSON.stringify({ ok, at: Date.now() })); } catch { /* asked again next time */ }
}

export function start() {
  w[`ga-disable-${ANALYTICS}`] = false;
  // Google's script only understands the "arguments" object, not a normal list.
  w.gtag = function () { (w.dataLayer ??= []).push(arguments); };
  if (loaded) return;
  loaded = true;
  // Google expects both steps: a "no" to everything first, then what the visitor has allowed. This only runs after a yes.
  // Visitors are asked about statistics and not about ads, so the ad signals have to stay at "denied".
  w.gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  w.gtag('consent', 'update', { analytics_storage: 'granted' });
  const settings = {
    send_page_view: false, // pageView() below does it, because most page changes here happen without a reload.
    allow_google_signals: false, allow_ad_personalization_signals: false, cookie_expires: DAYS * DAY,
  };
  // Newer Google tags set themselves up and ignore "config". They only follow "set", and only if it comes before "js".
  w.gtag('set', settings);
  w.gtag('js', new Date());
  w.gtag('config', ANALYTICS, settings);
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${ANALYTICS}`;
  document.head.append(s);
}

export function pageView(title: string) {
  const page = { page_title: title, page_location: location.href, page_referrer: previous || document.referrer };
  // For later events too. The tab's own title shows progress while files convert.
  w.gtag?.('set', page);
  track('page_view', page);
  previous = location.href;
}

/** Stops at once, without a reload that would lose the visitor's files, and removes the cookies. */
export function stop() {
  w[`ga-disable-${ANALYTICS}`] = true;
  delete w.gtag;
  for (const cookie of document.cookie.split('; ')) {
    const name = cookie.split('=')[0];
    if (name.startsWith('_ga')) for (const domain of ['', `; domain=${location.hostname}`]) document.cookie = `${name}=; max-age=0; path=/${domain}`;
  }
}
