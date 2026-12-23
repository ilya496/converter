<script lang="ts">
  import { FORMATS, GROUP_NOUN, type GroupKey } from '../lib/formats.ts';
  import { downloadJobs } from '../lib/download.ts';
  import { plural } from '../lib/format-text.ts';
  import { bench } from '../lib/bench.svelte.ts';
  import { pairAdvice } from '../lib/pairs.ts';
  import { route } from '../lib/route.svelte.ts';
  import { TOOLS, type Tool } from '../lib/tools.ts';
  import { store, type Item } from '../lib/store.svelte.ts';
  import FileRow from './FileRow.svelte';
  import Icon from './Icon.svelte';
  import JobLine from './JobLine.svelte';
  import Progress from './Progress.svelte';
  import Settings from './Settings.svelte';

  let { group, items }: { group: GroupKey; items: Item[] } = $props();

  const target = $derived(store.target(group));
  const label = $derived(FORMATS[target].label);
  const options = $derived(store.options(group));
  const sections = $derived(
    group === 'video'
      ? [{ name: 'Video', list: options.filter((o) => FORMATS[o].kind !== 'audio') }, { name: 'Sound only', list: options.filter((o) => FORMATS[o].kind === 'audio') }]
      : [{ name: '', list: options }],
  );
  const sources = $derived(new Set(items.map((i) => i.format)));
  const advice = $derived(sources.size === 1 ? pairAdvice([...sources][0], target) : null);

  const jobs = $derived(store.jobs.filter((j) => j.group === group && j.target === target));
  const merged = $derived(store.jobs.filter((j) => j.group === group && j.items.length > 1));
  const active = $derived(jobs.filter((j) => j.active));
  const done = $derived(jobs.filter((j) => j.status === 'done'));
  const failed = $derived(jobs.filter((j) => j.status === 'error'));
  /** Files that failed are retried from their own row, not by the main button. */
  const waiting = $derived(store.pending(group).filter((set) => !failed.some((j) => j.items.length === set.length && j.items[0] === set[0])));
  const total = $derived(jobs.filter((j) => j.status !== 'cancelled').length);
  const overall = $derived(jobs.reduce((n, j) => n + (j.status === 'done' || j.status === 'error' ? 1 : j.status === 'running' ? (j.progress ?? 0) : 0), 0) / Math.max(1, total));
  const elsewhere = $derived(store.jobs.some((j) => j.group === group && j.active && j.target !== target));
  /** Tools that can take exactly these files. */
  const tools = $derived(TOOLS.filter((t) => (t.many || items.length === 1) && items.every((i) => t.opens.includes(i.format)) && !(t.slug === 'merge-pdf' && group === 'image')));
  function take(t: Tool) {
    bench.hand(items.map((i) => ({ file: i.file, format: i.format })));
    route.go(`/${t.slug}`);
  }
  const outputs = $derived(done.reduce((n, j) => n + j.files.length, 0));
</script>

<section class="card" aria-labelledby="g-{group}">
  <h2 id="g-{group}">{plural(items.length, GROUP_NOUN[group])}</h2>

  <fieldset>
    <legend>Convert to</legend>
    {#each sections as s (s.name)}
      <div class="chips">
        {#if s.name}<span class="which">{s.name}</span>{/if}
        {#each s.list as o (o)}
          <label class="chip" title={FORMATS[o].name}>
            <input type="radio" name="to-{group}" value={o} checked={o === target} onchange={() => (store.targets[group] = o)} />
            <span>{FORMATS[o].label}</span>
          </label>
        {/each}
      </div>
    {/each}
    {#if advice}<p class="advice">{advice}</p>{/if}
  </fieldset>

  <Settings {group} />

  <div class="action">
    {#if active.length}
      <div class="overall">
        <p class="num">{total > 1 ? `Converting to ${label}: ${total - active.length} of ${total} finished` : `Converting to ${label}`}</p>
        {#if total > 1}<Progress value={overall} label="All {plural(total, GROUP_NOUN[group])}" />{/if}
      </div>
      {#if waiting.length}
        <button class="btn go" onclick={() => store.start(group)}>Convert {waiting.length} more</button>
      {/if}
      {#if active.length > 1}<button class="btn" onclick={() => store.cancelGroup(group)}>Cancel all</button>{/if}
    {:else if waiting.length}
      <button class="btn go big" onclick={() => store.start(group)} data-testid="convert-{group}">
        {store.merging(group) ? `Create one PDF from ${plural(waiting[0].length, GROUP_NOUN[group])}` : `Convert ${plural(waiting.length, GROUP_NOUN[group])} to ${label}`}
      </button>
      {#if done.length}
        <button class="btn" onclick={() => downloadJobs(done, `${label} files`)}><Icon name="down" />Download {done.length} finished</button>
      {/if}
      {#if elsewhere}<span class="aside">Your other conversion keeps running below.</span>{/if}
    {:else if done.length}
      <button class="btn go big" onclick={() => downloadJobs(done, done.length === 1 ? done[0].items[0].base : `${label} files`)} data-testid="download-{group}">
        <Icon name="down" />{outputs === 1 ? `Download ${label}` : `Download all ${outputs} files (ZIP)`}
      </button>
      <span class="aside">{failed.length ? `${done.length} done, ${failed.length} failed.` : 'All done.'} Pick another format above to convert again.</span>
    {:else if failed.length}
      <p class="aside">{failed.length === 1 ? 'The conversion did not work.' : 'None of the conversions worked.'} The reason is shown below.</p>
    {/if}
  </div>

  {#if merged.length}<div class="merged">{#each merged as job (job.id)}<JobLine {job} />{/each}</div>{/if}

  {#if tools.length}
    <p class="tools"><span>Tools for {items.length === 1 ? 'this file' : 'these files'}:</span>{#each tools as t (t.slug)}<button onclick={() => take(t)}>{t.name}</button>{/each}</p>
  {/if}

  <ul>
    {#each items as item, i (item.id)}<FileRow {item} position={i} count={items.length} />{/each}
  </ul>
</section>

<style>
  .card { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s5); padding: clamp(1rem, 3vw, 2rem); background: var(--card); border: 1px solid var(--line); border-radius: var(--r); }
  h2 { font-size: 1.6rem; font-weight: 750; letter-spacing: -0.01em; }
  legend { padding: 0; margin-bottom: var(--s2); font-weight: 600; }
  .chips { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2); }
  .chips + .chips { margin-top: var(--s2); }
  .which { width: 5.5rem; color: var(--muted); font-size: 0.95rem; }
  .chip { position: relative; cursor: pointer; }
  .chip input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
  .chip span { display: grid; place-items: center; min-width: 4.25rem; min-height: 2.75rem; padding: 0 0.9rem; border: 1px solid var(--edge); border-radius: var(--r); font-weight: 650; font-stretch: 112%; }
  .chip:hover span { border-color: var(--ink); background: var(--well); }
  .chip input:checked + span { background: var(--ink); color: var(--on-ink); border-color: var(--ink); }
  .chip input:focus-visible + span { outline: 3px solid light-dark(#1f5dc0, #8fb9ff); outline-offset: 2px; }
  .advice { margin-top: var(--s3); max-width: 65ch; color: var(--muted); }
  .action { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s3); min-height: 3.25rem; }
  .big { min-height: 3.25rem; padding-inline: 1.6rem; font-size: 1.1rem; font-weight: 700; }
  .overall { flex: 1 1 14rem; display: grid; gap: var(--s2); font-weight: 600; }
  .aside { color: var(--muted); }
  .tools { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--s4); color: var(--muted); }
  .tools button { min-height: 2.5rem; padding: 0; border: 0; background: none; color: var(--ink); text-decoration: underline; text-underline-offset: 0.2em; cursor: pointer; }
  .tools button:hover { background: var(--go); color: var(--on-go); }
  .merged { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s3); padding: var(--s3) var(--s4); background: var(--well); border-radius: var(--r); }
  ul { margin-bottom: calc(var(--s3) * -1); }
  @media (max-width: 40rem) {
    .which { width: 100%; }
    .big { width: 100%; }
  }
</style>
