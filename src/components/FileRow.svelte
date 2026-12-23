<script lang="ts">
  import { FORMATS, canResave } from '../lib/formats.ts';
  import { fileSize } from '../lib/format-text.ts';
  import { store, type Item } from '../lib/store.svelte.ts';
  import FormatTag from './FormatTag.svelte';
  import Icon from './Icon.svelte';
  import JobLine from './JobLine.svelte';

  let { item, position, count }: { item: Item; position: number; count: number } = $props();
  const jobs = $derived(store.jobs.filter((j) => j.items.length === 1 && j.items[0] === item));
  const same = $derived(!canResave(item.group) && item.format === store.target(item.group));
  const ordering = $derived(store.merging(item.group) && count > 1);
</script>

<li>
  <div class="head">
    <span class="thumb">
      {#if item.thumb}<img src={item.thumb} alt="" />{:else}<FormatTag format={item.format} size="s" />{/if}
    </span>
    <div class="name">
      <p title={item.file.name}>{item.file.name}</p>
      <p class="meta num">{FORMATS[item.format].label}, {fileSize(item.file.size)}{item.note ? `. ${item.note}` : ''}{same ? `. Already ${FORMATS[item.format].label}, so it is skipped` : ''}</p>
    </div>
    {#if ordering}
      <span class="page num">Page {position + 1}</span>
      <button class="btn small bare icon" disabled={position === 0} aria-label="Move {item.file.name} up" onclick={() => store.move(item, -1)}><Icon name="up" /></button>
      <button class="btn small bare icon" disabled={position === count - 1} aria-label="Move {item.file.name} down" onclick={() => store.move(item, 1)}><Icon name="dn" /></button>
    {/if}
    <button class="btn small bare icon" aria-label="Remove {item.file.name}" title="Remove" onclick={() => store.remove(item)}><Icon name="close" /></button>
  </div>
  {#if jobs.length}
    <div class="jobs">{#each jobs as job (job.id)}<JobLine {job} />{/each}</div>
  {/if}
</li>

<style>
  li { padding: var(--s3) 0; border-top: 1px solid var(--line); }
  .head { display: flex; align-items: center; gap: var(--s3); }
  .thumb { flex: none; width: 3.5rem; height: 2.75rem; display: grid; place-items: center; }
  .thumb img { display: block; width: 3.5rem; height: 2.75rem; object-fit: contain; }
  .name { flex: 1; min-width: 0; }
  .name p:first-child { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .meta, .page { font-size: 0.9rem; color: var(--muted); }
  .icon { padding: 0; width: 2.5rem; min-height: 2.5rem; }
  .icon:disabled { opacity: 0.3; pointer-events: none; }
  .jobs { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s2); padding: var(--s2) 0 0 calc(3.5rem + var(--s3)); }
  @media (max-width: 40rem) { .jobs { padding-left: 0; } }
</style>
