import type { PDFDocumentProxy } from 'pdfjs-dist';

/** Drawing pages for the screen. Only a few at a time, and only those in view, so long documents open at once. */
const waiting: { go: () => Promise<void>; dead: () => boolean }[] = [];
let running = 0;

function pump() {
  while (running < 3 && waiting.length) {
    // The newest request is what the visitor is looking at now.
    const job = waiting.pop()!;
    if (job.dead()) continue;
    running++;
    void job.go().catch(() => {}).finally(() => { running--; pump(); });
  }
}

/** Draws one page, fitted into a box of the given size, as soon as the canvas comes into view. */
export const drawPage = (pdf: PDFDocumentProxy, page: number, box: number, drawn?: (w: number, h: number) => void) => (canvas: HTMLCanvasElement) => {
  let gone = false;
  let stop = () => {};
  const seen = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    seen.disconnect();
    waiting.push({
      dead: () => gone,
      go: async () => {
        const p = await pdf.getPage(page + 1);
        const base = p.getViewport({ scale: 1 });
        const scale = box / Math.max(base.width, base.height);
        const dense = Math.min(2, devicePixelRatio || 1);
        const viewport = p.getViewport({ scale: scale * dense });
        if (gone) return;
        // Drawn out of sight first: a new size must not wipe a page that is still being drawn, and nothing flickers.
        const sheet = document.createElement('canvas');
        sheet.width = Math.max(1, Math.round(viewport.width));
        sheet.height = Math.max(1, Math.round(viewport.height));
        const task = p.render({ canvas: sheet, viewport, background: '#fff' });
        stop = () => task.cancel();
        await task.promise;
        if (gone) return;
        canvas.width = sheet.width;
        canvas.height = sheet.height;
        canvas.style.width = `${Math.round(base.width * scale)}px`;
        canvas.style.height = `${Math.round(base.height * scale)}px`;
        canvas.getContext('2d')!.drawImage(sheet, 0, 0);
        canvas.dataset.drawn = '';
        drawn?.(base.width, base.height);
        p.cleanup();
      },
    });
    pump();
  }, { rootMargin: '300px' });
  seen.observe(canvas);
  return () => { gone = true; seen.disconnect(); stop(); };
};

/** "1-3, 8" to positions, counted from zero. Null when it makes no sense. */
export function readRanges(text: string, count: number): number[] | null {
  const out: number[] = [];
  for (const part of text.split(/[,;\s]+/).filter(Boolean)) {
    const m = /^(\d+)?(?:([-–])(\d+)?)?$/.exec(part);
    if (!m || (!m[1] && !m[3])) return null;
    const a = m[1] ? Number(m[1]) : 1;
    const b = m[2] ? (m[3] ? Number(m[3]) : count) : a;
    if (a < 1 || b < 1 || a > count || b > count) return null;
    for (let i = a; a <= b ? i <= b : i >= b; i += a <= b ? 1 : -1) out.push(i - 1);
  }
  return [...new Set(out)];
}
export function writeRanges(list: number[]): string {
  const out: string[] = [];
  for (let i = 0; i < list.length; i++) {
    let j = i;
    while (list[j + 1] === list[j] + 1) j++;
    out.push(j > i ? `${list[i] + 1}-${list[j] + 1}` : `${list[i] + 1}`);
    i = j;
  }
  return out.join(', ');
}
