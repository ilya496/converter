/** Unpacks the weights made by scripts/cutout-model.py: 52 bytes hold 64 numbers with 6 bits each, between a lowest and a highest one. */
const GROUP = 64, BYTES = 52;

export function halfToFloat(h: number): number {
  const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, m = h & 1023;
  return s * (e ? 2 ** (e - 15) * (1 + m / 1024) : 2 ** -14 * (m / 1024));
}
const bits = new Uint32Array(1), asFloat = new Float32Array(bits.buffer);
export function floatToHalf(v: number): number {
  asFloat[0] = v;
  const x = bits[0], s = (x >>> 16) & 0x8000, e = ((x >>> 23) & 255) - 112;
  if (e <= 0) return e < -10 ? s : s | ((((x & 0x7fffff) | 0x800000) >> (14 - e)) + 1 >> 1);
  if (e > 30) return s | 0x7bff;
  return s | ((e << 10) + ((((x & 0x7fffff) >> 12) + 1) >> 1));
}

/** half: 16-bit numbers for graphics cards. Otherwise 32-bit ones. */
export function unpackWeights(parts: Uint8Array[], half: boolean): Uint8Array {
  const groups = parts.reduce((n, p) => n + p.length / BYTES, 0);
  const out = half ? new Uint16Array(groups * GROUP) : new Float32Array(groups * GROUP);
  const level = half ? new Uint16Array(64) : new Float32Array(64);
  let o = 0;
  for (const d of parts) for (let i = 0; i < d.length; i += BYTES) {
    const lo = halfToFloat(d[i] | (d[i + 1] << 8)), step = (halfToFloat(d[i + 2] | (d[i + 3] << 8)) - lo) / 63;
    if (half) for (let k = 0; k < 64; k++) level[k] = floatToHalf(lo + step * k);
    else for (let k = 0; k < 64; k++) level[k] = lo + step * k;
    for (let b = i + 4; b < i + BYTES; b += 3) {
      const v = d[b] | (d[b + 1] << 8) | (d[b + 2] << 16);
      out[o] = level[v & 63]; out[o + 1] = level[(v >> 6) & 63]; out[o + 2] = level[(v >> 12) & 63]; out[o + 3] = level[v >> 18];
      o += 4;
    }
  }
  return new Uint8Array(out.buffer);
}

/** The same for scripts/upscale-model.py: 68 bytes hold 64 numbers with 8 bits each. */
export function unpackBytes(parts: Uint8Array[], half: boolean): Uint8Array {
  const groups = parts.reduce((n, p) => n + p.length / (GROUP + 4), 0);
  const out = half ? new Uint16Array(groups * GROUP) : new Float32Array(groups * GROUP);
  const make = half ? floatToHalf : (v: number) => v;
  let o = 0;
  for (const d of parts) for (let i = 0; i < d.length; i += GROUP + 4) {
    const lo = halfToFloat(d[i] | (d[i + 1] << 8)), step = (halfToFloat(d[i + 2] | (d[i + 3] << 8)) - lo) / 255;
    for (let k = i + 4; k < i + 4 + GROUP; k++) out[o++] = make(lo + step * d[k]);
  }
  return new Uint8Array(out.buffer);
}
