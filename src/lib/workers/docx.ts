import {
  AlignmentType, BorderStyle, Document, ExternalHyperlink, HeadingLevel, ImageRun, LevelFormat, Packer, Paragraph,
  Table, TableCell, TableRow, TextRun, WidthType, type IRunOptions, type ParagraphChild,
} from 'docx';
import type { Block, Run } from '../doc/blocks.ts';
import type { WorkerResult } from './shared.ts';

const HEADINGS = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6];

function toRuns(runs: Run[], bold = false) {
  return runs.flatMap((r): ParagraphChild[] => {
    const base: IRunOptions = {
      bold: r.bold || bold || undefined, italics: r.italic, strike: r.strike, superScript: r.sup, subScript: r.sub,
      underline: r.underline ? {} : undefined, font: r.code ? 'Consolas' : undefined, style: r.link ? 'Hyperlink' : undefined,
    };
    const parts = r.text.split('\n').map((text, i) => new TextRun({ ...base, text, break: i ? 1 : undefined }));
    return r.link ? [new ExternalHyperlink({ link: r.link, children: parts })] : parts;
  });
}

const bytes = (dataUrl: string) => Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), (c) => c.charCodeAt(0));

export async function writeDocx(blocks: Block[], title: string): Promise<WorkerResult> {
  const ordered = [...new Set(blocks.flatMap((b) => (b.type === 'item' && b.ordered ? [b.list] : [])))];
  const start = (list: number) => (blocks.find((b) => b.type === 'item' && b.list === list) as { index: number } | undefined)?.index ?? 1;

  const children = blocks.map((b) => {
    switch (b.type) {
      case 'heading': return new Paragraph({ heading: HEADINGS[b.level - 1], children: toRuns(b.runs) });
      case 'para':
        return new Paragraph({
          children: toRuns(b.runs), spacing: { after: 160 },
          alignment: b.align === 'center' ? AlignmentType.CENTER : b.align === 'right' ? AlignmentType.RIGHT : undefined,
          indent: b.quote ? { left: 480 * b.quote } : undefined,
          border: b.quote ? { left: { style: BorderStyle.SINGLE, size: 12, space: 8, color: 'BBBBBB' } } : undefined,
        });
      case 'item': {
        const level = Math.min(b.level, 8);
        if (b.index < 0) return new Paragraph({ children: toRuns(b.runs), indent: { left: 720 * (level + 1) } });
        return new Paragraph(b.ordered
          ? { children: toRuns(b.runs), numbering: { reference: `list${b.list}`, level } }
          : { children: toRuns(b.runs), bullet: { level } });
      }
      case 'code':
        return new Paragraph({
          shading: { fill: 'F3F3F3' }, spacing: { after: 160 },
          children: b.text.split('\n').map((text, i) => new TextRun({ text, font: 'Consolas', size: 19, break: i ? 1 : undefined })),
        });
      case 'rule': return new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, space: 1, color: 'BBBBBB' } } });
      case 'image': {
        const s = Math.min(1, 600 / b.width, 800 / b.height);
        return new Paragraph({
          spacing: { after: 160 },
          children: [new ImageRun({ type: b.data.startsWith('data:image/png') ? 'png' : 'jpg', data: bytes(b.data), transformation: { width: Math.round(b.width * s), height: Math.round(b.height * s) } })],
        });
      }
      case 'table':
        return new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: b.rows.map((r) => new TableRow({
            tableHeader: r.every((c) => c.header),
            children: r.map((c) => new TableCell({
              columnSpan: c.span, margins: { top: 60, bottom: 60, left: 100, right: 100 },
              shading: c.header ? { fill: 'EEEEEE' } : undefined,
              children: [new Paragraph({ children: toRuns(c.runs, c.header) })],
            })),
          })),
        });
    }
  });

  const doc = new Document({
    title,
    numbering: {
      config: ordered.map((list) => ({
        reference: `list${list}`,
        levels: Array.from({ length: 9 }, (_, level) => ({
          level, format: LevelFormat.DECIMAL, text: `%${level + 1}.`, start: start(list), alignment: AlignmentType.START,
          style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } },
        })),
      })),
    },
    sections: [{ children }],
  });
  return { files: [{ blob: await Packer.toBlob(doc) }], notes: [] };
}
