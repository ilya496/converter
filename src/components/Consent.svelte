<script lang="ts">
  /** Asks before anything is counted. Both answers look the same, because European rules want "no" to be as easy as "yes". */
  import { tick } from 'svelte';
  import { answer, pageView, saveAnswer, start, stop } from '../lib/analytics.ts';
  import { route } from '../lib/route.svelte.ts';

  let agreed = $state(answer());
  let asking = $state(answer() === null);
  /** On a short screen the box would cover the button for choosing files, so it waits until the visitor scrolls. */
  let roomy = $state(innerHeight > 660 || scrollY > 0);
  const visible = $derived(asking && roomy);
  let box = $state<HTMLElement>();
  let height = $state(0);
  let opener: HTMLElement | null = null;

  // Runs again on every page change.
  $effect(() => {
    if (!agreed) return;
    start();
    pageView(route.title);
  });
  // The end of the page can always be scrolled clear of the box.
  $effect(() => { document.body.style.paddingBottom = visible ? `${height + 32}px` : ''; });

  function choose(ok: boolean) {
    if (agreed && !ok) stop();
    saveAnswer(ok);
    agreed = ok;
    asking = false;
    opener?.focus();
    opener = null;
  }
  async function reopen(e: MouseEvent) {
    const button = (e.target as Element).closest?.<HTMLElement>('[data-cookie-choices]');
    if (!button) return;
    opener = button;
    asking = roomy = true;
    await tick();
    box?.focus();
  }
</script>

<svelte:document onclick={reopen} />
<svelte:window onscroll={() => (roomy = true)} />

{#if visible}
  <section aria-labelledby="consent-title" tabindex="-1" bind:this={box} bind:offsetHeight={height} data-testid="consent">
    <h2 id="consent-title">Allow visitor statistics?</h2>
    <p>If you allow it, Google Analytics uses cookies to count visits, how long they last, and which conversions and tools are used. It never gets your files or their names. <a href="/privacy">Details</a></p>
    <div>
      <button class="btn small" onclick={() => choose(true)}>Allow</button>
      <button class="btn small" onclick={() => choose(false)}>No thanks</button>
    </div>
  </section>
{/if}

<style>
  section {
    position: fixed; z-index: 5; bottom: var(--s4); right: var(--s4); left: var(--s4); margin-left: auto; max-width: 25rem;
    display: grid; gap: var(--s2); padding: var(--s4); border: 1px solid var(--edge); border-radius: var(--r); background: var(--card);
    box-shadow: 0 6px 24px rgb(0 0 0 / 0.16);
  }
  h2 { font-size: 1.05rem; font-weight: 700; }
  p { color: var(--muted); font-size: 0.95rem; }
  a { color: var(--ink); }
  div { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s2); margin-top: var(--s1); }
  .btn { min-height: 2.75rem; }
</style>
