import type { Conversion as ConversionType, OutputFormat } from 'mediabunny';
import coreURL from '@ffmpeg/core?url';
import threadsURL from '@ffmpeg/core-mt?url';
import * as threadsWasm from '@ffmpeg/core-mt/wasm?packed';
import * as coreWasm from '@ffmpeg/core/wasm?packed';
import { FORMATS } from '../formats.ts';
import { aborted, ConvertError, isAbort, type Ctx, type Output, type Settings, type Source } from '../types.ts';

const NO_SOUND = () => new ConvertError('This video has no sound, so there is no audio to save.');

export async function convertMedia(src: Source, target: string, settings: Settings, ctx: Ctx): Promise<Output> {
  ctx.report('Opening file');
  const name = `${src.base}.${target}`;
  let blob: Blob | null = null;
  if (canTryNative(src.format, target)) {
    try {
      blob = await native(src, target, settings, ctx);
    } catch (e) {
      if (isAbort(e) || e instanceof ConvertError) throw e;
      console.warn('Browser codecs failed, switching to ffmpeg', e);
    }
  }
  if (ctx.signal.aborted) throw aborted();
  blob ??= await viaFfmpeg(src, target, settings, ctx);
  return { files: [{ name, blob }], notes: [] };
}

// ---------- the browser's own codecs: fast, often on the graphics card ----------

const NATIVE_IN = new Set(['mp4', 'mov', 'webm', 'mkv', 'mpg', '3gp', 'mp3', 'wav', 'm4a', 'ogg', 'opus', 'flac', 'aac']);
const NATIVE_OUT = new Set(['mp4', 'mov', 'webm', 'mkv', 'mp3', 'wav', 'm4a', 'ogg', 'opus', 'flac']);
const canTryNative = (from: string, to: string) => NATIVE_IN.has(from) && NATIVE_OUT.has(to);

async function native(src: Source, target: string, s: Settings, ctx: Ctx): Promise<Blob | null> {
  const mb = await import('mediabunny');
  const audioOnly = FORMATS[target].kind === 'audio';
  using input = new mb.Input({ source: new mb.BlobSource(src.file), formats: mb.ALL_FORMATS });
  if (!(await input.canRead())) return null;
  const [video, audio] = [await input.getPrimaryVideoTrack(), await input.getPrimaryAudioTrack()];
  if (audioOnly && !audio) {
    if (video) throw NO_SOUND();
    return null;
  }
  // Some older containers are mistaken for bare audio, which would silently lose the picture.
  if (FORMATS[src.format].kind === 'video' && !video) return null;
  // Browser encoders label RGB video wrongly, which shifts every colour.
  if (video && !audioOnly && (await video.getColorSpace()).matrix === 'rgb') return null;

  const format = ((): OutputFormat => {
    switch (target) {
      case 'mp4': return new mb.Mp4OutputFormat({ fastStart: 'in-memory' });
      case 'm4a': return new mb.Mp4OutputFormat({ fastStart: 'in-memory' });
      case 'mov': return new mb.MovOutputFormat({ fastStart: 'in-memory' });
      case 'webm': return new mb.WebMOutputFormat();
      case 'mkv': return new mb.MkvOutputFormat();
      case 'mp3': return new mb.Mp3OutputFormat();
      case 'wav': return new mb.WavOutputFormat();
      case 'flac': return new mb.FlacOutputFormat();
      default: return new mb.OggOutputFormat();
    }
  })();
  await fillIn(target);

  const lossy = audioOnly && !['wav', 'flac'].includes(target);
  const reencode = !audioOnly && s.vquality !== 'original';
  const limit = Number(s.height ?? 0);
  // Opus fits into MP4 too, but many players and older iPhones stay silent then.
  const speaks = audio && ['mp4', 'mov'].includes(target) && !['aac', 'mp3'].includes((await audio.getCodec()) ?? '');
  const conversion: ConversionType = await mb.Conversion.init({
    input,
    output: new mb.Output({ format, target: new mb.BufferTarget() }),
    tracks: 'primary',
    video: audioOnly ? { discard: true } : async (track) => {
      const h = await track.getDisplayHeight();
      const codec = await track.getCodec();
      // MP4 and MOV get H.264, which plays everywhere. A stream that already fits is copied without quality loss.
      const fits = target === 'mkv' || (target === 'webm' ? ['vp8', 'vp9', 'av1'] : ['avc']).includes(codec ?? '');
      const level = s.vquality === 'low' ? 'low' : s.vquality === 'medium' ? 'medium' : 'high';
      return {
        ...(limit && h > limit ? { height: limit } : {}),
        ...(!fits && target !== 'webm' ? { codec: 'avc' as const } : {}),
        ...(!fits || reencode ? { quality: new mb.Quality(level) } : {}),
      };
    },
    audio: s.mute ? { discard: true } : {
      ...(target === 'ogg' ? { codec: 'vorbis' as const } : target === 'opus' ? { codec: 'opus' as const } : target === 'm4a' || speaks ? { codec: 'aac' as const } : target === 'wav' ? { codec: 'pcm-s16' as const } : {}),
      ...(lossy ? { bitrate: Number(s.bitrate ?? 192) * 1000 } : {}),
    },
  });
  const lost = conversion.discardedTracks.some((t) => t.reason !== 'discarded_by_user' && t.reason !== 'max_track_count_of_type_reached');
  if (!conversion.isValid || lost) return null;

  const cancel = () => void conversion.cancel();
  ctx.signal.addEventListener('abort', cancel);
  try {
    conversion.onProgress = (p) => ctx.report('Converting', p);
    ctx.report('Converting', 0);
    await conversion.execute();
    if (ctx.signal.aborted) throw aborted();
    const buffer = (conversion.output.target as InstanceType<typeof mb.BufferTarget>).buffer;
    return buffer?.byteLength ? new Blob([buffer], { type: FORMATS[target].mime }) : null;
  } catch (e) {
    throw ctx.signal.aborted ? aborted() : e;
  } finally {
    ctx.signal.removeEventListener('abort', cancel);
  }
}

/** No browser makes MP3, and some do not make AAC. Small encoders take over there. */
export async function fillIn(target: string) {
  const { canEncodeAudio } = await import('mediabunny');
  if (target === 'mp3' && !(await canEncodeAudio('mp3'))) (await import('@mediabunny/mp3-encoder')).registerMp3Encoder();
  if (['mp4', 'mov', 'm4a', 'mkv', 'aac'].includes(target) && !(await canEncodeAudio('aac'))) (await import('@mediabunny/aac-encoder')).registerAacEncoder();
}

// ---------- ffmpeg compiled to WebAssembly: slower, but reads nearly everything ----------

type FF = import('@ffmpeg/ffmpeg').FFmpeg;
let engine: FF | null = null;
const wasmUrls = new Map<string, string>();
/** Set when the multi-threaded engine did not start on this device. */
let single = false;

const threaded = () => !single && globalThis.crossOriginIsolated === true && typeof SharedArrayBuffer !== 'undefined';
const chosen = () => (threaded() ? { js: threadsURL, wasm: threadsWasm } : { js: coreURL, wasm: coreWasm });

async function fetchWasm({ url, size }: typeof coreWasm, report: (done: number) => void, signal?: AbortSignal): Promise<string> {
  const known = wasmUrls.get(url);
  if (known) return known;
  const res = await fetch(url, { signal });
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
  let got = 0;
  let zipped = false;
  const counted = res.body.pipeThrough(new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
    transform(chunk, out) {
      got += chunk.length;
      report(Math.min(1, got / size));
      out.enqueue(chunk);
    },
  }));
  // The file is stored compressed, unless the server or the development setup has already unpacked it.
  const [peek, body] = counted.tee();
  const reader = peek.getReader();
  const first = await reader.read();
  zipped = first.value?.[0] === 0x1f && first.value[1] === 0x8b;
  void reader.cancel();
  const plain = zipped ? body.pipeThrough(new DecompressionStream('gzip')) : body;
  const blob = await new Response(plain, { headers: { 'Content-Type': 'application/wasm' } }).blob();
  const made = URL.createObjectURL(blob);
  wasmUrls.set(url, made);
  return made;
}

/** Starts the download as soon as a file is added that cannot be converted without it. */
export function prepare(format: string) {
  if (NATIVE_IN.has(format) || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  early ??= fetchWasm(chosen().wasm, (p) => (earlyProgress = p)).then(() => {}, () => {}).finally(() => (early = null));
}
let early: Promise<void> | null = null;
let earlyProgress = 0;

async function getEngine(ctx: Ctx): Promise<FF> {
  if (engine) return engine;
  const { js, wasm } = chosen();
  const stage = `Getting the video engine (one time, ${Math.round(wasm.size / 1e6)} MB)`;
  if (early) {
    const tick = setInterval(() => ctx.report(stage, earlyProgress), 200);
    ctx.report(stage, earlyProgress);
    const stop = new Promise<void>((r) => ctx.signal.addEventListener('abort', () => r(), { once: true }));
    await Promise.race([early, stop]).finally(() => clearInterval(tick));
    if (ctx.signal.aborted) throw aborted();
  }
  let wasmURL: string;
  try {
    if (!wasmUrls.has(wasm.url)) ctx.report(stage, 0);
    wasmURL = await fetchWasm(wasm, (p) => ctx.report(stage, p), ctx.signal);
  } catch (e) {
    if (isAbort(e)) throw e;
    throw new ConvertError('The video engine could not be downloaded.', 'Check your internet connection, then try again.');
  }
  const { FFmpeg } = await import('@ffmpeg/ffmpeg');
  ctx.report('Starting the video engine');
  const ff = new FFmpeg();
  try {
    await ff.load({
      coreURL: new URL(js, location.href).href, wasmURL,
      ...(js === threadsURL ? { threads: Math.max(2, Math.min(8, navigator.hardwareConcurrency || 4)) } : {}),
    });
  } catch (e) {
    ff.terminate();
    if (js !== threadsURL) throw e;
    console.warn('Multi-threaded engine did not start, using the single-threaded one', e);
    single = true;
    return getEngine(ctx);
  }
  return (engine = ff);
}

export function ffmpegArgs(target: string, s: Settings, from: string): string[] {
  const h = Number(s.height ?? 0);
  const even = h ? `scale=-2:'trunc(min(${h},ih)/2)*2'` : 'scale=trunc(iw/2)*2:trunc(ih/2)*2';
  const step = s.vquality === 'low' ? 2 : s.vquality === 'medium' ? 1 : 0;
  const maps = ['-map', '0:v:0', ...(s.mute || from === 'gif' ? ['-an'] : ['-map', '0:a:0?'])];
  const audio = ['-vn', '-map', '0:a:0'];
  const rate = ['-b:a', `${s.bitrate ?? 192}k`];
  switch (target) {
    case 'mp4': case 'mov': case 'mkv':
      return [...maps, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', ['20', '27', '32'][step], '-pix_fmt', 'yuv420p', '-vf', even, '-c:a', 'aac', '-b:a', '160k', ...(target === 'mkv' ? [] : ['-movflags', '+faststart'])];
    case 'webm':
      return [...maps, '-c:v', 'libvpx', '-deadline', 'realtime', '-cpu-used', '5', '-crf', ['8', '18', '30'][step], '-b:v', ['4M', '1500k', '700k'][step], '-pix_fmt', 'yuv420p', '-vf', even, '-c:a', 'libvorbis', '-q:a', '5'];
    case 'avi':
      return [...maps, '-c:v', 'mpeg4', '-vtag', 'xvid', '-q:v', ['3', '6', '10'][step], '-vf', even, '-c:a', 'libmp3lame', '-b:a', '192k'];
    case 'gif':
      return ['-an', '-filter_complex', `[0:v:0]fps=${s.fps},scale='min(${s.width},iw)':-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`, '-loop', '0'];
    case 'webp': return ['-an', '-c:v', 'libwebp_anim', '-q:v', '75', '-loop', '0'];
    case 'mp3': return [...audio, '-c:a', 'libmp3lame', ...rate];
    case 'm4a': return [...audio, '-c:a', 'aac', ...rate, '-movflags', '+faststart'];
    case 'ogg': return [...audio, '-c:a', 'libvorbis', ...rate];
    case 'opus': return [...audio, '-c:a', 'libopus', ...rate];
    case 'flac': return [...audio, '-c:a', 'flac', '-sample_fmt', 's16'];
    case 'wav': return [...audio, '-c:a', 'pcm_s16le'];
  }
  throw new Error(`No ffmpeg settings for ${target}`);
}

const seconds = (t: string) => t.split(':').reduce((n, x) => n * 60 + Number(x), 0);

/** Other arguments than the usual ones for a format: what comes before the input, what comes after, and the length of the result. */
export interface Custom { before: string[]; after: string[]; length: number; /** Length of the result, for the progress, when it is not cut off at `length`. */ total?: number }

export async function viaFfmpeg(src: Source, target: string, s: Settings, ctx: Ctx, custom?: Custom): Promise<Blob> {
  const ff = await getEngine(ctx);
  const stop = () => { ff.terminate(); engine = null; };
  ctx.signal.addEventListener('abort', stop);
  const log: string[] = [];
  let duration = 0;
  const clip = custom?.length ?? Number(s.length ?? 0);
  const onLog = ({ message }: { message: string }) => {
    log.push(message);
    if (log.length > 60) log.shift();
    const d = /Duration: (\d+:\d+:[\d.]+)/.exec(message);
    if (d) duration = seconds(d[1]);
  };
  /** time is how much of the result exists so far, in microseconds. */
  const onProgress = ({ time }: { time: number }) => {
    const total = custom?.total ?? (clip ? Math.min(clip, duration || clip) : duration);
    if (total && time > 0) ctx.report('Converting', Math.min(1, time / 1e6 / total));
  };
  ff.on('log', onLog);
  ff.on('progress', onProgress);
  // The file is mounted, not copied, so large videos do not fill up memory.
  const input = `in.${FORMATS[src.format].ext[0]}`;
  const output = `out.${target}`;
  let healthy = true;
  try {
    ctx.report('Converting');
    await ff.createDir('/in');
    await ff.mount('WORKERFS' as never, { blobs: [{ name: input, data: src.file }] }, '/in');
    const code = await ff.exec(['-hide_banner', '-y', ...(custom?.before ?? []), '-i', `/in/${input}`, ...(clip ? ['-t', String(clip)] : []), ...(custom?.after ?? ffmpegArgs(target, s, src.format)), output]);
    const text = log.join('\n');
    if (code !== 0) {
      console.warn(text);
      if (/matches no streams/.test(text)) throw NO_SOUND();
      throw new ConvertError(`This ${FORMATS[src.format].label} file could not be converted.`, 'It may be damaged or use an unusual encoding. If it does not play on your computer either, try getting a fresh copy.');
    }
    ctx.report('Saving', 1);
    const data = (await ff.readFile(output)) as Uint8Array<ArrayBuffer>;
    if (!data.length) throw new ConvertError('The converted file came out empty.', 'The original may be damaged.');
    return new Blob([data], { type: FORMATS[target].mime });
  } catch (e) {
    if (ctx.signal.aborted) throw aborted();
    if (e instanceof ConvertError) throw e;
    healthy = false;
    console.warn(e);
    throw new ConvertError('The browser ran out of room for this file.', 'Pick a lower resolution or a shorter length, or close other tabs, then try again.');
  } finally {
    ctx.signal.removeEventListener('abort', stop);
    ff.off('log', onLog);
    ff.off('progress', onProgress);
    if (!healthy) stop();
    else if (engine === ff) {
      await ff.deleteFile(output).catch(() => {});
      await ff.unmount('/in').catch(() => {});
      await ff.deleteDir('/in').catch(() => {});
    }
  }
}
