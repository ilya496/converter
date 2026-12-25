<script lang="ts">
  import { EXTRA } from '../lib/extra.ts';
  import { FORMATS } from '../lib/formats.ts';
  import { changes, FACTS, steps } from '../lib/guide.ts';
  import type { Pair } from '../lib/pairs.ts';
  import AdSlot from './AdSlot.svelte';
  import Longer from './Longer.svelte';
  import Rich from './Rich.svelte';

  let { pair }: { pair: Pair } = $props();
  const from = $derived(FORMATS[pair.from]);
  const to = $derived(FORMATS[pair.to]);
  const extra = $derived(EXTRA[pair.slug]);
  const AN = ['svg', 'avif', 'ico', 'mp4', 'mkv', 'avi', 'flv', 'mpg', 'mp3', 'm4a', 'ogg', 'opus', 'aac', 'aiff', 'amr', 'html', 'epub', 'xlsx', 'xml'];
  const endings = (ext: string[]) => ext.map((e) => `.${e}`).join(', ');
</script>

<section class="guide" aria-labelledby="how">
  <div>
    <h2 id="how">How to convert {from.label} to {to.label}</h2>
    <ol>{#each steps(pair) as s (s)}<li>{s}</li>{/each}</ol>
  </div>
  <div>
    <h2>What changes in the file</h2>
    <ul>{#each changes(pair) as c (c)}<li>{c}</li>{/each}</ul>
  </div>
</section>

<AdSlot index={0} />

{#if extra}
  <Longer {extra} when="When to use {to.label}" />

  <section class="problems" aria-labelledby="problems">
    <h2 id="problems">If something is not right</h2>
    <dl>{#each extra.problems as [problem, answer] (problem)}<div><dt>{problem}</dt><dd><Rich text={answer} /></dd></div>{/each}</dl>
  </section>
{/if}

<section class="guide" aria-label="About the formats">
  {#each [from, to] as f (f.id)}
    <div>
      <h2>What is {AN.includes(f.id) ? 'an' : 'a'} {f.label} file?</h2>
      <p>{FACTS[f.id]}</p>
      <p class="muted">File endings: {endings(f.ext)}</p>
    </div>
  {/each}
</section>

<style>
  .problems { display: grid; gap: var(--s4); padding-top: var(--s6); border-top: 1px solid var(--line); }
  dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr)); gap: var(--s5) var(--s7); margin: 0; }
  dt { margin-bottom: var(--s1); font-weight: 700; }
  dd { max-width: 60ch; margin: 0; }
  .guide { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr)); gap: var(--s6) var(--s7); padding-top: var(--s6); border-top: 1px solid var(--line); }
  .guide > div { display: grid; align-content: start; gap: var(--s3); }
  h2 { font-size: 1.35rem; font-weight: 750; letter-spacing: -0.01em; }
  p, li { max-width: 60ch; }
  ol, ul { display: grid; gap: var(--s2); padding-left: 1.3rem; }
  ol { list-style: decimal; }
  ul { list-style: disc; }
  li::marker { color: var(--muted); font-weight: 650; }
  .muted { color: var(--muted); font-size: 0.95rem; }
</style>
