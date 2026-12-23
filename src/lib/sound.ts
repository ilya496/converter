/** Sound math for the trim tools: speed without changing the pitch, volume and fades. */

/**
 * Plays sound faster or slower at the same pitch. It cuts the sound into overlapping pieces of 40 ms and
 * shifts each one a little, to where it continues the wave of the one before (WSOLA).
 */
export class Stretch {
  #in: Float32Array[];
  #tail: Float32Array[];
  #next: Float32Array[] | null = null;
  #at = 0;
  readonly #hop: number;
  readonly #reach: number;
  readonly #fade: Float32Array;

  constructor(readonly channels: number, rate: number, readonly speed: number) {
    this.#hop = Math.round(rate * 0.02);
    this.#reach = Math.round(rate * 0.012);
    this.#in = Array.from({ length: channels }, () => new Float32Array(0));
    this.#tail = Array.from({ length: channels }, () => new Float32Array(this.#hop));
    this.#fade = Float32Array.from({ length: this.#hop }, (_, i) => 0.5 - 0.5 * Math.cos((Math.PI * (i + 0.5)) / this.#hop));
  }

  /** Takes more sound and gives back what is ready. With `last`, silence is added so that nothing stays behind. */
  push(more: Float32Array[], last = false): Float32Array[] {
    const hop = this.#hop, reach = this.#reach, extra = last ? hop * 3 + reach * 2 : 0;
    this.#in = this.#in.map((old, c) => { const all = new Float32Array(old.length + more[c].length + extra); all.set(old); all.set(more[c], old.length); return all; });
    const have = this.#in[0].length, rooms = Math.max(0, Math.ceil((have - this.#at - reach - 2 * hop) / (hop * this.speed)) + 1);
    const out = Array.from({ length: this.channels }, () => new Float32Array(rooms * hop));
    let n = 0;
    while (this.#at + reach + 2 * hop <= have && n < rooms) {
      const from = Math.round(this.#at), best = this.#next ? this.#match(from) : from;
      for (let c = 0; c < this.channels; c++) {
        const src = this.#in[c], tail = this.#tail[c], o = out[c], k = n * hop;
        for (let i = 0; i < hop; i++) { const f = this.#next ? this.#fade[i] : 1; o[k + i] = tail[i] * (1 - f) + src[best + i] * f; tail[i] = src[best + hop + i]; }
      }
      this.#next = this.#tail;
      this.#at += hop * this.speed;
      n++;
    }
    const used = Math.max(0, Math.floor(this.#at) - reach);
    this.#in = this.#in.map((x) => x.slice(used));
    this.#at -= used;
    return out.map((x) => x.subarray(0, n * hop));
  }
  /** The place near `from` that looks most like the natural continuation of what was played last. */
  #match(from: number): number {
    const src = this.#in[0], want = this.#next![0], hop = this.#hop;
    let best = from, top = -Infinity;
    const score = (at: number, step: number) => { let dot = 0, power = 1e-9; for (let i = 0; i < hop; i += step) { dot += want[i] * src[at + i]; power += src[at + i] * src[at + i]; } return dot / Math.sqrt(power); };
    const lo = Math.max(0, from - this.#reach), hi = from + this.#reach;
    for (let at = lo; at <= hi; at += 4) { const s = score(at, 4); if (s > top) { top = s; best = at; } }
    for (let at = Math.max(lo, best - 3), end = Math.min(hi, best + 3); at <= end; at++) { const s = score(at, 2); if (s > top) { top = s; best = at; } }
    return best;
  }
}

/** Very loud sound is bent softly instead of being cut off. */
const soft = (x: number) => { const a = Math.abs(x); return a <= 0.85 ? x : Math.sign(x) * (0.85 + 0.15 * Math.tanh((a - 0.85) / 0.15)); };

export interface Loud { volume: number; fadeIn: number; fadeOut: number }
/** How loud it is at a moment of the finished sound, from 0 up. */
export function gainAt(t: number, length: number, l: Loud): number {
  const rise = l.fadeIn ? Math.min(1, Math.max(0, t / l.fadeIn)) : 1, fall = l.fadeOut ? Math.min(1, Math.max(0, (length - t) / l.fadeOut)) : 1;
  return l.volume * rise * rise * (3 - 2 * rise) * fall * fall * (3 - 2 * fall);
}
/** joins: where parts meet. A dip of a few thousandths of a second keeps them from clicking. */
export function shapeSound(data: Float32Array[], start: number, rate: number, length: number, l: Loud, joins: number[]) {
  const n = data[0].length, near = joins.filter((j) => j > start - 0.01 && j < start + n / rate + 0.01);
  for (let i = 0; i < n; i++) {
    const t = start + i / rate;
    let g = gainAt(t, length, l);
    for (const j of near) g *= Math.min(1, Math.abs(t - j) / 0.004);
    if (g !== 1) for (const d of data) d[i] = g > 1 ? soft(d[i] * g) : d[i] * g;
  }
}
