<script lang="ts">
  import DropZone from './components/DropZone.svelte';
  import Finder from './components/Finder.svelte';
  import Icon from './components/Icon.svelte';
  import LinkStart from './components/LinkStart.svelte';
  import ToolGrid from './components/ToolGrid.svelte';
  import ToolStart from './components/ToolStart.svelte';
  import { bench } from './lib/bench.svelte.ts';
  import { onLinkClick, route } from './lib/route.svelte.ts';
  import { session } from './lib/session.svelte.ts';
  import { SITE } from './lib/site.ts';

  let input: HTMLInputElement;
  let depth = $state(0);
  const dragging = $derived(depth > 0);
  const work = $derived(session.workspace);
  /** The tool of this page, if it works on files. Files dropped on the link shortener go to the converter instead. */
  const tool = $derived(route.tool?.opens.length ? route.tool : null);

  $effect(() => {
    // A file may have been chosen in the moment before the page became interactive.
    if (input.files?.length) picked();
    const idle = window.requestIdleCallback ?? ((fn: () => void) => setTimeout(fn, 300));
    idle(() => { if (route.converts) void session.load().catch(() => {}); });
  });
  bench.choose = () => input.click();
  $effect(() => {
    if (tool) void bench.open(tool).catch(() => {});
  });

  // The tab title shows progress, so people can work elsewhere while a long video converts.
  const name = $derived(route.title);
  let wasActive = false;
  let finished = $state(false);
  $effect(() => {
    const n = work?.store.activeJobs.length ?? 0;
    if (!n && wasActive && document.hidden) finished = true;
    wasActive = n > 0;
  });
  const title = $derived.by(() => {
    if (tool && bench.progress !== null) return `${Math.round(bench.progress * 100)}%. ${name}`;
    const run = work?.store.activeJobs ?? [];
    if (!run.length) return finished ? `Done. ${name}` : name;
    const p = run.length === 1 ? run[0].progress : null;
    return `${p === null ? `Converting ${run.length}` : `${Math.round(p * 100)}%`}. ${name}`;
  });

  // The part below the converter arrives as finished HTML. It is only drawn here after moving to another page.
  let first = true;
  $effect(() => {
    const path = `/${route.slug}`;
    if (first) { first = false; return; }
    void import('./rest.ts').then((m) => m.showRest()).catch(() => {});
    // Phones share this address instead of the one in the address bar.
    document.querySelector<HTMLLinkElement>('link[rel=canonical]')?.setAttribute('href', SITE.url + path);
  });

  function add(files: File[]) {
    if (tool) return void bench.add(tool, files);
    if (files.length && !route.converts) route.go('/');
    void session.add(files);
  }
  function picked() {
    add([...(input.files ?? [])]);
    input.value = '';
  }
  const choose = () => { if (tool) bench.expect(tool); input.click(); };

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
    add(await filesFrom(e.dataTransfer!));
  }
  function paste(e: ClipboardEvent) {
    if ((e.target as Element).closest?.('input, textarea')) return;
    const files = [...(e.clipboardData?.files ?? [])];
    if (files.length) add(files);
    else if (route.converts) void session.addText(e.clipboardData?.getData('text/plain') ?? '');
  }
</script>

<svelte:head>
  <title>{title}</title>
</svelte:head>
<svelte:window
  ondragenter={(e) => { if (hasFiles(e)) { e.preventDefault(); if (!depth++ && tool) bench.expect(tool); } }}
  ondragleave={(e) => { if (hasFiles(e)) depth = Math.max(0, depth - 1); }}
  ondragover={(e) => { if (hasFiles(e)) e.preventDefault(); }}
  ondrop={drop}
  onpaste={paste}
  onclick={onLinkClick}
/>
<svelte:document onvisibilitychange={() => { if (!document.hidden) finished = false; }} />

<input bind:this={input} type="file" multiple={tool?.many ?? true} accept={tool?.accept} onchange={picked} class="sr" tabindex="-1" aria-hidden="true" data-testid="file-input" />

<div class="page">
  <header>
    <a class="brand" href="/"><img src="/icon.svg" alt="" width="28" height="28" />{SITE.name}</a>
    <nav aria-label="Site"><a href="/#tools">Tools</a><a href="#about">About</a><a href="#contact">Contact</a></nav>
    <!-- Links are stored on a server, so this would mislead next to them. -->
    {#if tool || !route.tool}<p><Icon name="lock" size={18} />Your files stay on this device</p>{/if}
  </header>

  {#if route.tool && !tool}<main><LinkStart tool={route.tool} /></main>
  {:else if tool}<main>
    {#if bench.view && bench.pieces.length}
      {#key bench.round}<bench.view {tool} pieces={bench.pieces} />{/key}
    {:else}<ToolStart {tool} {dragging} {choose} />{/if}
  </main>
  {:else if route.converts}<main>
    {#if work && session.working}<work.Workspace {dragging} {choose} />{:else}<DropZone pair={route.pair} hub={route.hub} {dragging} {choose} />{/if}
    {#if !work?.store.items.length && route.kind === 'home'}<ToolGrid />{/if}
    {#if !work?.store.items.length}<Finder pair={route.pair} hub={route.hub} />{/if}
  </main>{/if}
</div>
<div class="sr" role="status" aria-live="polite">{tool ? bench.announcement : (work?.store.announcement ?? '')}</div>

<style>
  header { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--s5); margin-bottom: calc(var(--s3) * -1); }
  .brand { display: inline-flex; align-items: center; gap: var(--s2); min-height: 2.75rem; font-size: 1.25rem; font-weight: 780; font-stretch: 116%; text-decoration: none; }
  nav { display: flex; gap: var(--s1); }
  nav a { display: grid; place-items: center; min-height: 2.75rem; padding: 0 var(--s2); font-weight: 600; text-decoration: none; }
  nav a:hover { text-decoration: underline; }
  header p { display: inline-flex; align-items: center; gap: var(--s2); margin-left: auto; color: var(--muted); }
  @media (max-width: 40rem) { nav { margin-left: auto; } header p { margin: 0; width: 100%; } }
  main { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s5); }
  main > :global(section[aria-labelledby='find']), main > :global(section#tools) { margin-top: var(--s4); }
</style>
