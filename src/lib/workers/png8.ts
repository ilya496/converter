/** PNG files with up to 256 colors. For screenshots, logos and drawings they are a fraction of the size, and look the same. */
import { zlibSync } from 'fflate';
import { quantize } from 'gifenc';

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function chunk(type: string, data: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(12 + data.length);
  const v = new DataView(out.buffer);
  v.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  let c = 0xffffffff;
  for (let i = 4; i < 8 + data.length; i++) c = TABLE[(c ^ out[i]) & 255] ^ (c >>> 8);
  v.setUint32(8 + data.length, (c ^ 0xffffffff) >>> 0);
  return out;
}

export function encodePng8({ data, width, height }: ImageData, max: number): Blob {
  const px = new Uint32Array(data.buffer, data.byteOffset, width * height);
  // Few colors to begin with: keep them exactly.
  const exact = new Map<number, number>();
  for (let i = 0; i < px.length && exact.size <= max; i++) if (!exact.has(px[i])) exact.set(px[i], exact.size);
  let palette: number[][];
  const index = new Uint8Array(px.length);
  if (exact.size <= max) {
    palette = [...exact.keys()].map((c) => [c & 255, (c >>> 8) & 255, (c >>> 16) & 255, c >>> 24]);
    for (let i = 0; i < px.length; i++) index[i] = exact.get(px[i])!;
  } else {
    let clear = false;
    for (let i = 3; i < data.length; i += 4) if (data[i] < 255) { clear = true; break; }
    palette = quantize(data, max, { format: clear ? 'rgba4444' : 'rgb565' }).map((c: number[]) => [c[0], c[1], c[2], c[3] ?? 255]);
    spread(data, width, height, palette, index, clear);
  }

  const bits = palette.length <= 2 ? 1 : palette.length <= 4 ? 2 : palette.length <= 16 ? 4 : 8;
  const row = Math.ceil((width * bits) / 8) + 1;
  const raw = new Uint8Array(row * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) raw[y * row + 1 + ((x * bits) >> 3)] |= index[y * width + x] << (8 - bits - ((x * bits) & 7));

  const head = new Uint8Array(13);
  const v = new DataView(head.buffer);
  v.setUint32(0, width);
  v.setUint32(4, height);
  head.set([bits, 3, 0, 0, 0], 8);
  const seeThrough = palette.some((c) => c[3] < 255);
  return new Blob([
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('PLTE', Uint8Array.from(palette.flatMap((c) => c.slice(0, 3)))),
    ...(seeThrough ? [chunk('tRNS', Uint8Array.from(palette.map((c) => c[3])))] : []),
    chunk('IDAT', zlibSync(raw, { level: raw.length > 2e7 ? 6 : 9 })), chunk('IEND', new Uint8Array()),
  ], { type: 'image/png' });
}

/** Picks a palette color for every pixel and passes the difference on to its neighbors, so smooth areas do not turn into bands. */
function spread(d: Uint8ClampedArray, w: number, h: number, palette: number[][], out: Uint8Array, clear: boolean) {
  const known = new Int16Array(65536).fill(-1);
  const near = (r: number, g: number, b: number, a: number) => {
    const key = clear ? ((r >> 4) << 12) | ((g >> 4) << 8) | (b & 0xf0) | (a >> 4) : ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3);
    if (known[key] >= 0) return known[key];
    let best = 0, least = Infinity;
    for (let i = 0; i < palette.length; i++) {
      const c = palette[i];
      const dr = c[0] - r, dg = c[1] - g, db = c[2] - b, da = c[3] - a;
      const e = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11 + da * da;
      if (e < least) { least = e; best = i; }
    }
    return (known[key] = best);
  };
  let here = new Float32Array((w + 2) * 3), below = new Float32Array((w + 2) * 3);
  const strength = 0.8;
  const fix = (x: number) => (x < 0 ? 0 : x > 255 ? 255 : x);
  for (let y = 0; y < h; y++) {
    below.fill(0);
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, e = (x + 1) * 3;
      const r = fix(d[i] + here[e]), g = fix(d[i + 1] + here[e + 1]), b = fix(d[i + 2] + here[e + 2]);
      const n = near(r, g, b, d[i + 3]);
      out[y * w + x] = n;
      const c = palette[n];
      for (let k = 0; k < 3; k++) {
        const left = ((k === 0 ? r : k === 1 ? g : b) - c[k]) * strength;
        // Small differences are left alone: spreading them would only add noise to flat areas.
        if (left > -3 && left < 3) continue;
        here[e + 3 + k] += (left * 7) / 16;
        below[e - 3 + k] += (left * 3) / 16;
        below[e + k] += (left * 5) / 16;
        below[e + 3 + k] += left / 16;
      }
    }
    [here, below] = [below, here];
  }
}
