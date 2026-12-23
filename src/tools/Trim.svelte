<script lang="ts">
  /** One tool for video and sound. The timeline shows frames, the sound wave, or both. */
  import { untrack } from 'svelte';
  import CropFrame from '../components/CropFrame.svelte';
  import Finish from '../components/Finish.svelte';
  import Icon from '../components/Icon.svelte';
  import Segments from '../components/Segments.svelte';
  import ToolShell from '../components/ToolShell.svelte';
  import Working from '../components/Working.svelte';
  import { bench, type ToolProps } from '../lib/bench.svelte.ts';
  import { areaOf, frameOf, quarter, shapeOf, turned, WHOLE, type Cut } from '../lib/crop.ts';
  import { Cropper } from '../lib/cropper.svelte.ts';
  import { saveAll } from '../lib/download.ts';
  import { cuttable, edit, frames, inspect, lengthOf, loudness, simple, trim, type Edits, type Facts, type Part } from '../lib/engines/clip.ts';
  import { convertMedia } from '../lib/engines/media.ts';
  import { FORMATS } from '../lib/formats.ts';
  import { gainAt } from '../lib/sound.ts';
  import { clockTime, readTime } from '../lib/time.ts';
  import { track } from '../lib/track.ts';
  import { isAbort, type OutFile, type Source } from '../lib/types.ts';
  import { follow } from '../lib/zoom.svelte.ts';

  let { tool, pieces }: ToolProps = $props();
  const piece = untrack(() => pieces[0]);
  const seen = untrack(() => tool.slug) === 'trim-video';

  let source = $state.raw<Source>(piece);
  let facts = $state.raw<Facts | null>(null);
  let failed = $state('');
  let step = $state<{ stage: string; progress: number | null } | null>(null);
  let stop = new AbortController();
  const life = new AbortController();
  $effect(() => () => { life.abort(); stop.abort(); if (url) URL.revokeObjectURL(url); });

  // ---------- opening ----------

  let url = $state('');
  let player = $state<HTMLVideoElement | HTMLAudioElement>();
  let now = $state(0);
  let playing = $state(false);
  const length = $derived(facts?.duration ?? 0);

  const context = () => { stop = new AbortController(); return { signal: stop.signal, report: (stage: string, progress: number | null = null) => { step = { stage, progress }; bench.progress = progress; } }; };
  const idle = () => { step = null; bench.progress = null; };

  void prepare(false);
  /** Files the browser cannot play are converted first. Then everything works on the new copy. */
  async function prepare(force: boolean) {
    try {
      let f = !force && cuttable(piece.format) ? await inspect(piece.file) : null;
      if (f && seen && (!f.video || !f.video.decodable)) f = null;
      if (!f) {
        const to = seen ? 'mp4' : piece.format === 'aiff' ? 'wav' : 'mp3';
        const out = await convertMedia(piece, to, { bitrate: 256 }, context());
        const file = new File([out.files[0].blob], out.files[0].name, { type: out.files[0].blob.type });
        source = { file, format: to, base: piece.base };
        f = await inspect(file);
        idle();
      }
      if (!f) throw new Error('unreadable');
      if (life.signal.aborted) return;
      facts = f;
      now = 0;
      parts = [{ start: 0, end: f.duration }];
      view = { from: 0, to: f.duration };
      url = URL.createObjectURL(source.file);
    } catch (e) {
      idle();
      if (isAbort(e)) failed = 'Opening the file was cancelled.';
      else { console.warn(e); failed = e instanceof Error && 'hint' in e ? `${e.message} ${e.hint ?? ''}` : 'This file could not be opened. It may be damaged.'; }
    }
  }
  function unplayable() {
    if (source === piece && !step) { facts = null; url = ''; void prepare(true); }
    else failed = 'The browser cannot play this file.';
  }

  // ---------- what stays ----------

  let parts = $state<Part[]>([]);
  /** The part the two fields are about. */
  let chosen = $state(0);
  let past = $state<Part[][]>([]);
  const part = $derived(parts[chosen] ?? parts[0] ?? { start: 0, end: 0 });
  const remember = () => { past.push($state.snapshot(parts)); if (past.length > 100) past.shift(); };
  function undo() { const p = past.pop(); if (p) { parts = p; chosen = Math.min(chosen, p.length - 1); } }

  const least = $derived(Math.min(0.1, length / 10));
  function setEdge(i: number, side: keyof Part, t: number, look = true) {
    const p = parts[i];
    if (side === 'start') p.start = Math.max(i ? parts[i - 1].end : 0, Math.min(t, p.end - least));
    else p.end = Math.min(parts[i + 1]?.start ?? length, Math.max(t, p.start + least));
    if (look) seek(p[side]);
    chosen = i;
    bench.unsaved = true;
  }
  /** Parts that touch become one again. */
  function join() {
    for (let i = parts.length - 1; i > 0; i--) if (parts[i].start - parts[i - 1].end < 0.03) { parts[i - 1].end = parts[i].end; parts.splice(i, 1); if (chosen >= i) chosen--; }
  }
  /** "Start here" and "End here" work on the part under the line, or the next one that makes sense. */
  function mark(side: keyof Part) {
    let i = parts.findIndex((p) => now >= p.start && now <= p.end);
    if (i < 0) i = side === 'start' ? parts.findIndex((p) => p.start > now) : parts.findLastIndex((p) => p.end < now);
    if (i < 0) return;
    remember();
    setEdge(i, side, now, false);
  }
  /** Takes a small piece out around the line. Its two edges can then be pulled. */
  function takeOut() {
    let i = parts.findIndex((p) => now > p.start + least && now < p.end - least);
    if (i < 0) i = chosen;
    const p = parts[i], full = p.end - p.start, mid = now > p.start + least && now < p.end - least ? now : (p.start + p.end) / 2;
    const half = Math.min(full * 0.15, (view.to - view.from) * 0.06);
    const a = Math.max(p.start + least, mid - half), b = Math.min(p.end - least, mid + half);
    if (b - a < 0.02) return;
    remember();
    parts.splice(i, 1, { start: p.start, end: a }, { start: b, end: p.end });
    chosen = i + 1;
    seek(a);
    bench.unsaved = true;
    bench.announcement = 'A piece was taken out. Pull its edges to where they belong.';
  }
  function drop(i: number) { if (parts.length < 2) return; remember(); parts.splice(i, 1); chosen = Math.max(0, i - 1); bench.unsaved = true; }

  // ---------- changes to picture and sound ----------

  let speed = $state('1');
  let volume = $state(100);
  let fadeIn = $state(0), fadeOut = $state(0);
  let shape = $state<'whole' | 'free' | '9:16' | '1:1' | '4:5' | '16:9'>('whole');
  let place = $state<Cut>(WHOLE);
  let cut = $state<'exact' | 'instant'>('exact');
  let target = $state('same');
  const photo = $derived(facts?.video ? { w: facts.video.width, h: facts.video.height } : { w: 16, h: 9 });
  const pic = $derived(turned(place, photo));
  const SHAPES = [['whole', 'All', 'The whole picture', 1.35], ['free', 'Free', 'Any part', 1.35], ['9:16', '9:16', 'Story, reel or TikTok', 9 / 16], ['1:1', '1:1', 'Square', 1], ['4:5', '4:5', 'Post', 4 / 5], ['16:9', '16:9', 'Wide', 16 / 9]] as const;
  const ratio = $derived(shapeOf({ ratio: shape === 'whole' || shape === 'free' ? null : SHAPES.find((s) => s[0] === shape)![3], wide: null, high: null, percent: 100, fit: 'crop' }, pic));
  const frame = $derived(shape === 'whole' ? { x: 0, y: 0, w: pic.w, h: pic.h } : frameOf(place, photo, ratio));
  const even = (n: number) => Math.max(2, Math.floor(n / 2) * 2);
  const crop = $derived.by(() => {
    if (shape === 'whole' || (frame.w > pic.w - 2 && frame.h > pic.h - 2)) return null;
    const width = even(Math.min(pic.w, frame.w + 0.5)), height = even(Math.min(pic.h, frame.h + 0.5));
    return { width, height, left: Math.max(0, Math.min(pic.w - width, Math.round(frame.x - frame.w / 2 + pic.w / 2))), top: Math.max(0, Math.min(pic.h - height, Math.round(frame.y - frame.h / 2 + pic.h / 2))) };
  });
  const edits = $derived<Edits>({ parts, speed: Number(speed), volume: volume / 100, fadeIn, fadeOut, turn: ([0, 90, 180, 270] as const)[place.turn], crop });
  const total = $derived(lengthOf(edits));
  const easy = $derived(simple(edits));
  const to = $derived(target === 'same' ? source.format : target);

  let W = $state(0), H = $state(0);
  let stage = $state<HTMLElement>();
  const unit = $derived(Math.min((W - (shape === 'whole' ? 0 : 20)) / pic.w, (H - (shape === 'whole' ? 0 : 20)) / pic.h) || 1);
  const mid = $derived({ x: W / 2, y: H / 2 });
  const cropper = new Cropper(() => ({ frame, pic, angle: 0, ratio, unit, mid }), { put: (f) => { place = { ...place, area: areaOf(f, pic) }; bench.unsaved = true; }, tap: () => toggle() });
  function turn() { place = quarter(place, 1); bench.unsaved = true; }

  async function snapshot() {
    const c = document.createElement('canvas'), x = c.getContext('2d')!;
    c.width = Math.round(frame.w); c.height = Math.round(frame.h);
    x.translate(c.width / 2 - frame.x, c.height / 2 - frame.y);
    x.rotate((place.turn * Math.PI) / 2);
    x.drawImage(player as HTMLVideoElement, -photo.w / 2, -photo.h / 2, photo.w, photo.h);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'));
    if (blob) await saveAll([{ name: `${piece.base} ${clockTime(now, 2).replace(/:/g, '.')}.png`, blob }], piece.base);
  }

  // ---------- timeline ----------

  /** The stretch of time that the timeline shows. */
  let view = $state({ from: 0, to: 1 });
  const span = $derived(view.to - view.from);
  const zoomed = $derived(span < length * 0.999);
  const at = (t: number) => ((t - view.from) / span) * 100;
  function look(from: number, wide = span) { const w = Math.max(Math.min(1, length), Math.min(length, wide)), f = Math.max(0, Math.min(length - w, from)); view = { from: f, to: f + w }; }
  function magnify(k: number, t = now >= view.from && now <= view.to ? now : (view.from + view.to) / 2) { const w = Math.max(Math.min(1, length), Math.min(length, span / k)); look(t - ((t - view.from) / span) * w, w); }

  let R = $state(0);
  let peaks = $state.raw<Float32Array | null>(null);
  $effect(() => {
    if (!facts?.audio) return;
    const quit = new AbortController();
    void loudness(source.file, Math.round(Math.max(2000, Math.min(60_000, facts.duration * 80))), quit.signal, (p) => (peaks = p)).catch((e) => console.warn(e));
    return () => quit.abort();
  });
  const dense = Math.min(2, devicePixelRatio || 1);
  const film = (canvas: HTMLCanvasElement) => {
    const c = canvas.getContext('2d')!;
    let drawn: { from: number; to: number } | null = null;
    $effect(() => {
      const { from, to: until } = view, w = R, f = facts!, quit = new AbortController();
      if (!w) return;
      const h = canvas.clientHeight, old = drawn && canvas.width ? Object.assign(document.createElement('canvas'), { width: canvas.width, height: canvas.height }) : null;
      old?.getContext('2d')!.drawImage(canvas, 0, 0);
      canvas.width = w * dense; canvas.height = h * dense;
      // The pictures that are there already move along until the new ones come.
      if (old && drawn) c.drawImage(old, ((drawn.from - from) / (until - from)) * canvas.width, 0, ((drawn.to - drawn.from) / (until - from)) * canvas.width, canvas.height);
      const wait = setTimeout(() => void (async () => {
        const cell = Math.max(24, (h * f.video!.width) / f.video!.height), count = Math.min(40, Math.ceil(w / cell));
        for await (const { index, canvas: shot } of frames(source.file, from, until, count, Math.round(h * dense), quit.signal)) {
          const cw = canvas.width / count, pw = (shot.width / shot.height) * canvas.height;
          c.save();
          c.beginPath(); c.rect(index * cw, 0, cw + 1, canvas.height); c.clip();
          c.drawImage(shot, index * cw + (cw - pw) / 2, 0, pw, canvas.height);
          c.restore();
        }
      })().catch((e) => { if (!quit.signal.aborted) console.warn(e); }), drawn ? 160 : 0);
      drawn = { from, to: until };
      return () => { clearTimeout(wait); quit.abort(); };
    });
  };
  /** Bars show how loud the result will be, so volume and fades can be seen. */
  const wave = (canvas: HTMLCanvasElement) => {
    const c = canvas.getContext('2d')!;
    $effect(() => {
      const p = peaks, w = R, h = canvas.clientHeight;
      if (!p || !w) return;
      canvas.width = w * dense; canvas.height = h * dense;
      c.fillStyle = getComputedStyle(canvas).color;
      let top = 0.05;
      for (const v of p) if (v > top) top = v;
      const bar = 4, n = Math.floor(w / bar), per = (span / n / length) * p.length, starts = parts.map((_, i) => lengthOf({ parts: parts.slice(0, i), speed: edits.speed }));
      for (let i = 0; i < n; i++) {
        const t = view.from + ((i + 0.5) / n) * span, a = Math.floor((view.from / length) * p.length + i * per), b = Math.max(a + 1, Math.floor((view.from / length) * p.length + (i + 1) * per));
        let v = 0;
        for (let k = a; k < b && k < p.length; k++) if (p[k] > v) v = p[k];
        const j = parts.findIndex((x) => t >= x.start && t <= x.end), g = j < 0 ? 1 : gainAt(starts[j] + (t - parts[j].start) / edits.speed, total, edits);
        const tall = Math.max(2, Math.min(1, (v / top) * g) * h * 0.92);
        c.fillRect(i * bar * dense, ((h - tall) / 2) * dense, (bar - 1.4) * dense, tall * dense);
      }
    });
  };

  function seek(t: number) { now = Math.max(0, Math.min(length, t)); if (player) { player.pause(); player.currentTime = Math.min(now, length - 0.03); } }

  let rail = $state<HTMLElement>();
  function grab(e: PointerEvent, what: 'now' | { i: number; side: keyof Part }) {
    if (e.button) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).focus?.();
    const r = rail!.getBoundingClientRect(), before = $state.snapshot(parts);
    let x = e.clientX, moved = false;
    const go = () => {
      const t = view.from + Math.max(0, Math.min(1, (x - r.left) / r.width)) * span;
      if (what === 'now') { seek(t); const i = parts.findIndex((p) => t >= p.start && t <= p.end); if (i >= 0) chosen = i; }
      else setEdge(what.i, what.side, t);
    };
    // Past the edge, the timeline moves along.
    const drift = setInterval(() => { const over = x < r.left ? x - r.left : x > r.right ? x - r.right : 0; if (zoomed && over) { look(view.from + (span * Math.max(-60, Math.min(60, over))) / 1500); go(); } }, 30);
    follow((ev) => { x = ev.clientX; moved = true; go(); }, () => { clearInterval(drift); if (what !== 'now' && moved) { past.push(before); join(); } });
    if (what === 'now') go(); else chosen = what.i;
  }
  function wheel(e: WheelEvent) {
    const r = rail!.getBoundingClientRect();
    if (e.ctrlKey || e.metaKey) { e.preventDefault(); magnify(Math.exp(-e.deltaY * (Math.abs(e.deltaY) < 50 ? 0.01 : 0.003)), view.from + ((e.clientX - r.left) / r.width) * span); }
    else if (zoomed) { e.preventDefault(); look(view.from + ((e.deltaX + e.deltaY) / r.width) * span); }
  }
  const wheels = (el: HTMLElement) => { el.addEventListener('wheel', wheel, { passive: false }); return () => el.removeEventListener('wheel', wheel); };
  function scrub(e: PointerEvent) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect(), go = (ev: PointerEvent) => look(((ev.clientX - r.left) / r.width) * length - span / 2);
    e.preventDefault();
    go(e);
    follow(go);
  }
  function keys(e: KeyboardEvent, i: number, side: keyof Part) {
    const by = ({ ArrowLeft: -0.1, ArrowRight: 0.1, PageDown: -5, PageUp: 5 } as Record<string, number>)[e.key];
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    remember();
    setEdge(i, side, parts[i][side] + (e.shiftKey ? by / 10 : by));
  }

  // ---------- playing: only what stays, the way it will sound ----------

  let again = $state(false);
  $effect(() => {
    if (!player) return;
    player.playbackRate = edits.speed;
    player.muted = volume === 0;
    player.volume = Math.min(1, volume / 100);
  });
  $effect(() => {
    if (!playing || !player) return;
    let id = requestAnimationFrame(function tick() {
      now = player!.currentTime;
      const last = parts.at(-1)!, i = parts.findIndex((p) => now < p.end - 0.02);
      if (i < 0) {
        if (again) player!.currentTime = parts[0].start; else { player!.pause(); now = last.end; return; }
      } else {
        // Over the gap to the next part.
        if (now < parts[i].start - 0.05) player!.currentTime = parts[i].start;
        if (volume && (fadeIn || fadeOut)) player!.volume = Math.min(1, gainAt(lengthOf({ parts: parts.slice(0, i), speed: edits.speed }) + Math.max(0, now - parts[i].start) / edits.speed, total, edits));
      }
      if (zoomed && (now > view.to || now < view.from)) look(now);
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  });
  function toggle() {
    if (!player) return;
    if (playing) return player.pause();
    if (now < parts[0].start - 0.05 || now >= parts.at(-1)!.end - 0.05) player.currentTime = parts[0].start;
    void player.play();
  }
  function shortcuts(e: KeyboardEvent) {
    const el = e.target as Element;
    if (!facts || step || el.closest?.('input:not([type=range]), select, dialog')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); return undo(); }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const frameTime = 1 / (facts.video?.fps || 10);
    const act: Record<string, () => void> = {
      i: () => mark('start'), o: () => mark('end'), x: takeOut, Delete: () => drop(chosen), Backspace: () => drop(chosen),
      ...(el.closest?.('button, input, a, [role=group]') ? {} : { ' ': toggle, ArrowLeft: () => seek(now - (e.shiftKey ? 1 : frameTime)), ArrowRight: () => seek(now + (e.shiftKey ? 1 : frameTime)) }),
    };
    const go = act[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (go) { e.preventDefault(); go(); }
  }

  // ---------- saving ----------

  async function make(): Promise<OutFile[]> {
    player?.pause();
    const ctx = context(), video = to === 'gif' ? 'mp4' : to;
    try {
      let out = easy && video === source.format ? await trim(source, parts[0].start, parts[0].end, cut === 'exact' || !seen, ctx) : await edit(source, $state.snapshot(edits), facts!, video, ctx);
      if (to === 'gif') out = await convertMedia({ file: new File([out.files[0].blob], 'clip.mp4'), format: 'mp4', base: `${piece.base}-clip` }, 'gif', { fps: 12, width: 480 }, ctx);
      track('convert', { conversion: `${tool.slug}-${piece.format}`, result: 'done' });
      return out.files;
    } catch (e) {
      if (!isAbort(e)) track('convert', { conversion: `${tool.slug}-${piece.format}`, result: 'failed' });
      throw e;
    } finally {
      idle();
    }
  }
</script>

<svelte:window onkeydown={shortcuts} />

{#snippet sound()}
  {#if facts?.audio}
    <label class="field"><span class="split">Volume <b class="num">{volume ? `${volume}%` : 'off'}</b></span><input type="range" min="0" max="300" step="10" list="usual" bind:value={volume} /></label>
    <datalist id="usual"><option value="100"></option></datalist>
    <div class="two">
      {#each [['Fade in', () => fadeIn, (n: number) => (fadeIn = n)], ['Fade out', () => fadeOut, (n: number) => (fadeOut = n)]] as const as [name, get, set] (name)}
        <label class="field"><span>{name}</span><select value={get()} onchange={(e) => { set(Number(e.currentTarget.value)); bench.unsaved = true; }}><option value={0}>None</option>{#each [0.5, 1, 2, 3, 5, 10] as n (n)}<option value={n}>{n} s</option>{/each}</select></label>
      {/each}
    </div>
  {/if}
{/snippet}
{#snippet pace()}
  <div class="field"><span>Speed</span><div class="chips pace">{#each ['0.5', '1', '1.25', '1.5', '2'] as s (s)}<button class={{ on: speed === s }} aria-pressed={speed === s} onclick={() => { speed = s; bench.unsaved = true; }}>{s}×</button>{/each}</div></div>
{/snippet}
{#snippet kinds()}
  <label class="field"><span>Save as</span><select bind:value={target} data-testid="target">
    <option value="same">{FORMATS[source.format].label}{source === piece ? ', as before' : ''}</option>
    {#if seen}{#if source.format !== 'mp4'}<option value="mp4">MP4</option>{/if}<option value="gif">GIF, without sound</option>{#if facts?.audio}<option value="mp3">MP3, only the sound</option>{/if}
    {:else}{#each ['mp3', 'wav', 'm4a'].filter((f) => f !== source.format) as f (f)}<option value={f}>{FORMATS[f].label}</option>{/each}{/if}
  </select></label>
{/snippet}

<ToolShell {tool} note={piece.file.name}>
  {#if failed}<p class="blank" role="alert">{failed}</p>
  {:else if !facts}
    <div class="blank">{#if step}<div class="wide"><p>{FORMATS[piece.format].label} files have to become {seen ? 'an MP4' : 'an MP3 or WAV'} first.</p><Working {...step} cancel={() => stop.abort()} /></div>{:else}Opening {piece.file.name}…{/if}</div>
  {:else}
    <div class="board">
      {#if seen}
        <div class="top">
          <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions, a11y_no_static_element_interactions -->
          <div class="stage" bind:this={stage} bind:clientWidth={W} bind:clientHeight={H} style:cursor={shape === 'whole' ? 'pointer' : cropper.cursor} style:touch-action={shape === 'whole' ? '' : 'none'}
            onpointerdown={(e) => { if (e.button) return; if (shape === 'whole') toggle(); else cropper.press(e, stage!); }} onpointermove={(e) => cropper.hover(e, stage!)} onkeydown={(e) => { if (shape !== 'whole') cropper.keys(e); }}
            tabindex={shape === 'whole' ? undefined : 0} role="group" aria-label={shape === 'whole' ? 'Video' : 'Video. Arrow keys move the part that stays.'}>
            <!-- svelte-ignore a11y_media_has_caption -->
            <video bind:this={player} src={url} playsinline preload="auto" onplay={() => (playing = true)} onpause={() => (playing = false)} onerror={unplayable}
              style="left:{mid.x - (photo.w * unit) / 2}px;top:{mid.y - (photo.h * unit) / 2}px;width:{photo.w * unit}px;height:{photo.h * unit}px;transform:rotate({place.turn * 90}deg)"></video>
            {#if shape !== 'whole'}<CropFrame box={cropper.box} busy={cropper.busy} label={crop ? `${crop.width} × ${crop.height}` : `${even(pic.w)} × ${even(pic.h)}`} />{/if}
          </div>
          <div class="side">
            <div class="field"><span>Picture</span>
              <div class="shapes">
                {#each SHAPES as [name, text, title, n] (name)}<button class={{ on: shape === name }} aria-pressed={shape === name} aria-label={title} {title} onclick={() => { shape = name; bench.unsaved = true; }} data-testid="shape-{name}"><i style:aspect-ratio={n} class={{ tall: n <= 1, dash: name === 'free' }}></i>{text}</button>{/each}
                <button onclick={turn} aria-label="Turn right" title="Turn right"><Icon name="turn" size={22} />Turn</button>
                <button onclick={snapshot} aria-label="Save this picture" title="Save this picture as a PNG"><Icon name="photo" size={22} />Still</button>
              </div>
            </div>
            {@render pace()}{@render sound()}
          </div>
        </div>
      {:else}<audio bind:this={player} src={url} preload="auto" onplay={() => (playing = true)} onpause={() => (playing = false)} onerror={unplayable}></audio>{/if}

      <div class="line">
        <button class="play" onclick={toggle} aria-label={playing ? 'Pause' : 'Play what stays'}><Icon name={playing ? 'pause' : 'play'} size={26} /></button>
        <div class="window" {@attach wheels}>
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class={['rail', { seen, mute: seen && !facts.audio }]} bind:this={rail} bind:clientWidth={R} onpointerdown={(e) => grab(e, 'now')} data-testid="rail">
            {#if seen && facts.video}<canvas class="film" {@attach film}></canvas>{/if}
            {#if facts.audio}<canvas class="wave" {@attach wave}></canvas>{/if}
            {#each parts as p, i (i)}
              {const before = $derived(i ? parts[i - 1].end : 0)}
              {#if p.start > before}<span class="off" style:left="{at(before)}%" style:width="{at(p.start) - at(before)}%">{#if i}<button class="back" onpointerdown={(e) => e.stopPropagation()} onclick={() => { remember(); parts[i - 1].end = p.start; join(); }} aria-label="Put this piece back" title="Put this piece back"><Icon name="undo" size={16} /></button>{/if}</span>{/if}
              <span class={['keep', { now: parts.length > 1 && i === chosen }]} style:left="{at(p.start)}%" style:width="{at(p.end) - at(p.start)}%"></span>
              <button class="grip a" style:left="{at(p.start)}%" role="slider" aria-label={parts.length > 1 ? `Start of part ${i + 1}` : 'Start'} aria-valuemin={0} aria-valuemax={length} aria-valuenow={p.start} aria-valuetext={clockTime(p.start)} onpointerdown={(e) => grab(e, { i, side: 'start' })} onkeydown={(e) => keys(e, i, 'start')} onfocus={() => (chosen = i)}></button>
              <button class="grip b" style:left="{at(p.end)}%" role="slider" aria-label={parts.length > 1 ? `End of part ${i + 1}` : 'End'} aria-valuemin={0} aria-valuemax={length} aria-valuenow={p.end} aria-valuetext={clockTime(p.end)} onpointerdown={(e) => grab(e, { i, side: 'end' })} onkeydown={(e) => keys(e, i, 'end')} onfocus={() => (chosen = i)}></button>
            {/each}
            {#if parts.length && parts.at(-1)!.end < length}<span class="off" style:left="{at(parts.at(-1)!.end)}%" style:width="{100 - at(parts.at(-1)!.end) + (view.to < length ? 900 : 0)}%"></span>{/if}
            <span class="head" style:left="{at(now)}%"><i class={['num', { early: at(now) < 4, late: at(now) > 96 }]}>{clockTime(now)}</i></span>
          </div>
          {#if zoomed}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div class="map" onpointerdown={scrub}>{#each parts as p, i (i)}<i style:left="{(p.start / length) * 100}%" style:width="{((p.end - p.start) / length) * 100}%"></i>{/each}<b style:left="{(view.from / length) * 100}%" style:width="{(span / length) * 100}%"></b></div>
          {/if}
        </div>
      </div>

      <div class="bar">
        <label>Start <input type="text" class="num" inputmode="decimal" value={clockTime(part.start, 2)} onchange={(e) => { const t = readTime(e.currentTarget.value); if (t !== null) { remember(); setEdge(chosen, 'start', t); } e.currentTarget.value = clockTime(part.start, 2); }} data-testid="start" /></label>
        <button class="btn small" onclick={() => mark('start')} title="Key I">Start here</button>
        <label>End <input type="text" class="num" inputmode="decimal" value={clockTime(part.end, 2)} onchange={(e) => { const t = readTime(e.currentTarget.value); if (t !== null) { remember(); setEdge(chosen, 'end', t); } e.currentTarget.value = clockTime(part.end, 2); }} data-testid="end" /></label>
        <button class="btn small" onclick={() => mark('end')} title="Key O">End here</button>
        <button class="btn small" onclick={takeOut} title="Key X" data-testid="take-out"><Icon name="cut" size={18} />Take out a piece</button>
        <div class="right">
          {#if past.length}<button class="icon" onclick={undo} aria-label="Undo" title="Undo"><Icon name="undo" /></button>{/if}
          {#if parts.length > 1}<button class="icon" onclick={() => drop(chosen)} aria-label="Remove this part" title="Remove this part"><Icon name="bin" /></button>{/if}
          <button class={['icon', { pressed: again }]} aria-pressed={again} onclick={() => (again = !again)} aria-label="Play again and again" title="Play again and again"><Icon name="loop" /></button>
          <button class="icon" onclick={() => magnify(0.5)} disabled={!zoomed} aria-label="Zoom out" title="Zoom out"><Icon name="minus" /></button>
          <button class="icon" onclick={() => magnify(2)} disabled={span <= Math.min(1, length)} aria-label="Zoom in" title="Zoom in"><Icon name="plus" /></button>
        </div>
      </div>
      {#if !seen}<div class="row">{@render pace()}{@render sound()}{@render kinds()}</div>
      {:else}
        <div class="how">
          {@render kinds()}
          {#if easy && target === 'same'}
            <Segments name="cut" label="How to cut" bind:value={cut} options={[['exact', 'Exact'], ['instant', 'Instant']]} />
            <p class="muted">{cut === 'exact' ? 'Cuts at the very moment you chose.' : 'Copies the video without converting it. It may start a little earlier.'}</p>
          {:else if target === 'gif' && total > 15}<p class="muted">GIFs get large quickly. This one is {clockTime(total)} long, so think about taking a shorter part.</p>{/if}
        </div>
      {/if}
    </div>
    {#if step}<Working {...step} cancel={() => stop.abort()} />{/if}
    <div class="end" hidden={!!step}><Finish {tool} {make} zip={piece.base} gives={to} label="Save {clockTime(total)} as {FORMATS[to].label}" disabled={total < 0.02} aside={parts.length > 1 ? `${parts.length} parts, joined` : total < length - 0.05 ? `of ${clockTime(length)}` : ''} /></div>
  {/if}
</ToolShell>

<style>
  .board { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s4); padding: clamp(0.75rem, 2.5vw, 1.5rem); background: var(--card); border: 1px solid var(--line); border-radius: var(--r); }
  .top { display: grid; grid-template-columns: minmax(0, 1fr) 19rem; gap: var(--s5); }
  .top .side { gap: var(--s4); align-content: start; }
  .stage { position: relative; min-height: clamp(14rem, calc(100svh - 38rem), 40rem); overflow: hidden; background: #0b0d0c; border-radius: var(--r); user-select: none; -webkit-user-select: none; }
  video { position: absolute; max-width: none; pointer-events: none; }
  .end { display: contents; } .end[hidden] { display: none; }
  .line { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: var(--s3); }
  .window { overflow-x: clip; padding: 1.7rem 0.95rem 0.5rem; }
  .play { display: grid; place-items: center; width: 3.25rem; height: 3.25rem; margin-top: 1.2rem; padding: 0; border: 0; border-radius: 50%; background: var(--ink); color: var(--on-ink); cursor: pointer; }
  .play:hover { opacity: 0.85; }
  .play :global(path) { fill: currentColor; }
  .rail { position: relative; height: 9rem; background: var(--well); cursor: pointer; touch-action: none; user-select: none; -webkit-user-select: none; }
  .rail.seen { display: grid; grid-template-rows: 3.75rem 2rem; height: 5.75rem; }
  .rail.mute { grid-template-rows: 3.75rem; height: 3.75rem; }
  .film { display: block; width: 100%; height: 100%; min-height: 0; background: #0b0d0c; }
  .wave { display: block; width: 100%; height: 100%; min-height: 0; color: light-dark(#b8400c, #ff9a66); }
  .rail.seen .wave { color: light-dark(#6b3fc6, #b79bf5); }
  .off { position: absolute; top: 0; bottom: 0; display: grid; place-items: center; background: light-dark(rgb(237 240 238 / 0.82), rgb(17 20 18 / 0.8)); }
  .back { display: grid; place-items: center; width: 2rem; height: 2rem; padding: 0; border: 1px solid var(--edge); border-radius: 50%; background: var(--card); cursor: pointer; }
  .back:hover { background: var(--ink); color: var(--on-ink); }
  .keep { position: absolute; top: -4px; bottom: -4px; border: 4px solid var(--go); border-inline: 0; pointer-events: none; }
  .keep.now { background: rgb(255 210 31 / 0.16); }
  .grip { position: absolute; top: -4px; bottom: -4px; z-index: 2; width: 0.9rem; padding: 0; border: 0; background: var(--go); cursor: ew-resize; touch-action: none; }
  .grip::before { content: ''; position: absolute; inset: 0 -0.5rem; }
  .grip::after { content: ''; position: absolute; top: 50%; left: 50%; width: 3px; height: 1.5rem; translate: -50% -50%; background: var(--on-go); }
  .a { translate: -100% 0; border-radius: var(--r) 0 0 var(--r); }
  .b { border-radius: 0 var(--r) var(--r) 0; }
  .grip:hover, .grip:active { background: var(--go-hover); }
  .head { position: absolute; top: -0.5rem; bottom: -0.5rem; z-index: 1; width: 2px; margin-left: -1px; background: var(--ink); pointer-events: none; }
  .head i { position: absolute; bottom: 100%; left: 50%; translate: -50% 0; padding: 0.05rem 0.4rem; background: var(--ink); color: var(--on-ink); font-style: normal; font-size: 0.82rem; font-weight: 600; }
  .head .early { translate: -0.9rem 0; } .head .late { translate: calc(-100% + 0.9rem) 0; }
  .map { position: relative; height: 0.9rem; margin-top: 0.7rem; background: var(--well); border-radius: 99px; overflow: hidden; cursor: grab; touch-action: none; }
  .map i { position: absolute; inset-block: 0.3rem; background: var(--go); } .map b { position: absolute; inset-block: 0; min-width: 0.75rem; border: 2px solid var(--ink); border-radius: 99px; }
  .bar, .how { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s3); }
  .how :global(.field) { display: flex; align-items: center; gap: var(--s2); } .how select { min-height: 2.75rem; padding: 0 0.6rem; border: 1px solid var(--edge); border-radius: var(--r); background: var(--card); } .how .muted { flex: 1 1 14rem; }
  .bar label { display: flex; align-items: center; gap: var(--s2); font-weight: 600; }
  .bar input { width: 6rem !important; font-weight: 400; }
  .bar .btn { min-height: 2.75rem; } .bar label + .btn { margin-right: var(--s3); }
  .pressed { background: var(--ink) !important; color: var(--on-ink); }
  .field .pace { display: grid; grid-template-columns: repeat(5, 1fr); gap: var(--s1); } .field .pace button { padding: 0; font-size: 0.95rem; }
  .split { display: flex; justify-content: space-between; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s3); }
  .row { display: grid; grid-template-columns: 1.3fr 1fr 1.2fr 1fr; align-items: end; gap: var(--s4) var(--s5); padding-top: var(--s2); }
  .row :is(input[type='range']) { width: 100%; height: 2.75rem; margin: 0; accent-color: var(--ink); } .row select { min-height: 2.75rem; width: 100%; padding: 0 0.6rem; border: 1px solid var(--edge); border-radius: var(--r); background: var(--card); }
  .blank { display: grid; place-items: center; min-height: 15rem; padding: var(--s5); background: var(--card); border: 1px solid var(--line); border-radius: var(--r); color: var(--muted); }
  .wide { display: grid; gap: var(--s4); width: min(32rem, 100%); color: var(--ink); }
  @media (max-width: 52rem) { .top { display: contents; } .top .side { order: 1; } .how { order: 2; } .row { grid-template-columns: 1fr 1fr; } .stage { min-height: 38svh; } }
  @media (max-width: 40rem) { .line { grid-template-columns: minmax(0, 1fr); gap: 0; } .play { justify-self: center; margin: 0; order: 2; } .row { grid-template-columns: minmax(0, 1fr); } .window { padding-inline: 0.9rem; } .bar label { flex: 1 1 45%; } .bar label + .btn { flex: 1 1 40%; margin: 0; } }
</style>
