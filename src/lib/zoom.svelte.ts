/** Zooming and moving around inside a frame: pinch, Ctrl with the wheel, buttons, two fingers. */
export class Zoom {
  z = $state(1);
  /** Size of the frame. */
  W = $state(0);
  H = $state(0);
  #x = $state(0);
  #y = $state(0);
  #fitted: () => { w: number; h: number };
  /** Called when a second finger lands, so that a stroke in progress can be taken back. */
  pinching = () => {};

  /** fitted: how large the content is when all of it can be seen. */
  constructor(fitted: () => { w: number; h: number }, readonly most = 8) { this.#fitted = fitted; }

  get w() { return this.#fitted().w * this.z; }
  get h() { return this.#fitted().h * this.z; }
  #slack(content: number, frame: number) { return Math.max(0, (content - frame) / 2 + (this.z > 1 ? 40 : 0)); }
  get left() { const s = this.#slack(this.w, this.W); return (this.W - this.w) / 2 + Math.max(-s, Math.min(s, this.#x)); }
  get top() { const s = this.#slack(this.h, this.H); return (this.H - this.h) / 2 + Math.max(-s, Math.min(s, this.#y)); }

  pan(dx: number, dy: number) {
    this.#x = this.left - (this.W - this.w) / 2 + dx;
    this.#y = this.top - (this.H - this.h) / 2 + dy;
  }
  /** Zooms while the point at x and y, measured from the frame's corner, stays where it is. */
  to(z: number, x = this.W / 2, y = this.H / 2) {
    const next = Math.max(1, Math.min(this.most, z)), k = next / this.z;
    const l = this.left, t = this.top;
    this.z = next;
    this.#x = x - (x - l) * k - (this.W - this.w) / 2;
    this.#y = y - (y - t) * k - (this.H - this.h) / 2;
  }
  reset() { this.z = 1; this.#x = this.#y = 0; }

  attach = (el: HTMLElement) => {
    const size = new ResizeObserver(() => { this.W = el.clientWidth; this.H = el.clientHeight; });
    size.observe(el);
    const spot = (x: number, y: number) => { const r = el.getBoundingClientRect(); return [x - r.left, y - r.top] as const; };
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        this.to(this.z * Math.exp(-e.deltaY * (Math.abs(e.deltaY) < 50 ? 0.01 : 0.002)), ...spot(e.clientX, e.clientY));
      } else if (this.z > 1) { e.preventDefault(); this.pan(-e.deltaX, -e.deltaY); }
    };
    const fingers = new Map<number, { x: number; y: number }>();
    const middle = () => { const [a, b] = [...fingers.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, far: Math.hypot(a.x - b.x, a.y - b.y) }; };
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size === 2) { this.pinching(); e.stopPropagation(); }
    };
    const move = (e: PointerEvent) => {
      if (!fingers.has(e.pointerId)) return;
      if (fingers.size !== 2) return void fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const a = middle();
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const b = middle();
      this.pan(b.x - a.x, b.y - a.y);
      if (a.far > 0) this.to((this.z * b.far) / a.far, ...spot(b.x, b.y));
    };
    const up = (e: PointerEvent) => fingers.delete(e.pointerId);
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('pointerdown', down, true);
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    return () => {
      size.disconnect();
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('pointerdown', down, true);
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    };
  };
}

/** Follows the pointer from here until it is let go. */
export function follow(go: (e: PointerEvent) => void, done?: (e: PointerEvent) => void) {
  const end = (e: PointerEvent) => { stop(); done?.(e); };
  const stop = () => { removeEventListener('pointermove', go); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); };
  addEventListener('pointermove', go); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  return stop;
}
