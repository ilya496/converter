<script lang="ts">
  /** Draw, type or photograph a signature. Gives back a picture with a clear background. */
  import caveat from '@fontsource/caveat/files/caveat-latin-700-normal.woff2?url';
  import caveatExt from '@fontsource/caveat/files/caveat-latin-ext-700-normal.woff2?url';
  import dancing from '@fontsource/dancing-script/files/dancing-script-latin-600-normal.woff2?url';
  import dancingExt from '@fontsource/dancing-script/files/dancing-script-latin-ext-600-normal.woff2?url';
  import Icon from './Icon.svelte';
  import Segments from './Segments.svelte';

  let { use, close, kept, forget }: { use: (image: HTMLCanvasElement, keep: boolean) => void; close: () => void; /** A signature is remembered already. */ kept: boolean; forget: () => void } = $props();
  // svelte-ignore state_referenced_locally
  let keep = $state(kept);

  let how = $state<'draw' | 'type' | 'photo'>('draw');
  let ink = $state('#14307a');
  let name = $state('');
  let font = $state('Caveat');
  let photo = $state.raw<HTMLCanvasElement | null>(null);
  let problem = $state('');

  interface Dot { x: number; y: number; w: number }
  let strokes = $state.raw<Dot[][]>([]);
  let pad = $state<HTMLCanvasElement>();

  const EXT = 'U+100-17F, U+1E00-1EFF, U+2C60-2C7F';
  $effect(() => {
    if (how !== 'type') return;
    for (const [family, src, range] of [['Caveat', caveat, 'U+0-FF'], ['Caveat', caveatExt, EXT], ['Dancing Script', dancing, 'U+0-FF'], ['Dancing Script', dancingExt, EXT]])
      if (![...document.fonts].some((f) => f.family.replace(/"/g, '') === family && f.unicodeRange === range)) document.fonts.add(new FontFace(family, `url(${src})`, { unicodeRange: range, weight: '400 800' }));
  });

  function paint(c: CanvasRenderingContext2D, scale: number, color: string) {
    c.strokeStyle = c.fillStyle = color;
    c.lineCap = c.lineJoin = 'round';
    for (const s of strokes) {
      if (s.length === 1) { c.beginPath(); c.arc(s[0].x * scale, s[0].y * scale, s[0].w * scale * 0.7, 0, 7); c.fill(); continue; }
      for (let i = 1; i < s.length; i++) {
        // Curves run through the middle between two points, which rounds off the corners a mouse makes.
        const a = s[i - 1], b = s[i], from = i > 1 ? { x: (s[i - 2].x + a.x) / 2, y: (s[i - 2].y + a.y) / 2 } : a;
        c.beginPath();
        c.lineWidth = ((a.w + b.w) / 2) * scale;
        c.moveTo(from.x * scale, from.y * scale);
        c.quadraticCurveTo(a.x * scale, a.y * scale, ((a.x + b.x) / 2) * scale, ((a.y + b.y) / 2) * scale);
        c.stroke();
      }
    }
  }
  $effect(() => {
    if (!pad) return;
    void strokes;
    const dense = Math.min(3, devicePixelRatio || 1), r = { w: pad.clientWidth, h: pad.clientHeight };
    if (pad.width !== Math.round(r.w * dense)) { pad.width = Math.round(r.w * dense); pad.height = Math.round(r.h * dense); }
    const c = pad.getContext('2d')!;
    c.clearRect(0, 0, pad.width, pad.height);
    paint(c, dense, ink);
  });
  function draw(e: PointerEvent) {
    if (e.button) return;
    e.preventDefault();
    const box = pad!.getBoundingClientRect();
    let last = { x: e.clientX - box.left, y: e.clientY - box.top, t: e.timeStamp };
    const line: Dot[] = [{ x: last.x, y: last.y, w: 3 }];
    strokes = [...strokes, line];
    const go = (ev: PointerEvent) => {
      for (const p of ev.getCoalescedEvents?.().length ? ev.getCoalescedEvents() : [ev]) {
        const x = p.clientX - box.left, y = p.clientY - box.top, far = Math.hypot(x - last.x, y - last.y);
        if (far < 1.2) continue;
        // A real pen draws thinner when it moves fast.
        const speed = far / Math.max(1, p.timeStamp - last.t);
        const wish = p.pointerType === 'pen' && p.pressure ? 1.2 + p.pressure * 4.5 : Math.max(1.6, 4.4 - speed * 1.5);
        line.push({ x, y, w: line.at(-1)!.w * 0.7 + wish * 0.3 });
        last = { x, y, t: p.timeStamp };
      }
      strokes = [...strokes];
    };
    const end = () => { removeEventListener('pointermove', go); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); };
    addEventListener('pointermove', go); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  }

  /** Paper is never quite white, so each spot is compared to the brightness around it. */
  async function read(file: File | undefined) {
    if (!file) return;
    problem = '';
    try {
      const image = await createImageBitmap(file);
      const s = Math.min(1, 1400 / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.width * s);
      canvas.height = Math.round(image.height * s);
      const c = canvas.getContext('2d', { willReadFrequently: true })!;
      c.drawImage(image, 0, 0, canvas.width, canvas.height);
      const around = document.createElement('canvas');
      around.width = Math.max(1, canvas.width >> 5);
      around.height = Math.max(1, canvas.height >> 5);
      const a = around.getContext('2d')!;
      a.imageSmoothingQuality = 'high';
      a.drawImage(canvas, 0, 0, around.width, around.height);
      const soft = document.createElement('canvas');
      soft.width = canvas.width; soft.height = canvas.height;
      soft.getContext('2d')!.drawImage(around, 0, 0, canvas.width, canvas.height);
      const d = c.getImageData(0, 0, canvas.width, canvas.height), b = soft.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
      const light = (p: Uint8ClampedArray, i: number) => p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11;
      for (let i = 0; i < d.data.length; i += 4) {
        const darker = (light(b, i) - light(d.data, i)) / Math.max(40, light(b, i));
        d.data[i + 3] = Math.max(0, Math.min(255, (darker - 0.14) * 900));
      }
      c.putImageData(d, 0, 0);
      photo = canvas;
    } catch {
      problem = 'This picture could not be opened. Use a JPG or PNG photo.';
    }
  }

  function trimmed(canvas: HTMLCanvasElement): HTMLCanvasElement | null {
    const { width: w, height: h } = canvas;
    const d = canvas.getContext('2d')!.getImageData(0, 0, w, h).data;
    let [l, t, r, b] = [w, h, -1, -1];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
    if (r < 0) return null;
    const pad = 6, out = document.createElement('canvas');
    out.width = r - l + 1 + pad * 2;
    out.height = b - t + 1 + pad * 2;
    out.getContext('2d')!.drawImage(canvas, pad - l, pad - t);
    return out;
  }
  async function finish() {
    const canvas = document.createElement('canvas');
    const c = canvas.getContext('2d')!;
    if (how === 'draw') {
      canvas.width = pad!.clientWidth * 4;
      canvas.height = pad!.clientHeight * 4;
      paint(c, 4, ink);
    } else if (how === 'type') {
      const f = `200px "${font}"`;
      await document.fonts.load(f, name);
      c.font = f;
      canvas.width = Math.ceil(c.measureText(name).width) + 160;
      canvas.height = 420;
      c.font = f;
      c.fillStyle = ink;
      c.fillText(name, 80, 270);
    } else if (photo) {
      canvas.width = photo.width;
      canvas.height = photo.height;
      c.drawImage(photo, 0, 0);
    }
    const out = canvas.width && trimmed(canvas);
    if (out) use(out, keep);
  }
  const ready = $derived(how === 'draw' ? strokes.length > 0 : how === 'type' ? name.trim() !== '' : !!photo);
  const modal = (d: HTMLDialogElement) => { d.showModal(); };
  const showPhoto = (c: HTMLCanvasElement) => { c.width = photo!.width; c.height = photo!.height; c.getContext('2d')!.drawImage(photo!, 0, 0); };
</script>

<dialog {@attach modal} onclose={close} aria-label="Your signature">
  <div class="top">
    <Segments name="sig" label="How to sign" bind:value={how} options={[['draw', 'Draw'], ['type', 'Type'], ['photo', 'Photo']]} />
    <button class="x" onclick={close} aria-label="Close"><Icon name="close" /></button>
  </div>
  {#if how === 'draw'}
    <div class="paper"><canvas bind:this={pad} onpointerdown={draw} data-testid="pad"></canvas>{#if !strokes.length}<p>Sign here</p>{/if}<i></i></div>
  {:else if how === 'type'}
    <!-- svelte-ignore a11y_autofocus -->
    <input class="name" bind:value={name} placeholder="Your name" autofocus autocomplete="name" aria-label="Your name" />
    <div class="fonts">
      {#each ['Caveat', 'Dancing Script'] as f (f)}<button class={{ on: font === f }} aria-pressed={font === f} style:font-family={`"${f}", cursive`} style:color={ink} onclick={() => (font = f)}>{name || 'Your name'}</button>{/each}
    </div>
  {:else}
    <label class="drop">
      {#if photo}{#key photo}<canvas class="photo" {@attach showPhoto}></canvas>{/key}{:else}<span>Sign on white paper, take a photo, and choose it here. The paper disappears.</span>{/if}
      <input type="file" accept="image/*" class="sr" onchange={(e) => read(e.currentTarget.files?.[0])} /><b class="btn small">{photo ? 'Other photo' : 'Choose a photo'}</b>
    </label>
    {#if problem}<p class="bad" role="alert">{problem}</p>{/if}
  {/if}
  <div class="keep"><label><input type="checkbox" bind:checked={keep} />Remember it in this browser</label>{#if kept}<button class="btn small bare" onclick={() => { forget(); keep = false; }}>Forget the old one</button>{/if}</div>
  <div class="bottom">
    {#if how !== 'photo'}<div class="inks">{#each [['#14307a', 'Blue'], ['#17201d', 'Black']] as [c, n] (c)}<button class={{ on: ink === c }} style:background={c} aria-label="{n} ink" aria-pressed={ink === c} onclick={() => (ink = c)}></button>{/each}</div>{/if}
    {#if how === 'draw' && strokes.length}<button class="btn small bare" onclick={() => (strokes = strokes.slice(0, -1))}><Icon name="undo" size={18} />Undo</button><button class="btn small bare" onclick={() => (strokes = [])}>Clear</button>{/if}
    <button class="btn go" disabled={!ready} onclick={finish} data-testid="use-signature">Place it on the page</button>
  </div>
</dialog>

<style>
  dialog { width: min(40rem, calc(100vw - 1.5rem)); padding: var(--s5); border: 0; border-radius: var(--r); background: var(--card); color: var(--ink); }
  dialog[open] { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s4); }
  dialog::backdrop { background: rgb(23 32 29 / 0.6); }
  .top, .bottom { display: flex; align-items: center; gap: var(--s3); }
  .top { justify-content: space-between; }
  .keep { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 var(--s3); min-height: 2.75rem; } .keep label { display: flex; align-items: center; gap: var(--s2); cursor: pointer; } .keep input { width: 1.15rem; height: 1.15rem; margin: 0; accent-color: var(--ink); }
  .bottom .go { margin-left: auto; } .go:disabled { opacity: 0.5; }
  .x { display: grid; place-items: center; width: 2.75rem; height: 2.75rem; padding: 0; border: 0; background: none; cursor: pointer; }
  .paper { position: relative; height: 15rem; background: #fff; border: 1px solid var(--edge); border-radius: var(--r); }
  .paper canvas { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; cursor: crosshair; }
  .paper i { position: absolute; left: 8%; right: 8%; bottom: 24%; border-bottom: 2px dashed #c3ccc7; pointer-events: none; }
  .paper p { position: absolute; left: 8%; bottom: 27%; color: #7d8a84; pointer-events: none; }
  .name { min-height: 3rem; padding: 0 var(--s3); border: 1px solid var(--edge); border-radius: var(--r); background: var(--card); font-size: 1.1rem; }
  .fonts { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s3); }
  .fonts button { height: 8rem; padding: var(--s2); overflow: hidden; background: #fff; border: 1px solid var(--edge); border-radius: var(--r); font-size: 2.4rem; cursor: pointer; }
  .fonts .on { box-shadow: 0 0 0 3px var(--ink); }
  .drop { display: grid; place-items: center; align-content: center; gap: var(--s3); min-height: 15rem; padding: var(--s4); background: #fff; color: #17201d; border: 1px solid var(--edge); border-radius: var(--r); text-align: center; cursor: pointer; }
  .drop b { border-color: #7d8a84; }
  .photo { max-width: 100%; max-height: 10rem; }
  .inks { display: flex; gap: var(--s2); }
  .inks button { width: 2.25rem; height: 2.25rem; padding: 0; border: 2px solid var(--card); border-radius: 50%; cursor: pointer; }
  .inks .on { box-shadow: 0 0 0 3px var(--ink); }
  .bad { color: var(--bad); }
  @media (max-width: 40rem) { dialog { padding: var(--s4); } .bottom { flex-wrap: wrap; } .bottom .go { width: 100%; } }
</style>
