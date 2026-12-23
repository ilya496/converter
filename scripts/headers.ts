/** Lets the page use shared memory, which the multi-threaded video engine needs. */
export const ISOLATION = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

/**
 * The same for a site with ads. The two headers above block everything from other sites, ads included.
 * This newer one does not, but only Chrome and Edge on computers know it. Other browsers use the single-threaded engine.
 */
export const ISOLATION_WITH_ADS = { 'Document-Isolation-Policy': 'isolate-and-credentialless' };

export const isolation = (ads: boolean): Record<string, string> => (ads ? ISOLATION_WITH_ADS : ISOLATION);

/** What Google Analytics needs. Google only gets what analytics.ts and track() send, and only after the visitor agrees. */
const STATISTICS = { script: ' https://www.googletagmanager.com', send: ' https://www.googletagmanager.com https://*.google-analytics.com' };

export const headers = (ads: boolean, statistics: boolean): Record<string, string> => ({
  ...isolation(ads),
  'Content-Security-Policy': (ads
    // Ads load from addresses that Google changes without notice, so it asks sites not to list them.
    ? ["script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: https:", "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'"]
    // Without ads, the browser itself refuses connections to other sites. Google Analytics is the only exception, if it is on.
    : [
      "default-src 'self'", `script-src 'self' 'wasm-unsafe-eval' blob:${statistics ? STATISTICS.script : ''}`, "worker-src 'self' blob:", `connect-src 'self' blob: data:${statistics ? STATISTICS.send : ''}`,
      `img-src 'self' blob: data:${statistics ? STATISTICS.send : ''}`, "media-src 'self' blob:", "font-src 'self' data:", "style-src 'self' 'unsafe-inline'",
      "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
    ]
  ).join('; '),
  'X-Content-Type-Options': 'nosniff',
  // Google only serves ads to pages that say which site they are on.
  'Referrer-Policy': ads ? 'strict-origin-when-cross-origin' : 'no-referrer',
});
