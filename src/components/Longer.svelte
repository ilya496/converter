<script lang="ts">
  /** The longer help for the most used converters and tools, from extra.ts. */
  import type { Extra, Facts } from '../lib/extra.ts';
  import Rich from './Rich.svelte';

  let { extra, when }: { extra: Extra; when: string } = $props();
</script>

{#snippet facts(f: Facts, id: string, words: boolean)}
  <p {id}>{f.about}</p>
  <div class="wide">
    <table class={{ words }} aria-labelledby={id}>
      <thead><tr>{#each f.table[0] as h (h)}<th scope="col">{h}</th>{/each}</tr></thead>
      <tbody>
        {#each f.table.slice(1) as [name, ...cells] (name)}<tr><th scope="row">{name}</th>{#each cells as c}<td class="num">{c}</td>{/each}</tr>{/each}
      </tbody>
    </table>
  </div>
  {#if f.note}<p class="muted"><Rich text={f.note} /></p>{/if}
{/snippet}

<section class="facts" aria-label="Choosing and settings">
  <div>
    <h2>{when}</h2>
    <ul>{#each extra.choose as c (c)}<li><Rich text={c} /></li>{/each}</ul>
  </div>
  {#if extra.settings.length}
    <div>
      <h2>Which settings to pick</h2>
      <ul>{#each extra.settings as s (s)}<li><Rich text={s} /></li>{/each}</ul>
    </div>
  {/if}
  <div>
    <h2>Measured with real files</h2>
    {@render facts(extra.sizes, 'measured', false)}
  </div>
  {#if extra.compare}
    <div>
      <h2>{extra.compare.title}</h2>
      {@render facts(extra.compare, 'compared', true)}
    </div>
  {/if}
</section>

{#if extra.guides}
  <section class="guides" aria-labelledby="guides">
    <h2 id="guides">Step by step</h2>
    {#each extra.guides as g (g.title)}
      <div>
        <h3>{g.title}</h3>
        <ol>{#each g.steps as s (s)}<li><Rich text={s} /></li>{/each}</ol>
      </div>
    {/each}
  </section>
{/if}

<style>
  section { padding-top: var(--s6); border-top: 1px solid var(--line); }
  section > div { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: var(--s3); }
  /* Two columns that the browser fills evenly, however long each part is. */
  .facts { columns: 2 24rem; column-gap: var(--s7); }
  .facts > div { break-inside: avoid; margin-bottom: var(--s6); }
  .facts > div:last-child { margin-bottom: 0; }
  .guides { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr)); gap: var(--s5) var(--s7); }
  .guides > h2 { grid-column: 1 / -1; }
  .guides > div { gap: var(--s2); }
  h2 { font-size: 1.35rem; font-weight: 750; letter-spacing: -0.01em; }
  h3 { font-size: 1.05rem; font-weight: 700; }
  p, li { max-width: 60ch; }
  ul, ol { display: grid; gap: var(--s2); padding-left: 1.3rem; }
  ul { list-style: disc; }
  ol { list-style: decimal; }
  li::marker { color: var(--muted); font-weight: 650; }
  .wide { overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; max-width: 38rem; }
  th, td { padding: var(--s2) var(--s3) var(--s2) 0; border-bottom: 1px solid var(--line); text-align: right; vertical-align: top; }
  th:first-child, .words th, .words td { text-align: left; }
  td { white-space: nowrap; }
  .words td { white-space: normal; }
  th:last-child, td:last-child { padding-right: 0; }
  thead th { color: var(--muted); font-size: 0.95rem; font-weight: 600; }
  tbody th { font-weight: 400; }
  .muted { color: var(--muted); font-size: 0.95rem; }
</style>
