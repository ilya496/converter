<script lang="ts">
  /** Everything below the converter. It is plain text and links, so visitors get it as finished HTML without its script. */
  import { HUBS } from '../lib/hubs.ts';
  import { route } from '../lib/route.svelte.ts';
  import { adsLive, ANALYTICS, SITE } from '../lib/site.ts';
  import { TOOLS } from '../lib/tools.ts';
  import About from './About.svelte';
  import AdSlot from './AdSlot.svelte';
  import Contact from './Contact.svelte';
  import Conversions from './Conversions.svelte';
  import Guide from './Guide.svelte';
  import Privacy from './Privacy.svelte';
  import ToolGuide from './ToolGuide.svelte';

  /** Links to every tool, so that visitors and search engines find them from anywhere. */
  const pick = (group: string) => TOOLS.filter((t) => t.group === group);
  const groups: { name: string; list: { slug: string; name: string }[] }[] = [
    { name: 'PDF', list: pick('PDF') }, { name: 'Pictures', list: pick('Pictures') }, { name: 'Video and sound', list: [...pick('Video and sound'), ...pick('Links')] }, { name: 'Converters', list: HUBS },
  ];
</script>

<div class="page">
  {#if route.kind === 'pair'}<Guide pair={route.pair!} />
  {:else if route.tool ?? route.hub}<ToolGuide page={(route.tool ?? route.hub)!} />
  {:else if route.kind !== 'home'}
    <main>
      {#if route.kind === 'conversions'}<Conversions />
      {:else if route.kind === 'about'}<About />
      {:else if route.kind === 'contact'}<Contact />
      {:else if route.kind === 'privacy'}<Privacy />
      {:else}
        <article>
          <h1>This page does not exist</h1>
          <p>The address may be misspelled. Look through <a href="/conversions">all conversions</a>, or <a href="/">start with your file</a>.</p>
        </article>
      {/if}
    </main>
  {/if}

  {#if route.converts || route.tool}<AdSlot index={route.kind === 'home' ? 0 : 1} />{/if}

  {#if route.kind !== 'home'}
    <nav class="all" aria-label="All tools">
      {#each groups as g (g.name)}<div><h2>{g.name}</h2><ul>{#each g.list as t (t.slug)}<li><a href="/{t.slug}">{t.name}</a></li>{/each}</ul></div>{/each}
    </nav>
  {/if}

  <footer>
    <a href="/">Home</a>
    <a href="/#tools">Tools</a>
    <a href="/conversions">All conversions</a>
    <a href="/widget/builder">Widget for your website</a>
    <a href="/about">About</a>
    <a href="/contact">Contact</a>
    <a href="/privacy">Privacy</a>
    {#if adsLive}<button data-privacy-choices>Privacy choices</button>{/if}
    {#if ANALYTICS}<button data-cookie-choices>Cookie choices</button>{/if}
    <a href={SITE.repo}>Source code</a>
  </footer>
</div>

<style>
  article { display: grid; gap: var(--s4); }
  h1 { font-size: clamp(2rem, 5vw, 3rem); font-weight: 780; letter-spacing: -0.02em; }
  /* The pages that are only text. */
  main > :global(.text) { display: grid; gap: var(--s3); }
  main > :global(.text h1) { font-size: clamp(2rem, 5vw, 3rem); font-weight: 780; letter-spacing: -0.02em; }
  main > :global(.text .lead) { font-size: 1.1rem; }
  main > :global(.text h2) { margin-top: var(--s4); font-size: 1.25rem; font-weight: 750; }
  main > :global(.text .muted) { color: var(--muted); font-size: 0.95rem; }
  .all { display: grid; grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr)); gap: var(--s5) var(--s4); padding-top: var(--s5); border-top: 1px solid var(--line); }
  .all h2 { margin-bottom: var(--s1); font-size: 1rem; font-weight: 750; }
  .all ul { list-style: none; padding: 0; margin: 0; }
  .all a { display: inline-flex; align-items: center; min-height: 2.1rem; color: var(--muted); text-decoration: none; }
  .all a:hover { color: var(--ink); text-decoration: underline; }
  footer { display: flex; flex-wrap: wrap; gap: var(--s1) var(--s5); padding-top: var(--s5); border-top: 1px solid var(--line); }
  footer a, footer button { display: inline-flex; align-items: center; min-height: 2.75rem; padding: 0; border: 0; background: none; color: var(--muted); text-decoration: none; cursor: pointer; }
  footer a:hover, footer button:hover { color: var(--ink); text-decoration: underline; }
</style>
