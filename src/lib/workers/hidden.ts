/** What is hidden in an Excel file. Excel leaves it out of a PDF, so we do too: it may be private. */
import { strFromU8, unzipSync } from 'fflate';

export interface Hidden { sheet: boolean; rows: Set<number>; columns: Set<number> }

const attribute = (tag: string, name: string) => new RegExp(`\\s(?:\\w+:)?${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(tag)?.slice(1).find((v) => v !== undefined) ?? '';
const plain = (s: string) => s.replace(/&(?:#(x?)([\da-f]+)|(\w+));/gi, (all, hex, n, name) => (n ? String.fromCodePoint(parseInt(n, hex ? 16 : 10)) : ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" } as Record<string, string>)[name] ?? all));
const yes = (v: string) => v === '1' || v === 'true';

/** By the name of the sheet. Rows and columns are counted from 0. */
export function hiddenIn(file: ArrayBuffer): Map<string, Hidden> {
  const files = unzipSync(new Uint8Array(file), { filter: (f) => /^\/?xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/i.test(f.name) });
  const text = (path: string) => { const name = Object.keys(files).find((n) => n.replace(/^\//, '').toLowerCase() === path.toLowerCase()); return name ? strFromU8(files[name]) : ''; };
  const targets = new Map([...text('xl/_rels/workbook.xml.rels').matchAll(/<(?:\w+:)?Relationship\s[^>]*>/g)].map(([t]) => [attribute(t, 'Id'), attribute(t, 'Target')]));
  const all = new Map<string, Hidden>();
  for (const [tag] of text('xl/workbook.xml').matchAll(/<(?:\w+:)?sheet\s[^>]*>/g)) {
    const target = targets.get(attribute(tag, 'id')) ?? '', xml = text(target.startsWith('/') ? target.slice(1) : `xl/${target}`);
    const rows = new Set<number>(), columns = new Set<number>();
    let row = 0;
    for (const [t] of xml.matchAll(/<(?:\w+:)?row(?:\s[^>]*)?>/g)) { row = Number(attribute(t, 'r')) || row + 1; if (yes(attribute(t, 'hidden'))) rows.add(row - 1); }
    for (const [t] of xml.matchAll(/<(?:\w+:)?col\s[^>]*>/g)) if (yes(attribute(t, 'hidden'))) for (let c = Number(attribute(t, 'min')); c <= Math.min(16_384, Number(attribute(t, 'max'))); c++) columns.add(c - 1);
    all.set(plain(attribute(tag, 'name')), { sheet: /hidden/i.test(attribute(tag, 'state')), rows, columns });
  }
  return all;
}
