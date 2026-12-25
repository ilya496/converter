/** A small document model that the PDF and Word writers share. */
export interface Run {
  text: string;
  bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean; code?: boolean; sup?: boolean; sub?: boolean;
  link?: string;
}
export type Block =
  | { type: 'heading'; level: number; runs: Run[] }
  | { type: 'para'; runs: Run[]; align?: 'center' | 'right'; quote?: number }
  | { type: 'item'; runs: Run[]; level: number; ordered: boolean; list: number; index: number }
  | { type: 'code'; text: string }
  | { type: 'table'; rows: { header: boolean; runs: Run[]; span: number }[][] }
  | { type: 'image'; data: string; width: number; height: number }
  | { type: 'rule' };

const SKIP = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT', 'HEAD', 'IFRAME', 'OBJECT', 'SVG', 'VIDEO', 'AUDIO', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA']);
const BLOCKS = new Set(['P', 'DIV', 'SECTION', 'ARTICLE', 'MAIN', 'HEADER', 'FOOTER', 'NAV', 'ASIDE', 'FIGURE', 'FIGCAPTION', 'BLOCKQUOTE', 'UL', 'OL', 'LI', 'DL', 'DT', 'DD', 'TABLE', 'PRE', 'HR', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BODY', 'ADDRESS', 'DETAILS', 'SUMMARY', 'FORM', 'CENTER']);

/** The small arrow behind a footnote that leads back up. On paper it is useless, and the PDF font does not have it. */
const isWayBack = (el: Element) => el.tagName === 'A' && /^#(foot|end)note-ref-/.test(el.getAttribute('href') ?? '');

type Style = Omit<Run, 'text'>;
interface Place { quote: number; item?: { level: number; ordered: boolean; list: number; index: number }; heading?: number; bold?: boolean; align?: 'center' | 'right' }

export async function toBlocks(doc: Document): Promise<{ blocks: Block[]; skippedImages: number }> {
  const blocks: Block[] = [];
  const pending: { at: Block; src: string }[] = [];
  let runs: Run[] = [];
  let lists = 0;
  let itemOpen: Place['item'];

  const flush = (place: Place) => {
    const out = tidy(runs);
    runs = [];
    if (!out.length) return;
    if (place.heading) blocks.push({ type: 'heading', level: place.heading, runs: out });
    else if (place.item) {
      // Later paragraphs inside the same list item are indented without a second bullet.
      const first = itemOpen !== place.item;
      itemOpen = place.item;
      blocks.push({ type: 'item', runs: out, ...place.item, index: first ? place.item.index : -1 });
    } else blocks.push({ type: 'para', runs: out, align: place.align, quote: place.quote || undefined });
  };

  const inlineStyle = (el: Element, s: Style): Style => {
    const t = el.tagName.toUpperCase();
    const css = el.getAttribute('style') ?? '';
    const n = { ...s };
    if (t === 'B' || t === 'STRONG' || /font-weight:\s*(bold|[6-9]00)/.test(css)) n.bold = true;
    if (t === 'I' || t === 'EM' || t === 'CITE' || /font-style:\s*italic/.test(css)) n.italic = true;
    if (t === 'U' || t === 'INS') n.underline = true;
    if (t === 'S' || t === 'DEL' || t === 'STRIKE') n.strike = true;
    if (t === 'CODE' || t === 'KBD' || t === 'SAMP') n.code = true;
    if (t === 'SUP') n.sup = true;
    if (t === 'SUB') n.sub = true;
    if (t === 'A') {
      const href = el.getAttribute('href') ?? '';
      if (/^(https?:|mailto:|tel:)/i.test(href)) n.link = href;
    }
    return n;
  };

  const collect = (node: Node, s: Style, into: Run[]) => {
    for (const c of node.childNodes) {
      if (c.nodeType === 3) into.push({ ...s, text: c.nodeValue ?? '' });
      else if (c.nodeType === 1) {
        const el = c as Element, t = el.tagName.toUpperCase();
        if (SKIP.has(t)) continue;
        if (t === 'BR') into.push({ ...s, text: '\n' });
        else {
          if (BLOCKS.has(t) && into.length) into.push({ text: '\n' });
          collect(el, inlineStyle(el, s), into);
        }
      }
    }
  };

  const walk = (node: Node, s: Style, place: Place) => {
    for (const c of node.childNodes) {
      if (c.nodeType === 3) { runs.push({ ...s, text: c.nodeValue ?? '' }); continue; }
      if (c.nodeType !== 1) continue;
      const el = c as Element, t = el.tagName.toUpperCase();
      if (SKIP.has(t) || el.hasAttribute('hidden') || isWayBack(el)) continue;

      if (t === 'BR') runs.push({ ...s, text: '\n' });
      else if (t === 'IMG') {
        flush(place);
        const at: Block = { type: 'image', data: '', width: 0, height: 0 };
        blocks.push(at);
        pending.push({ at, src: el.getAttribute('src') ?? '' });
      } else if (t === 'HR') { flush(place); blocks.push({ type: 'rule' }); }
      else if (t === 'PRE') { flush(place); blocks.push({ type: 'code', text: (el.textContent ?? '').replace(/\n$/, '') }); }
      else if (t === 'TABLE') {
        flush(place);
        const rows = [...(el as HTMLTableElement).rows].map((tr) =>
          [...tr.cells].map((td) => {
            const r: Run[] = [];
            collect(td, {}, r);
            return { header: td.tagName.toUpperCase() === 'TH', runs: tidy(r), span: Math.max(1, td.colSpan || 1) };
          }),
        ).filter((r) => r.length);
        if (rows.length) blocks.push({ type: 'table', rows });
      } else if (t === 'UL' || t === 'OL') {
        flush(place);
        const list = ++lists;
        let index = Number(el.getAttribute('start') ?? 1) || 1;
        const level = place.item ? place.item.level + 1 : 0;
        for (const li of el.children) {
          const item = { level, ordered: t === 'OL', list, index: index++ };
          const inner = { ...place, item };
          walk(li, s, inner);
          flush(inner);
        }
      } else if (/^H[1-6]$/.test(t)) {
        flush(place);
        const h = { ...place, heading: Number(t[1]), item: undefined };
        walk(el, s, h);
        flush(h);
      } else if (BLOCKS.has(t)) {
        flush(place);
        const css = el.getAttribute('style') ?? '';
        const align = /text-align:\s*(center|right)/.exec(css)?.[1] ?? el.getAttribute('align') ?? (t === 'CENTER' ? 'center' : place.align);
        const inner: Place = { ...place, quote: place.quote + (t === 'BLOCKQUOTE' ? 1 : 0), align: align === 'center' || align === 'right' ? align : undefined };
        const style = t === 'DT' || t === 'SUMMARY' ? { ...s, bold: true } : s;
        walk(el, style, inner);
        flush(inner);
      } else walk(el, inlineStyle(el, s), place);
    }
  };

  walk(doc.body ?? doc.documentElement, {}, { quote: 0 });
  flush({ quote: 0 });

  let skippedImages = 0;
  for (const { at, src } of pending) {
    const img = src.startsWith('data:image/') ? await rasterise(src).catch(() => null) : null;
    if (img && at.type === 'image') Object.assign(at, img);
    else {
      skippedImages++;
      blocks.splice(blocks.indexOf(at), 1);
    }
  }
  return { blocks, skippedImages };
}

/** Collapses whitespace the way a browser would, and merges neighbouring runs of the same style. */
function tidy(input: Run[]): Run[] {
  const out: Run[] = [];
  let space = true;
  for (const r of input) {
    let text = r.text === '\n' ? '\n' : r.text.replace(/[ \t\r\n\f]+/g, ' ');
    if (space && text !== '\n') text = text.replace(/^ /, '');
    if (!text) continue;
    if (text === '\n' && out.length) out[out.length - 1].text = out[out.length - 1].text.replace(/ $/, '');
    space = /[ \n]$/.test(text);
    const last = out.at(-1);
    const { text: _a, ...sa } = r;
    if (last) {
      const { text: _b, ...sb } = last;
      if (JSON.stringify(sa) === JSON.stringify(sb)) { last.text += text; continue; }
    }
    out.push({ ...sa, text });
  }
  while (out.length && !out.at(-1)!.text.trim()) out.pop();
  while (out.length && !out[0].text.trim()) out.shift();
  if (out.length) out[out.length - 1].text = out.at(-1)!.text.trimEnd();
  return out;
}

/** Re-encodes any embedded picture as PNG or JPEG, the two kinds PDF and Word both accept. */
async function rasterise(src: string): Promise<{ data: string; width: number; height: number }> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const width = img.naturalWidth || 300, height = img.naturalHeight || 150;
  if (/^data:image\/(png|jpeg);/.test(src)) return { data: src, width, height };
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.drawImage(img, 0, 0, width, height);
  return { data: canvas.toDataURL('image/png'), width, height };
}
