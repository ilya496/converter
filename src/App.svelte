<script lang="ts">
  import DropZone from './components/DropZone.svelte';
  import Finder from './components/Finder.svelte';
  import Icon from './components/Icon.svelte';
  import Info from './components/Info.svelte';
  import { pageMeta } from './lib/pairs.ts';
  import { onLinkClick, route } from './lib/route.svelte.ts';
  import { session } from './lib/session.svelte.ts';
  import { SITE } from './lib/site.ts';

  let input: HTMLInputElement;
  let depth = $state(0);
  const dragging = $derived(depth > 0);
  const work = $derived(session.workspace);

  $effect(() => {
    // A file may have been chosen in the moment before the page became interactive.
    if (input.files?.length) picked();
    const idle = window.requestIdleCallback ?? ((fn: () => void) => setTimeout(fn, 300));
    idle(() => session.load().catch(() => {}));
  });

  // The tab title shows progress, so people can work elsewhere while a long video converts.
  const meta = $derived(
    route.pair
      ? pageMeta(route.pair)
      : { title: `${SITE.name}: change files from one format to another`, description: 'Convert images, video, audio, documents and spreadsheets in your browser. Files are never uploaded.' },
  );
  let wasActive = false;
  let finished = $state(false);
  $effect(() => {
    const n = work?.store.activeJobs.length ?? 0;
    if (!n && wasActive && document.hidden) finished = true;
    wasActive = n > 0;
  });
  const title = $derived.by(() => {
    const run = work?.store.activeJobs ?? [];
    if (!run.length) return finished ? `Done. ${meta.title}` : meta.title;
    const p = run.length === 1 ? run[0].progress : null;
    return `${p === null ? `Converting ${run.length}` : `${Math.round(p * 100)}%`}. ${meta.title}`;
  });

  function picked() {
    void session.add([...(input.files ?? [])]);
    input.value = '';
  }
  const choose = () => input.click();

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
    void session.add(await filesFrom(e.dataTransfer!));
  }
  function paste(e: ClipboardEvent) {
    if ((e.target as Element).closest?.('input, textarea')) return;
    const files = [...(e.clipboardData?.files ?? [])];
    if (files.length) void session.add(files);
    else void session.addText(e.clipboardData?.getData('text/plain') ?? '');
  }
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={meta.description} />
</svelte:head>
<svelte:window
  ondragenter={(e) => { if (hasFiles(e)) { e.preventDefault(); depth++; } }}
  ondragleave={(e) => { if (hasFiles(e)) depth = Math.max(0, depth - 1); }}
  ondragover={(e) => { if (hasFiles(e)) e.preventDefault(); }}
  ondrop={drop}
  onpaste={paste}
  onclick={onLinkClick}
/>
<svelte:document onvisibilitychange={() => { if (!document.hidden) finished = false; }} />

<input bind:this={input} type="file" multiple onchange={picked} class="sr" tabindex="-1" aria-hidden="true" data-testid="file-input" />

<div class="page">
  <header>
    <a class="brand" href="/"><img src="/icon.svg" alt="" width="28" height="28" />{SITE.name}</a>
    <nav aria-label="Site"><a href="#about">About</a><a href="#contact">Contact</a></nav>
    <p><Icon name="lock" size={18} />Your files stay on this device</p>
  </header>

  <main>
    {#if work && session.working}<work.Workspace {dragging} {choose} />{:else}<DropZone pair={route.pair} {dragging} {choose} />{/if}
    {#if !work?.store.items.length}<Finder pair={route.pair} />{/if}
  </main>

  <Info />
</div>
<div class="sr" role="status" aria-live="polite">{work?.store.announcement ?? ''}</div>

<style>
  .page { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s6); max-width: 70rem; margin: 0 auto; padding: var(--s4) clamp(1rem, 4vw, 2.5rem) var(--s7); }
  header { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--s5); margin-bottom: calc(var(--s3) * -1); }
  .brand { display: inline-flex; align-items: center; gap: var(--s2); min-height: 2.75rem; font-size: 1.25rem; font-weight: 780; font-stretch: 116%; text-decoration: none; }
  nav { display: flex; gap: var(--s1); }
  nav a { display: grid; place-items: center; min-height: 2.75rem; padding: 0 var(--s2); font-weight: 600; text-decoration: none; }
  nav a:hover { text-decoration: underline; }
  header p { display: inline-flex; align-items: center; gap: var(--s2); margin-left: auto; color: var(--muted); }
  @media (max-width: 40rem) { nav { margin-left: auto; } header p { margin: 0; width: 100%; } }
  main { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s5); }
  main > :global(section[aria-labelledby='find']) { margin-top: var(--s4); }
</style>
