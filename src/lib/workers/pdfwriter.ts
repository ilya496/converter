import type { Content, ContentText, TDocumentDefinitions } from 'pdfmake/interfaces';
import type { Block, Run } from '../doc/blocks.ts';
import type { Table } from './data.ts';
import type { WorkerResult } from './shared.ts';

// pdfmake's bundle expects a window; in a worker the global scope does the same job.
(globalThis as Record<string, unknown>).window ??= globalThis;

const text = (runs: Run[], bold = false): ContentText['text'] =>
  runs.map((r) => ({
    text: r.text, bold: r.bold || bold || undefined, italics: r.italic, link: r.link, sup: r.sup, sub: r.sub,
    color: r.link ? '#1a4fb4' : undefined, background: r.code ? '#eeeeee' : undefined,
    decoration: r.strike ? 'lineThrough' as const : r.underline || r.link ? 'underline' as const : undefined,
  }));

const SIZES = [22, 17, 14, 12, 11, 11];

/** The built-in font (Roboto) has Latin, Greek and Cyrillic letters and a few signs, but no arrows or check boxes. */
const UNSUPPORTED = /[^\0-~\u00a0-\u017f\u018f\u0192\u01a0\u01a1\u01af\u01b0\u01f0\u01fa-\u01ff\u0218-\u021b\u02bc\u02c6\u02c7\u02c9\u02d8-\u02dd\u0300\u0301\u0303\u0309\u0323\u0384-\u03ce\u0400-\u0513\u1e80-\u1e85\u1e9e\u1ea0-\u1ef9\u2000-\u200b\u2010\u2011\u2013-\u2015\u2017-\u201e\u2020-\u2022\u2025-\u2027\u2030\u2032\u2033\u2039\u203a\u203c\u2044\u2070\u2074-\u208e\u20a3\u20a4\u20a6-\u20ac\u20b9\u20ba\u20bd\u2105\u2113\u2116\u2122\u2126\u212e\u215b-\u215e\u2202\u2206\u220f\u2211\u2212\u221a\u221e\u222b\u2248\u2260\u2264\u2265\u25a0\u25ca\u25cb\u25cf\ufb01-\ufb04\ufeff]/u;

async function maker() {
  const [{ default: pdfMake }, { default: vfs }] = await Promise.all([import('pdfmake/build/pdfmake.min.js'), import('pdfmake/build/vfs_fonts.js')]);
  pdfMake.addVirtualFileSystem(vfs);
  return pdfMake;
}
const missingLetters = (all: string) => (UNSUPPORTED.test(all) ? ['Some characters, such as emoji, arrows or Asian scripts, are missing from the PDF font and may show as boxes'] : []);

export async function writePdf(blocks: Block[], title: string, paper: string): Promise<WorkerResult> {
  const pdfMake = await maker();
  const pageWidth = (paper === 'LETTER' ? 612 : 595) - 112;

  const content: Content[] = blocks.map((b): Content => {
    switch (b.type) {
      case 'heading':
        return { text: text(b.runs), fontSize: SIZES[b.level - 1], bold: true, margin: [0, b.level < 3 ? 14 : 10, 0, 6], headlineLevel: b.level };
      case 'para':
        return { text: text(b.runs), alignment: b.align, margin: [(b.quote ?? 0) * 18, 0, 0, 8], color: b.quote ? '#555555' : undefined };
      case 'item': {
        const marker = b.index < 0 ? '' : b.ordered ? `${b.index}.` : '•';
        return { columns: [{ width: b.ordered ? 22 : 12, text: marker }, { width: '*', text: text(b.runs) }], margin: [8 + b.level * 18, 0, 0, 4] };
      }
      case 'code':
        return {
          table: { widths: ['*'], body: [[{ text: b.text, fontSize: 9, preserveLeadingSpaces: true, fillColor: '#f3f3f3', margin: [6, 5, 6, 5] }]] },
          layout: 'noBorders', margin: [0, 2, 0, 10],
        };
      case 'rule': return { canvas: [{ type: 'line', x1: 0, y1: 0, x2: pageWidth, y2: 0, lineWidth: 0.7, lineColor: '#bbbbbb' }], margin: [0, 8, 0, 12] };
      case 'image': {
        const s = Math.min(0.75, pageWidth / b.width, 640 / b.height);
        return { image: b.data, width: b.width * s, margin: [0, 4, 0, 10] };
      }
      case 'table': {
        const cols = Math.max(...b.rows.map((r) => r.reduce((n, c) => n + c.span, 0)));
        const body = b.rows.map((r) => {
          const row: Content[] = [];
          for (const c of r) {
            row.push({ text: text(c.runs, c.header), colSpan: c.span, fillColor: c.header ? '#eeeeee' : undefined, fontSize: cols > 6 ? 8 : 10 } as Content);
            for (let i = 1; i < c.span; i++) row.push('');
          }
          while (row.length < cols) row.push('');
          return row;
        });
        return {
          table: { widths: Array(cols).fill('*'), headerRows: b.rows.length > 1 && b.rows[0].every((c) => c.header) ? 1 : 0, body },
          layout: { hLineWidth: () => 0.5, vLineWidth: () => 0.5, hLineColor: () => '#bbbbbb', vLineColor: () => '#bbbbbb' },
          margin: [0, 4, 0, 12],
        };
      }
    }
  });

  // Space below the last line would open an empty page if it does not fit.
  const last = content.at(-1) as { margin?: number[] } | undefined;
  if (last?.margin) last.margin[3] = 0;

  const def: TDocumentDefinitions = {
    info: { title }, pageSize: paper === 'LETTER' ? 'LETTER' : 'A4', pageMargins: [56, 56, 56, 60], content,
    defaultStyle: { fontSize: 11, lineHeight: 1.25 },
    footer: (page, pages) => (pages > 1 ? { text: String(page), alignment: 'center', fontSize: 9, color: '#777777', margin: [0, 20, 0, 0] } : ''),
    // A heading at the very bottom of a page moves to the next one with its text.
    pageBreakBefore: (node, q) => !!node.headlineLevel && q.getFollowingNodesOnPage().length === 0 && q.getPreviousNodesOnPage().length > 0,
  };
  const blob: Blob = await pdfMake.createPdf(def).getBlob();
  const all = blocks.map((b) => ('runs' in b ? b.runs.map((r) => r.text).join('') : b.type === 'code' ? b.text : b.type === 'table' ? b.rows.flat().flatMap((c) => c.runs.map((r) => r.text)).join('') : '')).join('');
  return { files: [{ blob }], notes: missingLetters(all) };
}

const PAGES = { A4: [595, 842], LETTER: [612, 792] };
const EDGE = 36;
/** Space beside the text of a cell. */
const PAD = 4;

/**
 * Tables on pages. The text gets smaller until the columns fit side by side, and the page turns sideways if that helps.
 * Tables that are still too wide continue on further pages, with their first column repeated.
 */
export async function writeTables(tables: Table[], title: string, paper: string, way: string): Promise<WorkerResult> {
  const pdfMake = await maker();
  const [short, long] = PAGES[paper === 'LETTER' ? 'LETTER' : 'A4'];
  const notes: string[] = [];
  let letters = '';

  const content: Content[] = [];
  const show = (v: unknown) => (v === null || v === undefined ? '' : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : String(v));
  const sheets = tables.map(({ name, rows }) => {
    const count = Math.max(1, ...rows.map((r) => r.length));
    // Empty columns and rows at the end only make the table wider and longer.
    const used = Array.from({ length: count }, (_, x) => x).filter((x) => rows.some((r) => show(r[x]) !== ''));
    const kept = rows.filter((r) => r.some((v) => show(v) !== ''));
    const cells = kept.map((r) => used.map((x) => show(r[x])));
    // Letters are about half as wide as they are tall. A few very long texts wrap instead of stretching their column.
    const wide = used.map((_, x) => {
      const lengths = cells.map((r) => Math.max(...r[x].split('\n').map((l) => l.length))).sort((a, b) => a - b);
      return Math.max(3, Math.min(48, Math.max(cells[0]?.[x].length ?? 0, lengths[Math.floor(lengths.length * 0.98)] ?? 0) + 0.5));
    });
    const right = used.map((x) => kept.length > 1 && kept.slice(1).every((r) => show(r[x]) === '' || typeof r[x] === 'number'));
    return { name, cells, wide, right };
  }).filter((t) => t.cells.length);

  const needs = (wide: number[], size: number) => wide.reduce((n, w) => n + w * size * 0.54 + PAD * 2, 0);
  // All sheets share one direction, because readers expect a document to stay the way it is.
  const sideways = way === 'landscape' || (way !== 'portrait' && sheets.some((t) => needs(t.wide, 9) > short - EDGE * 2));
  const room = (sideways ? long : short) - EDGE * 2;

  sheets.forEach((t, i) => {
    const size = [10, 9, 8, 7, 6.5].find((n) => needs(t.wide, n) <= room) ?? 6.5;
    const widths = t.wide.map((w) => w * size * 0.54);
    const groups: number[][] = [[]];
    let left = room;
    widths.forEach((w, x) => {
      const full = w + PAD * 2;
      if (full > left && groups.at(-1)!.length > (groups.length > 1 ? 1 : 0)) {
        groups.push([0]);
        left = room - widths[0] - PAD * 2;
      }
      groups.at(-1)!.push(x);
      left -= full;
    });
    if (groups.length > 1) notes.push(`${tables.length > 1 ? `“${t.name}” is` : 'The table is'} too wide for one page, so it continues on others with the first column repeated`);
    if (sheets.length > 1) content.push({ text: t.name, fontSize: 14, bold: true, margin: [0, 0, 0, 8], pageBreak: i ? 'before' : undefined });
    groups.forEach((xs, g) => {
      const rest = room - xs.reduce((n, x) => n + widths[x] + PAD * 2, 0);
      content.push({
        table: {
          headerRows: t.cells.length > 1 ? 1 : 0, dontBreakRows: true,
          // One column that is wider than the page wraps. Narrow tables stay narrow.
          widths: xs.map((x) => (rest < 0 ? Math.max(20, widths[x] + rest / xs.length) : widths[x])),
          body: t.cells.map((r, y) => xs.map((x) => ({ text: r[x], bold: y === 0 && t.cells.length > 1, alignment: t.right[x] ? 'right' as const : 'left' as const }))),
        },
        layout: {
          hLineWidth: (y, node) => (y === 1 && node.table.headerRows ? 1 : 0.4), vLineWidth: () => 0, hLineColor: (y, node) => (y === 1 && node.table.headerRows ? '#444444' : '#c9cfcc'),
          fillColor: (y, node) => (y === 0 && node.table.headerRows ? '#e9edeb' : null), paddingLeft: () => PAD, paddingRight: () => PAD, paddingTop: () => 2.5, paddingBottom: () => 2.5,
        },
        fontSize: size, pageBreak: g ? 'before' : undefined,
      } as Content);
    });
    if (letters.length < 2e6) letters += t.cells.flat().join('');
  });

  const def: TDocumentDefinitions = {
    info: { title }, pageSize: paper === 'LETTER' ? 'LETTER' : 'A4', pageOrientation: sideways ? 'landscape' : 'portrait', pageMargins: [EDGE, EDGE, EDGE, 44], content,
    defaultStyle: { lineHeight: 1.1 },
    footer: (page, pages) => (pages > 1 ? { text: `${page} / ${pages}`, alignment: 'center', fontSize: 8, color: '#777777', margin: [0, 14, 0, 0] } : ''),
  };
  const blob: Blob = await pdfMake.createPdf(def).getBlob();
  return { files: [{ blob }], notes: [...notes, ...missingLetters(letters)] };
}
