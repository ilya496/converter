<script lang="ts">
  import { FORMATS, type Kind } from '../lib/formats.ts';
  import { HUBS } from '../lib/hubs.ts';
  import { allPairs } from '../lib/pairs.ts';
  import { GROUPS, TOOLS } from '../lib/tools.ts';

  const KINDS: [Kind, string][] = [['image', 'Images'], ['video', 'Video'], ['audio', 'Audio'], ['document', 'Documents'], ['data', 'Data']];
  const all = allPairs();
  const groups = KINDS.map(([kind, title]) => ({
    kind, title, formats: Object.values(FORMATS).filter((f) => f.kind === kind).map((f) => ({ f, pairs: all.filter((p) => p.from === f.id) })),
  }));
</script>

<article>
  <h1>All conversions</h1>
  <p class="lead">Every one of the {all.length} conversions this site can do, sorted by the file you start with.</p>
  <section style:--hue="var(--ink)">
    <h2 class="dark">Tools</h2>
    <dl>
      <div><dt>Converters</dt><dd>{#each HUBS as h (h.slug)}<a href="/{h.slug}">{h.name}</a>{/each}</dd></div>
      {#each GROUPS as g (g)}
        <div><dt>{g}</dt><dd>{#each TOOLS.filter((t) => t.group === g) as t (t.slug)}<a href="/{t.slug}">{t.name}</a>{/each}</dd></div>
      {/each}
    </dl>
  </section>
  {#each groups as g (g.kind)}
    <section style:--hue="var(--{g.kind})">
      <h2>{g.title}</h2>
      <dl>
        {#each g.formats as { f, pairs } (f.id)}
          <div>
            <dt>{f.label} <span>{f.name}</span></dt>
            <dd>{#each pairs as p (p.slug)}<a href="/{p.slug}">{f.label} to {FORMATS[p.to].label}</a>{/each}</dd>
          </div>
        {/each}
      </dl>
    </section>
  {/each}
</article>

<style>
  article { display: grid; gap: var(--s6); }
  h1 { font-size: clamp(2rem, 5vw, 3rem); font-weight: 780; letter-spacing: -0.02em; }
  .lead { max-width: 60ch; margin-top: calc(var(--s5) * -1); font-size: 1.1rem; }
  h2 { width: fit-content; min-width: 11rem; padding: 0.35rem 1.2rem 0.35rem 0.6rem; background: var(--hue); color: #fff; font-size: 1rem; font-weight: 700; clip-path: polygon(0 0, calc(100% - 0.6rem) 0, 100% 0.6rem, 100% 100%, 0 100%); }
  .dark { color: var(--on-ink); }
  dl { margin: 0; }
  dl > div { display: grid; grid-template-columns: 13rem minmax(0, 1fr); gap: var(--s1) var(--s4); padding: var(--s3) 0; border-bottom: 1px solid var(--line); }
  dt { font-weight: 700; }
  dt span { display: block; color: var(--muted); font-weight: 400; font-size: 0.9rem; }
  dd { display: flex; flex-wrap: wrap; gap: var(--s1) var(--s4); margin: 0; }
  dd a { padding: 0.2rem 0; }
  dd a:hover { background: var(--go); color: var(--on-go); }
  @media (max-width: 40rem) { dl > div { grid-template-columns: minmax(0, 1fr); } dd a { padding: 0.45rem 0; } }
</style>
