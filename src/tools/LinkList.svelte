<script lang="ts">
  /** The links that were made in this browser. */
  import { slide } from 'svelte/transition';
  import Icon from '../components/Icon.svelte';
  import QrCode from '../components/QrCode.svelte';
  import { plural } from '../lib/format-text.ts';
  import { address, links, spokenAddress, type Saved } from '../lib/links.svelte.ts';
  import { trackResult } from '../lib/track.ts';

  let shown = $state('');
  let asking = $state('');
  let copied = $state('');
  let error = $state('');

  const refresh = () => { if (!document.hidden) void links.refresh().catch(() => {}); };
  $effect(refresh);

  async function copy(l: Saved) {
    try { await navigator.clipboard.writeText(address(l.code)); } catch { return; }
    trackResult('copied');
    copied = l.code;
    setTimeout(() => { if (copied === l.code) copied = ''; }, 2000);
  }
  async function stop(l: Saved) {
    error = '';
    try { await links.stop(l); } catch { error = `${spokenAddress(l.code)} could not be turned off. Check your internet connection, then try again.`; }
    asking = '';
  }
</script>

<svelte:document onvisibilitychange={refresh} />

{#if links.saved.length}
  <section aria-labelledby="your-links">
    <h2 id="your-links">Your links</h2>
    {#if links.forgetful}<p class="muted">Your browser does not let this site store anything, so this list disappears when you close the page. The links keep working.</p>{/if}
    {#if error}<p class="bad" role="alert">{error}</p>{/if}
    <ul>
      {#each links.saved as l (l.code)}
        <li>
          <div class="what">
            <a href={address(l.code)} target="_blank" rel="noopener">{spokenAddress(l.code)}</a>
            <span class="muted" title={l.url}>{l.url.replace(/^https?:\/\//, '')}</span>
          </div>
          {#if links.opens[l.code] !== undefined}<span class="opens num">{links.opens[l.code] === 0 ? 'Not opened yet' : `Opened ${plural(links.opens[l.code], ['time', 'times'])}`}</span>{/if}
          <div class="actions">
            {#if asking === l.code}
              <span>Stop this link for good?</span>
              <button class="btn small stop" onclick={() => stop(l)}>Turn off</button>
              <button class="btn small bare" onclick={() => (asking = '')}>Keep</button>
            {:else}
              <button class="btn small" onclick={() => copy(l)} aria-label="Copy {spokenAddress(l.code)}"><Icon name={copied === l.code ? 'check' : 'copy'} size={18} />{copied === l.code ? 'Copied' : 'Copy'}</button>
              <button class="btn small" onclick={() => (shown = shown === l.code ? '' : l.code)} aria-expanded={shown === l.code} aria-label="QR code of {spokenAddress(l.code)}"><Icon name="qr" size={18} />QR</button>
              <button class="btn small bare" onclick={() => (asking = l.code)} aria-label="Turn off {spokenAddress(l.code)}"><Icon name="off" size={18} />Turn off</button>
            {/if}
          </div>
          {#if shown === l.code}<div class="code" transition:slide={{ duration: 180 }}><QrCode text={address(l.code)} name={l.code} /></div>{/if}
        </li>
      {/each}
    </ul>
    <p class="muted">This list is kept in this browser only.</p>
  </section>
{/if}

<style>
  section { display: grid; gap: var(--s3); }
  h2 { font-size: 1.35rem; font-weight: 750; letter-spacing: -0.01em; }
  ul { background: var(--card); border: 1px solid var(--line); border-radius: var(--r); }
  li { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: var(--s2) var(--s5); padding: var(--s3) var(--s4); }
  li + li { border-top: 1px solid var(--line); }
  .what { display: grid; }
  .what a { font-weight: 650; overflow-wrap: anywhere; text-decoration: none; }
  .what a:hover { text-decoration: underline; }
  .what span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.95rem; }
  .muted, .opens { color: var(--muted); }
  .actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2); }
  .actions .btn { min-height: 2.5rem; }
  .stop { background: var(--bad); border-color: var(--bad); color: var(--card); }
  .stop:hover { background: var(--ink); color: var(--on-ink); }
  .bad { color: var(--bad); }
  .code { grid-column: 1 / -1; }
  @media (max-width: 48rem) { li { grid-template-columns: minmax(0, 1fr); } }
</style>
