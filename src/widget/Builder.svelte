<script lang="ts">
  /** Where website owners put their widget together: choices on the left, the real widget and its code on the right. */
  import Icon from '../components/Icon.svelte';
  import Segments from '../components/Segments.svelte';
  import { FORMATS, targetsFor, type Kind } from '../lib/formats.ts';
  import { SITE } from '../lib/site.ts';
  import { KINDS, OUTPUTS, shrinks } from './config.ts';

  const NAME: Record<Kind, string> = { image: 'Images', video: 'Videos', audio: 'Audio', document: 'Documents', data: 'Data' };
  const of = (kind: Kind, list: string[]) => list.filter((f) => FORMATS[f].kind === kind);
  const ALL = Object.keys(FORMATS);

  const START = {
    from: of('image', ALL), to: ['jpg'] as string[], keep: [] as string[],
    compress: 'off' as 'off' | 'on' | 'ask' | 'ask-on', level: 'balanced' as 'light' | 'balanced' | 'strong', maxSize: '', maxFiles: '', maxInput: '',
    settings: '', visitorSettings: false, start: '' as '' | 'auto' | 'click',
    form: true, many: true, layout: 'box' as 'box' | 'bar', view: 'auto' as 'auto' | 'tiles' | 'list',
    theme: 'auto' as 'auto' | 'light' | 'dark', accent: '', background: '', color: '', radius: '', font: '', heading: '', hint: '', button: '',
  };
  type Setup = typeof START;
  const READY: [string, Partial<Setup>][] = [
    ['Photos to JPG', {}],
    ['Smaller photos', { to: ['same'], compress: 'on', maxSize: '2MB' }],
    ['Documents to PDF', { from: [...of('document', ALL)], to: ['pdf'] }],
    ['Videos to MP4', { from: of('video', ALL), to: ['mp4'], compress: 'on' }],
    ['Photos into one PDF', { to: ['pdf'], compress: 'on' }],
    ['Everything', { from: ALL, to: [], compress: 'ask', form: false }],
  ];
  let s = $state<Setup>({ ...START });
  let ready = $state('Photos to JPG');
  /** Which lists of formats are unfolded. Only the visitor closes them again. */
  let open = $state<Partial<Record<Kind, boolean>>>({});
  const use = ([name, some]: (typeof READY)[number]) => {
    ready = name;
    open = {};
    // What it looks like stays, only what it does changes.
    const { theme, accent, background, color, radius, font } = s;
    s = { ...START, theme, accent, background, color, radius, font, ...some };
  };

  /** Formats that at least one of the chosen files can become. */
  const reachable = $derived(new Set(s.from.flatMap((f) => [f, ...targetsFor(f)])));
  const targets = $derived(OUTPUTS.filter((f) => reachable.has(f)));
  /** Chosen files that none of the chosen targets fits. */
  const stuck = $derived(s.to.length && !s.to.includes('same') ? s.from.filter((f) => !s.to.some((t) => t === f || targetsFor(f).includes(t))) : []);
  const flip = (list: string[], f: string) => (list.includes(f) ? list.filter((x) => x !== f) : [...list, f]);
  function whole(kind: Kind) {
    const all = of(kind, ALL), full = all.every((f) => s.from.includes(f));
    s.from = full ? s.from.filter((f) => !all.includes(f)) : [...new Set([...s.from, ...all])];
  }

  /** "image, pdf" instead of a list of ten formats. */
  const short = (list: string[], all: string[]) => list.length === all.length ? '' : KINDS.flatMap((k) => { const here = of(k, list), full = of(k, all); return here.length && here.length === full.length && full.length > 1 ? [k] : here; }).join(' ');
  const attributes = $derived.by(() => {
    const out: [string, string][] = [], add = (name: string, value: string | false) => { if (value !== false && value !== '') out.push([name, value]); };
    const flag = (name: string, on: boolean) => { if (on) out.push([name, '']); };
    if (s.form) add('for', 'files');
    // Without any format, nothing would be converted, which is not the same as everything.
    add('from', s.from.length ? short(s.from, ALL) : s.keep.length ? 'none' : '');
    add('to', [...(s.to.includes('same') ? ['same'] : []), ...OUTPUTS.filter((f) => s.to.includes(f))].join(' '));
    add('keep', s.keep.join(' '));
    if (s.compress === 'on') flag('compress', true); else if (s.compress !== 'off') add('compress', s.compress);
    if (s.compress !== 'off' && s.level !== 'balanced') add('compress-level', s.level);
    add('max-size', s.maxSize); add('max-input', s.maxInput); add('max-files', s.maxFiles);
    add('settings', s.settings.trim()); flag('visitor-settings', s.visitorSettings); add('start', s.start);
    if (s.layout !== 'box') add('layout', s.layout);
    if (s.view !== 'auto') add('view', s.view);
    if (s.theme !== 'auto') add('theme', s.theme);
    for (const k of ['accent', 'background', 'color', 'radius', 'font'] as const) add(k, s[k]);
    add('text-heading', s.heading); add('text-hint', s.hint); add('text-button', s.button);
    return out;
  });
  const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const code = $derived.by(() => {
    const parts = attributes.map(([k, v]) => (v ? `${k}="${esc(v)}"` : k)), line = parts.join(' ');
    const element = `<pleat-converter${line.length > 52 ? `\n  ${parts.join('\n  ')}` : line && ` ${line}`}></pleat-converter>`;
    return [`<script async src="${location.origin}/widget.js"><${''}/script>`, ...(s.form ? [`<input type="file" id="files" name="files"${s.many ? ' multiple' : ''}>`] : []), element].join('\n\n').replace('>\n\n<pleat', '>\n<pleat');
  });

  /** The preview is a real widget. Its options change in place, so added files stay. */
  const preview = (node: HTMLElement) => {
    $effect(() => {
      const now = new Map(attributes.filter(([k]) => k !== 'for').concat(s.form ? [['for', 'files'], ['download', 'off']] : []));
      for (const { name } of [...node.attributes]) if (name !== 'style' && !now.has(name)) node.removeAttribute(name);
      for (const [k, v] of now) if (node.getAttribute(k) !== v) node.setAttribute(k, v);
    });
  };
  let sent = $state.raw<File[] | null>(null);
  let copied = $state(false);
  async function copy() {
    await navigator.clipboard.writeText(code);
    copied = true;
    setTimeout(() => (copied = false), 2000);
  }
  const dark = $derived(s.theme === 'dark');
</script>

{#snippet chips(label: string, list: string[], chosen: string[], toggle: (f: string) => void, id: string)}
  <div class="chips" role="group" aria-label={label}>
    {#each list as f (f)}<label class="chip"><input type="checkbox" checked={chosen.includes(f)} onchange={() => toggle(f)} data-testid="{id}-{f}" /><span>{f === 'same' ? 'Same format' : FORMATS[f].label}</span></label>{/each}
  </div>
{/snippet}
{#snippet field(label: string, key: 'maxSize' | 'maxInput' | 'maxFiles' | 'settings' | 'radius' | 'font' | 'heading' | 'hint' | 'button', example: string)}
  <label class="field"><span>{label}</span><input type="text" placeholder={example} bind:value={s[key]} data-testid="b-{key}" /></label>
{/snippet}
{#snippet paint(label: string, key: 'accent' | 'background' | 'color', usual: string)}
  <div class="field"><label for="c-{key}">{label}</label><span class="paint"><input type="color" id="c-{key}" value={s[key] || usual} oninput={(e) => (s[key] = e.currentTarget.value)} />{#if s[key]}<button type="button" class="btn small bare" onclick={() => (s[key] = '')}>Reset</button>{/if}</span></div>
{/snippet}

<div class="page">
  <header><a class="brand" href="{SITE.url}/">{SITE.name}</a><h1>Put a converter on your website</h1><p>Your visitors’ files are converted on their own devices. You get the finished files, and {SITE.name} never sees them.</p></header>

  <div class="cols">
    <div class="left">
      <section>
        <h2>Start with</h2>
        <div class="chips">{#each READY as r (r[0])}<button type="button" class={['btn', { on: ready === r[0] }]} aria-pressed={ready === r[0]} onclick={() => use(r)}>{r[0]}</button>{/each}</div>
      </section>

      <section>
        <h2>Files visitors can add</h2>
        {#each KINDS as k (k)}
          {const n = $derived(of(k, s.from).length)}
          <details bind:open={open[k]}>
            <summary><label class="kind"><input type="checkbox" checked={n === of(k, ALL).length} indeterminate={n > 0 && n < of(k, ALL).length} onchange={() => whole(k)} data-testid="kind-{k}" />{NAME[k]}</label><span class="muted">{n ? `${n} of ${of(k, ALL).length}` : 'None'}</span></summary>
            {@render chips(NAME[k], of(k, ALL), s.from, (f) => (s.from = flip(s.from, f)), 'from')}
          </details>
        {/each}
      </section>

      <section>
        <h2>What they become</h2>
        <p class="muted">{s.to.length === 0 ? 'Visitors choose from every format that fits.' : s.to.length === 1 ? 'Always this format.' : 'The first one that fits, in this order. Visitors can pick another where several fit.'}</p>
        {@render chips('What they become', ['same', ...targets], s.to, (f) => (s.to = flip(s.to, f)), 'to')}
        {#if stuck.length}<p class="warn"><Icon name="alert" />{stuck.map((f) => FORMATS[f].label).join(', ')} cannot become any of these, so the widget refuses such files.</p>{/if}
        <details><summary><b>Also accept without changing</b><span class="muted">{s.keep.length ? s.keep.map((f) => FORMATS[f].label).join(', ') : 'None'}</span></summary>
          {@render chips('Accept without changing', ALL, s.keep, (f) => (s.keep = flip(s.keep, f)), 'keep')}
        </details>
      </section>

      <section>
        <h2>Make files smaller</h2>
        <Segments name="compress" label="Make files smaller" bind:value={s.compress} options={[['off', 'No'], ['on', 'Always'], ['ask', 'Visitors decide'], ['ask-on', 'Visitors decide, on at first']]} />
        {#if s.compress !== 'off'}
          <div class="pick"><b>How strongly</b><Segments name="level" label="How strongly" bind:value={s.level} options={[['light', 'Light'], ['balanced', 'Balanced'], ['strong', 'Strong']]} /></div>
          {#if s.from.length && !s.from.some(shrinks)}<p class="warn"><Icon name="alert" />None of the chosen files can be made smaller.</p>{/if}
        {/if}
        <div class="fields">{@render field('Largest result', 'maxSize', 'No limit, or 2MB')}</div>
      </section>

      <section>
        <h2>Visitors</h2>
        <label class="tick"><input type="checkbox" bind:checked={s.many} />Can add several files</label>
        <label class="tick"><input type="checkbox" bind:checked={s.visitorSettings} data-testid="visitor-settings" />Can change quality, size and other settings</label>
        <div class="pick"><b>Converting starts</b><Segments name="start" label="Converting starts" bind:value={s.start} options={[['', 'Automatic'], ['auto', 'At once'], ['click', 'With a button']]} /></div>
        {#if !s.start}<p class="muted">Automatic means at once, or with a button if visitors have something to choose first.</p>{/if}
        <div class="fields">
          {@render field('Most files', 'maxFiles', 'No limit')}
          {@render field('Largest file to add', 'maxInput', 'No limit, or 50MB')}
          {@render field('Your own settings', 'settings', 'quality=80 size=1920')}
        </div>
        <details><summary><b>What “Your own settings” can hold</b></summary>
          <p class="muted">Pictures: quality (10 to 100), size (longest side in pixels). PDF from pictures: merge (on or off), paper (A4, LETTER, fit). Pictures from PDF: dpi. Video: vquality (original, medium, low), height, mute. GIF: width, fps, length. Audio: bitrate. CSV: sep, bom. JSON: compact.</p>
        </details>
      </section>

      <section>
        <h2>Look</h2>
        <div class="pick"><b>While empty</b><Segments name="layout" label="Layout" bind:value={s.layout} options={[['box', 'Box'], ['bar', 'Only a button']]} /></div>
        <div class="pick"><b>Files shown as</b><Segments name="view" label="Files as" bind:value={s.view} options={[['auto', 'Automatic'], ['tiles', 'Pictures'], ['list', 'List']]} /></div>
        <div class="pick"><b>Theme</b><Segments name="theme" label="Theme" bind:value={s.theme} options={[['auto', 'Like your site'], ['light', 'Light'], ['dark', 'Dark']]} /></div>
        <div class="fields">
          {@render paint('Button', 'accent', '#ffd21f')}{@render paint('Background', 'background', dark ? '#1a1e1c' : '#ffffff')}{@render paint('Text', 'color', dark ? '#edf2ef' : '#17201d')}
          {@render field('Corners', 'radius', '6')}{@render field('Font', 'font', 'Georgia')}
          {@render field('Heading', 'heading', 'Add your photos')}{@render field('Line below it', 'hint', 'Written for you')}{@render field('Button text', 'button', 'Choose files')}
        </div>
      </section>
    </div>

    <div class="right">
      <section>
        <h2>Your widget</h2>
        <Segments name="place" label="Where it goes" bind:value={() => (s.form ? 'form' : 'alone'), (v) => { s.form = v === 'form'; }} options={[['form', 'In a form'], ['alone', 'On its own, with downloads']]} />
        <div class={['stage', { dark }]}>
          {#key `${s.form}${s.many}`}
            <form onsubmit={(e) => { e.preventDefault(); sent = new FormData(e.currentTarget).getAll('files').filter((f) => f instanceof File && f.size > 0) as File[]; }}>
              {#if s.form}<input type="file" id="files" name="files" multiple={s.many} />{/if}
              <pleat-converter {@attach preview}></pleat-converter>
              {#if s.form}<button class="btn">Send the form</button>{/if}
            </form>
          {/key}
        </div>
        {#if s.form && sent}<p class="muted" role="status" data-testid="sent">{sent.length ? `Your website would get: ${sent.map((f) => `${f.name} (${Math.max(1, Math.round(f.size / 1000))} KB)`).join(', ')}` : 'Your website would get no files.'}</p>{/if}
      </section>
      <section>
        <h2>Its code</h2>
        <pre data-testid="code">{code}</pre>
        <button type="button" class="btn go" onclick={copy}><Icon name={copied ? 'check' : 'copy'} />{copied ? 'Copied' : 'Copy the code'}</button>
      </section>
    </div>
  </div>
</div>

<style>
  .brand { font-size: 1.1rem; font-weight: 780; font-stretch: 116%; text-decoration: none; }
  h1 { margin: var(--s3) 0 var(--s2); font-size: clamp(1.8rem, 4vw, 2.6rem); font-weight: 780; letter-spacing: -0.02em; }
  h2 { font-size: 1.2rem; font-weight: 750; }
  .muted { color: var(--muted); }
  .cols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--s6); align-items: start; }
  .left, section { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s4); }
  .left { gap: var(--s6); }
  .right { position: sticky; top: var(--s4); display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s5); }
  @media (max-width: 60rem) { .cols { grid-template-columns: minmax(0, 1fr); } .right { position: static; order: -1; } }
  .on, .on:hover { background: var(--ink); color: var(--on-ink); border-color: var(--ink); }
  .pick { display: grid; gap: var(--s2); font-size: 0.95rem; }
  .chips { display: flex; flex-wrap: wrap; gap: var(--s2); }
  .chip { position: relative; cursor: pointer; }
  .chip input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
  .chip span { display: grid; place-items: center; min-height: 2.25rem; padding: 0 0.7rem; border: 1px solid var(--edge); border-radius: var(--r); font-weight: 600; font-size: 0.95rem; }
  .chip:hover span { border-color: var(--ink); background: var(--well); }
  .chip input:checked + span { background: var(--ink); color: var(--on-ink); border-color: var(--ink); }
  .chip input:focus-visible + span { outline: 3px solid light-dark(#1f5dc0, #8fb9ff); outline-offset: 2px; }
  details { border-top: 1px solid var(--line); padding-top: var(--s2); }
  details + details { margin-top: calc(var(--s3) * -1); }
  summary { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); min-height: 2.5rem; cursor: pointer; }
  summary > :global(:last-child:not(:first-child)) { margin-left: auto; }
  summary::after { content: ''; flex: none; order: 1; width: 0.5rem; height: 0.5rem; margin: 0 var(--s1) 3px 0; border: solid var(--muted); border-width: 0 2px 2px 0; rotate: 45deg; }
  details[open] > summary::after { rotate: 225deg; margin-bottom: -3px; }
  details[open] > summary { margin-bottom: var(--s2); }
  .kind, .tick { display: inline-flex; align-items: center; gap: var(--s2); min-height: 2.25rem; font-weight: 600; cursor: pointer; }
  input[type='checkbox'] { width: 1.25rem; height: 1.25rem; accent-color: var(--ink); }
  .kind input, .tick input { margin: 0; }
  .fields { display: grid; grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr)); gap: var(--s3) var(--s4); }
  .field { display: grid; align-content: start; gap: var(--s1); font-weight: 600; font-size: 0.95rem; }
  .field input[type='text'] { width: 100%; min-height: 2.5rem; padding: 0 0.6rem; border: 1px solid var(--edge); border-radius: var(--r); background: var(--card); font-weight: 400; }
  .paint { display: flex; align-items: center; gap: var(--s2); min-height: 2.5rem; }
  .paint input { width: 3.5rem; height: 2.5rem; padding: 2px; border: 1px solid var(--edge); border-radius: var(--r); background: var(--card); cursor: pointer; }
  .warn { display: flex; gap: var(--s2); }
  .warn > :global(svg) { color: var(--bad); }
  .stage { padding: clamp(1rem, 3vw, 1.75rem); border: 1px solid var(--line); border-radius: var(--r); background: light-dark(#fff, #181c1a); }
  .stage.dark { color-scheme: dark; background: #181c1a; color: #edf2ef; }
  form { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s4); }
  form .btn { justify-self: start; }
  pre { margin: 0; padding: var(--s4); white-space: pre-wrap; overflow-wrap: anywhere; background: var(--card); border: 1px solid var(--line); border-radius: var(--r); font-size: 0.85rem; line-height: 1.6; }
  section > .btn { justify-self: start; }
</style>
