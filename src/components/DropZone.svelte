<script lang="ts">
  import { FORMATS } from '../lib/formats.ts';
  import { pairAdvice, type Pair } from '../lib/pairs.ts';
  import { store } from '../lib/store.svelte.ts';
  import FormatTag from './FormatTag.svelte';
  import Icon from './Icon.svelte';

  let { pair, compact, dragging }: { pair: Pair | null; compact: boolean; dragging: boolean } = $props();
  let input: HTMLInputElement;

  const touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
  const paste = /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘V' : 'Ctrl+V';
  const from = $derived(pair && FORMATS[pair.from].label);
  const to = $derived(pair && FORMATS[pair.to].label);

  function picked() {
    void store.add([...(input.files ?? [])]);
    input.value = '';
  }
</script>

<input bind:this={input} type="file" multiple onchange={picked} class="sr" tabindex="-1" aria-hidden="true" data-testid="file-input" />

{#if compact}
  <div class="bar" class:dragging>
    <p>{dragging ? 'Let go to add the files' : touch ? 'Add more files' : 'Drop more files anywhere on this page'}</p>
    <div class="actions">
      <button class="btn small" onclick={() => input.click()}>Choose files</button>
      <button class="btn small bare" onclick={() => store.clear()}>Clear all</button>
    </div>
  </div>
{:else}
  <!-- The button inside is the accessible control; clicking the slab is a bigger target for the mouse. -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="slab" class:dragging onclick={() => input.click()}>
    {#if pair}
      <div class="route"><FormatTag format={pair.from} size="l" /><Icon name="arrow" size={36} /><FormatTag format={pair.to} size="l" /></div>
      <h1>{dragging ? 'Let go to add the files' : touch ? `Choose ${from} files to turn into ${to}` : `Drop ${from} files here to turn them into ${to}`}</h1>
    {:else}
      <h1>{dragging ? 'Let go to add the files' : touch ? 'Choose files to convert' : 'Drop files here to convert them'}</h1>
    {/if}
    <p class="next">
      {#if store.checking}Checking {store.checking} {store.checking === 1 ? 'file' : 'files'}…
      {:else if pair}{pairAdvice(pair.from, pair.to) ?? 'Add as many files as you like.'}
      {:else}Next, you pick the new format and download the result.{/if}
    </p>
    <div class="actions">
      <button class="btn ink" onclick={(e) => { e.stopPropagation(); input.click(); }}>Choose files</button>
      {#if !touch}<span>or paste with {paste}</span>{/if}
    </div>
  </div>
{/if}

<style>
  .slab {
    display: grid; justify-items: start; align-content: center; gap: var(--s4);
    min-height: min(24rem, 60vh); padding: clamp(1.5rem, 5vw, 3.5rem);
    background: var(--go); color: var(--on-go); border-radius: var(--r); cursor: pointer;
    box-shadow: inset 0 0 0 2px var(--go), inset 0 0 0 4px transparent;
  }
  .slab:hover { box-shadow: inset 0 0 0 0.6rem var(--go), inset 0 0 0 calc(0.6rem + 2px) #17201d; }
  .slab.dragging { background: #17201d; color: var(--go); }
  .slab.dragging .actions, .slab.dragging .next { visibility: hidden; }
  h1 { font-size: clamp(2rem, 6.2vw, 4rem); font-weight: 780; letter-spacing: -0.025em; max-width: 15ch; }
  .route + h1 { font-size: clamp(1.6rem, 4.2vw, 2.75rem); max-width: 20ch; }
  .route { display: flex; align-items: center; gap: var(--s3); }
  .next { max-width: 52ch; font-size: 1.1rem; }
  .actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s4); }

  .bar {
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s2) var(--s4);
    padding: var(--s3) var(--s4); border: 2px dashed var(--edge); border-radius: var(--r);
  }
  .bar.dragging { background: var(--go); color: var(--on-go); border-color: var(--on-go); }
</style>
