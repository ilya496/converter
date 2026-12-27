/** Everything that takes PDF files apart and puts them together again. Pages are copied, never redrawn. */
import { degrees, PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFNumber, PDFRef, rgb, StandardFonts, type PDFPage } from '@cantoo/pdf-lib';
import { ConvertError } from '../types.ts';
import type { Payload, PdfFile, Report, WorkerResult } from './shared.ts';
import { grown } from '../skew.ts';

const N = (s: string) => PDFName.of(s);

export async function load({ file, password }: PdfFile): Promise<PDFDocument> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    return await PDFDocument.load(bytes, { password: password ?? '', updateMetadata: false, throwOnInvalidObject: false });
  } catch (e) {
    console.warn(e);
    if (/password/i.test(String(e))) throw new ConvertError('This PDF is locked with a password.', 'Add it again and type the password.');
    throw new ConvertError('This PDF could not be opened.', 'It may be damaged or only partly downloaded. Try downloading it again.');
  }
}

/** Where a link inside the document leads. */
function target(link: PDFDict): PDFArray | undefined {
  const direct = link.lookup(N('Dest'));
  if (direct instanceof PDFArray) return direct;
  const action = link.lookup(N('A'));
  const there = action instanceof PDFDict ? action.lookup(N('D')) : undefined;
  return there instanceof PDFArray ? there : undefined;
}
const annotations = (page: PDFPage) => {
  const list = page.node.Annots();
  return list ? list.asArray().map((_, i) => list.lookup(i)).filter((a): a is PDFDict => a instanceof PDFDict) : [];
};

/**
 * Links and form fields point to pages, and copying follows every pointer. A single page would bring the whole document along.
 * So links get the number of their page instead, which copyInto turns back into a link if that page came along.
 */
function loosen(doc: PDFDocument) {
  try {
    const form = doc.catalog.getAcroForm() ? doc.getForm() : null;
    if (form?.getFields().length) form.flatten();
  } catch (e) { console.warn('Form left as it is', e); }
  const numbers = new Map(doc.getPages().map((p, i) => [p.ref, i]));
  for (const page of doc.getPages())
    for (const a of annotations(page)) {
      a.delete(N('P'));
      const to = target(a);
      const ref = to?.get(0);
      if (ref instanceof PDFRef) to!.set(0, PDFNumber.of(numbers.get(ref) ?? -1));
    }
}

async function copyInto(out: PDFDocument, docs: PDFDocument[], pages: { file: number; page: number; turn: number }[]) {
  const made: (PDFPage | undefined)[] = [];
  const places = new Map<string, PDFPage>();
  for (const [f, doc] of docs.entries()) {
    const mine = pages.map((p, i) => ({ ...p, i })).filter((p) => p.file === f && p.page >= 0);
    if (!mine.length) continue;
    const copies = await out.copyPages(doc, mine.map((p) => p.page));
    mine.forEach((p, k) => { made[p.i] = copies[k]; if (!places.has(`${f}:${p.page}`)) places.set(`${f}:${p.page}`, copies[k]); });
  }
  for (const [i, p] of pages.entries()) {
    if (p.page < 0) {
      const beside = made.slice(0, i).findLast(Boolean) ?? made.find(Boolean), { width, height } = beside?.getCropBox() ?? { width: 595.28, height: 841.89 };
      const side = (beside?.getRotation().angle ?? 0) % 180 !== 0;
      made[i] = out.addPage(side ? [height, width] : [width, height]);
      continue;
    }
    const page = made[i]!;
    if (p.turn) page.setRotation(degrees((page.getRotation().angle + p.turn + 360) % 360));
    out.addPage(page);
  }
  for (const [i, p] of pages.entries())
    for (const a of annotations(made[i]!)) {
      const to = target(a);
      const number = to?.get(0);
      if (!(number instanceof PDFNumber)) continue;
      const there = places.get(`${p.file}:${number.asNumber()}`);
      if (there) to!.set(0, there.ref);
      else { a.delete(N('Dest')); a.delete(N('A')); }
    }
  return made as PDFPage[];
}

/** Numbers at the bottom of the pages, upright for the reader even when a page is stored sideways. */
async function number(out: PDFDocument, pages: PDFPage[]) {
  const font = await out.embedFont(StandardFonts.Helvetica);
  for (const [i, page] of pages.entries()) {
    const text = String(i + 1), size = 10, b = page.getCropBox(), turn = ((page.getRotation().angle % 360) + 360) % 360;
    const u = ((turn % 180 ? b.height : b.width) - font.widthOfTextAtSize(text, size)) / 2, v = 20;
    const [x, y] = turn === 90 ? [b.x + b.width - v, b.y + u] : turn === 180 ? [b.x + b.width - u, b.y + b.height - v] : turn === 270 ? [b.x + v, b.y + b.height - u] : [b.x + u, b.y + v];
    page.drawText(text, { x, y, size, font, color: rgb(0.2, 0.2, 0.2), rotate: degrees(turn) });
  }
}

/** The list of names that PDF readers show at the side. */
function bookmarks(out: PDFDocument, pages: PDFPage[], marks: { title: string; at: number }[]) {
  const c = out.context, root = c.nextRef(), refs = marks.map(() => c.nextRef());
  marks.forEach((m, i) => {
    const item = c.obj({ Parent: root, Dest: [pages[m.at].ref, 'XYZ', null, null, null], ...(i ? { Prev: refs[i - 1] } : {}), ...(refs[i + 1] ? { Next: refs[i + 1] } : {}) });
    item.set(N('Title'), PDFHexString.fromText(m.title));
    c.assign(refs[i], item);
  });
  c.assign(root, c.obj({ Type: 'Outlines', First: refs[0], Last: refs.at(-1)!, Count: refs.length }));
  out.catalog.set(N('Outlines'), root);
}

export async function assemble(p: Extract<Payload, { op: 'assemble' }>, report: Report): Promise<WorkerResult> {
  const docs: PDFDocument[] = [];
  for (const [i, f] of p.files.entries()) {
    report(p.files.length > 1 ? `Reading file ${i + 1} of ${p.files.length}` : 'Reading the PDF', (i / p.files.length) * 0.5);
    const doc = await load(f);
    loosen(doc);
    docs.push(doc);
  }
  const files: WorkerResult['files'] = [];
  for (const [i, o] of p.outputs.entries()) {
    report('Saving', 0.5 + (i / p.outputs.length) * 0.5);
    const out = await PDFDocument.create({ updateMetadata: false });
    const pages = await copyInto(out, docs, o.pages);
    if (o.numbers) await number(out, pages);
    if (o.marks?.length) bookmarks(out, pages, o.marks);
    const title = p.files.length === 1 ? docs[0].getTitle() : undefined;
    if (title) out.setTitle(title);
    files.push({ name: o.name, blob: new Blob([(await out.save()) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }) });
  }
  return { files, notes: [] };
}

/** Puts pictures (signatures, text) on pages. Everything else in the file stays as it is. */
export async function stamp(p: Extract<Payload, { op: 'stamp' }>, report: Report): Promise<WorkerResult> {
  report('Reading the PDF');
  const doc = await load(p);
  if (p.flatten) try { doc.getForm().flatten(); } catch (e) { console.warn('Form left as it is', e); }
  const pages = doc.getPages();
  for (const s of p.stamps) {
    const image = await doc.embedPng(s.png);
    pages[s.page].drawImage(image, { x: s.x, y: s.y, width: s.width, height: s.height, rotate: degrees(s.angle) });
  }
  report('Saving');
  return { files: [{ blob: new Blob([(await doc.save()) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }) }], notes: [] };
}

/** Lays invisible text over scanned pages, so the words can be selected and searched. */
export async function layer(p: Extract<Payload, { op: 'layer' }>, report: Report): Promise<WorkerResult> {
  report('Making the PDF');
  const doc = p.source ? await load(p.source) : await PDFDocument.create({ updateMetadata: false });
  for (const l of p.pages) {
    let page: PDFPage;
    if (l.page !== undefined) {
      page = doc.getPage(l.page);
      if (l.turn) page.setRotation(degrees((page.getRotation().angle + l.turn) % 360));
    }
    else {
      page = doc.addPage([l.width, l.height]);
      page.drawImage(await doc.embedJpg(await l.image!.arrayBuffer()), { x: 0, y: 0, width: l.width, height: l.height });
    }
    if (!l.text) continue;
    const [text] = await doc.embedPdf(l.text, [0]);
    const box = page.getCropBox(), turn = ((page.getRotation().angle % 360) + 360) % 360, tilt = l.tilt ?? 0;
    // The text was read from the page as it is shown, which can be turned compared to how it is stored. Both have the same middle.
    const [width, height] = grown(...((turn % 180 ? [box.height, box.width] : [box.width, box.height]) as [number, number]), tilt);
    const a = ((turn + tilt) * Math.PI) / 180, [cos, sin] = [Math.cos(a), Math.sin(a)];
    const x = box.x + box.width / 2 - (width * cos - height * sin) / 2, y = box.y + box.height / 2 - (width * sin + height * cos) / 2;
    page.drawPage(text, { x, y, width, height, rotate: degrees(turn + tilt) });
  }
  return { files: [{ blob: new Blob([(await doc.save()) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }) }], notes: [] };
}
