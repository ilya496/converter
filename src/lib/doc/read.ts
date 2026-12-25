import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { ConvertError, type Ctx, type Source } from '../types.ts';
import { pdfToHtml } from '../engines/pdf.ts';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');

function decode(buf: ArrayBuffer): string {
  const b = new Uint8Array(buf);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b);
  } catch {
    return new TextDecoder(/^(cs|sk|pl|hu|sl|hr|ro)/.test(navigator.language) ? 'windows-1250' : /^(ru|uk|bg|sr)/.test(navigator.language) ? 'windows-1251' : 'windows-1252').decode(b);
  }
}

/** Reads any supported document into an inert HTML document. Nothing in it is ever run or shown on the page. */
export async function readDocument(src: Source, ctx: Ctx, notes: string[]): Promise<Document> {
  const { file, format } = src;
  let doc: Document;
  switch (format) {
    case 'docx': doc = parse(await docxToHtml(file, notes)); break;
    case 'md': {
      const { marked } = await import('marked');
      // Front matter is settings for site generators, not part of the text.
      const text = decode(await file.arrayBuffer()).replace(/^\ufeff/, '').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
      doc = parse(await marked.parse(text, { gfm: true }));
      break;
    }
    case 'txt': {
      const text = decode(await file.arrayBuffer()).replace(/^\ufeff/, '');
      doc = parse(text.split(/\r?\n\s*\r?\n/).filter((p) => p.trim()).map((p) => `<p>${p.trim().split(/\r?\n/).map(esc).join('<br>')}</p>`).join('\n'));
      break;
    }
    case 'html': doc = parse(decode(await file.arrayBuffer())); break;
    case 'epub': doc = epubToDocument(new Uint8Array(await file.arrayBuffer())); break;
    case 'pdf': doc = parse(await pdfToHtml(file, ctx)); break;
    default: throw new Error(`No reader for ${format}`);
  }
  for (const el of doc.querySelectorAll('script, iframe, object, embed, base, meta[http-equiv]')) el.remove();
  for (const el of doc.querySelectorAll('*'))
    for (const a of [...el.attributes])
      if (/^on/i.test(a.name) || (/^(href|src|action|formaction)$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) el.removeAttribute(a.name);
  if (!doc.body.textContent?.trim() && !doc.querySelector('img')) throw new ConvertError('This document has no text in it.');
  return doc;
}

/** Takes out text that is hidden in Word, which would show up in the result, and says what cannot be carried over. */
async function prepareDocx(file: File, notes: string[]): Promise<ArrayBuffer> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let parts: Record<string, Uint8Array>;
  // Files that cannot be opened are explained by the next step.
  try { parts = unzipSync(bytes, { filter: (f) => /^word\/(document|header|footer)\d*\.xml$/.test(f.name) }); } catch { return bytes.buffer; }
  const main = Object.keys(parts).find((n) => n.startsWith('word/document'));
  if (!main) return bytes.buffer;
  const text = strFromU8(parts[main]);
  if (/<m:oMath[ >]/.test(text)) notes.push('Equations were left out');
  if (Object.keys(parts).some((n) => n !== main && /\p{L}/u.test([...strFromU8(parts[n]).matchAll(/<w:t(?: [^>]*)?>([^<]*)/g)].map((m) => m[1]).join('')))) notes.push('Headers and footers were left out');
  if (!text.includes('<w:vanish')) return bytes.buffer;
  const xml = new DOMParser().parseFromString(text, 'application/xml');
  for (const v of [...xml.getElementsByTagName('w:vanish')]) {
    const run = v.parentElement?.parentElement;
    if (run?.tagName === 'w:r' && !/^(0|false|off)$/.test(v.getAttribute('w:val') ?? '')) run.remove();
  }
  return zipSync({ ...unzipSync(bytes), [main]: strToU8(new XMLSerializer().serializeToString(xml)) }, { level: 0 }).buffer as ArrayBuffer;
}

async function docxToHtml(file: File, notes: string[]): Promise<string> {
  const mammoth = (await import('mammoth/mammoth.browser.min.js')).default;
  try {
    const res = await mammoth.convertToHtml({ arrayBuffer: await prepareDocx(file, notes) }, { styleMap: ["p[style-name='Title'] => h1:fresh", "p[style-name='Subtitle'] => p:fresh", 'u => u'] });
    return res.value;
  } catch (e) {
    console.warn(e);
    throw new ConvertError('This Word document could not be opened.', 'It may be password protected or damaged. Open it in Word, save a new copy without a password, and try that.');
  }
}

const mimeOf = (path: string) =>
  ({ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' })[path.split('.').pop()!.toLowerCase()] ?? null;

function base64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function epubToDocument(bytes: Uint8Array): Document {
  const bad = () => new ConvertError('This e-book could not be opened.', 'It may be damaged, or not a standard EPUB file.');
  let files: Record<string, Uint8Array>;
  try { files = unzipSync(bytes); } catch { throw bad(); }
  if (files['META-INF/encryption.xml'] && strFromU8(files['META-INF/encryption.xml']).includes('EncryptedKey'))
    throw new ConvertError('This e-book is copy protected.', 'Books with DRM can only be opened in the app of the store that sold them.');
  const xml = (path: string) => {
    if (!files[path]) throw bad();
    return new DOMParser().parseFromString(strFromU8(files[path]), 'application/xml');
  };
  const resolve = (from: string, href: string) => decodeURIComponent(new URL(href, `http://x/${from}`).pathname.slice(1));

  const opfPath = xml('META-INF/container.xml').getElementsByTagNameNS('*', 'rootfile')[0]?.getAttribute('full-path');
  if (!opfPath) throw bad();
  const opf = xml(opfPath);
  const manifest = new Map([...opf.getElementsByTagNameNS('*', 'item')].map((i) => [i.getAttribute('id'), resolve(opfPath, i.getAttribute('href') ?? '')]));
  const out = parse('');
  out.title = opf.getElementsByTagNameNS('*', 'title')[0]?.textContent ?? '';
  for (const ref of opf.getElementsByTagNameNS('*', 'itemref')) {
    const path = manifest.get(ref.getAttribute('idref'));
    if (!path || !files[path]) continue;
    const chapter = parse(strFromU8(files[path]).replace(/<(title|script|style)\b([^>]*)\/>/gi, '<$1$2></$1>'));
    if (chapter.querySelector('nav[epub\\:type="toc"]')) continue;
    for (const img of chapter.querySelectorAll('img')) {
      const target = resolve(path, img.getAttribute('src') ?? '');
      const mime = mimeOf(target);
      if (files[target] && mime) img.setAttribute('src', `data:${mime};base64,${base64(files[target])}`);
    }
    const section = out.createElement('section');
    section.append(...[...chapter.body.childNodes].map((n) => out.importNode(n, true)));
    out.body.append(section);
  }
  return out;
}
