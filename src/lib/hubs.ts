/**
 * Pages for people who do not search for one exact conversion, but for "image converter" or "mp3 converter".
 * Each one is the real converter, with its format already chosen. The text below it is in toolguide.ts.
 */
import type { Kind } from './formats.ts';
import { allPairs, type Pair } from './pairs.ts';

export interface Hub {
  slug: string;
  name: string;
  title: string;
  heading: string;
  lead: string;
  kind: Kind;
  /** The format that is already chosen when files arrive. */
  to?: string;
  /** The lists of conversions below the converter. */
  groups: { title: string; from?: string[]; to?: string }[];
  next: string[];
}

const PHOTOS = ['heic', 'jpg', 'png', 'webp', 'avif', 'svg', 'gif', 'tiff', 'bmp', 'ico'];
const VIDEOS = ['mp4', 'mov', 'webm', 'mkv', 'avi', 'wmv', 'flv', 'mpg', '3gp'];
const SOUNDS = ['m4a', 'wav', 'flac', 'ogg', 'opus', 'aac', 'wma', 'aiff', 'amr', 'mp3'];

export const HUBS: Hub[] = [
  {
    slug: 'image-converter', name: 'Image converter', title: 'Image converter to JPG, PNG, WebP or PDF: no upload', heading: 'Convert images', kind: 'image',
    lead: 'Drop photos, screenshots or drawings here. Next, you pick JPG, PNG, WebP, PDF or another format.',
    groups: [{ title: 'Image to JPG', from: PHOTOS, to: 'jpg' }, { title: 'Image to PNG', from: PHOTOS, to: 'png' }, { title: 'Image to PDF', from: PHOTOS, to: 'pdf' }, { title: 'Image to WebP', from: PHOTOS, to: 'webp' }],
    next: ['compress-image', 'resize-image', 'remove-background'],
  },
  {
    slug: 'video-converter', name: 'Video converter', title: 'Video converter to MP4, MP3 or GIF: no watermark, no upload', heading: 'Convert videos', kind: 'video',
    lead: 'Drop a video here. Next, you pick MP4, MOV, WebM or GIF, or save only the sound.',
    groups: [{ title: 'Video to MP4', from: [...VIDEOS, 'gif'], to: 'mp4' }, { title: 'Video to MP3', from: VIDEOS, to: 'mp3' }, { title: 'Video to GIF', from: VIDEOS, to: 'gif' }],
    next: ['compress-video', 'trim-video', 'mute-video'],
  },
  {
    slug: 'audio-converter', name: 'Audio converter', title: 'Audio converter to MP3, WAV or M4A: no upload', heading: 'Convert audio files', kind: 'audio',
    lead: 'Drop songs, recordings or voice messages here. Next, you pick MP3, WAV, M4A, FLAC or another format.',
    groups: [{ title: 'Audio to MP3', from: SOUNDS, to: 'mp3' }, { title: 'Audio to WAV', from: SOUNDS, to: 'wav' }, { title: 'Audio to M4A', from: SOUNDS, to: 'm4a' }],
    next: ['trim-audio', 'mp4-to-mp3', 'video-converter'],
  },
  {
    slug: 'pdf-converter', name: 'PDF converter', title: 'PDF converter: to and from PDF, no watermark, no upload', heading: 'Convert to PDF, or from it', kind: 'document', to: 'pdf',
    lead: 'Drop pictures, Word, Excel or text files here to make a PDF. Drop a PDF to turn it into pictures or Word.',
    groups: [
      { title: 'Documents to PDF', from: ['docx', 'xlsx', 'txt', 'html', 'md', 'epub', 'csv'], to: 'pdf' },
      { title: 'Pictures to PDF', from: ['jpg', 'png', 'heic', 'webp', 'tiff', 'svg', 'bmp'], to: 'pdf' },
      { title: 'From PDF', from: ['pdf'] },
    ],
    next: ['merge-pdf', 'compress-pdf', 'sign-pdf'],
  },
  {
    slug: 'mp3-converter', name: 'MP3 converter', title: 'MP3 converter for video and audio: free, no upload', heading: 'Convert to MP3', kind: 'audio', to: 'mp3',
    lead: 'Drop videos or audio files here. MP3 is already picked, and you can add many at once.',
    groups: [{ title: 'From a video', from: VIDEOS, to: 'mp3' }, { title: 'From an audio file', from: SOUNDS, to: 'mp3' }, { title: 'From MP3', from: ['mp3'] }],
    next: ['trim-audio', 'audio-converter', 'mp4-to-mp3'],
  },
  {
    slug: 'mp4-converter', name: 'MP4 converter', title: 'MP4 converter: any video to MP4, no watermark, no upload', heading: 'Convert to MP4', kind: 'video', to: 'mp4',
    lead: 'Drop MOV, MKV, AVI, WebM or other videos here. MP4 is already picked, and it plays nearly everywhere.',
    groups: [{ title: 'To MP4', from: [...VIDEOS, 'gif'], to: 'mp4' }, { title: 'From MP4', from: ['mp4'] }],
    next: ['compress-video', 'trim-video', 'mute-video'],
  },
  {
    slug: 'jpg-converter', name: 'JPG converter', title: 'JPG converter: turn any picture into JPG, no upload', heading: 'Convert to JPG', kind: 'image', to: 'jpg',
    lead: 'Drop HEIC, PNG, WebP or other pictures here. JPG is already picked, and you can add many at once.',
    groups: [{ title: 'To JPG', from: [...PHOTOS, 'pdf'], to: 'jpg' }, { title: 'From JPG', from: ['jpg'] }],
    next: ['compress-image', 'image-upscaler', 'crop-image'],
  },
  {
    slug: 'jfif-to-jpg', name: 'JFIF to JPG', title: 'JFIF to JPG converter: free, no upload', heading: 'Convert JFIF to JPG', kind: 'image', to: 'jpg',
    lead: 'A JFIF file is a JPG photo with an unusual name. Drop it here to save it as a normal JPG that every app accepts.',
    groups: [{ title: 'Turn a JFIF or JPG into', from: ['jpg'] }, { title: 'Get a JPG from', from: PHOTOS, to: 'jpg' }],
    next: ['jpg-to-png', 'jpg-to-pdf', 'compress-image'],
  },
];

export const findHub = (slug: string) => HUBS.find((h) => h.slug === slug) ?? null;

export const hubPairs = (g: Hub['groups'][number]): Pair[] => {
  const list = allPairs().filter((p) => (!g.from || g.from.includes(p.from)) && (!g.to || g.to === p.to));
  return g.from && g.from.length > 1 ? list.sort((a, b) => g.from!.indexOf(a.from) - g.from!.indexOf(b.from)) : list;
};
