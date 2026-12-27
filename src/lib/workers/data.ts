import { FORMATS } from '../formats.ts';
import { ConvertError } from '../types.ts';
import type { Payload, Report, WorkerResult } from './shared.ts';

type Scalar = string | number | boolean | null;
export type Row = Scalar[];
export interface Table { name: string; rows: Row[] }
/** Spreadsheet-like formats read into tables, the others into plain JavaScript values. */
type Doc = { tables: Table[] } | { value: unknown };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v) && !(v instanceof Date);

export async function convertData(p: Extract<Payload, { op: 'data' }>, report: Report): Promise<WorkerResult> {
  const notes: string[] = [];
  report('Reading ' + FORMATS[p.format].label);
  const doc = await read(p, notes);
  report('Writing ' + FORMATS[p.target].label);
  const mime = FORMATS[p.target].mime;
  const text = (s: string) => ({ files: [{ blob: new Blob([s], { type: `${mime};charset=utf-8` }) }], notes });

  switch (p.target) {
    case 'json': return text(JSON.stringify(toValue(doc), null, p.settings.compact ? 0 : 2) + '\n');
    case 'yaml': {
      const { dump } = await import('js-yaml');
      return text(dump(plain(toValue(doc)), { noRefs: true, lineWidth: -1 }));
    }
    case 'toml': {
      const { stringify } = await import('smol-toml');
      let v = toValue(doc);
      if (!isObject(v)) {
        v = { items: Array.isArray(v) ? v : [v] };
        notes.push('TOML needs a named top level, so the list was saved as "items"');
      }
      const dropped = { nulls: 0 };
      const clean = withoutNulls(plain(v), dropped);
      if (dropped.nulls) notes.push(`TOML has no empty value, so ${dropped.nulls} empty ${dropped.nulls === 1 ? 'field was' : 'fields were'} left out`);
      return text(stringify(clean as Record<string, unknown>) + '\n');
    }
    case 'xml': return text(await toXml(toValue(doc)));
    case 'csv':
    case 'tsv': {
      const Papa = (await import('papaparse')).default;
      const tables = toTables(doc, p.base, notes);
      const delimiter = p.target === 'tsv' ? '\t' : String(p.settings.sep ?? ',');
      if (tables.length > 1) notes.push(`${tables.length} sheets were saved as ${tables.length} files`);
      return {
        files: tables.map((t) => ({
          name: tables.length > 1 ? `${p.base} - ${t.name}` : undefined,
          blob: new Blob([p.settings.bom ? '\ufeff' : '', Papa.unparse(t.rows, { delimiter, newline: '\r\n' }) + '\r\n'], { type: `${mime};charset=utf-8` }),
        })),
        notes,
      };
    }
    case 'xlsx': return { files: [{ blob: await toXlsx(toTables(doc, p.base, notes)) }], notes };
    case 'pdf': {
      const out = await (await import('./pdfwriter.ts')).writeTables(toTables(doc, p.base, notes), p.base, String(p.settings.paper ?? 'A4'), String(p.settings.way ?? 'auto'));
      return { files: out.files, notes: [...notes, ...out.notes] };
    }
  }
  throw new Error(`No writer for ${p.target}`);
}

// ---------- reading ----------

function decodeText(buf: ArrayBuffer, language: string, notes: string[]): string {
  const b = new Uint8Array(buf);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b);
  } catch {
    // Older Windows programs save text in a regional encoding.
    const central = /^(cs|sk|pl|hu|sl|hr|ro|sq|bs)/.test(language);
    const cyrillic = /^(ru|uk|bg|sr|mk|be)/.test(language);
    const enc = central ? 'windows-1250' : cyrillic ? 'windows-1251' : 'windows-1252';
    notes.push(`Read as older Windows text (${enc}). Check that accented letters look right`);
    return new TextDecoder(enc).decode(b);
  }
}

const syntaxError = (format: string, detail: string) =>
  new ConvertError(`The ${FORMATS[format].label} in this file has a mistake: ${detail.replace(/\.$/, '')}.`, 'Fix that spot in a text editor, then add the file again.');

/** Browsers word this differently, so only the position is taken from them. */
function jsonProblem(e: Error, text: string): string {
  const pos = /position (\d+)/.exec(e.message);
  const line = /line (\d+)/.exec(e.message)?.[1] ?? (pos ? text.slice(0, Number(pos[1])).split('\n').length : null);
  return `${e.message.replace(/^JSON\.parse: /, '').replace(/,? ?"[\s\S]*" is not valid JSON|( in JSON)? at (position|line)[\s\S]*/, '')}${line ? ` on line ${line}` : ''}`;
}

async function read(p: Extract<Payload, { op: 'data' }>, notes: string[]): Promise<Doc> {
  const buf = await p.file.arrayBuffer();
  if (p.format === 'xlsx') {
    const { default: readXlsx } = await import('read-excel-file/web-worker');
    let sheets;
    try {
      sheets = await readXlsx(buf);
    } catch (e) {
      console.warn(e);
      throw new ConvertError('This spreadsheet could not be opened.', 'It may be password protected or damaged. Open it in Excel, save a new copy without a password, and try that.');
    }
    let tables = sheets.map((s) => ({ name: s.sheet, rows: s.data.map((r) => r.map(cell)) }));
    if (p.target === 'pdf') tables = await visible(buf, tables, notes);
    tables = tables.filter((t) => t.rows.length);
    if (!tables.length) throw new ConvertError('This spreadsheet has no data in it.', p.target === 'pdf' ? 'Hidden sheets, rows and columns are left out. Show them in Excel first if you need them.' : undefined);
    return { tables };
  }

  const text = decodeText(buf, p.language, notes).replace(/^\ufeff/, '');
  if (!text.trim()) throw new ConvertError('This file has no data in it.');

  switch (p.format) {
    case 'csv':
    case 'tsv': {
      const Papa = (await import('papaparse')).default;
      const res = Papa.parse<string[]>(text, { delimiter: p.format === 'tsv' ? '\t' : '', skipEmptyLines: 'greedy' });
      const quotes = res.errors.find((e) => e.type === 'Quotes');
      if (quotes) notes.push(`Row ${(quotes.row ?? 0) + 1} has a stray quote mark. Check that row`);
      return { tables: [{ name: p.base, rows: typeColumns(res.data) }] };
    }
    case 'json':
      try {
        return { value: JSON.parse(text) };
      } catch (e) {
        // One object per line is a common variation (JSON Lines).
        const lines = text.trim().split(/\r?\n/);
        if (lines.length > 1) {
          try { return { value: lines.filter((l) => l.trim()).map((l) => JSON.parse(l)) }; } catch { /* report the first error */ }
        }
        throw syntaxError('json', jsonProblem(e as Error, text));
      }
    case 'yaml': {
      const { loadAll } = await import('js-yaml');
      try {
        const docs = loadAll(text);
        return { value: docs.length === 1 ? docs[0] : docs };
      } catch (e) {
        const y = e as { reason?: string; mark?: { line: number }; message: string };
        throw syntaxError('yaml', y.reason ? `${y.reason}${y.mark ? ` on line ${y.mark.line + 1}` : ''}` : y.message);
      }
    }
    case 'toml': {
      const { parse } = await import('smol-toml');
      try { return { value: parse(text) }; } catch (e) { throw syntaxError('toml', (e as Error).message.split('\n')[0]); }
    }
    case 'xml': {
      const { XMLParser, XMLValidator } = await import('fast-xml-parser');
      const ok = XMLValidator.validate(text);
      if (ok !== true) throw syntaxError('xml', `${ok.err.msg.replace(/\.$/, '')} on line ${ok.err.line}`);
      const parser = new XMLParser({
        ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#text', ignoreDeclaration: true, ignorePiTags: true,
        parseTagValue: false, parseAttributeValue: false,
        tagValueProcessor: (_n: string, v: string) => typed(v) as string,
        attributeValueProcessor: (_n: string, v: string) => typed(v) as string,
      });
      return { value: parser.parse(text) };
    }
  }
  throw new Error(`No reader for ${p.format}`);
}

/** Turns "12.5" into a number, but leaves "007", "1e5" and long IDs exactly as written. */
function typed(v: string): Scalar {
  if (v === 'true' || v === 'TRUE') return true;
  if (v === 'false' || v === 'FALSE') return false;
  if (/^-?\d+(\.\d+)?$/.test(v) && String(Number(v)) === v && Number.isSafeInteger(Math.trunc(Number(v)))) return Number(v);
  return v;
}

/** Types whole columns at a time, so a ZIP code column with one "00701" in it stays text throughout. */
function typeColumns(rows: string[][]): Row[] {
  const width = Math.max(...rows.map((r) => r.length));
  const kinds = Array.from({ length: width }, (_, x) => {
    const types = new Set(rows.slice(1).map((r) => r[x]).filter((v) => v).map((v) => typeof typed(v)));
    return types.size === 1 ? [...types][0] : 'string';
  });
  return rows.map((r, y) => (y ? r.map((v, x) => (v && kinds[x] !== 'string' ? typed(v) : v)) : r));
}

/** A PDF is made for other people, so it only gets what Excel shows. */
async function visible(buf: ArrayBuffer, tables: Table[], notes: string[]): Promise<Table[]> {
  const hidden = (await import('./hidden.ts')).hiddenIn(buf);
  let left = 0;
  const full = (r: Row) => r.some((v) => v !== null && v !== '');
  const out = tables.flatMap((t) => {
    const h = hidden.get(t.name);
    if (!h) return [t];
    if (h.sheet) { left += t.rows.some(full) ? 1 : 0; return []; }
    if (!h.rows.size && !h.columns.size) return [t];
    left += t.rows.some((r, y) => (h.rows.has(y) ? full(r) : full(r.filter((_, x) => h.columns.has(x))))) ? 1 : 0;
    return [{ name: t.name, rows: t.rows.filter((_, y) => !h.rows.has(y)).map((r) => r.filter((_, x) => !h.columns.has(x))) }];
  });
  if (left) notes.push('Hidden sheets, rows or columns were left out, as Excel does it');
  return out;
}

function cell(v: unknown): Scalar {
  if (v instanceof Date) {
    const iso = v.toISOString();
    if (iso.startsWith('1899-12-31') || iso.startsWith('1904-01-01')) return iso.slice(11, 19);
    return iso.endsWith('T00:00:00.000Z') ? iso.slice(0, 10) : iso.slice(0, 19).replace('T', ' ');
  }
  // Sums such as 0.1 + 0.2 have a tiny error at the end. Excel shows 15 digits, which hides it.
  if (typeof v === 'number') return Number(v.toPrecision(15));
  return v === undefined ? null : (v as Scalar);
}

// ---------- tables <-> values ----------

function toValue(doc: Doc): unknown {
  if ('value' in doc) return doc.value;
  const all = doc.tables.map((t) => [t.name, toObjects(t.rows)] as const);
  return all.length === 1 ? all[0][1] : Object.fromEntries(all);
}

function toObjects(rows: Row[]): Record<string, Scalar>[] {
  const width = Math.max(...rows.map((r) => r.length));
  const seen = new Map<string, number>();
  const keys = Array.from({ length: width }, (_, i) => {
    const name = String(rows[0][i] ?? '').trim() || `column${i + 1}`;
    const n = (seen.get(name) ?? 0) + 1;
    seen.set(name, n);
    return n > 1 ? `${name}_${n}` : name;
  });
  return rows.slice(1).map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i] ?? null])));
}

function toTables(doc: Doc, base: string, notes: string[]): Table[] {
  if ('tables' in doc) return doc.tables;
  const v = doc.value;
  if (Array.isArray(v)) return [{ name: base, rows: listToRows(v) }];
  if (!isObject(v)) return [{ name: base, rows: [['value'], [scalar(v)]] }];

  // An object that is only a set of lists is what a multi-sheet spreadsheet converts to.
  const entries = Object.entries(v);
  if (entries.length > 1 && entries.every(([, x]) => Array.isArray(x) && x.length && x.every(isObject)))
    return entries.map(([name, x]) => ({ name, rows: listToRows(x as unknown[]) }));

  const found = findList(v);
  if (found) {
    if (found.path.length) notes.push(`Used the list "${found.path.join(' > ')}" (${found.list.length} ${found.list.length === 1 ? 'row' : 'rows'})`);
    return [{ name: found.path.at(-1) ?? base, rows: listToRows(found.list) }];
  }
  return [{ name: base, rows: listToRows([v]) }];
}

/** The nearest list of objects, looking level by level, longest first. */
function findList(root: Record<string, unknown>): { path: string[]; list: unknown[] } | null {
  let level: { path: string[]; node: Record<string, unknown> }[] = [{ path: [], node: root }];
  while (level.length) {
    const lists = level.flatMap(({ path, node }) =>
      Object.entries(node).filter(([, x]) => Array.isArray(x) && x.some(isObject)).map(([k, x]) => ({ path: [...path, k], list: x as unknown[] })),
    );
    if (lists.length) return lists.sort((a, b) => b.list.length - a.list.length)[0];
    level = level.flatMap(({ path, node }) => Object.entries(node).filter(([, x]) => isObject(x)).map(([k, x]) => ({ path: [...path, k], node: x as Record<string, unknown> })));
  }
  return null;
}

const scalar = (v: unknown): Scalar =>
  v === undefined || v === null ? null
  : v instanceof Date ? dateText(v)
  : typeof v === 'object' ? JSON.stringify(v)
  : typeof v === 'bigint' ? String(v)
  : (v as Scalar);

/** TOML dates carry their own formatting; plain dates lose a midnight time. */
const dateText = (d: Date) => (d.constructor === Date ? String(cell(d)) : d.toISOString());

function flatten(v: Record<string, unknown>, prefix = '', out: Record<string, Scalar> = {}) {
  for (const [k, x] of Object.entries(v)) {
    const key = prefix + k;
    if (isObject(x) && Object.keys(x).length) flatten(x, `${key}.`, out);
    else if (Array.isArray(x) && x.every((y) => typeof y !== 'object' || y === null)) out[key] = x.join(', ');
    else out[key] = scalar(x);
  }
  return out;
}

function listToRows(list: unknown[]): Row[] {
  if (list.length && list.every(Array.isArray)) return list.map((r) => (r as unknown[]).map(scalar));
  if (!list.some(isObject)) return [['value'], ...list.map((x) => [scalar(x)])];
  const flat = list.map((x) => (isObject(x) ? flatten(x) : { value: scalar(x) }));
  const keys = [...new Set(flat.flatMap((r) => Object.keys(r)))];
  return [keys, ...flat.map((r) => keys.map((k) => (r as Record<string, Scalar>)[k] ?? null))];
}

// ---------- writing ----------

/** Dates become text and exotic values become plain ones, so every writer accepts them. */
function plain(v: unknown): unknown {
  if (v instanceof Date) return dateText(v);
  if (Array.isArray(v)) return v.map(plain);
  if (isObject(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]));
  return v;
}

function withoutNulls(v: unknown, count: { nulls: number }): unknown {
  if (Array.isArray(v)) return v.filter((x) => x !== null || (count.nulls++, false)).map((x) => withoutNulls(x, count));
  if (isObject(v))
    return Object.fromEntries(Object.entries(v).filter(([, x]) => (x !== null && x !== undefined) || (count.nulls++, false)).map(([k, x]) => [k, withoutNulls(x, count)]));
  return v;
}

const xmlName = (k: string) => {
  const n = k.trim().replace(/[^\p{L}\p{N}_.-]+/gu, '_');
  return /^[\p{L}_]/u.test(n) ? n : `_${n}`;
};
const xmlText = (s: unknown) =>
  // Control characters are not allowed in XML at all, even escaped.
  String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

async function toXml(value: unknown): Promise<string> {
  const v = plain(value);
  const out: string[] = ['<?xml version="1.0" encoding="UTF-8"?>'];
  const emit = (name: string, x: unknown, pad: string) => {
    if (Array.isArray(x)) {
      for (const y of x) emit(name, Array.isArray(y) ? { item: y } : y, pad);
    } else if (isObject(x)) {
      const entries = Object.entries(x);
      const attrs = entries.filter(([k, y]) => k.startsWith('@') && k.length > 1 && typeof y !== 'object').map(([k, y]) => ` ${xmlName(k.slice(1))}="${xmlText(y)}"`).join('');
      const kids = entries.filter(([k, y]) => !(k.startsWith('@') && k.length > 1 && typeof y !== 'object') && k !== '#text');
      const own = '#text' in x ? xmlText(x['#text']) : '';
      if (!kids.length) out.push(own ? `${pad}<${name}${attrs}>${own}</${name}>` : `${pad}<${name}${attrs}/>`);
      else {
        out.push(`${pad}<${name}${attrs}>${own}`);
        for (const [k, y] of kids) emit(xmlName(k), y, pad + '  ');
        out.push(`${pad}</${name}>`);
      }
    } else if (x === null || x === undefined || x === '') out.push(`${pad}<${name}/>`);
    else out.push(`${pad}<${name}>${xmlText(x)}</${name}>`);
  };
  const keys = isObject(v) ? Object.keys(v) : [];
  if (isObject(v) && keys.length === 1 && !keys[0].startsWith('@') && !Array.isArray(v[keys[0]])) emit(xmlName(keys[0]), v[keys[0]], '');
  else emit('root', Array.isArray(v) ? { item: v } : v, '');
  return out.join('\n') + '\n';
}

async function toXlsx(tables: Table[]): Promise<Blob> {
  const { default: write } = await import('write-excel-file/universal');
  const used = new Set<string>();
  const sheets = tables.map((t, i) => {
    // Excel allows 31 characters and forbids []:*?/\ in sheet names.
    const clean = t.name.replace(/[[\]:*?/\\]/g, ' ').trim().slice(0, 28) || `Sheet ${i + 1}`;
    let name = clean;
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${clean} ${n}`;
    used.add(name.toLowerCase());
    const width = Math.max(1, ...t.rows.map((r) => r.length));
    const sample = t.rows.slice(0, 200);
    return {
      sheet: name,
      data: t.rows.map((r, y) =>
        Array.from({ length: width }, (_, x) => {
          const v = r[x] ?? null;
          if (v === null || v === '') return null;
          return y === 0 ? { value: v, fontWeight: 'bold' as const } : typeof v === 'string' ? { value: v, type: String } : v;
        }),
      ),
      columns: Array.from({ length: width }, (_, x) => ({
        width: Math.min(60, Math.max(8, ...sample.map((r) => String(r[x] ?? '').length + 2))),
      })),
      stickyRowsCount: 1,
    };
  });
  return write(sheets as Parameters<typeof write>[0] as never).toBlob();
}
