<script lang="ts">
  import DropZone from './components/DropZone.svelte';
  import Finder from './components/Finder.svelte';
  import GroupCard from './components/GroupCard.svelte';
  import Icon from './components/Icon.svelte';
  import { targetsFor, groupOf } from './lib/formats.ts';
  import { pageMeta } from './lib/pairs.ts';
  import { onLinkClick, route } from './lib/route.svelte.ts';
  import { store } from './lib/store.svelte.ts';

  let depth = $state(0);
  const dragging = $derived(depth > 0);
  const working = $derived(store.items.length > 0 || store.rejected.length > 0);

  $effect(() => {
    store.preset = route.pair;
    const p = route.pair;
    if (p && targetsFor(p.from).includes(p.to)) store.targets[groupOf(p.from)] = p.to;
  });

  // The tab title shows progress, so people can work elsewhere while a long video converts.
  const heading = $derived(route.pair ? pageMeta(route.pair).title : 'Converter: change files from one format to another');
  let wasActive = false;
  let finished = $state(false);
  $effect(() => {
    const n = store.activeJobs.length;
    if (!n && wasActive && document.hidden) finished = true;
    wasActive = n > 0;
  });
  const title = $derived.by(() => {
    const run = store.activeJobs;
    if (!run.length) return finished ? `Done. ${heading}` : heading;
    const p = run.length === 1 ? run[0].progress : null;
    return `${p === null ? `Converting ${run.length}` : `${Math.round(p * 100)}%`}. ${heading}`;
  });

  const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');

  async function filesFrom(dt: DataTransfer): Promise<File[]> {
    const entries = [...dt.items].map((i) => i.webkitGetAsEntry?.()).filter((x) => !!x);
    if (!entries.some((x) => x.isDirectory)) return [...dt.files];
    const out: File[] = [];
    const visit = async (entry: FileSystemEntry): Promise<void> => {
      if (entry.isFile) out.push(await new Promise<File>((ok, no) => (entry as FileSystemFileEntry).file(ok, no)));
      else {
        const reader = (entry as FileSystemDirectoryEntry).createReader();
        for (;;) {
          const batch = await new Promise<FileSystemEntry[]>((ok, no) => reader.readEntries(ok, no));
          if (!batch.length) break;
          for (const x of batch) if (!x.name.startsWith('.')) await visit(x);
        }
      }
    };
    for (const x of entries) await visit(x);
    return out;
  }

  async function drop(e: DragEvent) {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth = 0;
    void store.add(await filesFrom(e.dataTransfer!));
  }
  function paste(e: ClipboardEvent) {
    if ((e.target as Element).closest?.('input, textarea')) return;
    const files = [...(e.clipboardData?.files ?? [])];
    if (files.length) void store.add(files);
    else store.addText(e.clipboardData?.getData('text/plain') ?? '');
  }
</script>

<svelte:head><title>{title}</title></svelte:head>
<svelte:window
  ondragenter={(e) => { if (hasFiles(e)) { e.preventDefault(); depth++; } }}
  ondragleave={(e) => { if (hasFiles(e)) depth = Math.max(0, depth - 1); }}
  ondragover={(e) => { if (hasFiles(e)) e.preventDefault(); }}
  ondrop={drop}
  onpaste={paste}
  onclick={onLinkClick}
  onbeforeunload={(e) => { if (store.unsaved) e.preventDefault(); }}
/>
<svelte:document onvisibilitychange={() => { if (!document.hidden) finished = false; }} />

<div class="page">
  <header>
    <a class="brand" href="/"><img src="/icon.svg" alt="" width="28" height="28" />Converter</a>
    <p><Icon name="lock" size={18} />Your files stay on this device</p>
  </header>

  <main>
    <DropZone pair={route.pair} compact={working} {dragging} />

    {#if store.rejected.length}
      <section class="rejected" aria-label="Files that could not be added">
        {#each store.rejected as r (r.id)}
          <div>
            <Icon name="alert" />
            <p><b>{r.name}</b> was not added. {r.reason} {r.hint ?? ''}</p>
            <button class="btn small bare" onclick={() => store.dismiss(r)}>Dismiss</button>
          </div>
        {/each}
      </section>
    {/if}

    {#if store.checking && working}<p>Checking {store.checking} {store.checking === 1 ? 'file' : 'files'}…</p>{/if}

    {#each store.groups as g (g.key)}<GroupCard group={g.key} items={g.items} />{/each}

    {#if !store.items.length}<Finder pair={route.pair} />{/if}
  </main>

  <footer>
    <p>Everything runs inside your browser. Files are never sent to a server, so there is no size limit beyond your computer's memory.</p>
  </footer>
</div>
<div class="sr" role="status" aria-live="polite">{store.announcement}</div>

<style>
  .page { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s5); max-width: 70rem; margin: 0 auto; padding: var(--s4) clamp(1rem, 4vw, 2.5rem) var(--s6); }
  header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: var(--s2) var(--s4); }
  .brand { display: inline-flex; align-items: center; gap: var(--s2); min-height: 2.75rem; font-size: 1.25rem; font-weight: 780; font-stretch: 116%; text-decoration: none; }
  header p { display: inline-flex; align-items: center; gap: var(--s2); color: var(--muted); }
  main { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s5); }
  main > :global(section[aria-labelledby='find']) { margin-top: var(--s4); }
  .rejected { display: grid; gap: var(--s2); }
  .rejected div { display: flex; align-items: center; gap: var(--s3); padding: var(--s3) var(--s4); background: var(--card); border: 1px solid var(--bad); border-radius: var(--r); }
  .rejected div > :global(svg) { color: var(--bad); }
  .rejected p { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  footer { margin-top: var(--s5); padding-top: var(--s4); border-top: 1px solid var(--line); color: var(--muted); font-size: 0.95rem; }
  footer p { max-width: 65ch; }
</style>
