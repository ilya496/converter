/** Looking into videos and sound files, cutting them, and making videos fit a size. */
import * as mb from 'mediabunny';
import { FORMATS } from '../formats.ts';
import { aborted, ConvertError, isAbort, type Ctx, type Output, type Source } from '../types.ts';
import { shapeSound, Stretch, type Loud } from '../sound.ts';
import { blobOf, checkRoom, convertMedia, ffmpegArgs, fillIn, viaFfmpeg, WHOLE } from './media.ts';

export interface Facts {
  duration: number;
  video: { width: number; height: number; fps: number; bitrate: number; codec: string | null; decodable: boolean } | null;
  audio: { bitrate: number; codec: string | null; channels: number } | null;
}
const reader = (file: Blob) => new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });

/** What is inside a file. Null when the browser cannot take it apart. */
export async function inspect(file: Blob): Promise<Facts | null> {
  using input = reader(file);
  try {
    if (!(await input.canRead())) return null;
    const [v, a] = [await input.getPrimaryVideoTrack(), await input.getPrimaryAudioTrack()];
    const duration = await input.computeDuration();
    if (!(duration > 0) || (!v && !a)) return null;
    const vs = v && (await v.computePacketStats(200)), as = a && (await a.computePacketStats(200));
    return {
      duration,
      video: v && { width: await v.getDisplayWidth(), height: await v.getDisplayHeight(), fps: Math.round(vs!.averagePacketRate) || 30, bitrate: vs!.averageBitrate, codec: await v.getCodec(), decodable: await v.canDecode() },
      audio: a && { bitrate: as!.averageBitrate, codec: await a.getCodec(), channels: await a.getNumberOfChannels() },
    };
  } catch (e) {
    console.warn(e);
    return null;
  }
}

/** Small pictures from a stretch of the video, one by one. */
export async function* frames(file: Blob, from: number, to: number, count: number, height: number, signal: AbortSignal): AsyncGenerator<{ index: number; canvas: HTMLCanvasElement | OffscreenCanvas }> {
  using input = reader(file);
  const track = await input.getPrimaryVideoTrack();
  if (!track || !(await track.canDecode())) return;
  const first = Math.max(0, await track.getFirstTimestamp());
  const sink = new mb.CanvasSink(track, { height, poolSize: 0 });
  let index = 0;
  for await (const f of sink.canvasesAtTimestamps(Array.from({ length: count }, (_, i) => Math.max(first, from + ((i + 0.5) / count) * (to - from))))) {
    if (signal.aborted) return;
    if (f) yield { index, canvas: f.canvas };
    index++;
  }
}

/** How loud the sound is, from 0 to 1, in equal steps over the whole length. Calls back while it reads, so long files show up bit by bit. */
export async function loudness(file: Blob, steps: number, signal: AbortSignal, more: (peaks: Float32Array) => void): Promise<void> {
  using input = reader(file);
  const track = await input.getPrimaryAudioTrack();
  if (!track || !(await track.canDecode())) return;
  const length = await input.computeDuration();
  const peaks = new Float32Array(steps);
  let shown = performance.now();
  for await (const { buffer, timestamp } of new mb.AudioBufferSink(track).buffers()) {
    if (signal.aborted) return;
    const data = buffer.getChannelData(0);
    const perStep = (length / steps) * buffer.sampleRate;
    const start = timestamp * buffer.sampleRate;
    for (let i = 0; i < data.length; i += 4) {
      const s = Math.floor((start + i) / perStep);
      if (s >= 0 && s < steps) peaks[s] = Math.max(peaks[s], Math.abs(data[i]));
    }
    if (performance.now() - shown > 120) { shown = performance.now(); more(peaks.slice()); }
  }
  more(peaks);
}

const FORMAT: Record<string, () => mb.OutputFormat> = {
  mp4: () => new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), m4a: () => new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), mov: () => new mb.MovOutputFormat({ fastStart: 'in-memory' }),
  webm: () => new mb.WebMOutputFormat(), mkv: () => new mb.MkvOutputFormat(), mp3: () => new mb.Mp3OutputFormat(), wav: () => new mb.WavOutputFormat(),
  flac: () => new mb.FlacOutputFormat(), ogg: () => new mb.OggOutputFormat(), opus: () => new mb.OggOutputFormat(), aac: () => new mb.AdtsOutputFormat(),
};
/** Files that can be cut as they are. The rest is converted to MP4 or MP3 first. */
export const cuttable = (format: string) => format in FORMAT;

/** Null when the browser cannot do it, so ffmpeg has to. */
async function run(options: Omit<mb.ConversionOptions, 'output' | 'input'>, src: Source, target: string, stage: string, ctx: Ctx): Promise<Blob | null> {
  await fillIn(target);
  using input = reader(src.file);
  const conversion = await mb.Conversion.init({ ...options, input, output: new mb.Output({ format: FORMAT[target](), target: new mb.BufferTarget() }), tracks: 'primary', showWarnings: false });
  const lost = conversion.discardedTracks.some((t) => t.reason !== 'discarded_by_user' && t.reason !== 'max_track_count_of_type_reached');
  if (!conversion.isValid || lost) return null;
  const cancel = () => void conversion.cancel();
  ctx.signal.addEventListener('abort', cancel);
  try {
    conversion.onProgress = (p) => ctx.report(stage, p);
    ctx.report(stage, 0);
    await conversion.execute();
    if (ctx.signal.aborted) throw aborted();
    const buffer = (conversion.output.target as mb.BufferTarget).buffer;
    return buffer?.byteLength ? blobOf(buffer, target) : null;
  } catch (e) {
    throw ctx.signal.aborted ? aborted() : e;
  } finally {
    ctx.signal.removeEventListener('abort', cancel);
  }
}
async function orFfmpeg(first: () => Promise<Blob | null>, then: () => Promise<Blob>, ctx: Ctx): Promise<Blob> {
  let blob: Blob | null = null;
  try { blob = await first(); } catch (e) {
    if (isAbort(e) || e instanceof ConvertError) throw e;
    checkRoom(e);
    console.warn('Browser codecs failed, switching to ffmpeg', e);
  }
  if (ctx.signal.aborted) throw aborted();
  return blob ?? then();
}

const stamp = (s: number) => `${Math.floor(s / 60)}.${String(Math.floor(s % 60)).padStart(2, '0')}`;

const MP3_RATES = [64, 80, 96, 112, 128, 160, 192, 224, 256, 320].map((n) => n * 1000);

/** exact: cut at the very moment. Otherwise the video is copied, which starts at the last complete picture before it. */
export async function trim(src: Source, start: number, end: number, exact: boolean, ctx: Ctx): Promise<Output> {
  const target = src.format;
  const video = FORMATS[target].kind === 'video';
  const blob = await orFfmpeg(
    () => run({
      trim: { start, end },
      // Sound is copied. It needs a run-up of a few hundredths of a second, which players skip.
      copy: { mode: 'preferred', shiftTolerance: exact ? 0.15 : Infinity, boundaryTolerance: exact ? 0.15 : Infinity },
      video: exact ? async (track) => {
        // Only pictures that stand on their own can be the first one. Everywhere else the video is made again.
        const key = await new mb.EncodedPacketSink(track).getKeyPacket(start, { verifyKeyPackets: true });
        if (key && Math.abs(key.timestamp - start) < 0.01) return {};
        // A little more than the original has, so nothing visible is lost and the file does not grow much.
        const { averageBitrate } = await track.computePacketStats(300);
        return { forceTranscode: true, quality: new mb.Quality({ bitrate: Math.round(Math.max(400_000, averageBitrate * 1.35)) }), ...(['mp4', 'mov'].includes(target) ? { codec: 'avc' } : {}) };
      } : {},
      audio: async (track) => {
        const codec = await track.getCodec();
        if (['mp4', 'mov'].includes(target)) return ['aac', 'mp3'].includes(codec ?? '') ? {} : { codec: 'aac' };
        // An MP3 needs the quarter of a second before the cut, and has no way to skip it. So it is made again, except when only the end is cut.
        if (target !== 'mp3' || codec !== 'mp3' || start <= 0.15) return {};
        const [{ averageBitrate }, rate] = [await track.computePacketStats(300), await track.getSampleRate()];
        return { quality: new mb.Quality({ bitrate: Math.min(rate < 32_000 ? 160_000 : 320_000, MP3_RATES.find((r) => r >= averageBitrate * 1.4) ?? 320_000) }) };
      },
    }, src, target, 'Cutting', ctx),
    () => viaFfmpeg(src, target, {}, ctx, { before: ['-ss', String(start)], length: end - start, after: exact || !video ? (target === 'aac' ? ['-vn', '-c:a', 'aac', '-b:a', '192k'] : ffmpegArgs(target, {}, target)) : ['-c', 'copy', ...(['mp4', 'mov', 'm4a'].includes(target) ? ['-movflags', '+faststart'] : [])] }),
    ctx,
  );
  return { files: [{ name: `${src.base} (${stamp(start)}-${stamp(end)}).${target}`, blob }], notes: [] };
}

/** Takes the sound out. The picture is copied as it is wherever that is possible, which is quick and loses nothing. */
export async function silence(src: Source, ctx: Ctx): Promise<Output & { copied: boolean }> {
  const target = src.format, name = `${src.base} - no sound`;
  ctx.report('Opening file');
  const facts = await inspect(src.file);
  if (facts && !facts.audio) throw new ConvertError('This video has no sound already.', 'There is nothing to take out, so you can use it as it is.');
  // MPG stands for several kinds of files that cannot simply be put together again.
  if (target !== 'mpg') try {
    const copy = () => viaFfmpeg(src, target, {}, ctx, { before: [], length: 0, total: facts?.duration, after: ['-map', '0:v:0', '-c', 'copy', '-an', ...(['mp4', 'mov'].includes(target) ? ['-movflags', '+faststart'] : [])] });
    const blob = cuttable(target) ? await orFfmpeg(() => run({ audio: { discard: true } }, src, target, 'Taking out the sound', ctx), copy, ctx) : await copy();
    return { files: [{ name: `${name}.${target}`, blob }], notes: [], copied: true };
  } catch (e) {
    if (isAbort(e)) throw e;
    console.warn('The picture could not be copied, so it is converted', e);
  }
  const out = await convertMedia({ ...src, base: name }, 'mp4', { mute: true, vquality: 'original' }, ctx);
  return { ...out, copied: false };
}

export interface Part { start: number; end: number }
export interface Edits extends Loud {
  /** What stays, in order. */
  parts: Part[];
  speed: number;
  /** Quarter turns to the right, in degrees. */
  turn: 0 | 90 | 180 | 270;
  /** In pixels of the turned video. */
  crop: { left: number; top: number; width: number; height: number } | null;
}
/** Nothing but one stretch of time is chosen, so most of the file can be copied. */
export const simple = (e: Edits) => e.parts.length === 1 && e.speed === 1 && e.volume === 1 && !e.fadeIn && !e.fadeOut && !e.turn && !e.crop;
export const lengthOf = (e: Pick<Edits, 'parts' | 'speed'>) => e.parts.reduce((n, p) => n + p.end - p.start, 0) / e.speed;

/** Everything at once: the parts are joined, and picture and sound are changed on the way. */
export async function edit(src: Source, e: Edits, facts: Facts, target: string, ctx: Ctx): Promise<Output> {
  const video = FORMATS[target].kind === 'video', first = e.parts[0].start, last = e.parts.at(-1)!.end, length = lengthOf(e);
  const silent = e.volume === 0 || !facts.audio;
  /** Where each part begins in the result. */
  let sum = 0;
  const begins = e.parts.map((p) => { const at = sum; sum += (p.end - p.start) / e.speed; return at; });
  const joins = begins.slice(1);
  const loudChanged = e.volume !== 1 || !!e.fadeIn || !!e.fadeOut, timeChanged = e.parts.length > 1 || e.speed !== 1;

  let shown = -1;
  const picture = (s: mb.VideoSample) => {
    const t = s.timestamp + first, i = e.parts.findIndex((p) => t >= p.start - 0.001 && t < p.end - 0.001);
    if (i < 0) return null;
    const at = begins[i] + Math.max(0, t - e.parts[i].start) / e.speed;
    // No screen shows more than 60 pictures a second.
    if (at - shown < 1 / 63 && shown >= 0) return null;
    shown = at;
    s.setDuration(Math.min(s.duration, e.parts[i].end - t) / e.speed);
    s.setTimestamp(at);
    return s;
  };

  let stretch: Stretch | null = null, played = 0;
  const sound = (s: mb.AudioSample) => {
    const rate = s.sampleRate, from = s.timestamp + first, all: Float32Array[] = [];
    for (let c = 0; c < s.numberOfChannels; c++) { const d = new Float32Array(s.numberOfFrames); s.copyTo(d, { planeIndex: c, format: 'f32-planar' }); all.push(d); }
    const out: mb.AudioSample[] = [];
    const give = (data: Float32Array[], at: number) => {
      const n = data[0].length;
      if (!n) return;
      shapeSound(data, at, rate, length, e, joins);
      const flat = new Float32Array(n * data.length);
      data.forEach((d, c) => flat.set(d, c * n));
      out.push(new mb.AudioSample({ data: flat, format: 'f32-planar', numberOfChannels: data.length, sampleRate: rate, timestamp: at }));
    };
    e.parts.forEach((p, i) => {
      const a = Math.max(0, Math.round((p.start - from) * rate)), b = Math.min(s.numberOfFrames, Math.round((p.end - from) * rate));
      if (b <= a) return;
      const data = all.map((d) => d.slice(a, b));
      if (e.speed === 1) return give(data, begins[i] + Math.max(0, from + a / rate - p.start));
      stretch ??= new Stretch(data.length, rate, e.speed);
      const end = i === e.parts.length - 1 && from + b / rate >= last - 0.03;
      let ready = stretch.push(data, end);
      if (end) { const room = Math.max(0, Math.round(length * rate) - played); ready = ready.map((d) => d.slice(0, room)); }
      give(ready, played / rate);
      played += ready[0].length;
    });
    return out;
  };

  const v = facts.video, share = e.crop && v ? (e.crop.width * e.crop.height) / (v.width * v.height) : 1;
  const blob = await orFfmpeg(
    () => run({
      trim: { start: first, end: last },
      copy: { mode: 'preferred', shiftTolerance: 0.15, boundaryTolerance: 0.15 },
      video: !video ? { discard: true } : timeChanged || e.crop || e.turn ? {
        // A video that is only turned keeps its data. The file then says how to hold it.
        ...(timeChanged ? { process: picture, forceTranscode: true } : {}),
        ...(e.turn ? { rotate: e.turn } : {}), ...(e.crop ? { crop: e.crop } : {}),
        ...(timeChanged || e.crop ? { quality: new mb.Quality({ bitrate: Math.round(Math.max(400_000, (v?.bitrate || 6e6) * 1.35 * share ** 0.85 * Math.min(2, Math.max(1, e.speed)) ** 0.7)) }), ...(['mp4', 'mov'].includes(target) ? { codec: 'avc' as const } : {}) } : {}),
      } : {},
      audio: silent && video ? { discard: true } : async (track) => {
        const codec = await track.getCodec(), wants = ['mp4', 'mov', 'm4a'].includes(target) ? 'aac' as const : target === 'mp3' ? 'mp3' as const : undefined;
        if (!timeChanged && !loudChanged) return wants && !['aac', 'mp3'].includes(codec ?? '') ? { codec: wants } : {};
        return { process: sound, forceTranscode: true, ...(wants ? { codec: wants } : {}), ...(['wav', 'flac'].includes(target) ? {} : { quality: new mb.Quality({ bitrate: Math.round(Math.max(128_000, Math.min(320_000, facts.audio?.bitrate ?? 192_000))) }) }) };
      },
    }, src, target, 'Saving', ctx),
    () => viaFfmpeg(src, target, {}, ctx, { before: [], length: 0, total: length, after: filters(e, video, silent, target, length) }),
    ctx,
  );
  return { files: [{ name: `${src.base}-${e.parts.length > 1 ? 'cut' : 'edited'}.${target}`, blob }], notes: [] };
}

/** The same edits, written for ffmpeg. */
function filters(e: Edits, video: boolean, silent: boolean, target: string, length: number): string[] {
  const g: string[] = [], n = e.parts.length;
  e.parts.forEach((p, i) => {
    if (video) g.push(`[0:v:0]trim=${p.start}:${p.end},setpts=PTS-STARTPTS,${WHOLE}[v${i}]`);
    if (!silent) g.push(`[0:a:0]atrim=${p.start}:${p.end},asetpts=PTS-STARTPTS[a${i}]`);
  });
  g.push(`${e.parts.map((_, i) => `${video ? `[v${i}]` : ''}${silent ? '' : `[a${i}]`}`).join('')}concat=n=${n}:v=${video ? 1 : 0}:a=${silent ? 0 : 1}${video ? '[v]' : ''}${silent ? '' : '[a]'}`);
  if (video) {
    const turn = { 0: '', 90: 'transpose=1,', 180: 'hflip,vflip,', 270: 'transpose=2,' }[e.turn];
    const crop = e.crop ? `crop=${e.crop.width}:${e.crop.height}:${e.crop.left}:${e.crop.top},` : '';
    g.push(`[v]${turn}${crop}setpts=PTS/${e.speed},scale=trunc(iw/2)*2:trunc(ih/2)*2[video]`);
  }
  if (!silent) g.push(`[a]atempo=${e.speed},volume=${e.volume}${e.fadeIn ? `,afade=t=in:d=${e.fadeIn}` : ''}${e.fadeOut ? `,afade=t=out:st=${Math.max(0, length - e.fadeOut)}:d=${e.fadeOut}` : ''}[sound]`);
  // The usual settings of the format, without their own choice of streams and filters.
  const usual = ffmpegArgs(target, {}, target), keep: string[] = [];
  for (let i = 0; i < usual.length; i++) { if (usual[i] === '-map' || usual[i] === '-vf') i++; else if (!(usual[i] === '-vn' || (silent && /^-(c|b|q):a$/.test(usual[i]) && ++i))) keep.push(usual[i]); }
  return ['-filter_complex', g.join(';'), ...(video ? ['-map', '[video]'] : []), ...(silent ? ['-an'] : ['-map', '[sound]']), ...keep];
}

export interface Plan { bitrate: number; audio: number; height: number; width: number; fps: number; /** 0 to 1 */ look: number }

const HEIGHTS = [2160, 1440, 1080, 720, 540, 480, 360, 240];
/** Bits for each pixel of each frame that H.264 needs to look clean. */
const CLEAN = 0.085;

/** Works out picture size and bitrates that fit the limit. */
export function plan(f: Facts, limit: number, mute: boolean): Plan {
  const v = f.video!;
  const total = (limit * 8 * 0.97) / f.duration;
  const audio = mute || !f.audio ? 0 : total > 1.2e6 ? 128_000 : total > 5e5 ? 96_000 : total > 2e5 ? 64_000 : 40_000;
  const bitrate = Math.max(30_000, Math.min(total - audio, v.bitrate > 0 ? v.bitrate : Infinity, 60e6));
  const short = Math.min(v.width, v.height), long = Math.max(v.width, v.height);
  const fps = v.fps > 35 && bitrate < v.width * v.height * v.fps * CLEAN * 0.6 ? v.fps / 2 : v.fps;
  const bits = (s: number) => bitrate / (s * s * (long / short) * Math.min(fps, 60));
  const side = [short, ...HEIGHTS.filter((h) => h < short)].find((s) => bits(s) >= CLEAN * 0.55) ?? Math.min(short, 240);
  const scale = side / short;
  const even = (n: number) => Math.max(2, Math.round((n * scale) / 2) * 2);
  // Both matter: how clean each pixel is, and how much of the picture size is left.
  const look = Math.min(1, (bits(side) / CLEAN) ** 0.6) * Math.min(1, side / Math.min(short, 1080)) ** 0.5;
  return { bitrate: Math.round(bitrate), audio, width: even(v.width), height: even(v.height), fps: Math.round(fps), look: Math.max(0.05, Math.min(1, look)) };
}

export async function shrink(src: Source, facts: Facts, limit: number, mute: boolean, ctx: Ctx): Promise<Output & { plan: Plan }> {
  const p = plan(facts, limit, mute);
  let bitrate = p.bitrate;
  let best: Blob | null = null;
  const slower = p.fps < facts.video!.fps - 1;
  // Encoders miss their mark a little. If the file comes out too large, it is made again with what was learned.
  for (let round = 0; round < 4; round++) {
    const stage = round ? 'Making it fit' : 'Compressing';
    const blob = await orFfmpeg(
      async () => {
        const copyAudio = !!facts.audio && facts.audio.codec === 'aac' && facts.audio.bitrate <= p.audio * 1.15;
        return run({
          video: { width: p.width, height: p.height, fit: 'fill', codec: 'avc', quality: new mb.Quality({ bitrate, bitrateMode: 'variable' }), forceTranscode: true, ...(slower ? { frameRate: p.fps } : {}) },
          audio: mute ? { discard: true } : copyAudio ? {} : { codec: 'aac', quality: new mb.Quality({ bitrate: p.audio }), forceTranscode: true, ...(p.audio < 60_000 ? { numberOfChannels: 1 } : {}) },
        }, src, 'mp4', stage, ctx);
      },
      () => viaFfmpeg(src, 'mp4', {}, ctx, { before: [], length: 0, after: [
        '-map', '0:v:0', ...(mute ? ['-an'] : ['-map', '0:a:0?', '-c:a', 'aac', '-b:a', String(p.audio || 64_000)]),
        '-c:v', 'libx264', '-preset', 'veryfast', '-b:v', String(bitrate), '-maxrate', String(Math.round(bitrate * 1.4)), '-bufsize', String(bitrate * 2),
        '-pix_fmt', 'yuv420p', '-vf', `${WHOLE},scale=${p.width}:${p.height}`, ...(slower ? ['-r', String(p.fps)] : []), '-movflags', '+faststart'] }),
      ctx,
    );
    if (!best || blob.size < best.size) best = blob;
    if (blob.size <= limit) { best = blob; break; }
    bitrate = Math.max(20_000, Math.round(bitrate * (limit / blob.size) * 0.93));
  }
  const notes = best!.size > limit ? ['The video could not be made quite that small. Trim it, or allow a larger file'] : [];
  return { files: [{ name: `${src.base}-small.mp4`, blob: best! }], notes, plan: p };
}
