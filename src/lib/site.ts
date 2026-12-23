/** Build variables (for example in the Cloudflare dashboard) win over the values below, so trying something needs no code change. */
const env: Record<string, string | undefined> = (import.meta as { env?: Record<string, string | undefined> }).env ?? process.env;

/** Details about the site itself, in one place. */
export const SITE = {
  name: 'Converter',
  /** Where the site lives. Search engines and link previews need it. */
  url: (env.VITE_SITE_URL ?? 'https://ilytracer.com').replace(/\/+$/, ''),
  repo: 'https://github.com/ilya496/converter',
  /** Shown in the Contact section and on the privacy page when filled in. Anyone can read it. */
  email: 'contact@ilytracer.com',
  /** Who runs the site, for the privacy page. */
  owner: 'Ilja Novak',
};

/**
 * Google AdSense, in two steps. README.md explains them.
 * 1. client: proves to Google that the site is yours. Nothing changes for visitors.
 * 2. slots: ad unit numbers, once Google has approved the site. This turns the ads on.
 */
export const ADS = {
  client: env.VITE_ADS_CLIENT ?? 'ca-pub-5327807312804849',
  slots: (env.VITE_ADS_SLOTS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
};
export const adsLive = ADS.client !== '' && ADS.slots.length > 0;

/** Google Analytics measurement ID (G-…). Empty means no statistics, no cookies and no question about them. */
export const ANALYTICS = env.VITE_GA_ID ?? 'G-DGE5VC988J';
