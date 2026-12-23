<script lang="ts">
  import { ADS, adsLive } from '../lib/site.ts';

  /** Kept away from the drop area and download buttons. Google forbids ads that get clicked by accident. */
  let { index }: { index: number } = $props();
  const slot = $derived(ADS.slots[index]);
</script>

{#if adsLive && slot}
  <!-- Google allows only this wording or "Sponsored Links" as the label. -->
  <aside class="ad" aria-label="Advertisements">
    <p>Advertisements</p>
    <ins class="adsbygoogle" data-ad-client={ADS.client} data-ad-slot={slot}></ins>
  </aside>
{/if}

<style>
  /* The height is reserved, so nothing moves when the ad arrives. */
  .ad { display: grid; justify-items: center; gap: var(--s1); padding: var(--s5) 0; }
  p { color: var(--muted); font-size: 0.8rem; }
  ins { display: block; width: 100%; max-width: 970px; height: 250px; text-decoration: none; }
  :global([data-ads='none']) .ad, .ad:has(:global(ins[data-ad-status='unfilled'])) { display: none; }
</style>
