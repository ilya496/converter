<script lang="ts">
  /** The long link folds up like a paper strip, and the short one comes out behind it. */
  import Icon from '../components/Icon.svelte';
  import QrCode from '../components/QrCode.svelte';
  import { address, spokenAddress, type Saved } from '../lib/links.svelte.ts';
  import { trackResult } from '../lib/track.ts';

  let { url, made, again }: { url: string; made: Saved | null; again: () => void } = $props();

  const STRIPS = 16;
  let W = $state(0);
  let folded = $state(false);
  let copied = $state(false);
  let button = $state<HTMLButtonElement>();
  $effect(() => { const id = requestAnimationFrame(() => requestAnimationFrame(() => (folded = true))); return () => cancelAnimationFrame(id); });
  $effect(() => { if (made) button?.focus({ preventScroll: true }); });

  const words = $derived(url.replace(/^https?:\/\//i, '').slice(0, 160));
  const short = $derived(made ? spokenAddress(made.code) : '');
  /** As large as fits on one line next to the folded strip. Only very long names on phones need a second line. */
  const size = $derived(Math.max(17, Math.min(42, (W * (1 - Math.cos((81 * Math.PI) / 180)) - 15) / (short.length * 0.63))));
  async function copy() {
    try {
      await navigator.clipboard.writeText(address(made!.code));
      trackResult('copied');
      copied = true;
      setTimeout(() => (copied = false), 2500);
    } catch {
      // Without permission, the link is at least selected for copying by hand.
      const range = document.createRange();
      range.selectNodeContents(document.getElementById('short-link')!);
      getSelection()!.removeAllRanges();
      getSelection()!.addRange(range);
    }
  }
  const shares = 'share' in navigator;
  const share = () => void navigator.share({ url: address(made!.code) }).then(() => trackResult('shared')).catch(() => {});
</script>

<div class="words">
  <div class={['row', { folded, waiting: folded && !made }]} style:--w={W / STRIPS} bind:clientWidth={W}>
    <div class="ribbon" aria-hidden="true">
      {#each { length: STRIPS }, i}<span class={['strip', { back: i % 2 }]} style:--i={i}><span style:width="{W}px">{words}</span></span>{/each}
    </div>
    {#if made}<h1 id="short-link" style:font-size="{size}px"><a href={address(made.code)} target="_blank" rel="noopener">{short.slice(0, -made.code.length)}<wbr />{made.code}</a></h1>{/if}
  </div>
  {#if made}
    <p class="to" title={made.url}>opens {made.url.replace(/^https?:\/\//, '')}</p>
    <div class="actions">
      <button class="btn ink big" bind:this={button} onclick={copy} data-testid="copy-link"><Icon name={copied ? 'check' : 'copy'} />{copied ? 'Copied' : 'Copy link'}</button>
      {#if shares}<button class="btn plain" onclick={share}><Icon name="share" />Share</button>{/if}
      <button class="btn plain" onclick={again}><Icon name="plus" />Shorten another</button>
    </div>
  {:else}<p class="to" role="status">Shortening…</p>{/if}
  <p class="sr" role="status">{made ? `Your short link is ready: ${short}` : ''}</p>
</div>
<div class="code">{#if made}<QrCode text={address(made.code)} name={made.code} />{/if}</div>

<style>
  @property --fold { syntax: '<angle>'; inherits: true; initial-value: 0deg; }

  .words { display: grid; align-content: center; gap: var(--s4); }
  .row { --end: 81deg; position: relative; display: grid; align-items: center; min-height: 4.5rem; }
  .ribbon { position: absolute; inset: 0; margin-block: auto; height: 3.25rem; perspective: 1100px; perspective-origin: 20% 50%; --fold: 0deg; transition: --fold 0.75s cubic-bezier(0.65, 0, 0.2, 1); }
  .folded .ribbon { --fold: var(--end); }
  /* Until the answer is there, the folds move a little, like something held in a hand. */
  .waiting .ribbon { animation: breathe 1.1s 0.75s ease-in-out infinite alternate; }
  @keyframes breathe { from { --fold: 81deg; } to { --fold: 72deg; } }
  .strip {
    position: absolute; inset: 0 auto 0 0; width: calc(var(--w) * 1px + 0.6px); overflow: hidden; background: #17201d; transform-origin: 0 50%;
    transform: translate3d(calc(var(--i) * var(--w) * 1px * cos(var(--fold))), 0, 0) rotateY(var(--fold));
  }
  .strip.back { transform: translate3d(calc(var(--i) * var(--w) * 1px * cos(var(--fold))), 0, calc(var(--w) * -1px * sin(var(--fold)))) rotateY(calc(var(--fold) * -1)); }
  .strip > span { position: absolute; top: 0; left: calc(var(--i) * var(--w) * -1px); padding: 0 1rem; line-height: 3.25rem; color: #fff; font-size: 1.1rem; font-weight: 600; white-space: nowrap; overflow: hidden; }
  .strip::after { content: ''; position: absolute; inset: 0; background: #fff; opacity: calc(sin(var(--fold)) * 0.14); }
  .strip.back::after { background: #ffd21f; opacity: calc(sin(var(--fold)) * 0.42); }

  h1 { padding-left: calc(var(--w) * 16px * cos(var(--end)) + 0.9rem); font-weight: 780; line-height: 1.15; letter-spacing: -0.02em; overflow-wrap: anywhere; animation: out 0.5s 0.3s cubic-bezier(0.2, 0.7, 0.2, 1) backwards; }
  h1 a { text-decoration: none; }
  h1 a:hover { text-decoration: underline; }
  @keyframes out { from { opacity: 0; translate: -3rem 0; clip-path: inset(0 100% 0 0); } to { clip-path: inset(0 -1rem 0 0); } }
  .to { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .actions { display: flex; flex-wrap: wrap; gap: var(--s3); }
  .big { min-height: 3.25rem; padding-inline: 1.6rem; font-size: 1.1rem; font-weight: 700; }
  .plain { min-height: 3.25rem; border-color: #17201d; }
  .plain:hover { background: #ffdf5c; }
  .code { display: grid; justify-items: center; min-height: 15rem; }
  @media (max-width: 48rem) { .code { justify-items: start; } }
</style>
