/**
 * Makes PDFs smaller by saving the pictures inside again: with no more pixels than their place on the page can show,
 * and as JPEG. Text, lines, links and forms are not touched.
 */
import { decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFRef, PDFStream, PDFString, PDFHexString, type PDFContext, type PDFObject, type PDFPage } from '@cantoo/pdf-lib';
import { zlibSync } from 'fflate';
import { load } from './pdftools.ts';
import type { Payload, PdfLevel, Report, WorkerResult } from './shared.ts';

const N = (s: string) => PDFName.of(s);
const LEVELS: Record<PdfLevel, { dpi: number; quality: number }> = {
  sharp: { dpi: 220, quality: 0.82 },
  balanced: { dpi: 150, quality: 0.7 },
  small: { dpi: 96, quality: 0.5 },
  tiny: { dpi: 64, quality: 0.35 },
};
type Matrix = [number, number, number, number, number, number];
const times = (a: Matrix, b: Matrix): Matrix => [
  a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5],
];

const bytesOf = (s: PDFStream): Uint8Array => (s instanceof PDFRawStream ? decodePDFRawStream(s).decode() : s.getContents());

/** Follows the drawing commands of a page to learn how large each picture is shown, in points. */
function measure(code: Uint8Array, resources: PDFDict | undefined, start: Matrix, sizes: Map<PDFStream, number>, depth = 0) {
  const things = resources?.lookup(N('XObject'));
  if (!(things instanceof PDFDict)) return;
  const text = new TextDecoder('latin1').decode(code);
  // Strings, comments and inline pictures are skipped, because they can contain anything.
  const token = /\((?:\\[\s\S]|[^\\()]|\((?:\\[\s\S]|[^\\()])*\))*\)|<<|>>|<[\da-fA-F\s]*>|%[^\r\n]*|\bBI\b[\s\S]*?\bEI\b|\/[^\s()<>[\]{}/%]*|[-+]?(?:\d+\.?\d*|\.\d+)|[A-Za-z'"*]+\d?|[[\]]/g;
  let at = start;
  const saved: Matrix[] = [];
  let numbers: number[] = [];
  let name = '';
  for (let m; (m = token.exec(text)); ) {
    const t = m[0], c = t.charCodeAt(0);
    if ((c >= 48 && c <= 57) || c === 45 || c === 43 || c === 46) { numbers.push(Number(t)); continue; }
    if (c === 47) { name = t.slice(1); continue; }
    if (t === 'q') saved.push(at);
    else if (t === 'Q') at = saved.pop() ?? at;
    else if (t === 'cm' && numbers.length >= 6) at = times(numbers.slice(-6) as Matrix, at);
    else if (t === 'Do') {
      const x = things.lookup(N(name));
      if (x instanceof PDFStream) {
        const kind = x.dict.lookup(N('Subtype'));
        if (kind === N('Image')) sizes.set(x, Math.max(sizes.get(x) ?? 0, Math.hypot(at[0], at[1]), Math.hypot(at[2], at[3])));
        else if (kind === N('Form') && depth < 5) {
          const own = x.dict.lookup(N('Matrix'));
          const inner = own instanceof PDFArray && own.size() === 6 ? (own.asArray().map((v) => (v instanceof PDFNumber ? v.asNumber() : 0)) as Matrix) : ([1, 0, 0, 1, 0, 0] as Matrix);
          const res = x.dict.lookup(N('Resources'));
          try { measure(bytesOf(x), res instanceof PDFDict ? res : resources, times(inner, at), sizes, depth + 1); } catch { /* unreadable parts are left alone */ }
        }
      }
    }
    numbers = [];
  }
}

function pageCode(page: PDFPage): Uint8Array {
  const c = page.node.Contents();
  if (!c) return new Uint8Array();
  const parts = c instanceof PDFArray ? c.asArray().map((_, i) => c.lookup(i)).filter((s): s is PDFStream => s instanceof PDFStream) : [c as PDFStream];
  const all = parts.map(bytesOf);
  const out = new Uint8Array(all.reduce((n, a) => n + a.length + 1, 0));
  let o = 0;
  for (const a of all) { out.set(a, o); o += a.length; out[o++] = 10; }
  return out;
}

const number = (d: PDFDict, key: string) => { const v = d.lookup(N(key)); return v instanceof PDFNumber ? v.asNumber() : 0; };
const filterOf = (d: PDFDict): string => {
  const f = d.lookup(N('Filter'));
  if (f instanceof PDFName) return f.decodeText();
  if (f instanceof PDFArray) return f.asArray().map((_, i) => (f.lookup(i) as PDFName).decodeText()).join('+');
  return '';
};

/** How many values each pixel has, and the list of colors if there is one. */
function colors(space: PDFObject | undefined): { n: number; palette?: Uint8Array } | null {
  if (space instanceof PDFName) return { DeviceRGB: { n: 3 }, CalRGB: { n: 3 }, DeviceGray: { n: 1 }, CalGray: { n: 1 } }[space.decodeText()] ?? null;
  if (!(space instanceof PDFArray)) return null;
  const kind = space.lookup(0);
  const name = kind instanceof PDFName ? kind.decodeText() : '';
  if (name === 'CalRGB') return { n: 3 };
  if (name === 'CalGray') return { n: 1 };
  if (name === 'ICCBased') {
    const s = space.lookup(1);
    const n = s instanceof PDFStream ? number(s.dict, 'N') : 0;
    return n === 1 || n === 3 ? { n } : null;
  }
  if (name === 'Indexed') {
    const base = colors(space.lookup(1));
    if (!base || base.palette) return null;
    const t = space.lookup(3);
    const raw = t instanceof PDFStream ? bytesOf(t) : t instanceof PDFString || t instanceof PDFHexString ? t.asBytes() : null;
    if (!raw) return null;
    if (base.n === 3) return { n: 1, palette: raw };
    return { n: 1, palette: Uint8Array.from([...raw].flatMap((v) => [v, v, v])) };
  }
  return null;
}

/** Undoes the step many programs apply before compressing, where each value is stored as a difference to its neighbors. */
function unpredict(data: Uint8Array, d: PDFDict, n: number, width: number, height: number): Uint8Array | null {
  let parms = d.lookup(N('DecodeParms'));
  if (parms instanceof PDFArray) parms = parms.lookup(parms.size() - 1);
  const kind = parms instanceof PDFDict ? number(parms, 'Predictor') || 1 : 1;
  const row = width * n;
  if (kind === 1) return data.length >= row * height ? data : null;
  if (kind === 2) {
    const out = data.slice();
    for (let y = 0; y < height; y++) for (let x = n; x < row; x++) out[y * row + x] += out[y * row + x - n];
    return out;
  }
  if (data.length < (row + 1) * height) return null;
  const out = new Uint8Array(row * height);
  for (let y = 0; y < height; y++) {
    const type = data[y * (row + 1)], from = y * (row + 1) + 1, to = y * row;
    for (let x = 0; x < row; x++) {
      const a = x >= n ? out[to + x - n] : 0, b = y ? out[to + x - row] : 0, c = x >= n && y ? out[to + x - row - n] : 0;
      let add = 0;
      if (type === 1) add = a;
      else if (type === 2) add = b;
      else if (type === 3) add = (a + b) >> 1;
      else if (type === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[to + x] = data[from + x] + add;
    }
  }
  return out;
}

/** Leaves out turning and color notes, which PDF readers ignore but browsers follow. Also says how many colors there are. */
function plainJpeg(b: Uint8Array): { bytes: Uint8Array<ArrayBuffer>; n: number } | null {
  const keep: Uint8Array[] = [b.subarray(0, 2)];
  let n = 0;
  for (let i = 2; i + 4 < b.length; ) {
    if (b[i] !== 0xff) return null;
    const mark = b[i + 1];
    if (mark === 0xff) { i++; continue; }
    if (mark === 0xda) { keep.push(b.subarray(i)); break; }
    const size = 2 + (b[i + 2] << 8) + b[i + 3];
    if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) n = b[i + 9];
    if (mark !== 0xe1 && mark !== 0xe2) keep.push(b.subarray(i, i + size));
    i += size;
  }
  const bytes = new Uint8Array(keep.reduce((s, k) => s + k.length, 0));
  let o = 0;
  for (const k of keep) { bytes.set(k, o); o += k.length; }
  return n ? { bytes, n } : null;
}

async function readPicture(s: PDFRawStream): Promise<{ image: ImageBitmap; keepSpace: boolean } | null> {
  const d = s.dict, width = number(d, 'Width'), height = number(d, 'Height'), filter = filterOf(d);
  if (filter === 'DCTDecode' || filter === 'FlateDecode+DCTDecode') {
    let raw: Uint8Array = s.contents;
    if (filter !== 'DCTDecode') raw = decodePDFRawStream(PDFRawStream.of(d.context.obj({ Filter: 'FlateDecode' }) as PDFDict, s.contents)).decode();
    const jpeg = plainJpeg(raw);
    if (!jpeg || jpeg.n === 4) return null;
    return { image: await createImageBitmap(new Blob([jpeg.bytes], { type: 'image/jpeg' }), { colorSpaceConversion: 'none' }), keepSpace: jpeg.n === 3 };
  }
  if (filter !== 'FlateDecode' && filter !== 'LZWDecode' && filter !== '') return null;
  const space = colors(d.lookup(N('ColorSpace')));
  if (!space || number(d, 'BitsPerComponent') !== 8) return null;
  const data = unpredict(bytesOf(s), d, space.n, width, height);
  if (!data) return null;
  const px = new Uint8ClampedArray(width * height * 4);
  for (let i = 0, o = 0; o < px.length; i += space.n, o += 4) {
    if (space.palette) { const c = data[i] * 3; px[o] = space.palette[c]; px[o + 1] = space.palette[c + 1]; px[o + 2] = space.palette[c + 2]; }
    else if (space.n === 3) { px[o] = data[i]; px[o + 1] = data[i + 1]; px[o + 2] = data[i + 2]; }
    else px[o] = px[o + 1] = px[o + 2] = data[i];
    px[o + 3] = 255;
  }
  return { image: await createImageBitmap(new ImageData(px, width, height), { colorSpaceConversion: 'none' }), keepSpace: space.n === 3 && !space.palette };
}

function resized(image: ImageBitmap, w: number, h: number): OffscreenCanvas {
  let from: ImageBitmap | OffscreenCanvas = image;
  for (;;) {
    const last = from.width <= w * 2 || from.height <= h * 2;
    const c = new OffscreenCanvas(last ? w : Math.ceil(from.width / 2), last ? h : Math.ceil(from.height / 2));
    const x = c.getContext('2d')!;
    x.imageSmoothingQuality = 'high';
    x.drawImage(from, 0, 0, c.width, c.height);
    if (last) return c;
    from = c;
  }
}

/** Soft edges are stored as a second, grey picture. It needs no more pixels than the picture itself. */
async function shrinkMask(context: PDFContext, d: PDFDict, w: number, h: number) {
  const mask = d.lookup(N('SMask'));
  if (!(mask instanceof PDFRawStream) || mask.dict.has(N('Matte')) || mask.dict.has(N('Decode')) || number(mask.dict, 'Width') <= w * 1.2) return;
  const got = await readPicture(mask);
  if (!got) return;
  const px = resized(got.image, w, h).getContext('2d')!.getImageData(0, 0, w, h).data;
  const grey = new Uint8Array(w * h);
  for (let i = 0; i < grey.length; i++) grey[i] = px[i * 4];
  const packed = zlibSync(grey, { level: 8 });
  if (packed.length >= mask.contents.length) return;
  d.set(N('SMask'), context.register(PDFRawStream.of(context.obj({ Type: 'XObject', Subtype: 'Image', Width: w, Height: h, ColorSpace: 'DeviceGray', BitsPerComponent: 8, Filter: 'FlateDecode', Length: packed.length }) as PDFDict, packed)));
}

/** Programs leave old versions and unused parts behind. Only what the document can reach is kept. */
function sweep(doc: PDFDocument) {
  const { context } = doc;
  const seen = new Set<PDFRef>();
  const todo: (PDFObject | undefined)[] = [context.trailerInfo.Root, context.trailerInfo.Info, context.trailerInfo.ID];
  while (todo.length) {
    const o = todo.pop();
    if (o instanceof PDFRef) { if (!seen.has(o)) { seen.add(o); todo.push(context.lookup(o)); } }
    else if (o instanceof PDFDict) todo.push(...o.values());
    else if (o instanceof PDFArray) todo.push(...o.asArray());
    else if (o instanceof PDFStream) todo.push(...o.dict.values());
  }
  for (const [ref] of context.enumerateIndirectObjects()) if (!seen.has(ref)) context.delete(ref);
}

export async function compressPdf(p: Extract<Payload, { op: 'compressPdf' }>, report: Report): Promise<WorkerResult> {
  report('Reading the PDF');
  const { dpi, quality } = LEVELS[p.level];
  const doc = await load(p);
  const { context } = doc;
  const sizes = new Map<PDFStream, number>();
  /** Bytes of the pictures that show up first on each page. The preview opens where the difference is. */
  const weights: number[] = [];
  for (const page of doc.getPages()) {
    page.node.delete(N('PieceInfo'));
    page.node.delete(N('Thumb'));
    const unit = number(page.node, 'UserUnit') || 1;
    const known = new Set(sizes.keys());
    try { measure(pageCode(page), page.node.Resources(), [unit, 0, 0, unit, 0, 0], sizes); } catch (e) { console.warn('Page left as it is', e); }
    weights.push([...sizes.keys()].reduce((n, s) => n + (known.has(s) ? 0 : s.getContentsSize()), 0));
  }
  doc.catalog.delete(N('PieceInfo'));

  const list = context.enumerateIndirectObjects().filter((x): x is [PDFRef, PDFRawStream] => x[1] instanceof PDFRawStream);
  let done = 0, changed = 0;
  const work = async (): Promise<void> => {
    for (let next; (next = list.pop()); ) {
      const [ref, s] = next;
      report('Compressing', done++ / (done + list.length + 1));
      const d = s.dict;
      if (d.lookup(N('Subtype')) !== N('Image')) {
        if (!d.has(N('Filter')) && s.contents.length > 300) {
          const packed = zlibSync(s.contents, { level: 8 });
          d.set(N('Filter'), N('FlateDecode'));
          d.set(N('Length'), PDFNumber.of(packed.length));
          context.assign(ref, PDFRawStream.of(d, packed));
        }
        continue;
      }
      const width = number(d, 'Width'), height = number(d, 'Height'), shown = sizes.get(s);
      const special = String(d.lookup(N('ImageMask'))) === 'true' || d.lookup(N('Mask')) instanceof PDFArray || d.has(N('Decode')) || d.has(N('SMaskInData'));
      if (!shown || special || s.contents.length < 6000 || width < 32 || height < 32) continue;
      try {
        const got = await readPicture(s);
        if (!got) continue;
        const scale = Math.min(1, ((shown / 72) * dpi) / Math.max(width, height));
        const w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
        const canvas = resized(got.image, w, h);
        got.image.close();
        const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/jpeg', quality })).arrayBuffer());
        if (bytes.length > s.contents.length * 0.92) continue;
        const space = d.get(N('ColorSpace'));
        const fresh = d.clone(context);
        for (const k of ['DecodeParms', 'Metadata', 'Intent']) fresh.delete(N(k));
        fresh.set(N('Width'), PDFNumber.of(w));
        fresh.set(N('Height'), PDFNumber.of(h));
        fresh.set(N('BitsPerComponent'), PDFNumber.of(8));
        fresh.set(N('ColorSpace'), got.keepSpace && space ? space : N('DeviceRGB'));
        fresh.set(N('Filter'), N('DCTDecode'));
        fresh.set(N('Length'), PDFNumber.of(bytes.length));
        await shrinkMask(context, fresh, w, h);
        context.assign(ref, PDFRawStream.of(fresh, bytes));
        changed++;
      } catch (e) { console.warn('Picture left as it is', e); }
    }
  };
  const total = list.length;
  await Promise.all(Array.from({ length: Math.min(4, total) }, work));
  report('Saving');
  sweep(doc);
  const blob = new Blob([(await doc.save({ useObjectStreams: true })) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
  return { files: [{ blob }], notes: [], info: { pictures: sizes.size, changed, page: Math.max(0, weights.findIndex((w) => w > 0 && w >= Math.max(...weights) * 0.3)) + 1 } };
}
