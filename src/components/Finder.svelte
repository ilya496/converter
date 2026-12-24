<script lang="ts">
  import { FORMATS } from '../lib/formats.ts';
  import { hubPairs, type Hub } from '../lib/hubs.ts';
  import { allPairs, POPULAR, searchPairs, type Pair } from '../lib/pairs.ts';
  import FormatTag from './FormatTag.svelte';
  import { searchTools } from '../lib/tools.ts';
  import Icon from './Icon.svelte';

  let { pair, hub }: { pair: Pair | null; hub: Hub | null } = $props();
  /** The pages for whole groups of formats, behind the headings on the home page. */
  const MORE: Record<string, string> = { image: 'image-converter', video: 'video-converter', audio: 'audio-converter', document: 'pdf-converter' };
  let query = $state('');
  const found = $derived(searchPairs(query));
  const tools = $derived(searchTools(query));
  const LIMIT = 24;

  const related = $derived.by(() => {
    if (hub) return hub.groups.map((g) => ({ title: g.title, pairs: hubPairs(g) }));
    if (!pair) return [];
    const all = allPairs();
    const popular = new Set(POPULAR.flatMap((g) => g.pairs.map((p) => p.slug)));
    const into = all.filter((p) => p.to === pair.to && p.from !== pair.from).sort((a, b) => +popular.has(b.slug) - +popular.has(a.slug));
    return [
      { title: `Turn ${FORMATS[pair.from].label} into`, pairs: all.filter((p) => p.from === pair.from && p.to !== pair.to) },
      { title: `Get ${FORMATS[pair.to].label} from`, pairs: into.slice(0, 9) },
    ].filter((g) => g.pairs.length);
  });
</script>

{#snippet link(p: Pair)}
  <li><a href="/{p.slug}">{FORMATS[p.from].label} <span class="arrow"><Icon name="arrow" size={16} /><span class="sr">to</span></span> {FORMATS[p.to].label}</a></li>
{/snippet}

<section aria-labelledby="find">
  <div class="top">
    <h2 id="find">{pair ? 'Other conversions' : hub ? 'Pick an exact conversion' : 'Popular conversions'}</h2>
    <label class="search">
      <Icon name="search" />
      <span class="sr">Find a conversion</span>
      <input type="search" bind:value={query} placeholder="Find one, like mp4 to mp3" autocomplete="off" spellcheck="false" />
    </label>
  </div>

  {#if query.trim()}
    {#if tools.length}
      <ul class="results">{#each tools as t (t.slug)}<li><a href="/{t.slug}"><span class="flag" style:background="var(--{t.kind})"></span>{t.name}</a></li>{/each}</ul>
    {/if}
    {#if found.length}
      <ul class="results">{#each found.slice(0, LIMIT) as p (p.slug)}{@render link(p)}{/each}</ul>
      {#if found.length > LIMIT}<p class="muted">{found.length - LIMIT} more. Type the format you want to narrow it down.</p>{/if}
    {:else if !tools.length}
      <p class="muted">Nothing matches “{query.trim()}”. Try a file ending, such as heic, mov or csv.</p>
    {/if}
  {:else if pair || hub}
    {#each related as g (g.title)}
      <div class="block"><h3>{g.title}</h3><ul class="results">{#each g.pairs as p (p.slug)}{@render link(p)}{/each}</ul></div>
    {/each}
  {:else}
    <div class="columns">
      {#each POPULAR as g (g.kind)}
        <div style:--hue="var(--{g.kind})"><h3 class="kind">{#if MORE[g.kind]}<a href="/{MORE[g.kind]}">{g.title}</a>{:else}{g.title}{/if}</h3><ul>{#each g.pairs as p (p.slug)}{@render link(p)}{/each}</ul></div>
      {/each}
    </div>
  {/if}
  <p><a class="all" href="/conversions">See all {allPairs().length} conversions</a></p>
</section>

<style>
  section { display: grid; gap: var(--s5); }
  .top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: var(--s3); }
  h2 { font-size: 1.6rem; font-weight: 750; letter-spacing: -0.01em; }
  .search { display: flex; align-items: center; gap: var(--s2); flex: 0 1 21rem; padding-left: 0.75rem; background: var(--card); border: 1px solid var(--edge); border-radius: var(--r); }
  .search:focus-within { outline: 3px solid light-dark(#1f5dc0, #8fb9ff); outline-offset: 1px; }
  .search input { flex: 1; min-width: 0; min-height: 2.75rem; border: 0; background: none; outline: none; }
  .search input::placeholder { color: var(--muted); opacity: 1; }
  .columns { display: grid; grid-template-columns: repeat(auto-fit, minmax(10.5rem, 1fr)); gap: var(--s5); }
  h3 { font-size: 1rem; font-weight: 700; }
  .kind { padding: 0.35rem 0.6rem; background: var(--hue); color: #fff; clip-path: polygon(0 0, calc(100% - 0.6rem) 0, 100% 0.6rem, 100% 100%, 0 100%); }
  .kind a { display: inline; min-height: 0; padding: 0; border: 0; font-weight: inherit; }
  .kind a:hover { background: none; color: inherit; text-decoration: underline; }
  .block { display: grid; gap: var(--s2); }
  .results { display: grid; grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr)); gap: 0 var(--s5); }
  a { display: flex; align-items: center; gap: var(--s2); min-height: 2.6rem; padding: 0 0.6rem; border-bottom: 1px solid var(--line); text-decoration: none; font-weight: 550; white-space: nowrap; }
  a:hover { background: var(--go); color: var(--on-go); }
  .arrow { display: inline-flex; color: var(--muted); }
  a:hover .arrow { color: inherit; }
  .all { display: inline-flex; min-height: 2.75rem; padding: 0; border: 0; text-decoration: underline; }
  .flag { width: 0.8rem; height: 0.8rem; clip-path: polygon(0 0, 60% 0, 100% 40%, 100% 100%, 0 100%); }
  .muted { color: var(--muted); }
</style>
