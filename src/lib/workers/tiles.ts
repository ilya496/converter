/** Cuts a picture into overlapping tiles for the upscaler, and puts the enlarged tiles together without seams. */

export interface Tile {
  /** What the network sees, in pixels of the original. */
  x: number; y: number; w: number; h: number;
  /** The part this tile is responsible for. */
  left: number; top: number; right: number; bottom: number;
  col: number; row: number;
}
/** `side`: the largest tile. `pad`: how far the network has to see beyond its part. `fade`: how far neighbours blend into each other. */
export interface Cutting { side: number; pad: number; fade: number }

/** As few pieces as possible, all of the same size, so that nothing is looked at more often than needed. */
function cuts(length: number, { side, pad }: Cutting): { from: number; to: number; at: number; size: number }[] {
  const n = Math.max(1, Math.ceil((length - 2 * pad) / (side - 2 * pad))), size = Math.min(length, Math.ceil((length + (n - 1) * 2 * pad) / n));
  const at = Array.from({ length: n }, (_, i) => (n > 1 ? Math.round((i * (length - size)) / (n - 1)) : 0));
  /** Neighbours meet in the middle of what both of them see. */
  const edge = (i: number) => (i < 0 ? 0 : i >= n - 1 ? length : (at[i + 1] + at[i] + size) >> 1);
  return at.map((a, i) => ({ from: edge(i - 1), to: edge(i), at: a, size }));
}

/** All tiles, from the middle of the picture outwards, because that is where people look first. */
export function tilesOf(w: number, h: number, c: Cutting): Tile[] {
  const across = cuts(w, c), down = cuts(h, c);
  const all = down.flatMap((v, row) => across.map((u, col) => ({ x: u.at, y: v.at, w: u.size, h: v.size, left: u.from, right: u.to, top: v.from, bottom: v.to, col, row })));
  const far = (t: Tile) => Math.hypot((t.left + t.right - w) / 2, (t.top + t.bottom - h) / 2);
  return all.sort((a, b) => far(a) - far(b));
}

export interface Part { x: number; y: number; image: ImageData }

/**
 * Takes the useful part out of an enlarged tile, at 4 or 2 times the size of the original.
 * Where a neighbour is there already, the edge fades out, so that drawing the part on top blends the two.
 * `there` answers whether the neighbour that many steps to the right and down is there.
 */
export function partOf(out: Float32Array, t: Tile, w: number, h: number, scale: 4 | 2, fade: number, there: (right: number, down: number) => boolean): Part {
  const l = Math.max(0, t.left - fade), r = Math.min(w, t.right + fade), u = Math.max(0, t.top - fade), d = Math.min(h, t.bottom + fade);
  const pw = (r - l) * scale, ph = (d - u) * scale, image = new ImageData(pw, ph), px = image.data;
  const wide = t.w * 4, plane = wide * t.h * 4, jump = 4 / scale, zone = 2 * fade * scale;
  for (let y = 0, o = 0; y < ph; y++) {
    let i = ((u - t.y) * 4 + y * jump) * wide + (l - t.x) * 4;
    if (scale === 4) for (let x = 0; x < pw; x++, i++, o += 4) { px[o] = out[i]; px[o + 1] = out[i + plane]; px[o + 2] = out[i + 2 * plane]; px[o + 3] = 255; }
    else for (let x = 0; x < pw; x++, i += 2, o += 4) {
      for (let c = 0, j = i; c < 3; c++, j += plane) px[o + c] = (out[j] + out[j + 1] + out[j + wide] + out[j + wide + 1]) / 4;
      px[o + 3] = 255;
    }
  }
  /** 0 at the outer edge of the zone, 1 where it ends. Nothing fades at the border of the picture. */
  const ramp = (i: number, n: number, first: boolean, last: boolean) => (!first && i < zone ? [-1, (i + 0.5) / zone] : !last && i >= n - zone ? [1, (n - i - 0.5) / zone] : [0, 1]);
  const columns = Array.from({ length: pw }, (_, x) => ramp(x, pw, t.left === 0, t.right === w));
  const seen = new Map<string, boolean>();
  const has = (a: number, b: number) => { const k = `${a},${b}`; if (!seen.has(k)) seen.set(k, there(a, b)); return seen.get(k)!; };
  for (let y = 0; y < ph; y++) {
    const [dy, wy] = ramp(y, ph, t.top === 0, t.bottom === h);
    for (let x = 0; x < pw; x++) {
      const [dx, wx] = columns[x];
      if (!dx && !dy) { x = Math.max(x, pw - (t.right === w ? 0 : zone) - 1); continue; }
      const beside = dx !== 0 && has(dx, 0), above = dy !== 0 && has(0, dy);
      const k = beside && above ? wx * wy : beside ? wx : above ? wy : dx && dy && has(dx, dy) ? Math.max(wx, wy) : 1;
      if (k < 1) px[(y * pw + x) * 4 + 3] = Math.round(k * 255);
    }
  }
  return { x: l * scale, y: u * scale, image };
}

/**
 * See-through pixels have no color of their own, but the network looks at them too. Colors from the edge of the subject
 * are spread outwards, or it would draw a dark line around it. Afterwards every pixel of `px` is solid.
 */
export function spread(px: Uint8ClampedArray, w: number, h: number) {
  const known = new Uint8Array(w * h);
  let sum = [0, 0, 0], n = 0;
  for (let i = 0, o = 0; i < known.length; i++, o += 4) if (px[o + 3] > 7) { known[i] = 1; sum[0] += px[o]; sum[1] += px[o + 1]; sum[2] += px[o + 2]; n++; }
  let edge: number[] = [];
  const around = (i: number, go: (j: number) => void) => {
    const x = i % w, y = (i / w) | 0;
    for (let b = Math.max(0, y - 1); b <= Math.min(h - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(w - 1, x + 1); a++) if (a !== x || b !== y) go(b * w + a);
  };
  for (let i = 0; i < known.length; i++) if (known[i] === 1) around(i, (j) => { if (!known[j]) { known[j] = 2; edge.push(j); } });
  // 32 rings are as far as the network looks.
  for (let ring = 0; ring < 32 && edge.length; ring++) {
    const next: number[] = [];
    for (const i of edge) {
      let r = 0, g = 0, b = 0, k = 0;
      around(i, (j) => { if (known[j] === 1) { r += px[j * 4]; g += px[j * 4 + 1]; b += px[j * 4 + 2]; k++; } else if (!known[j]) { known[j] = 2; next.push(j); } });
      px[i * 4] = r / k; px[i * 4 + 1] = g / k; px[i * 4 + 2] = b / k;
    }
    for (const i of edge) known[i] = 1;
    edge = next;
  }
  sum = sum.map((v) => (n ? v / n : 128));
  for (let i = 0, o = 0; i < known.length; i++, o += 4) { if (known[i] !== 1) { px[o] = sum[0]; px[o + 1] = sum[1]; px[o + 2] = sum[2]; } px[o + 3] = 255; }
}
