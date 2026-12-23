import { tick } from 'svelte';

/**
 * Dragging things into order, with mouse, finger or arrow keys.
 * Goes on the box around them; each thing inside needs data-sort with its position.
 */
export interface Sorting {
  move(from: number, to: number): void;
  /** Which one is being dragged, so its place can be shown as empty. */
  drag(index: number | null): void;
}

export const sortable = (on: Sorting) => (box: HTMLElement) => {
  const things = () => [...box.querySelectorAll<HTMLElement>('[data-sort]')];
  const at = (el: HTMLElement) => Number(el.dataset.sort);
  let stop: (() => void) | null = null;
  let swallow = false;

  function down(e: PointerEvent) {
    const el = (e.target as Element).closest<HTMLElement>('[data-sort]');
    if (!el || e.button || stop || (e.target as Element).closest('button:not([data-drag]), input, a, select')) return;
    const start = { x: e.clientX, y: e.clientY };
    let ghost: HTMLElement | null = null;
    let last = { x: e.clientX, y: e.clientY };
    let rest = 0, frame = 0;
    const touch = e.pointerType !== 'mouse';
    // On touch screens a short press starts it, because a plain swipe should still scroll the page.
    const timer = touch ? setTimeout(lift, 220) : undefined;

    function lift() {
      const r = el!.getBoundingClientRect();
      ghost = el!.cloneNode(true) as HTMLElement;
      const from = el!.querySelectorAll('canvas');
      ghost.querySelectorAll('canvas').forEach((c, i) => c.getContext('2d')!.drawImage(from[i], 0, 0));
      Object.assign(ghost.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: '0', zIndex: '60', pointerEvents: 'none', filter: 'drop-shadow(0 14px 18px rgb(0 0 0 / 0.3))', transition: 'scale 0.15s, rotate 0.15s' });
      ghost.removeAttribute('data-sort');
      ghost.setAttribute('aria-hidden', 'true');
      box.append(ghost);
      requestAnimationFrame(() => { if (ghost) { ghost.style.scale = '1.05'; ghost.style.rotate = '1.5deg'; } });
      navigator.vibrate?.(8);
      on.drag(at(el!));
      document.documentElement.style.cursor = 'grabbing';
      frame = requestAnimationFrame(scroll);
    }
    function follow() {
      if (!ghost) return;
      ghost.style.translate = `${last.x - start.x}px ${last.y - start.y}px`;
      // Things slide to their new place, so give them a moment before looking again.
      if (performance.now() < rest) return;
      const over = things().find((t) => {
        const r = t.getBoundingClientRect();
        return t !== el && last.x > r.left && last.x < r.right && last.y > r.top && last.y < r.bottom;
      });
      if (!over) return;
      const to = at(over);
      on.move(at(el!), to);
      on.drag(to);
      rest = performance.now() + 190;
    }
    function scroll() {
      const edge = 90;
      const by = last.y < edge ? last.y - edge : last.y > innerHeight - edge ? last.y - innerHeight + edge : 0;
      if (by) { scrollBy(0, by / 6); follow(); }
      frame = requestAnimationFrame(scroll);
    }
    function moved(ev: PointerEvent) {
      if (ev.pointerId !== e.pointerId) return;
      last = { x: ev.clientX, y: ev.clientY };
      const far = Math.hypot(last.x - start.x, last.y - start.y) > 7;
      if (!ghost && far) { if (touch) return end(); lift(); }
      follow();
    }
    const still = (ev: TouchEvent) => { if (ghost) ev.preventDefault(); };
    function end() {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      removeEventListener('pointermove', moved);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      box.removeEventListener('touchmove', still);
      document.documentElement.style.cursor = '';
      stop = null;
      const g = ghost;
      if (!g) return;
      ghost = null;
      swallow = true;
      setTimeout(() => (swallow = false), 50);
      const home = el!.getBoundingClientRect(), now = g.getBoundingClientRect();
      const land = g.animate([{ transform: 'none' }, { transform: `translate(${home.left - now.left}px, ${home.top - now.top}px)` }], { duration: 140, easing: 'ease-out' });
      land.onfinish = land.oncancel = () => { g.remove(); on.drag(null); };
    }
    addEventListener('pointermove', moved);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
    box.addEventListener('touchmove', still, { passive: false });
    stop = end;
  }

  async function key(e: KeyboardEvent) {
    const el = e.target as HTMLElement;
    if (!el.matches?.('[data-sort]')) return;
    const by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const to = at(el) + by;
    if (to < 0 || to >= things().length) return;
    on.move(at(el), to);
    await tick();
    el.focus();
  }
  // Letting go after a drag also counts as a click, which nobody meant.
  const click = (e: MouseEvent) => { if (swallow) { e.stopPropagation(); e.preventDefault(); } };
  const menu = (e: Event) => { if (stop) e.preventDefault(); };

  box.addEventListener('pointerdown', down);
  box.addEventListener('keydown', key);
  box.addEventListener('click', click, true);
  box.addEventListener('contextmenu', menu);
  return () => {
    stop?.();
    box.removeEventListener('pointerdown', down);
    box.removeEventListener('keydown', key);
    box.removeEventListener('click', click, true);
    box.removeEventListener('contextmenu', menu);
  };
};
