<script lang="ts">
  import { FORMATS } from '../lib/formats.ts';
  import type { Hub } from '../lib/hubs.ts';
  import { pairAdvice, type Pair } from '../lib/pairs.ts';
  import { session } from '../lib/session.svelte.ts';
  import FormatTag from './FormatTag.svelte';
  import Icon from './Icon.svelte';
  import Perks from './Perks.svelte';

  let { pair, hub, dragging, choose }: { pair: Pair | null; hub: Hub | null; dragging: boolean; choose: () => void } = $props();

  // Pages are rendered ahead of time, so anything that depends on the visitor's device is filled in afterwards.
  let paste = $state('Ctrl+V');
  $effect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.userAgent)) paste = '⌘V';
  });
  const from = $derived(pair && FORMATS[pair.from].label);
  const to = $derived(pair && FORMATS[pair.to].label);
</script>

<!-- The button inside is the accessible control; clicking the slab is a bigger target for the mouse. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class={['slab', { dragging }]} onclick={choose}>
  {#if pair}
    <div class="route"><FormatTag format={pair.from} size="l" /><Icon name="arrow" size={36} /><FormatTag format={pair.to} size="l" /></div>
  {/if}
  <h1 class={{ paired: !!pair }}>
    {#if dragging}Let go to add the files
    {:else if pair}Convert {from} to {to}
    {:else if hub}{hub.heading}
    {:else}<span class="mouse">Drop files here to convert them</span><span class="touch">Choose files to convert</span>{/if}
  </h1>
  <p class="next" role="status">
    {#if session.failed}The converter could not be loaded. Check your internet connection, then add the files again.
    {:else if session.opening}Opening {session.opening} {session.opening === 1 ? 'file' : 'files'}…
    {:else if pair}<span class="mouse">Drop {from} files here.</span><span class="touch">Choose your {from} files.</span> {pairAdvice(pair.from, pair.to) ?? 'You can add many at once.'}
    {:else if hub}{hub.lead}
    {:else}Next, you pick the new format and download the result.{/if}
  </p>
  <div class="actions">
    <button class="btn ink" onclick={(e) => { e.stopPropagation(); choose(); }}>Choose files</button>
    <span class="mouse">or paste with {paste}</span>
  </div>
  <div class="perks"><Perks /></div>
</div>

<style>
  .slab {
    display: grid; justify-items: start; align-content: center; gap: var(--s4);
    min-height: min(24rem, 60vh); padding: clamp(1.5rem, 5vw, 3.5rem);
    background: var(--go); color: var(--on-go); border-radius: var(--r); cursor: pointer;
  }
  .slab:hover { box-shadow: inset 0 0 0 0.6rem var(--go), inset 0 0 0 calc(0.6rem + 2px) #17201d; }
  .slab.dragging { background: #17201d; color: var(--go); }
  .slab.dragging :is(.actions, .next, .perks) { visibility: hidden; }
  h1 { font-size: clamp(2rem, 6.2vw, 4rem); font-weight: 780; letter-spacing: -0.025em; max-width: 15ch; }
  h1.paired { font-size: clamp(1.6rem, 4.2vw, 2.75rem); max-width: 20ch; }
  .route { display: flex; align-items: center; gap: var(--s3); }
  .next { max-width: 52ch; font-size: 1.1rem; }
  .actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s4); }
</style>
