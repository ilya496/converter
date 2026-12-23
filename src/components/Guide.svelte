<script lang="ts">
  import { EXTRA, pieces } from '../lib/extra.ts';
  import { FORMATS } from '../lib/formats.ts';
  import { changes, FACTS, steps } from '../lib/guide.ts';
  import type { Pair } from '../lib/pairs.ts';
  import AdSlot from './AdSlot.svelte';

  let { pair }: { pair: Pair } = $props();
  const from = $derived(FORMATS[pair.from]);
  const to = $derived(FORMATS[pair.to]);
  const extra = $derived(EXTRA[pair.slug]);
  const AN = ['svg', 'avif', 'ico', 'mp4', 'mkv', 'avi', 'flv', 'mpg', 'mp3', 'm4a', 'ogg', 'opus', 'aac', 'aiff', 'amr', 'html', 'epub', 'xlsx', 'xml'];
  const endings = (ext: string[]) => ext.map((e) => `.${e}`).join(', ');
</script>

{#snippet rich(text: string)}{#each pieces(text) as p}{#if p.href}<a href={p.href}>{p.text}</a>{:else}{p.text}{/if}{/each}{/snippet}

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
  <section class="guide" aria-label="Choosing and settings">
    <div>
      <h2>When to use {to.label}</h2>
      <ul>{#each extra.choose as c (c)}<li>{@render rich(c)}</li>{/each}</ul>
      {#if extra.settings.length}
        <h2 class="next">Which settings to pick</h2>
        <ul>{#each extra.settings as s (s)}<li>{@render rich(s)}</li>{/each}</ul>
      {/if}
    </div>
    <div>
      <h2>Measured with real files</h2>
      <p id="measured">{extra.sizes.about}</p>
      <table aria-labelledby="measured">
        <thead><tr>{#each extra.sizes.table[0] as h (h)}<th scope="col">{h}</th>{/each}</tr></thead>
        <tbody>
          {#each extra.sizes.table.slice(1) as [name, ...cells] (name)}<tr><th scope="row">{name}</th>{#each cells as c}<td class="num">{c}</td>{/each}</tr>{/each}
        </tbody>
      </table>
      {#if extra.sizes.note}<p class="muted">{extra.sizes.note}</p>{/if}
    </div>
  </section>

  <section class="problems" aria-labelledby="problems">
    <h2 id="problems">If something is not right</h2>
    <dl>{#each extra.problems as [problem, answer] (problem)}<div><dt>{problem}</dt><dd>{@render rich(answer)}</dd></div>{/each}</dl>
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
  table { border-collapse: collapse; width: 100%; max-width: 34rem; }
  th, td { padding: var(--s2) var(--s3) var(--s2) 0; border-bottom: 1px solid var(--line); text-align: right; }
  th:first-child { text-align: left; }
  td { white-space: nowrap; }
  th:last-child, td:last-child { padding-right: 0; }
  thead th { color: var(--muted); font-size: 0.95rem; font-weight: 600; }
  tbody th { font-weight: 400; }
  .next { margin-top: var(--s4); }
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
