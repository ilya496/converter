<script lang="ts">
  /** The last step of every tool: save the result, or take it to the next tool. */
  import { bench } from '../lib/bench.svelte.ts';
  import { saveAll } from '../lib/download.ts';
  import { formatFromExt } from '../lib/formats.ts';
  import { findPair, spoken } from '../lib/pairs.ts';
  import { route } from '../lib/route.svelte.ts';
  import { session } from '../lib/session.svelte.ts';
  import { findTool, type Tool } from '../lib/tools.ts';
  import { trackResult } from '../lib/track.ts';
  import type { OutFile } from '../lib/types.ts';
  import Icon from './Icon.svelte';

  let { tool, label, make, zip, disabled = false, aside = '', gives = '', copy }: {
    tool: Tool; label: string; make: () => Promise<OutFile[]> | OutFile[]; zip: string; disabled?: boolean; aside?: string;
    /** The format of the result, for offering converters. */ gives?: string;
    /** Makes a PNG for the clipboard. */ copy?: () => Promise<Blob>;
  } = $props();

  let busy = $state(false);
  let saved = $state(false);
  let error = $state('');
  const next = $derived(tool.next.map((slug) => ({ slug, tool: findTool(slug), pair: findPair(slug) })).filter((n) => n.tool || (n.pair && n.pair.from === gives)));

  async function run(then: (files: OutFile[]) => unknown) {
    if (busy) return;
    busy = true;
    error = '';
    try {
      const files = await make();
      if (files.length) await then(files);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) {
        console.warn(e);
        const known = e as { name?: string; message?: string; hint?: string };
        error = known.name === 'ConvertError' ? `${known.message} ${known.hint ?? ''}` : 'Something went wrong while saving. Try again.';
      }
    } finally {
      busy = false;
    }
  }
  const save = () => run(async (files) => { await saveAll(files, zip); saved = true; bench.unsaved = false; });
  let copied = $state(false);
  async function toClipboard() {
    error = '';
    try {
      // The browser wants to hear about it at once, while the picture is still being made.
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': copy!() })]);
      trackResult('copied');
      copied = true;
      setTimeout(() => (copied = false), 2500);
    } catch (e) {
      console.warn(e);
      error = 'The browser did not allow copying. Download the picture instead.';
    }
  }
  const pass = (n: (typeof next)[number]) => run((files) => {
    if (!n.tool) {
      route.go(`/${n.slug}`);
      return session.add(files.map((f) => new File([f.blob], f.name, { type: f.blob.type, lastModified: Date.now() })));
    }
    const to = n.tool;
    const usable = files.map((f) => ({ file: new File([f.blob], f.name, { type: f.blob.type, lastModified: Date.now() }), format: formatFromExt(f.name) ?? '' })).filter((f) => to.opens.includes(f.format));
    if (!usable.length) return;
    bench.hand(to.many ? usable : usable.slice(0, 1));
    route.go(`/${to.slug}`);
  });
</script>

<div class="finish">
  <button class="btn go big" onclick={save} disabled={disabled || busy} data-testid="save"><Icon name="down" />{busy ? 'Saving…' : label}</button>
  {#if copy && !disabled && 'ClipboardItem' in window}<button class="btn copy" onclick={toClipboard} data-testid="copy-picture"><Icon name={copied ? 'check' : 'copy'} />{copied ? 'Copied' : 'Copy'}</button>{/if}
  {#if error}<p class="bad" role="alert">{error}</p>
  {:else if aside}<p class="aside num">{aside}</p>{/if}
  {@render more('beside')}
</div>
{@render more('below')}

{#snippet more(where: string)}
  {#if !disabled && next.length}
    <p class="then {where}"><span>{saved ? 'Saved. Next:' : 'Or continue with'}</span>{#each next as n (n.slug)}<button onclick={() => pass(n)} disabled={busy}>{n.tool?.name ?? `${spoken(n.pair!.from)} to ${spoken(n.pair!.to)}`}</button>{/each}</p>
  {/if}
{/snippet}

<style>
  /* Stays in view while the choices above are scrolled. */
  .finish { position: sticky; bottom: 0; z-index: 3; padding-block: var(--s3); margin-block: calc(var(--s3) * -1); background: linear-gradient(transparent, var(--paper) var(--s3)); display: flex; flex-wrap: wrap; align-items: center; gap: var(--s3) var(--s4); }
  .big { min-height: 3.25rem; padding-inline: 1.6rem; font-size: 1.1rem; font-weight: 700; }
  .copy { min-height: 3.25rem; font-weight: 650; }
  .btn:disabled { opacity: 0.5; cursor: default; }
  .aside, .then { color: var(--muted); }
  .bad { color: var(--bad); }
  .then { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--s4); margin-left: auto; }
  .then button { min-height: 2.75rem; padding: 0; border: 0; background: none; color: var(--ink); text-decoration: underline; text-underline-offset: 0.2em; cursor: pointer; }
  .below { display: none; }
  @media (max-width: 60rem) { .beside { display: none; } .below { display: flex; margin-left: 0; } }
  @media (max-width: 40rem) { .big { flex: 1 1 60%; } .aside { width: 100%; } }
</style>
