<script lang="ts">
  import { FORMATS } from '../lib/formats.ts';
  import { downloadJobs } from '../lib/download.ts';
  import { duration, fileSize } from '../lib/format-text.ts';
  import { clock } from '../lib/clock.svelte.ts';
  import { store, type Job } from '../lib/store.svelte.ts';
  import FormatTag from './FormatTag.svelte';
  import Icon from './Icon.svelte';
  import Preview, { canPreview } from './Preview.svelte';
  import Progress from './Progress.svelte';

  let { job }: { job: Job } = $props();
  let open = $state(false);

  const label = $derived(FORMATS[job.target].label);
  const change = $derived.by(() => {
    const before = job.items.reduce((n, i) => n + i.file.size, 0);
    const pct = Math.round((1 - job.size / before) * 100);
    // Size only means something when the content is the same kind of media before and after.
    if (!['image', 'video', 'audio'].includes(FORMATS[job.target].kind) || FORMATS[job.target].kind !== FORMATS[job.items[0].format].kind || job.files.length > 1) return '';
    return pct >= 3 ? `, ${pct}% smaller` : '';
  });
  const status = $derived.by(() => {
    if (job.status === 'queued') return 'Waiting for its turn';
    const elapsed = (clock.now - job.startedAt) / 1000;
    if (job.progress === null) return `${job.stage}…${elapsed > 3 ? ` ${duration(elapsed)}` : ''}`;
    const spent = (clock.now - job.progressFrom) / 1000;
    const left = job.progress > 0.03 && spent > 2 ? (spent / job.progress) * (1 - job.progress) : 0;
    return `${job.stage}, ${Math.round(job.progress * 100)}%${left > 1 ? `, about ${duration(left)} left` : ''}`;
  });
  $effect(() => {
    if (job.status === 'running') return clock.use();
  });
</script>

<div class="job {job.status}">
  {#if job.active}
    <div class="line">
      <span class="to"><Icon name="arrow" size={18} /><FormatTag format={job.target} size="s" /></span>
      <span class="grow num">{status}</span>
      <button class="btn small" onclick={() => store.cancel(job)}>Cancel</button>
    </div>
    {#if job.status === 'running'}<Progress value={job.progress} label="Converting to {label}" />{/if}
  {:else if job.status === 'done'}
    <div class="line">
      <span class="to"><Icon name="arrow" size={18} /><FormatTag format={job.target} size="s" /></span>
      <span class="grow result">
        <span class="ok"><Icon name="check" size={18} /> Done</span>
        <span class="num detail">{job.files.length > 1 ? `${job.files.length} files, ` : ''}{fileSize(job.size)}{change}</span>
      </span>
      {#if canPreview(job.target)}
        <button class="btn small" aria-expanded={open} onclick={() => (open = !open)}>{open ? 'Hide' : job.files.length > 1 ? 'Show files' : 'Preview'}</button>
      {/if}
      <button class="btn small" onclick={() => downloadJobs([job], job.items[0].base)}>
        <Icon name="down" size={18} />{job.downloaded ? 'Download again' : job.files.length > 1 ? 'Download ZIP' : 'Download'}
      </button>
    </div>
    {#each job.notes as n (n)}<p class="note">{n}.</p>{/each}
    {#if open}<Preview {job} />{/if}
  {:else if job.status === 'error'}
    <div class="line">
      <span class="to"><Icon name="arrow" size={18} /><FormatTag format={job.target} size="s" /></span>
      <span class="grow bad"><Icon name="alert" size={18} /> <span><b>{job.error}</b> {job.hint}</span></span>
      <button class="btn small" onclick={() => store.retry(job)}>Try again</button>
    </div>
  {:else}
    <div class="line">
      <span class="to"><Icon name="arrow" size={18} /><FormatTag format={job.target} size="s" /></span>
      <span class="grow detail">Cancelled</span>
      <button class="btn small" onclick={() => store.retry(job)}>Convert</button>
    </div>
  {/if}
</div>

<style>
  /* minmax(0, …) stops a long line in a preview from widening the card. The preview scrolls instead. */
  .job { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s2); }
  .line { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s3); min-height: 2.25rem; }
  .to { display: inline-flex; align-items: center; gap: var(--s2); }
  .grow { flex: 1 1 12rem; min-width: 0; }
  .result { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--s3); }
  .ok { display: inline-flex; align-items: center; gap: var(--s1); font-weight: 650; color: var(--good); }
  .detail, .note { color: var(--muted); }
  .note { font-size: 0.9rem; }
  .bad { display: flex; gap: var(--s2); color: var(--bad); }
  .bad > span { color: var(--ink); }
  .bad b { color: var(--bad); font-weight: 650; }
</style>
