import type { Content, ContentText, TDocumentDefinitions } from 'pdfmake/interfaces';
import type { Block, Run } from '../doc/blocks.ts';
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

/** The built-in font has Latin, Greek and Cyrillic letters. */
const UNSUPPORTED = /[^\u0000-\u052f\u1e00-\u20bf\u2100-\u214f\u2190-\u2193\u2200-\u22ff\u25ca\ufb00-\ufb04\ufeff\u2022]/u;

export async function writePdf(blocks: Block[], title: string, paper: string): Promise<WorkerResult> {
  const [{ default: pdfMake }, { default: vfs }] = await Promise.all([import('pdfmake/build/pdfmake.min.js'), import('pdfmake/build/vfs_fonts.js')]);
  pdfMake.addVirtualFileSystem(vfs);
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

  const def: TDocumentDefinitions = {
    info: { title }, pageSize: paper === 'LETTER' ? 'LETTER' : 'A4', pageMargins: [56, 56, 56, 60], content,
    defaultStyle: { fontSize: 11, lineHeight: 1.25 },
    footer: (page, pages) => (pages > 1 ? { text: String(page), alignment: 'center', fontSize: 9, color: '#777777', margin: [0, 20, 0, 0] } : ''),
    // A heading at the very bottom of a page moves to the next one with its text.
    pageBreakBefore: (node, q) => !!node.headlineLevel && q.getFollowingNodesOnPage().length === 0 && q.getPreviousNodesOnPage().length > 0,
  };
  const blob: Blob = await pdfMake.createPdf(def).getBlob();
  const all = blocks.map((b) => ('runs' in b ? b.runs.map((r) => r.text).join('') : b.type === 'code' ? b.text : b.type === 'table' ? b.rows.flat().flatMap((c) => c.runs.map((r) => r.text)).join('') : '')).join('');
  const notes = UNSUPPORTED.test(all) ? ['Some characters, such as emoji or Asian scripts, are missing from the PDF font and may show as boxes'] : [];
  return { files: [{ blob }], notes };
}
