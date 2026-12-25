<script lang="ts">
  /** The text under each tool, and under the converters for whole groups of formats. */
  import { EXTRA } from '../lib/extra.ts';
  import { findPair, spoken } from '../lib/pairs.ts';
  import { HELP } from '../lib/toolguide.ts';
  import { findHub } from '../lib/hubs.ts';
  import { findTool } from '../lib/tools.ts';
  import AdSlot from './AdSlot.svelte';
  import FormatTag from './FormatTag.svelte';
  import Longer from './Longer.svelte';
  import Rich from './Rich.svelte';
  import ToolArt from './ToolArt.svelte';

  let { page }: { page: { slug: string; next: string[] } } = $props();
  const help = $derived(HELP[page.slug]);
  const extra = $derived(EXTRA[page.slug]);
  const next = $derived(page.next.map((slug) => {
    const t = findTool(slug), p = findPair(slug), h = findHub(slug);
    return { slug, pair: p, name: t ? t.name : h ? h.name : `${spoken(p!.from)} to ${spoken(p!.to)}`, what: t?.card ?? '', kind: t?.kind };
  }));
</script>

<section class="two" aria-labelledby="how">
  <div>
    <h2 id="how">How it works</h2>
    <ol>{#each help.steps as s (s)}<li>{s}</li>{/each}</ol>
  </div>
  <div>
    <h2>Good to know</h2>
    <ul class="dots">{#each help.facts as f (f)}<li><Rich text={f} /></li>{/each}</ul>
  </div>
</section>

<AdSlot index={0} />

{#if extra}<Longer {extra} when="When to use it" />{/if}

<section aria-labelledby="problems">
  <h2 id="problems">If something is not right</h2>
  <dl>{#each [...help.problems, ...(extra?.problems ?? [])] as [problem, answer] (problem)}<div><dt>{problem}</dt><dd><Rich text={answer} /></dd></div>{/each}</dl>
</section>

<section aria-labelledby="next">
  <h2 id="next">Useful next</h2>
  <ul class="next">
    {#each next as n (n.slug)}
      <li><a class="art-host" href="/{n.slug}" style:--hue="var(--{n.kind ?? 'data'})">{#if n.kind}<span class="scene"><ToolArt slug={n.slug} /></span>{:else if n.pair}<FormatTag format={n.pair.from} />{/if}<span><b>{n.name}</b>{#if n.what}<span class="what">{n.what}</span>{/if}</span></a></li>
    {/each}
  </ul>
</section>

<style>
  section { display: grid; gap: var(--s4); padding-top: var(--s6); border-top: 1px solid var(--line); }
  .two { grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr)); gap: var(--s6) var(--s7); }
  .two > div { display: grid; align-content: start; gap: var(--s3); }
  h2 { font-size: 1.35rem; font-weight: 750; letter-spacing: -0.01em; }
  li { max-width: 60ch; }
  ol, .dots { display: grid; gap: var(--s2); padding-left: 1.3rem; }
  ol { list-style: decimal; }
  .dots { list-style: disc; }
  li::marker { color: var(--muted); font-weight: 650; }
  dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr)); gap: var(--s5) var(--s7); margin: 0; }
  dt { margin-bottom: var(--s1); font-weight: 700; }
  dd { max-width: 60ch; margin: 0; }
  .next { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr)); gap: var(--s4); }
  .next li { display: grid; }
  .next a { display: flex; align-items: center; gap: var(--s4); min-height: 4rem; padding: var(--s3) var(--s4); background: var(--card); text-decoration: none; }
  .next a:hover b { text-decoration: underline; text-underline-offset: 0.2em; }
  .scene { flex: none; width: 4.5rem; }
  .what { display: block; color: var(--muted); font-size: 0.95rem; }
</style>
