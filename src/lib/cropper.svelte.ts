import { pull, settle, type Frame, type Size } from './crop.ts';
import { follow } from './zoom.svelte.ts';

interface Grip { do: 'pull' | 'move' | 'new' | 'pan'; hx: number; hy: number }
/** What the frame lies on, always up to date. */
export interface Ground {
  frame: Frame; pic: Size; angle: number; ratio: number | null;
  /** Screen pixels for each pixel of the picture, and where its middle is inside the stage. */
  unit: number; mid: { x: number; y: number };
}
interface Acts {
  put(f: Frame): void;
  /** Called after a change by hand, with the frame from before. */
  done?(before: Frame): void;
  /** Dragging next to the picture. */
  pan?(dx: number, dy: number): void;
  /** Pressed and let go without moving. */
  tap?(): void;
}

/** Choosing a part of a picture or video by hand: pull a side or corner, move the frame, or draw a new one. */
export class Cropper {
  busy = $state(false);
  touched = $state(false);
  cursor = $state('crosshair');
  #ground: () => Ground;
  #acts: Acts;
  constructor(ground: () => Ground, acts: Acts) { this.#ground = ground; this.#acts = acts; }

  /** The frame on the screen. */
  get box() { const { frame: f, unit: u, mid } = this.#ground(); return { l: mid.x + (f.x - f.w / 2) * u, t: mid.y + (f.y - f.h / 2) * u, w: f.w * u, h: f.h * u }; }

  #grip(x: number, y: number, touch: boolean): Grip {
    const { frame, pic, angle, unit, mid } = this.#ground(), { l, t: top, w, h } = this.box, t = touch ? 28 : 13, r = l + w, b = top + h;
    /** Handles reach further out than in, so that the inside of a small frame can still be moved. */
    const near = (v: number, side: number, inward: number, room: number, far = t) => { const d = (v - side) * inward; return d > -t && d < Math.min(far, room / 3); };
    if (x > l - t && x < r + t && y > top - t && y < b + t) {
      let hx = near(x, l, 1, w) ? -1 : near(x, r, -1, w) ? 1 : 0, hy = near(y, top, 1, h) ? -1 : near(y, b, -1, h) ? 1 : 0;
      // Close to a corner means the corner.
      if (hx && !hy) hy = near(y, top, 1, h, t * 2) ? -1 : near(y, b, -1, h, t * 2) ? 1 : 0;
      else if (hy && !hx) hx = near(x, l, 1, w, t * 2) ? -1 : near(x, r, -1, w, t * 2) ? 1 : 0;
      if (hx || hy) return { do: 'pull', hx, hy };
      return { do: !angle && frame.w > pic.w * 0.999 && frame.h > pic.h * 0.999 ? 'new' : 'move', hx: 0, hy: 0 };
    }
    return { do: Math.abs(x - mid.x) < (pic.w * unit) / 2 && Math.abs(y - mid.y) < (pic.h * unit) / 2 ? 'new' : 'pan', hx: 0, hy: 0 };
  }
  hover(e: PointerEvent, stage: HTMLElement) {
    if (this.busy || e.pointerType === 'touch') return;
    const r = stage.getBoundingClientRect(), g = this.#grip(e.clientX - r.left, e.clientY - r.top, false);
    this.cursor = g.do === 'move' ? 'move' : g.do === 'new' ? 'crosshair' : g.do === 'pan' ? 'default' : !g.hx ? 'ns-resize' : !g.hy ? 'ew-resize' : g.hx === g.hy ? 'nwse-resize' : 'nesw-resize';
  }
  /** Returns a function that takes everything back, for when it turns out to be a pinch. */
  press(e: PointerEvent, stage: HTMLElement): () => void {
    const r = stage.getBoundingClientRect(), { frame, pic, angle, ratio, unit: u, mid } = this.#ground(), { x: ox, y: oy } = mid, start = { ...frame };
    const spot = (ev: PointerEvent) => ({ x: (ev.clientX - r.left - ox) / u, y: (ev.clientY - r.top - oy) / u });
    const from = spot(e), g = this.#grip(e.clientX - r.left, e.clientY - r.top, e.pointerType !== 'mouse');
    let last = { x: e.clientX, y: e.clientY }, moved = false;
    const put = this.#acts.put;
    const go = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - last.x, ev.clientY - last.y) < (g.do === 'new' ? 6 : 2)) return;
      moved = true;
      if (g.do === 'pan') { this.#acts.pan?.(ev.clientX - last.x, ev.clientY - last.y); last = { x: ev.clientX, y: ev.clientY }; return; }
      this.busy = this.touched = true;
      const p = spot(ev);
      if (g.do === 'move') put(settle({ ...start, x: start.x + p.x - from.x, y: start.y + p.y - from.y }, pic, angle));
      else if (g.do === 'pull') {
        // The side stays under the pointer the way it was grabbed. Shift keeps the shape.
        const dx = start.x + (g.hx * start.w) / 2 - from.x, dy = start.y + (g.hy * start.h) / 2 - from.y;
        put(pull(start, pic, angle, g.hx, g.hy, p.x + dx, p.y + dy, ratio ?? (ev.shiftKey ? start.w / start.h : null), Math.max(1, Math.min(18 / u, start.w, start.h))));
      } else {
        const s = settle({ ...from, w: 0.01, h: 0.01 }, pic, angle);
        put(pull(s, pic, angle, p.x < s.x ? -1 : 1, p.y < s.y ? -1 : 1, p.x, p.y, ratio ?? (ev.shiftKey ? 1 : null), Math.max(1, 4 / u)));
      }
    };
    const stop = follow(go, () => {
      this.busy = false;
      if (!moved) return this.#acts.tap?.();
      if (g.do === 'pan') return;
      // Whole pixels, unless the shape decides.
      if (!angle && !ratio) {
        const { frame: f } = this.#ground();
        const l = Math.round(f.x - f.w / 2 + pic.w / 2), t = Math.round(f.y - f.h / 2 + pic.h / 2), w = Math.max(1, Math.round(f.w)), h = Math.max(1, Math.round(f.h));
        put({ x: l + w / 2 - pic.w / 2, y: t + h / 2 - pic.h / 2, w, h });
      }
      this.#acts.done?.(start);
    });
    return () => { stop(); this.busy = false; if (moved && g.do !== 'pan') put(start); };
  }
  keys(e: KeyboardEvent) {
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key];
    if (!d) return;
    e.preventDefault();
    const n = e.shiftKey ? 10 : 1, { frame: f, pic, angle, ratio } = this.#ground();
    if (e.altKey || e.ctrlKey) this.#acts.put(pull(f, pic, angle, d[0] ? 1 : 0, d[1] ? 1 : 0, f.x + f.w / 2 + d[0] * n, f.y + f.h / 2 + d[1] * n, ratio, 1));
    else this.#acts.put(settle({ ...f, x: f.x + d[0] * n, y: f.y + d[1] * n }, pic, angle));
    this.touched = true;
  }
}
