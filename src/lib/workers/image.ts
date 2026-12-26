import { FORMATS } from '../formats.ts';
import { ConvertError } from '../types.ts';
import type { Payload, Report, WorkerResult } from './shared.ts';
import { isDisplayP3, p3ToSrgb } from './wide.ts';

type Input = { file: File; bitmap?: ImageBitmap; format: string };
export type Canvas = OffscreenCanvas;

export const MAX_SIDE = 16384;

type Page = { image: ImageBitmap; /** Dots per inch, across and down. */ dpi?: [number, number] };

/** Opens a TIFF. Some programs store small previews next to the pages, which do not count. */
async function openTiff(file: File): Promise<(() => Promise<Page>)[]> {
  const UTIF = (await import('utif2')).default;
  const buf = await file.arrayBuffer();
  const all = UTIF.decode(buf).filter((p) => p.t256);
  /** Resolutions are stored as fractions. */
  const tag = (p: (typeof all)[0], id: number) => { const v = (p[`t${id}`] as (number | [number, number])[] | undefined)?.[0] ?? 0; return Array.isArray(v) ? v[0] / v[1] : v; };
  const real = all.filter((p) => !(tag(p, 254) & 1));
  return (real.length ? real : all).map((p) => async () => {
    UTIF.decodeImage(buf, p);
    const { width, height } = p;
    const data = new ImageData(new Uint8ClampedArray(UTIF.toRGBA8(p)), width, height);
    delete (p as Partial<typeof p>).data;
    const unit = tag(p, 296) === 3 ? 2.54 : 1, dpi: [number, number] = [tag(p, 282) * unit, tag(p, 283) * unit];
    const image = await createImageBitmap(data);
    const quarter = { 3: 2, 6: 1, 8: 3 }[tag(p, 274)];
    if (!quarter) return { image, dpi };
    // The page was scanned or photographed sideways, and the file says how to hold it.
    const side = quarter % 2 === 1, canvas = new OffscreenCanvas(side ? height : width, side ? width : height), c = canvas.getContext('2d')!;
    c.translate(canvas.width / 2, canvas.height / 2);
    c.rotate((quarter * Math.PI) / 2);
    c.drawImage(image, -width / 2, -height / 2);
    image.close();
    return { image: canvas.transferToImageBitmap(), dpi: side ? [dpi[1], dpi[0]] : dpi };
  });
}

const broken = (format: string) => new ConvertError(
  `This ${FORMATS[format].label} image could not be opened.`,
  'It may be damaged or only partly downloaded. Try exporting or downloading it again.',
);

export async function decode({ file, bitmap, format }: Input): Promise<{ image: ImageBitmap; notes: string[] }> {
  if (bitmap) return { image: bitmap, notes: [] };
  try {
    if (format === 'heic') {
      const { heicTo } = await import('heic-to/csp');
      const image: ImageBitmap = await heicTo({ blob: file, type: 'bitmap' });
      if (!isDisplayP3(new Uint8Array(await file.slice(0, 1_000_000).arrayBuffer()))) return { image, notes: [] };
      const raw = pixels(draw(image, 0, false));
      image.close();
      p3ToSrgb(raw.data);
      return { image: await createImageBitmap(raw), notes: [] };
    }
    if (format === 'tiff') {
      const pages = await openTiff(file);
      return {
        image: (await pages[0]()).image,
        notes: pages.length > 1 ? [`Only the first of ${pages.length} pages was converted`] : [],
      };
    }
    return { image: await createImageBitmap(file), notes: [] };
  } catch (e) {
    console.warn(e);
    throw broken(format);
  }
}

function draw(image: ImageBitmap, longest: number, white: boolean): Canvas {
  const scale = longest ? Math.min(1, longest / Math.max(image.width, image.height)) : 1;
  const w = Math.max(1, Math.round(image.width * scale));
  const h = Math.max(1, Math.round(image.height * scale));
  if (Math.max(w, h) > MAX_SIDE)
    throw new ConvertError(`This image is too large (${w} × ${h} px).`, 'Pick a smaller size under "Longest side" and convert again.');
  const canvas = new OffscreenCanvas(w, h);
  const c = canvas.getContext('2d')!;
  if (white) {
    c.fillStyle = '#fff';
    c.fillRect(0, 0, w, h);
  }
  c.imageSmoothingQuality = 'high';
  c.drawImage(image, 0, 0, w, h);
  return canvas;
}

/** Halving step by step keeps fine detail that one big jump would lose. */
export function scaled(image: ImageBitmap | Canvas, sx: number, sy: number, sw: number, sh: number, w: number, h: number): Canvas {
  let from: ImageBitmap | Canvas = image;
  while (sw > w * 2 && sh > h * 2) {
    const half = new OffscreenCanvas(Math.ceil(sw / 2), Math.ceil(sh / 2));
    const c = half.getContext('2d')!;
    c.imageSmoothingQuality = 'high';
    c.drawImage(from, sx, sy, sw, sh, 0, 0, half.width, half.height);
    [from, sx, sy, sw, sh] = [half, 0, 0, half.width, half.height];
  }
  const out = new OffscreenCanvas(w, h);
  const c = out.getContext('2d')!;
  c.imageSmoothingQuality = 'high';
  c.drawImage(from, sx, sy, sw, sh, 0, 0, w, h);
  return out;
}

export const pixels = (canvas: Canvas) => canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);

export function hasTransparency(canvas: Canvas): boolean {
  const { data } = pixels(canvas);
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return true;
  return false;
}

export async function convertImage(p: Extract<Payload, { op: 'image' }>, report: Report): Promise<WorkerResult> {
  report('Opening image');
  const { image, notes } = await decode(p);
  report('Saving as ' + FORMATS[p.target].label);
  const q = Number(p.settings.quality ?? 85);
  const longest = Number(p.settings.size ?? 0);

  if (p.target === 'ico') return { files: [{ blob: await encodeIco(image, String(p.settings.ico ?? 'all')) }], notes };

  let canvas = draw(image, longest, false);
  if (p.target === 'jpg' && !['jpg', 'heic', 'bmp'].includes(p.format) && hasTransparency(canvas)) {
    canvas = draw(image, longest, true);
    notes.push('Transparent areas were filled with white');
  }
  image.close();
  return { files: [{ blob: await encode(canvas, p.target, q) }], notes };
}

let avif: ReturnType<typeof import('@jsquash/avif/codec/enc/avif_enc.js').default> | undefined;

export async function encode(canvas: Canvas, target: string, q: number): Promise<Blob> {
  const mime = FORMATS[target].mime;
  switch (target) {
    case 'jpg':
    case 'png':
      return canvas.convertToBlob({ type: mime, quality: q / 100 });
    case 'webp': {
      // Safari silently returns a PNG when asked for WebP.
      const native = await canvas.convertToBlob({ type: mime, quality: q / 100 });
      if (native.type === mime) return native;
      const { default: enc } = await import('@jsquash/webp/encode');
      return new Blob([await enc(pixels(canvas), { quality: q })], { type: mime });
    }
    case 'avif': {
      const [{ default: create }, { defaultOptions }] = await Promise.all([import('@jsquash/avif/codec/enc/avif_enc.js'), import('@jsquash/avif/meta')]);
      // The package would pick its threaded encoder, which starts a worker per core for every picture and is no faster.
      avif ??= create({ noInitialRun: true });
      const { data, width, height } = pixels(canvas);
      const out = (await avif).encode(new Uint8Array(data.buffer), width, height, { ...defaultOptions, quality: q, speed: 8 });
      if (!out) throw new Error('AVIF encoding failed');
      return new Blob([out as Uint8Array<ArrayBuffer>], { type: mime });
    }
    case 'gif': return encodeGif(canvas);
    case 'bmp': return encodeBmp(canvas);
    case 'tiff': {
      const UTIF = (await import('utif2')).default;
      const { data, width, height } = pixels(canvas);
      return new Blob([UTIF.encodeImage(new Uint8Array(data.buffer), width, height)], { type: mime });
    }
  }
  throw new Error(`No encoder for ${target}`);
}

async function encodeGif(canvas: Canvas): Promise<Blob> {
  const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
  const { data, width, height } = pixels(canvas);
  let clear = false;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 128) { clear = true; break; }
  const format = clear ? 'rgba4444' : 'rgb565';
  const palette = quantize(data, 256, { format, oneBitAlpha: clear });
  const index = applyPalette(data, palette, format);
  const gif = GIFEncoder();
  gif.writeFrame(index, width, height, {
    palette, transparent: clear, transparentIndex: clear ? Math.max(0, palette.findIndex((c: number[]) => c[3] === 0)) : 0,
  });
  gif.finish();
  return new Blob([gif.bytes()], { type: 'image/gif' });
}

function encodeBmp(canvas: Canvas): Blob {
  const { width, height } = canvas;
  const { data } = pixels(canvas);
  const row = Math.ceil((width * 3) / 4) * 4;
  const buf = new ArrayBuffer(54 + row * height);
  const v = new DataView(buf);
  const out = new Uint8Array(buf);
  v.setUint16(0, 0x424d);
  v.setUint32(2, buf.byteLength, true);
  v.setUint32(10, 54, true);
  v.setUint32(14, 40, true);
  v.setInt32(18, width, true);
  v.setInt32(22, height, true);
  v.setUint16(26, 1, true);
  v.setUint16(28, 24, true);
  v.setUint32(34, row * height, true);
  v.setInt32(38, 2835, true);
  v.setInt32(42, 2835, true);
  for (let y = 0; y < height; y++) {
    let o = 54 + (height - 1 - y) * row;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const a = data[i + 3] / 255;
      const w = 255 * (1 - a);
      out[o++] = data[i + 2] * a + w;
      out[o++] = data[i + 1] * a + w;
      out[o++] = data[i] * a + w;
    }
  }
  return new Blob([buf], { type: 'image/bmp' });
}

async function encodeIco(image: ImageBitmap, choice: string): Promise<Blob> {
  const sizes = choice === 'all' ? [16, 32, 48, 256] : [Number(choice)];
  const pngs: Uint8Array[] = [];
  for (const size of sizes) {
    const canvas = new OffscreenCanvas(size, size);
    const c = canvas.getContext('2d')!;
    c.imageSmoothingQuality = 'high';
    const scale = size / Math.max(image.width, image.height);
    const w = image.width * scale, h = image.height * scale;
    c.drawImage(image, (size - w) / 2, (size - h) / 2, w, h);
    pngs.push(new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer()));
  }
  const head = new DataView(new ArrayBuffer(6 + 16 * sizes.length));
  head.setUint16(2, 1, true);
  head.setUint16(4, sizes.length, true);
  let offset = head.byteLength;
  sizes.forEach((size, i) => {
    const o = 6 + i * 16;
    head.setUint8(o, size % 256);
    head.setUint8(o + 1, size % 256);
    head.setUint16(o + 4, 1, true);
    head.setUint16(o + 6, 32, true);
    head.setUint32(o + 8, pngs[i].length, true);
    head.setUint32(o + 12, offset, true);
    offset += pngs[i].length;
  });
  return new Blob([head.buffer as ArrayBuffer, ...(pngs as Uint8Array<ArrayBuffer>[])], { type: 'image/x-icon' });
}

const PAPER: Record<string, [number, number]> = { A4: [595.28, 841.89], LETTER: [612, 792] };

/** True when a JPEG has no EXIF rotation, so its bytes can go into the PDF untouched. */
function uprightJpeg(b: Uint8Array): boolean {
  const s = new TextDecoder('latin1').decode(b.subarray(0, 65536));
  return !s.includes('Exif\0\0');
}

/** Black and white scans need one bit for each dot, which keeps the PDF about as small as the scan was. Null for other pictures. */
function twoColors(canvas: Canvas): Uint8Array | null {
  const { data, width, height } = pixels(canvas);
  const dots = new Uint32Array(data.buffer), row = Math.ceil(width / 8), out = new Uint8Array(row * height);
  for (let y = 0, i = 0; y < height; y++)
    for (let x = 0; x < width; x++, i++) {
      if (dots[i] === 0xffffffff) out[y * row + (x >> 3)] |= 128 >> (x & 7);
      else if (dots[i] !== 0xff000000) return null;
    }
  return out;
}

export async function imagesToPdf(p: Extract<Payload, { op: 'imagesToPdf' }>, report: Report): Promise<WorkerResult> {
  const { concatTransformationMatrix, drawObject, PDFDocument, popGraphicsState, pushGraphicsState } = await import('@cantoo/pdf-lib');
  const pdf = await PDFDocument.create();
  type Img = Awaited<ReturnType<typeof pdf.embedPng>>;
  type Bits = { width: number; height: number; stream: ReturnType<typeof pdf.context.flateStream> };
  const notes: string[] = [];
  const paper = PAPER[String(p.settings.paper)];
  /** Images are 96 px per inch on screen; PDF points are 72 per inch. */
  const add = (img: Img | Bits, w = img.width * 0.75, h = img.height * 0.75) => {
    let pw = w, ph = h;
    if (paper) {
      [pw, ph] = w > h ? [paper[1], paper[0]] : paper;
      const margin = 28;
      const s = Math.min((pw - margin * 2) / w, (ph - margin * 2) / h, 1);
      w *= s; h *= s;
    }
    const page = pdf.addPage([pw, ph]), x = (pw - w) / 2, y = (ph - h) / 2;
    if (!('stream' in img)) return page.drawImage(img, { x, y, width: w, height: h });
    const name = page.node.newXObject('Image', pdf.context.register(img.stream));
    page.pushOperators(pushGraphicsState(), concatTransformationMatrix(w, 0, 0, h, x, y), drawObject(name), popGraphicsState());
  };
  /** Every page of a scan, in the size of the paper that was scanned. */
  const addTiff = async (input: Input, at: number) => {
    const pages = await openTiff(input.file);
    if (!pages.length) throw broken('tiff');
    for (const [i, open] of pages.entries()) {
      if (pages.length > 1) report(`Adding page ${i + 1} of ${pages.length}`, (at + i / pages.length) / p.files.length);
      const { image, dpi = [0, 0] } = await open();
      const canvas = draw(image, 0, false);
      image.close();
      const { width, height } = canvas, bits = twoColors(canvas);
      let img: Img | Bits;
      if (bits) img = { width, height, stream: pdf.context.flateStream(bits, { Type: 'XObject', Subtype: 'Image', Width: width, Height: height, ColorSpace: 'DeviceGray', BitsPerComponent: 1 }) };
      else {
        const png = await canvas.convertToBlob({ type: 'image/png' });
        // Photos and noisy color scans would take many megabytes for each page.
        const photo = png.size > width * height && !hasTransparency(canvas);
        const bytes = await (photo ? await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 }) : png).arrayBuffer();
        img = photo ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes);
      }
      const known = dpi.every((d) => d >= 96 && d <= 4800);
      add(img, ...(known ? [(width / dpi[0]) * 72, (height / dpi[1]) * 72] : []));
    }
  };
  for (const [i, input] of p.files.entries()) {
    report(p.files.length > 1 ? `Adding image ${i + 1} of ${p.files.length}` : 'Creating PDF', p.files.length > 1 ? i / p.files.length : null);
    if (input.format === 'tiff') {
      try { await addTiff(input, i); } catch (e) {
        if (e instanceof ConvertError) throw e;
        console.warn(e);
        throw broken('tiff');
      }
      continue;
    }
    let img;
    const raw = input.format === 'jpg' ? new Uint8Array(await input.file.arrayBuffer()) : null;
    if (raw && uprightJpeg(raw)) img = await pdf.embedJpg(raw).catch(() => null);
    if (!img) {
      const { image, notes: n } = await decode(input);
      notes.push(...n);
      const canvas = draw(image, 0, false);
      image.close();
      const lossy = ['jpg', 'heic', 'webp', 'avif'].includes(input.format) && !hasTransparency(canvas);
      const blob = await canvas.convertToBlob(lossy ? { type: 'image/jpeg', quality: 0.92 } : { type: 'image/png' });
      const bytes = await blob.arrayBuffer();
      img = lossy ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes);
    }
    add(img);
  }
  report('Saving PDF');
  const bytes = (await pdf.save()) as Uint8Array<ArrayBuffer>;
  return { files: [{ blob: new Blob([bytes], { type: 'application/pdf' }) }], notes };
}
