import { zipSync, strToU8 } from 'fflate';

const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function toMarkdown(doc: Document): Promise<string> {
  const [{ default: Turndown }, { gfm }] = await Promise.all([import('turndown'), import('turndown-plugin-gfm')]);
  const td = new Turndown({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-', emDelimiter: '*' });
  td.use(gfm);
  // Word tables have no header cells; Markdown tables need them, so the first row is promoted.
  for (const table of doc.querySelectorAll('table')) {
    for (const p of table.querySelectorAll('td > p, th > p')) p.replaceWith(...p.childNodes, ' ');
    const first = table.rows[0];
    if (first && !table.querySelector('th'))
      for (const td of [...first.cells]) {
        const th = doc.createElement('th');
        th.append(...td.childNodes);
        td.replaceWith(th);
      }
  }
  // Embedded pictures would become megabytes of text in the middle of the document.
  for (const img of doc.querySelectorAll('img[src^="data:"]')) img.remove();
  return td.turndown(doc.body).trim() + '\n';
}

/** Stands in for spaces that must survive the clean-up, such as code indentation. */
const KEEP = '\ue000';

export function toText(doc: Document): string {
  const out: string[] = [];
  const blocky = /^(P|DIV|SECTION|ARTICLE|H[1-6]|UL|OL|TABLE|BLOCKQUOTE|PRE|FIGURE|HEADER|FOOTER|MAIN)$/;
  const walk = (n: Node, pre: boolean) => {
    for (const c of n.childNodes) {
      if (c.nodeType === 3) out.push(pre ? c.nodeValue!.replace(/ /g, KEEP) : c.nodeValue!.replace(/\s+/g, ' '));
      if (c.nodeType !== 1) continue;
      const el = c as Element, t = el.tagName;
      if (/^(SCRIPT|STYLE|TEMPLATE|HEAD)$/.test(t)) continue;
      if (t === 'BR') out.push('\n');
      else if (t === 'HR') out.push('\n\n----------\n\n');
      else if (t === 'LI') {
        const ol = el.parentElement?.tagName === 'OL';
        let depth = 0;
        for (let p = el.parentElement?.parentElement; p; p = p.parentElement) if (p.tagName === 'LI') depth++;
        out.push(`\n${'  '.repeat(depth)}${ol ? `${[...el.parentElement!.children].indexOf(el) + 1}.` : '-'} `);
        walk(el, pre);
      } else if (t === 'TR') {
        out.push('\n');
        [...(el as HTMLTableRowElement).cells].forEach((td, i) => out.push(i ? '\t' : '', (td.textContent ?? '').replace(/\s+/g, ' ').trim()));
      } else if ((t === 'UL' || t === 'OL') && el.parentElement?.tagName === 'LI') walk(el, pre);
      else if (t === 'P' && el.parentElement?.tagName === 'LI' && !el.previousElementSibling) walk(el, pre);
      else if (blocky.test(t)) { out.push('\n\n'); walk(el, pre || t === 'PRE'); out.push('\n\n'); }
      else walk(el, pre);
    }
  };
  walk(doc.body, false);
  return out.join('').replace(/[ ]+\n/g, '\n').replace(/\n[ ]+(?=\S)(?!- |\d+\. )/g, '\n').replace(/\n{3,}/g, '\n\n').trim().replaceAll(KEEP, ' ') + '\n';
}

export const titleOf = (doc: Document, base: string) => doc.title.trim() || doc.querySelector('h1')?.textContent?.trim() || base;

export function toHtml(doc: Document, base: string): string {
  const lang = doc.documentElement.lang || (/^[a-z]{2}/.exec(navigator.language)?.[0] ?? 'en');
  return `<!doctype html>
<html lang="${xml(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${xml(titleOf(doc, base))}</title>
<style>
body { max-width: 44rem; margin: 2rem auto; padding: 0 1rem; font: 1rem/1.6 system-ui, sans-serif; }
img { max-width: 100%; height: auto; }
table { border-collapse: collapse; }
th, td { border: 1px solid #bbb; padding: .3rem .6rem; text-align: left; vertical-align: top; }
pre { overflow-x: auto; padding: .8rem; background: #f3f3f3; }
blockquote { margin-left: 0; padding-left: 1rem; border-left: 3px solid #bbb; }
</style>
</head>
<body>
${doc.body.innerHTML.trim()}
</body>
</html>
`;
}

/** Splits at top-level headings, so e-readers show a table of contents. */
export function toEpub(doc: Document, base: string): Uint8Array<ArrayBuffer> {
  const title = titleOf(doc, base);
  const lang = doc.documentElement.lang || (/^[a-z]{2}/.exec(navigator.language)?.[0] ?? 'en');
  const images: [string, Uint8Array, string][] = [];
  for (const img of doc.querySelectorAll('img')) {
    const m = /^data:(image\/(png|jpeg|gif|svg\+xml|webp));base64,(.*)$/s.exec(img.getAttribute('src') ?? '');
    if (!m) { img.remove(); continue; }
    const name = `images/${images.length + 1}.${m[2] === 'jpeg' ? 'jpg' : m[2] === 'svg+xml' ? 'svg' : m[2]}`;
    images.push([name, Uint8Array.from(atob(m[3]), (c) => c.charCodeAt(0)), m[1]]);
    img.setAttribute('src', name);
    if (!img.hasAttribute('alt')) img.setAttribute('alt', '');
  }
  const top = ['h1', 'h2'].find((h) => doc.body.querySelectorAll(h).length > 1) ?? 'h1';
  const chapters: { title: string; nodes: Node[] }[] = [];
  const loose = [...doc.body.childNodes].flatMap((n) => (n.nodeName === 'SECTION' ? [...n.childNodes] : [n]));
  for (const n of loose) {
    if (n.nodeName.toLowerCase() === top || !chapters.length) {
      if (!chapters.length && !n.textContent?.trim() && n.nodeType === 3) continue;
      chapters.push({ title: n.nodeName.toLowerCase() === top ? (n.textContent ?? '').trim() || title : title, nodes: [] });
    }
    chapters.at(-1)!.nodes.push(n);
  }
  const ser = new XMLSerializer();
  const page = (t: string, body: string) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${xml(lang)}" xml:lang="${xml(lang)}">
<head><title>${xml(t)}</title><style>img{max-width:100%}td,th{border:1px solid #999;padding:.3em}table{border-collapse:collapse}</style></head>
<body>${body}</body>
</html>`;
  const files: Record<string, Uint8Array | [Uint8Array, { level: 0 }]> = {
    mimetype: [strToU8('application/epub+zip'), { level: 0 }],
    'META-INF/container.xml': strToU8('<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'),
  };
  chapters.forEach((c, i) => { files[`ch${i + 1}.xhtml`] = strToU8(page(c.title, c.nodes.map((n) => ser.serializeToString(n)).join(''))); });
  for (const [name, data] of images) files[name] = [data, { level: 0 }];
  files['nav.xhtml'] = strToU8(page(title, `<nav epub:type="toc"><h1>${xml(title)}</h1><ol>${chapters.map((c, i) => `<li><a href="ch${i + 1}.xhtml">${xml(c.title)}</a></li>`).join('')}</ol></nav>`));
  files['book.opf'] = strToU8(`<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id" xml:lang="${xml(lang)}">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">urn:uuid:${crypto.randomUUID()}</dc:identifier><dc:title>${xml(title)}</dc:title><dc:language>${xml(lang)}</dc:language><meta property="dcterms:modified">${new Date().toISOString().slice(0, 19)}Z</meta></metadata>
<manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${chapters.map((_, i) => `<item id="c${i + 1}" href="ch${i + 1}.xhtml" media-type="application/xhtml+xml"/>`).join('')}${images.map(([n, , m], i) => `<item id="i${i + 1}" href="${n}" media-type="${m}"/>`).join('')}</manifest>
<spine>${chapters.map((_, i) => `<itemref idref="c${i + 1}"/>`).join('')}</spine>
</package>`);
  return zipSync(files) as Uint8Array<ArrayBuffer>;
}
