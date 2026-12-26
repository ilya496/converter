import { FORMATS, targetsFor, type Kind } from './formats.ts';

export interface Pair { from: string; to: string; slug: string }

const pair = (from: string, to: string): Pair => ({ from, to, slug: `${from}-to-${to}` });

let cache: Pair[] | null = null;
export function allPairs(): Pair[] {
  return (cache ??= Object.keys(FORMATS).flatMap((from) =>
    targetsFor(from).filter((to) => to !== from).map((to) => pair(from, to)),
  ));
}

export const findPair = (slug: string) => allPairs().find((p) => p.slug === slug) ?? null;

export const POPULAR: { kind: Kind; title: string; pairs: Pair[] }[] = [
  { kind: 'image', title: 'Images', pairs: ['heic-jpg', 'webp-jpg', 'jpg-pdf', 'webp-png', 'png-jpg', 'jpg-png', 'heic-pdf', 'png-pdf', 'svg-png', 'png-ico'] },
  { kind: 'video', title: 'Video', pairs: ['mp4-mp3', 'mov-mp4', 'mp4-gif', 'mov-mp3', 'webm-mp4', 'mkv-mp4', 'mp4-wav', 'mp4-mov', 'gif-mp4', 'avi-mp4'] },
  { kind: 'audio', title: 'Audio', pairs: ['m4a-mp3', 'wav-mp3', 'mp3-wav', 'flac-mp3', 'm4a-wav', 'ogg-mp3', 'opus-mp3', 'wma-mp3', 'aac-mp3', 'wav-flac'] },
  { kind: 'document', title: 'Documents', pairs: ['pdf-docx', 'docx-pdf', 'pdf-jpg', 'pdf-png', 'epub-pdf', 'html-pdf', 'txt-pdf', 'md-pdf', 'docx-md', 'md-docx'] },
  { kind: 'data', title: 'Data', pairs: ['xlsx-pdf', 'xlsx-csv', 'csv-xlsx', 'csv-pdf', 'json-csv', 'csv-json', 'xlsx-json', 'json-xlsx', 'xml-json', 'yaml-json'] },
].map((g) => ({ ...g, kind: g.kind as Kind, pairs: g.pairs.map((s) => pair(...(s.split('-') as [string, string]))) }));

/** Matches "mp4 to mp3", "jpeg png", "iphone photo" and so on, best matches first. */
export function searchPairs(query: string): Pair[] {
  const words = query.toLowerCase().replace(/\bto\b|->|→|\binto\b|\bconvert\b/g, ' ').split(/[^a-z0-9]+/).filter(Boolean);
  if (!words.length) return [];
  const score = (id: string, w: string) => {
    const x = FORMATS[id];
    if (x.ext.includes(w) || x.label.toLowerCase() === w) return 3;
    if (x.ext.some((e) => e.startsWith(w)) || x.label.toLowerCase().startsWith(w)) return 2;
    return x.name.toLowerCase().includes(w) ? 1 : 0;
  };
  const popular = new Set(POPULAR.flatMap((g) => g.pairs.map((p) => p.slug)));
  return allPairs()
    .map((p) => {
      const from = words.map((w) => score(p.from, w));
      const to = words.map((w) => score(p.to, w));
      if (words.some((_, i) => !from[i] && !to[i])) return { p, s: 0 };
      // The first word usually names the source and the last one the result.
      let s = Math.max(from[0] * 2, to[0]);
      if (words.length > 1) s = from[0] * 2 + to[words.length - 1] * 2 || 1;
      return { p, s: s + (popular.has(p.slug) ? 0.5 : 0) };
    })
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.p);
}

/** People search for "PDF to Word", not for "PDF to DOCX". */
export const spoken = (id: string) => ({ docx: 'Word (DOCX)', xlsx: 'Excel (XLSX)' })[id] ?? FORMATS[id].label;
/** Where people have learned to expect a watermark. */
export const marked = (to: string) => FORMATS[to].kind === 'video' || ['pdf', 'gif'].includes(to);
export const pairTitle = ({ from, to }: Pair) => `${spoken(from)} to ${spoken(to)} converter: free, ${marked(to) ? 'no watermark, ' : ''}no upload`;

/** What people should know before they press Convert. */
export function pairAdvice(from: string, to: string): string | null {
  if (from === 'pdf' && ['docx', 'md', 'html', 'txt'].includes(to))
    return 'Text, headings and paragraphs carry over. Images, tables and exact page layout do not.';
  if (from === 'docx' && to === 'pdf') return 'Text, headings, lists, tables and images carry over. Fonts, colors, headers and page breaks do not.';
  if (from === 'heic') return 'HEIC is what iPhones save photos as. Many apps and websites cannot open it.';
  if (to === 'ico') return 'Makes one icon file with several sizes inside, ready to use as a website favicon.';
  if (from === 'xlsx' && to === 'pdf') return 'Every sheet becomes a clean table. Colors, charts and number formats from Excel are not carried over.';
  if (FORMATS[from].kind === 'data' && to === 'pdf') return 'The rows become a table. The page turns sideways by itself if the table is wide.';
  if (from === 'gif' && ['mp4', 'webm', 'mov'].includes(to)) return 'Keeps the animation, usually in a much smaller file.';
  if (from === 'gif' && ['png', 'jpg'].includes(to)) return 'Saves the first frame as a still picture.';
  if (to === 'gif' && FORMATS[from].kind === 'video') return 'GIFs have no sound and get large quickly. Short clips work best.';
  if (FORMATS[from].kind === 'video' && FORMATS[to].kind === 'audio') return 'Saves the sound and leaves the picture out.';
  if (to === 'jpg' && ['png', 'webp', 'svg', 'avif'].includes(from)) return 'JPG cannot be see-through, so transparent areas turn white.';
  return null;
}
