import { FORMATS, formatFromExt } from './formats.ts';

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));

function fromBytes(b: Uint8Array): string | null {
  const s4 = ascii(b, 0, 4);
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (s4 === '\x89PNG') return 'png';
  if (s4 === 'GIF8') return 'gif';
  if (s4 === '%PDF') return 'pdf';
  if (s4 === 'II*\0' || s4 === 'MM\0*') return 'tiff';
  if (s4 === '\0\0\x01\0') return 'ico';
  if (s4.startsWith('BM') && b[6] === 0 && b[7] === 0) return 'bmp';
  if (s4 === 'fLaC') return 'flac';
  if (s4 === 'FLV\x01') return 'flv';
  if (s4.startsWith('ID3')) return 'mp3';
  if (ascii(b, 0, 5) === '#!AMR') return 'amr';
  if (s4 === 'RIFF') return ({ WEBP: 'webp', 'AVI ': 'avi', WAVE: 'wav' } as Record<string, string>)[ascii(b, 8, 12)] ?? null;
  if (s4 === 'FORM' && ascii(b, 8, 11) === 'AIF') return 'aiff';
  if (s4 === 'OggS') return ascii(b, 28, 36) === 'OpusHead' ? 'opus' : 'ogg';
  if (s4 === '\x1a\x45\xdf\xa3') return ascii(b, 0, 64).includes('webm') ? 'webm' : 'mkv';
  if (ascii(b, 4, 8) === 'ftyp') {
    const brands = ascii(b, 8, 40);
    if (/^avi[fs]/.test(brands)) return 'avif';
    if (/^(hei[cxms]|hev[cx]|mif1|msf1)/.test(brands)) return brands.includes('avif') ? 'avif' : 'heic';
    if (brands.startsWith('qt')) return 'mov';
    if (/^M4[AB]/.test(brands)) return 'm4a';
    if (brands.startsWith('3g')) return '3gp';
    return 'mp4';
  }
  return null;
}

/** Office files and e-books are all ZIPs; the names inside tell them apart. */
async function fromZip(file: File): Promise<string | null> {
  const size = 65536;
  const [head, tail] = await Promise.all([file.slice(0, size).arrayBuffer(), file.slice(-size).arrayBuffer()]);
  const text = new TextDecoder('latin1').decode(head) + new TextDecoder('latin1').decode(tail);
  if (text.includes('application/epub+zip')) return 'epub';
  if (text.includes('word/document')) return 'docx';
  if (text.includes('xl/workbook.xml')) return 'xlsx';
  return null;
}

export interface Detection { format: string | null; note?: string; reason?: string; hint?: string }

const KNOWN_UNSUPPORTED: Record<string, [string, string]> = {
  doc: ['Old Word files (.doc) are not supported.', 'Open it in Word or LibreOffice, save it as .docx, then add it again.'],
  xls: ['Old Excel files (.xls) are not supported.', 'Open it in Excel or LibreOffice, save it as .xlsx, then add it again.'],
  ods: ['OpenDocument spreadsheets are not supported.', 'Save it as .xlsx in LibreOffice, then add it again.'],
  odt: ['OpenDocument text is not supported.', 'Save it as .docx in LibreOffice, then add it again.'],
  rtf: ['RTF files are not supported.', 'Save it as .docx in your word processor, then add it again.'],
  pages: ['Pages files are not supported.', 'In Pages, choose File, Export To, Word.'],
  pptx: ['PowerPoint files are not supported.', 'Export it as a PDF from PowerPoint. PDFs can be converted here.'],
  ppt: ['PowerPoint files are not supported.', 'Export it as a PDF from PowerPoint. PDFs can be converted here.'],
  psd: ['Photoshop files are not supported.', 'Export it as PNG from Photoshop, then add it again.'],
  zip: ['ZIP archives are not supported.', 'Unpack it and add the files inside.'],
  rar: ['RAR archives are not supported.', 'Unpack it and add the files inside.'],
  '7z': ['7z archives are not supported.', 'Unpack it and add the files inside.'],
};

export async function detect(file: File): Promise<Detection> {
  if (file.size === 0) return { format: null, reason: 'This file is empty.', hint: 'If it is still downloading or syncing, wait for it to finish.' };

  const head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  const byExt = formatFromExt(file.name);
  const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : '';
  let format = fromBytes(head);
  if (head[0] === 0x50 && head[1] === 0x4b) format = await fromZip(file);

  if (format) {
    // Several containers share a signature, so trust the name when it fits the content.
    if (byExt && FORMATS[byExt].kind !== 'document' && (
      (format === 'mp4' && ['m4a', 'mov', '3gp', 'mp4'].includes(byExt)) ||
      (format === 'ogg' && byExt === 'opus') || (format === 'mkv' && byExt === 'webm')
    )) return { format: byExt };
    const mislabelled = byExt && byExt !== format && FORMATS[byExt].kind === FORMATS[format].kind;
    return { format, note: mislabelled ? `Named .${ext}, but the content is ${FORMATS[format].label}` : undefined };
  }

  const known = KNOWN_UNSUPPORTED[ext];
  if (known) return { format: null, reason: known[0], hint: known[1] };

  if (byExt) {
    // A binary format whose signature is missing is usually damaged, but some (MP3, AAC, MPEG) have loose headers.
    const strict = ['jpg', 'png', 'gif', 'webp', 'avif', 'heic', 'bmp', 'tiff', 'ico', 'pdf', 'docx', 'xlsx', 'epub'];
    if (strict.includes(byExt))
      return { format: null, reason: `This is not a valid ${FORMATS[byExt].label} file.`, hint: 'It may be damaged, or have the wrong ending in its name. Try downloading or exporting it again.' };
    return { format: byExt };
  }

  const text = new TextDecoder().decode(await file.slice(0, 4096).arrayBuffer());
  const sniffed = sniffText(text);
  if (sniffed && !text.includes('\0')) return { format: sniffed };
  return {
    format: null,
    reason: ext ? `.${ext} files are not supported.` : 'We could not tell what kind of file this is.',
    hint: ext ? undefined : 'Add the right ending to its name, such as .jpg or .csv.',
  };
}

/** For pasted text and files without an extension. */
export function sniffText(text: string): string | null {
  const t = text.trim();
  if (!t) return null;
  if (/^[[{]/.test(t) && /["\]}]/.test(t)) return 'json';
  if (/^(<\?xml[^>]*>\s*)?<svg[\s>]/i.test(t)) return 'svg';
  if (/^<!doctype html|^<(html|body|div|p|h1|table)[\s>]/i.test(t)) return 'html';
  if (/^<\?xml|^<[a-z_][\w:.-]*[\s>/]/i.test(t)) return 'xml';
  const lines = t.split(/\r?\n/).slice(0, 8);
  if (lines.length > 1) {
    for (const [sep, id] of [['\t', 'tsv'], [';', 'csv'], [',', 'csv']]) {
      const n = lines[0].split(sep).length;
      if (n > 1 && lines.every((l) => Math.abs(l.split(sep).length - n) < 1)) return id;
    }
  }
  if (/^#{1,6} |^[-*] |\*\*|\]\(/m.test(t)) return 'md';
  if (lines.length > 1 && lines.every((l) => /^\s*(#|- |[\w-]+:(\s|$)|$)/.test(l))) return 'yaml';
  return 'txt';
}
