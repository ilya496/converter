<script lang="ts">
  /** The yellow area of the link shortener. The form is here from the start, everything after it loads in the background. */
  import { tick, type Component } from 'svelte';
  import { goodName, PREFIX, tidyName } from '../lib/linkrules.ts';
  import type { Saved } from '../lib/links.svelte.ts';
  import { SITE } from '../lib/site.ts';
  import type { Tool } from '../lib/tools.ts';
  import ToolArt from './ToolArt.svelte';

  let { tool }: { tool: Tool } = $props();

  let text = $state(''), name = $state('');
  let error = $state('');
  let busy = $state(false);
  let folding = $state('');
  let made = $state.raw<Saved | null>(null);
  let field = $state<HTMLInputElement>();
  let Result = $state.raw<Component<{ url: string; made: Saved | null; again: () => void }> | null>(null);
  let List = $state.raw<Component | null>(null);

  const load = () => Promise.all([import('../lib/links.svelte.ts'), import('../tools/LinkResult.svelte'), import('../tools/LinkList.svelte')]);
  $effect(() => { void load().then(([, r, l]) => { Result = r.default; List = l.default; }).catch(() => {}); });

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (busy) return;
    busy = true;
    error = '';
    try {
      const [{ links, PROBLEMS }, r, l] = await load();
      Result = r.default; List = l.default;
      const wish = tidyName(name).replace(/-$/, '');
      name = wish;
      if (name && !goodName(wish)) { error = PROBLEMS.name; return; }
      if (!text.trim()) { error = PROBLEMS.empty; field?.focus(); return; }
      // The folding starts while the server is still answering, but not for links that are refused right here.
      const wait = setTimeout(() => (folding = text.trim()), 0);
      try { made = await links.shorten(text, wish); folding = text.trim(); }
      finally { clearTimeout(wait); }
    } catch (e) {
      folding = '';
      error = e instanceof Error && 'problem' in e ? e.message : 'This page could not be loaded completely. Check your internet connection, then try again.';
      await tick();
      field?.focus();
    } finally {
      busy = false;
    }
  }
  function again() { folding = ''; made = null; text = name = ''; requestAnimationFrame(() => field?.focus()); }

  /** A link pasted anywhere on the page lands in the box. */
  function paste(e: ClipboardEvent) {
    if ((e.target as Element).closest?.('input, textarea')) return;
    const found = e.clipboardData?.getData('text/plain').trim();
    if (!found || found.length > 4000 || /\s/.test(found)) return;
    if (folding) again();
    text = found;
    field?.focus();
  }
  const host = SITE.url.replace(/^https?:\/\//, '') || 'this site';
</script>

<svelte:window onpaste={paste} />

<div class="slab" style:--hue="var(--{tool.kind})">
  {#if folding && Result}
    <Result url={folding} {made} {again} />
  {:else}
    <div class="words">
      <h1>{tool.heading}</h1>
      <p class="lead">{tool.lead}</p>
      <form onsubmit={submit} novalidate>
        <label class="sr" for="long">Long link</label>
        <input id="long" bind:this={field} bind:value={text} type="text" inputmode="url" enterkeyhint="go" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="Paste your long link" aria-invalid={!!error} aria-describedby={error ? 'link-error' : undefined} />
        <button class="btn ink" disabled={busy}>{busy ? 'Shortening…' : tool.button}</button>
        <label class="name"><span class="num">{host}{PREFIX}</span><input bind:value={name} oninput={() => (name = tidyName(name))} type="text" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="40" placeholder="your-name" aria-label="Name for the short link, if you want one" /><small>Optional</small></label>
      </form>
      {#if error}<p class="error" id="link-error" role="alert">{error}</p>{/if}
    </div>
    <div class="scene"><ToolArt slug={tool.slug} live /></div>
  {/if}
</div>
{#if List}<List />{/if}

<style>
  .slab {
    display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 20rem); align-items: center; gap: var(--s5) var(--s6);
    min-height: min(24rem, 60vh); padding: clamp(1.5rem, 5vw, 3.5rem);
    background: #ffd21f; color: #17201d; border-radius: var(--r);
  }
  .words { display: grid; gap: var(--s4); }
  h1 { font-size: clamp(1.9rem, 5vw, 3.25rem); font-weight: 780; letter-spacing: -0.025em; }
  .lead { max-width: 42ch; font-size: 1.1rem; }
  form { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--s3); }
  input { width: 100%; min-height: 3.25rem; padding: 0 1rem; border: 2px solid #17201d; border-radius: var(--r); background: #fff; color: #17201d; font-size: 1.1rem; }
  input::placeholder { color: #53605a; opacity: 1; }
  input:focus-visible { outline: 3px solid #1f5dc0; outline-offset: 2px; }
  .btn { min-height: 3.25rem; padding-inline: 1.6rem; font-size: 1.1rem; font-weight: 700; }
  .btn:disabled { opacity: 0.7; cursor: progress; }
  .name { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: var(--s1) var(--s2); font-weight: 600; }
  .name input { flex: 0 1 15rem; min-height: 2.75rem; padding: 0 0.7rem; font-size: 1rem; border-width: 1px; }
  .name small { font-size: 0.9rem; font-weight: 400; }
  .error { padding: var(--s2) var(--s3); background: #17201d; color: #fff; border-radius: var(--r); font-weight: 600; }
  .scene { --go: #17201d; --card: #fff; --edge: #6b5600; }
  .scene :global(.l-line) { stroke: #ffd21f; }
  @media (max-width: 48rem) {
    .slab { grid-template-columns: minmax(0, 1fr); }
    .scene { order: -1; width: min(11rem, 50vw); }
  }
  @media (max-width: 30rem) { form { grid-template-columns: minmax(0, 1fr); } }
</style>
