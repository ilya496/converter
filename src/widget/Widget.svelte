<script lang="ts">
  /** The converter inside other people's websites. It has to look at home there, so it is small, quiet, and takes their colors. */
  import { untrack } from 'svelte';
  import FormatTag from '../components/FormatTag.svelte';
  import Icon from '../components/Icon.svelte';
  import Progress from '../components/Progress.svelte';
  import { save, saveAll } from '../lib/download.ts';
  import { fileSize, plural } from '../lib/format-text.ts';
  import { FORMATS, GROUP_NOUN } from '../lib/formats.ts';
  import { SITE } from '../lib/site.ts';
  import { accept, fill, intro } from './config.ts';
  import Fields from './Fields.svelte';
  import { dress } from './look.ts';
  import type { Hello, Setup, ToFrame, ToPage } from './messages.ts';
  import { work, type Item, type Job } from './work.svelte.ts';

  let input: HTMLInputElement;
  let height = $state(0);
  let depth = $state(0);
  let form = $state(false);
  let saving = $state(false);
  let port = $state.raw<MessagePort | null>(null);

  const c = $derived(work.config);
  const t = $derived(c.texts);
  const words = $derived(intro(c));
  const tiles = $derived(c.view === 'tiles' || (c.view === 'auto' && work.items.every((i) => FORMATS[i.format].kind === 'image')));
  const total = $derived(work.files.reduce((n, f) => n + f.size, 0));
  const count = $derived(plural(work.files.length, ['file', 'files']));
  /** Files that visitors have to press the button for. */
  const unasked = $derived(c.start === 'click' ? work.pending.length : 0);
  const status = $derived(
    work.active.length ? fill(t.converting, { n: work.jobs.length - work.active.length, total: work.jobs.length })
    : [work.files.length && !unasked ? fill(form ? t.added : t.ready, { n: count, size: fileSize(total) }) : '', work.failed.length ? fill(t.failed, { n: work.failed.length }) : ''].filter(Boolean).join('. '),
  );
  const choices = $derived(work.groups.some((g) => g.options.length > 1 || (c.visitorSettings && g.defs.length)) || c.compress === 'ask');
  const notes = $derived([...new Set(work.jobs.flatMap((j) => j.notes))]);
  /** A few formats that show what the widget is about: one of each kind, or both ends when there is only one way. */
  const tags = $derived.by(() => {
    const kinds = new Map<string, string>();
    for (const f of ['heic', 'png', 'mov', 'mp4', 'wav', 'mp3', 'docx', 'pdf', 'xlsx', 'csv', ...c.from, ...c.keep]) if ((c.from.includes(f) || c.keep.includes(f)) && !kinds.has(FORMATS[f].kind) && f !== c.to[0]) kinds.set(FORMATS[f].kind, f);
    const from = [...kinds.values()];
    return c.to.length === 1 && c.to[0] !== 'same' ? { from: from.slice(0, 2), to: c.to[0] } : { from: from.slice(0, 3), to: '' };
  });

  // The jobs follow the files and choices.
  $effect(() => { void [work.plan, c.start]; untrack(() => work.sync()); });

  // ---------- the website around the widget ----------

  /** Only the page that holds this frame gets the files, and only through the port that it sent itself. */
  function hello(e: MessageEvent<Hello>) {
    if (port || e.source !== parent || e.data?.pleat !== 'hello' || !e.ports[0]) return;
    setup(e.data.setup);
    e.ports[0].onmessage = ({ data: m }: MessageEvent<ToFrame>) => {
      if (m.type === 'setup') setup(m.setup);
      else if (m.type === 'add') work.add(m.files);
      else if (m.type === 'convert') void work.press();
      else work.clear();
    };
    port = e.ports[0];
  }
  function setup(s: Setup) {
    form = s.form;
    work.setup(s.options, s.form, s.many);
    dress(work.config, s.dark);
  }
  const tell = (m: ToPage) => port?.postMessage(m);
  $effect(() => { if (parent !== window) parent.postMessage({ pleat: 'ready' }, '*'); });
  $effect(() => { if (height) tell({ type: 'height', height: Math.ceil(height) }); });
  /** What the website knows. An untouched widget has nothing to say. */
  let known: File[] | null = [];
  $effect(() => {
    const { waiting, files, failed } = work, why = unasked ? fill(t.press, { convert: t.convert }) : t.busy;
    if (waiting) { known = null; tell({ type: 'waiting', count: waiting, why }); }
    else if (!known || known.length !== files.length || known.some((f, i) => f !== files[i])) { known = files; tell({ type: 'files', files: [...files], failed: failed.length }); }
  });

  // ---------- adding and saving ----------

  function choose() { work.prepare(); input.click(); }
  function picked() {
    work.add([...(input.files ?? [])]);
    input.value = '';
  }
  const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
  function drop(e: DragEvent) {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth = 0;
    work.add([...e.dataTransfer!.files]);
  }
  async function download() {
    saving = true;
    try { await saveAll(work.files.map((f) => ({ name: f.name, blob: f })), 'Files'); } finally { saving = false; }
  }

  /** The result if it is a picture, otherwise the file itself. */
  const seen = (i: Item, j?: Job) => (j?.step.items.length === 1 && j.files[0]?.type.startsWith('image/') ? j.files[0] : FORMATS[i.format].kind === 'image' && i.format !== 'heic' && i.format !== 'tiff' ? i.file : null);
  /** A small copy, so that fifty large photos do not fill the memory. Formats that the browser cannot show leave the tag visible. */
  const picture = (file: File) => (canvas: HTMLCanvasElement) => {
    void createImageBitmap(file, { resizeWidth: 320, resizeQuality: 'medium' }).then((b) => {
      [canvas.width, canvas.height] = [b.width, b.height];
      canvas.getContext('2d')!.drawImage(b, 0, 0);
      canvas.hidden = false;
      b.close();
    }).catch(() => {});
  };
  const stage = (j: Job) => (j.state === 'waiting' ? t.waiting : `${j.stage || t.waiting}${j.progress === null ? '…' : `, ${Math.round(j.progress * 100)}%`}`);
  const change = (i: Item, j: Job) => {
    const size = j.files.reduce((n, f) => n + f.size, 0), less = Math.round((1 - size / i.file.size) * 100);
    const way = j.step.target === i.format ? '' : `${FORMATS[i.format].label} ${t.to} ${FORMATS[j.step.target].label}, `;
    return `${way}${j.files.length > 1 ? `${plural(j.files.length, ['file', 'files'])}, ` : ''}${fileSize(size)}${less > 2 && FORMATS[j.step.target].kind === FORMATS[i.format].kind ? `, ${less}% smaller` : ''}`;
  };
  const nameOf = (id: string) => (id === 'same' ? t.same : FORMATS[id].label);
</script>

<svelte:window
  onmessage={hello}
  ondragenter={(e) => { if (hasFiles(e)) { e.preventDefault(); if (!depth++) work.prepare(); } }}
  ondragleave={(e) => { if (hasFiles(e)) depth = Math.max(0, depth - 1); }}
  ondragover={(e) => { if (hasFiles(e)) e.preventDefault(); }}
  ondrop={drop}
/>

<input bind:this={input} type="file" multiple={work.many} accept={accept(c) || null} onchange={picked} class="sr" tabindex="-1" aria-hidden="true" data-testid="file-input" />

<div class="room" bind:offsetHeight={height}>
  <div class={['box', c.layout, { dragging: depth > 0, bare: c.layout === 'bar' && !work.items.length && !work.problems.length }]}>
    {#if !work.items.length}
      {#if c.layout === 'bar'}
        <div class="act"><button type="button" class="btn go" onclick={choose}>{t.button}</button><span class="muted">{depth ? t.letgo : words.hint}</span></div>
      {:else}
        <!-- The button inside is the accessible control; the whole box is a bigger target for the mouse. -->
        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
        <div class="empty" onclick={choose}>
          <div class="route">{#each tags.from as f (f)}<FormatTag format={f} />{/each}{#if tags.to}<Icon name="arrow" size={22} /><FormatTag format={tags.to} />{/if}</div>
          <div class="words"><p class="title">{depth ? t.letgo : words.heading}</p><p class="muted">{words.hint}</p></div>
          <div class="act"><button type="button" class="btn go">{t.button}</button><span class="mouse muted">{t.drop}</span></div>
        </div>
      {/if}
    {:else}
      {#if choices}
        <div class="choices">
          {#each work.groups as g (g.key)}
            {#if g.options.length > 1}
              <label><span>{plural(g.items.length, GROUP_NOUN[g.key])} {t.to}</span>
                <select value={g.choice} onchange={(e) => work.choose(g.key, e.currentTarget.value)} data-testid="to-{g.key}">{#each g.options as o (o)}<option value={o}>{nameOf(o)}</option>{/each}</select>
              </label>
            {/if}
            {#if c.visitorSettings}<Fields group={g} />{/if}
          {/each}
          {#if c.compress === 'ask'}<label class="switch"><input type="checkbox" role="switch" bind:checked={work.smaller} data-testid="smaller" /><span>{t.smaller}</span></label>{/if}
        </div>
      {/if}

      <ul class={{ tiles }}>
        {#each work.items as i (i.id)}
          {const j = $derived(work.jobOf(i))}
          {const name = $derived(tiles && j?.files.length === 1 && j.step.items.length === 1 ? j.files[0].name : i.file.name)}
          {const show = $derived(seen(i, j))}
          <li>
            <div class="frame">
              <FormatTag format={i.format} size={tiles ? 'm' : 's'} />
              {#if show}{#key show}<canvas hidden {@attach picture(show)}></canvas>{/key}{/if}
              {#if tiles}
                {#if j?.state === 'working'}<div class="bar"><Progress value={j.progress} label="{t.converting} {i.file.name}" /></div>{:else if j?.state === 'failed'}<div class="veil"><Icon name="alert" size={28} /></div>{/if}
                <button type="button" class="off" aria-label="{t.remove} {i.file.name}" title={t.remove} onclick={() => work.remove(i)}><Icon name="close" size={16} /></button>
              {/if}
            </div>
            <div class="about">
              <p class="name" title={name}>{name}</p>
              {#if !tiles}
                {#if j?.state === 'done'}<p class="muted num">{change(i, j)}</p>
                {:else if j && j.state !== 'failed'}<p class="muted num">{stage(j)}</p>{#if j.state === 'working'}<Progress value={j.progress} label={i.file.name} />{/if}
                {:else if !j}<p class="muted num">{FORMATS[i.format].label}, {fileSize(i.file.size)}</p>{/if}
              {/if}
            </div>
            {#if !tiles}
              {#if c.download && j?.files.length && work.files.length > 1}<button type="button" class="plain" aria-label="{t.download} {j.files[0].name}" title={t.download} onclick={() => (j.files.length > 1 ? saveAll(j.files.map((f) => ({ name: f.name, blob: f })), i.base) : save({ name: j.files[0].name, blob: j.files[0] }))}><Icon name="down" /></button>{/if}
              <button type="button" class="plain" aria-label="{t.remove} {i.file.name}" title={t.remove} onclick={() => work.remove(i)}><Icon name="close" /></button>
            {/if}
          </li>
        {/each}
        {#if work.many && (!c.maxFiles || work.items.length < c.maxFiles)}<li><button type="button" class={['more', { frame: tiles }]} onclick={choose}><Icon name="plus" size={tiles ? 24 : 20} />{depth ? t.letgo : t.more}</button></li>{/if}
      </ul>

      <div class="end">
        {#if status}<p class="num" data-testid="status">{#if work.files.length && !work.waiting}<span class="ok"><Icon name="check" size={18} /></span>{/if}{status}</p>{/if}
        {#if unasked}<button type="button" class="btn go" onclick={() => work.press()} data-testid="convert">{t.convert}</button>
        {:else if c.download && work.files.length && !work.waiting}<button type="button" class="btn go" onclick={download} disabled={saving} data-testid="save"><Icon name="down" />{work.files.length === 1 ? t.download : fill(t.all, { n: work.files.length })}</button>{/if}
      </div>
      {#each notes as n (n)}<p class="muted note">{n}.</p>{/each}
      {#each work.failed as j (j.step.key)}
        <div class="problem" role="alert"><Icon name="alert" /><p><b>{j.step.items[0].file.name}</b> {j.error}</p><button type="button" class="btn small" onclick={() => work.retry(j)}>{t.retry}</button></div>
      {/each}
    {/if}
    {#each work.problems as p (p.id)}
      <div class="problem" role="alert">
        <Icon name="alert" /><p><b>{fill(t.refused, { name: p.name })}</b> {p.text}</p>
        <button type="button" class="btn small bare" onclick={() => (work.problems = work.problems.filter((x) => x !== p))}>{t.dismiss}</button>
      </div>
    {/each}
  </div>
  <p class="by">Converted on your device by <a href="{SITE.url}/" target="_blank" rel="nofollow noopener">{SITE.name}</a></p>
</div>
<div class="sr" role="status" aria-live="polite">{status}</div>

<style>
  :global(html), :global(body) { background: none; overflow: hidden; }
  /* As classes, because the build turns light-dark() into rules that a script cannot reach. */
  :global(:root.light) { color-scheme: light; }
  :global(:root.dark) { color-scheme: dark; }
  .room { display: grid; gap: var(--s1); }
  .box { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s4); padding: var(--s4); background: var(--card); border: 1px solid var(--edge); border-radius: var(--r); }
  .box.bare { padding: 0; background: none; border-color: transparent; }
  .dragging { outline: 3px solid var(--go); outline-offset: -4px; }
  .muted, .by { color: var(--muted); }
  .btn.go { border-color: var(--go-edge, light-dark(#8a6d00, var(--go))); }

  .empty { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: var(--s4) var(--s5); padding: var(--s2); cursor: pointer; }
  .route { grid-row: 1 / 3; display: grid; justify-items: center; gap: var(--s1); }
  .route > :global(svg) { rotate: 90deg; color: var(--muted); }
  .title { margin-bottom: var(--s1); font-size: 1.25rem; font-weight: 750; font-stretch: 112%; line-height: 1.2; }
  .act { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s4); }
  .empty .act { grid-column: 2; }
  .bar .act .muted { flex: 1 1 10rem; }
  /* The width of the frame, not of the screen. */
  @media (max-width: 24rem) {
    .empty { grid-template-columns: minmax(0, 1fr); }
    .route { grid-row: auto; display: flex; align-items: center; }
    .route > :global(svg) { rotate: none; }
    .empty .act { grid-column: auto; }
  }

  .choices { display: flex; flex-wrap: wrap; align-items: end; gap: var(--s3) var(--s5); padding-bottom: var(--s4); border-bottom: 1px solid var(--line); }
  .choices > label { display: flex; align-items: center; gap: var(--s2); min-height: 2.5rem; font-weight: 600; }
  .choices :global(select) { min-height: 2.5rem; max-width: 100%; padding: 0 0.6rem; border: 1px solid var(--edge); border-radius: var(--r); background: var(--card); }
  .switch { cursor: pointer; }
  .switch input { appearance: none; position: relative; flex: none; width: 2.6rem; height: 1.5rem; margin: 0; border-radius: 1rem; background: var(--edge); cursor: pointer; transition: background 0.15s; }
  .switch input::after { content: ''; position: absolute; inset: 3px auto 3px 3px; aspect-ratio: 1; border-radius: 50%; background: var(--card); transition: translate 0.15s; }
  .switch input:checked { background: var(--ink); }
  .switch input:checked::after { translate: 1.1rem 0; }

  ul { max-height: 25rem; overflow: auto; }
  .frame { position: relative; display: grid; place-items: center; background: var(--well); border-radius: 4px; overflow: hidden; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; background: var(--well); }
  .name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  li { min-width: 0; }
  ul:not(.tiles) li { display: flex; align-items: center; gap: var(--s3); padding: var(--s2) 0; }
  ul:not(.tiles) li + li { border-top: 1px solid var(--line); }
  ul:not(.tiles) .frame { flex: none; width: 3.5rem; height: 2.75rem; }
  ul:not(.tiles) .name { font-weight: 600; }
  .about { flex: 1; min-width: 0; }
  .about .muted { font-size: 0.9rem; }
  .plain { flex: none; display: grid; place-items: center; width: 2.5rem; height: 2.5rem; padding: 0; border: 0; border-radius: var(--r); background: none; color: var(--muted); cursor: pointer; }
  .plain:hover { background: var(--well); color: var(--ink); }
  .more { display: inline-flex; align-items: center; gap: var(--s2); min-height: 2.5rem; padding: 0; border: 0; background: none; font-weight: 600; cursor: pointer; }
  .more:hover { text-decoration: underline; }

  .tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(7.5rem, 1fr)); gap: var(--s3); }
  .tiles .frame { width: 100%; aspect-ratio: 4 / 3; }
  .tiles .name { margin-top: var(--s1); font-size: 0.85rem; }
  .tiles .bar { position: absolute; inset: auto var(--s2) var(--s2); }
  .veil { position: absolute; inset: 0; display: grid; place-items: center; background: color-mix(in oklab, var(--card) 80%, transparent); color: var(--bad); }
  .off { position: absolute; top: 0; right: 0; display: grid; place-items: center; width: 2.25rem; height: 2.25rem; padding: 0; border: 0; border-radius: 0 0 0 4px; background: rgb(23 32 29 / 0.78); color: #fff; cursor: pointer; }
  .off:hover { background: #17201d; }
  .tiles .more { display: grid; align-content: center; gap: var(--s1); border: 1px dashed var(--edge); }
  .tiles .more:hover { background: var(--well); border-color: var(--ink); text-decoration: none; }

  .end { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s2) var(--s4); font-weight: 600; }
  .end:empty { display: none; }
  .end p { display: flex; align-items: center; gap: var(--s2); }
  .end .btn { margin-left: auto; }
  .ok { display: grid; color: var(--good); }
  .note { font-size: 0.9rem; }
  .problem { display: flex; align-items: center; gap: var(--s3); padding-top: var(--s3); border-top: 1px solid var(--line); }
  .problem:first-child { padding: 0; border: 0; }
  .problem > :global(svg) { color: var(--bad); }
  .problem p { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .by { font-size: 0.85rem; text-align: right; }
</style>
