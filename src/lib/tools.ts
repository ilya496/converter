/**
 * The tools that change a file without turning it into another format.
 * What the first page needs to know about each. The help below the tools is in toolguide.ts, the tools themselves in src/tools/.
 */
import type { Kind } from './formats.ts';

export const GROUPS = ['PDF', 'Pictures', 'Video and sound', 'Links'] as const;

export interface Tool {
  slug: string;
  name: string;
  title: string;
  /** The large heading, and the line below it. */
  heading: string;
  lead: string;
  /** One line for the card on the home page. */
  card: string;
  kind: Kind;
  group: (typeof GROUPS)[number];
  /** Formats it opens. None for a tool that does not work on files. */
  opens: string[];
  /** Takes several files at once. */
  many: boolean;
  /** Tells phones which picker to show. */
  accept: string;
  button: string;
  next: string[];
}

const IMAGES = ['jpg', 'png', 'webp', 'avif', 'heic', 'gif', 'bmp', 'tiff'];
const VIDEOS = ['mp4', 'mov', 'webm', 'mkv', 'avi', 'wmv', 'flv', 'mpg', '3gp'];
const SOUNDS = ['mp3', 'wav', 'm4a', 'ogg', 'flac', 'opus', 'aac', 'wma', 'aiff', 'amr'];
const PDF = '.pdf,application/pdf';
const PICTURE = 'image/*,.heic,.heif,.avif,.tif,.tiff';
const VIDEO = 'video/*,.mkv,.avi,.wmv,.flv,.mts,.m2ts';
const SOUND = 'audio/*,.m4a,.opus,.flac,.amr,.wma';

export const TOOLS: Tool[] = [
  {
    slug: 'merge-pdf', name: 'Merge PDF', title: 'Merge PDF files: free, no watermark, no upload', heading: 'Merge PDFs into one',
    lead: 'Add PDFs and pictures, drag them into order, and save one file.', card: 'Join PDFs and pictures into one file',
    kind: 'document', group: 'PDF', opens: ['pdf', ...IMAGES], many: true, accept: `${PDF},${PICTURE}`, button: 'Choose files',
    next: ['compress-pdf', 'split-pdf', 'sign-pdf'],
  },
  {
    slug: 'split-pdf', name: 'Split PDF', title: 'Split PDF or pick, remove and reorder pages: no upload', heading: 'Split a PDF or pick pages',
    lead: 'See every page, then pick the ones you need, cut the file apart or change the order.', card: 'Pick, cut, turn or reorder pages',
    kind: 'document', group: 'PDF', opens: ['pdf'], many: false, accept: PDF, button: 'Choose a PDF',
    next: ['merge-pdf', 'compress-pdf', 'sign-pdf'],
  },
  {
    slug: 'compress-pdf', name: 'Compress PDF', title: 'Compress PDF: smaller files, no watermark, no upload', heading: 'Make a PDF smaller',
    lead: 'Shrinks the pictures inside. Text stays sharp and selectable.', card: 'Smaller files for email and forms',
    kind: 'document', group: 'PDF', opens: ['pdf'], many: true, accept: PDF, button: 'Choose PDFs',
    next: ['merge-pdf', 'split-pdf', 'sign-pdf'],
  },
  {
    slug: 'sign-pdf', name: 'Sign PDF', title: 'Sign PDF: draw or type your signature, no watermark', heading: 'Sign a PDF',
    lead: 'Draw your signature, put it where it belongs, and save. Nobody else sees the document.', card: 'Draw or type a signature, add text and dates',
    kind: 'document', group: 'PDF', opens: ['pdf'], many: false, accept: PDF, button: 'Choose a PDF',
    next: ['merge-pdf', 'compress-pdf', 'split-pdf'],
  },
  {
    slug: 'rotate-pdf', name: 'Rotate PDF', title: 'Rotate PDF pages and save them: no watermark, no upload', heading: 'Rotate PDF pages',
    lead: 'Click a page to turn it, or turn them all at once. Then save the PDF the right way up.', card: 'Turn one page or all of them, for good',
    kind: 'document', group: 'PDF', opens: ['pdf'], many: false, accept: PDF, button: 'Choose a PDF',
    next: ['delete-pdf-pages', 'merge-pdf', 'compress-pdf'],
  },
  {
    slug: 'delete-pdf-pages', name: 'Delete PDF pages', title: 'Delete pages from a PDF: no watermark, no upload', heading: 'Delete pages from a PDF',
    lead: 'Click the pages you do not need, and save the rest as a new PDF.', card: 'Click the pages to remove, keep the rest',
    kind: 'document', group: 'PDF', opens: ['pdf'], many: false, accept: PDF, button: 'Choose a PDF',
    next: ['rotate-pdf', 'split-pdf', 'compress-pdf'],
  },
  {
    slug: 'image-to-text', name: 'Image to text', title: 'Image to text (OCR) for scans and photos: no upload', heading: 'Get text from a picture or scan',
    lead: 'Reads printed text in photos, screenshots and scanned PDFs.', card: 'Read text in photos and scanned PDFs',
    kind: 'document', group: 'PDF', opens: ['pdf', ...IMAGES], many: true, accept: `${PDF},${PICTURE}`, button: 'Choose files',
    next: ['compress-pdf', 'merge-pdf', 'remove-background'],
  },
  {
    slug: 'compress-image', name: 'Compress image', title: 'Compress images to any size: no upload', heading: 'Make pictures smaller',
    lead: 'Compare before and after, and pick a quality or an exact size such as 200\u00a0KB.', card: 'By quality, or to a size such as 200 KB',
    kind: 'image', group: 'Pictures', opens: IMAGES, many: true, accept: PICTURE, button: 'Choose pictures',
    next: ['resize-image', 'remove-background', 'compress-pdf'],
  },
  {
    slug: 'crop-image', name: 'Crop image', title: 'Crop images online: free, no watermark, no upload', heading: 'Crop a picture',
    lead: 'Drag across the part you want. Straighten it, turn it, or cut a circle.', card: 'Pick the part to keep, straighten and turn',
    kind: 'image', group: 'Pictures', opens: IMAGES, many: true, accept: PICTURE, button: 'Choose pictures',
    next: ['compress-image', 'image-upscaler', 'remove-background'],
  },
  {
    slug: 'resize-image', name: 'Resize image', title: 'Resize images to exact pixels: no upload', heading: 'Resize pictures',
    lead: 'Exact pixels, percent, or ready-made sizes for posts and stories.', card: 'Exact pixels, percent or ready-made sizes',
    kind: 'image', group: 'Pictures', opens: IMAGES, many: true, accept: PICTURE, button: 'Choose pictures',
    next: ['compress-image', 'crop-image', 'image-upscaler'],
  },
  {
    slug: 'remove-background', name: 'Remove background', title: 'Remove background from images: no watermark, no upload', heading: 'Remove the background',
    lead: 'Cuts out people, animals and things in seconds, on your own device.', card: 'Cut out people, animals and things',
    kind: 'image', group: 'Pictures', opens: IMAGES, many: true, accept: PICTURE, button: 'Choose pictures',
    next: ['compress-image', 'resize-image', 'merge-pdf'],
  },
  {
    slug: 'image-upscaler', name: 'Image upscaler', title: 'AI image upscaler: free, no watermark, no upload', heading: 'Upscale a picture',
    lead: 'Makes small pictures 2 or 4 times as large, with sharp edges and clean detail.', card: 'Make small pictures large and sharp',
    kind: 'image', group: 'Pictures', opens: IMAGES, many: true, accept: PICTURE, button: 'Choose pictures',
    next: ['compress-image', 'crop-image', 'remove-background'],
  },
  {
    slug: 'compress-video', name: 'Compress video', title: 'Compress video for email and chat: no upload', heading: 'Make a video smaller',
    lead: 'Pick the size you need, such as 10 MB for a chat, and get a video that fits.', card: 'Fits the limit of an email or a chat',
    kind: 'video', group: 'Video and sound', opens: VIDEOS, many: false, accept: VIDEO, button: 'Choose a video',
    next: ['trim-video', 'mp4-to-gif', 'mp4-to-mp3'],
  },
  {
    slug: 'trim-video', name: 'Trim video', title: 'Trim video online: no upload, no watermark', heading: 'Trim a video',
    lead: 'Pull the two handles to the part you want and save it.', card: 'Keep only the part you need',
    kind: 'video', group: 'Video and sound', opens: VIDEOS, many: false, accept: VIDEO, button: 'Choose a video',
    next: ['compress-video', 'mp4-to-gif', 'mp4-to-mp3'],
  },
  {
    slug: 'mute-video', name: 'Mute video', title: 'Remove audio from video: no upload, no watermark', heading: 'Remove the sound from a video',
    lead: 'Drop a video, and save it without sound. The picture stays exactly as it was.', card: 'Take the sound out, keep the picture',
    kind: 'video', group: 'Video and sound', opens: VIDEOS, many: false, accept: VIDEO, button: 'Choose a video',
    next: ['trim-video', 'compress-video', 'mp4-to-gif'],
  },
  {
    slug: 'trim-audio', name: 'Trim audio', title: 'Trim audio and MP3 files: no upload', heading: 'Trim an audio file',
    lead: 'See the sound, pull the handles to the part you want, and save it.', card: 'Cut songs, voice memos and ringtones',
    kind: 'audio', group: 'Video and sound', opens: SOUNDS, many: false, accept: SOUND, button: 'Choose an audio file',
    next: ['m4a-to-mp3', 'mp3-to-wav', 'wav-to-mp3'],
  },
  {
    slug: 'url-shortener', name: 'URL shortener', title: 'URL shortener: free short links with your own names', heading: 'Shorten a link',
    lead: 'Paste a long link and get a short one, with a QR code. You can pick its name.', card: 'Short links with names and QR codes',
    kind: 'data', group: 'Links', opens: [], many: false, accept: '', button: 'Shorten',
    next: ['compress-image', 'merge-pdf', 'image-converter'],
  },
];

export const findTool = (slug: string) => TOOLS.find((t) => t.slug === slug) ?? null;

/** Finds tools by what people type, such as "shrink pdf" or "cut mp3". */
const WORDS: Record<string, string> = {
  'merge-pdf': 'combine join pdf together', 'split-pdf': 'pdf pages extract delete remove rotate turn reorder organize cut separate', 'compress-pdf': 'pdf shrink reduce smaller size',
  'sign-pdf': 'pdf signature esign fill date', 'image-to-text': 'ocr scan read recognize photo picture pdf searchable', 'compress-image': 'photo picture jpg jpeg png webp heic shrink reduce smaller size kb',
  'crop-image': 'photo picture jpg jpeg png cut trim rotate turn straighten flip mirror circle round square', 'resize-image': 'photo picture jpg jpeg png scale pixels dimensions instagram passport', 'remove-background': 'photo picture bg cutout cut out transparent png eraser', 'image-upscaler': 'photo picture jpg jpeg png webp enlarge increase resolution quality enhance enhancer sharpen unblur bigger larger hd 4k 2x 4x ai',
  'compress-video': 'mp4 mov shrink reduce smaller size discord whatsapp email mb',
  'rotate-pdf': 'pdf turn sideways upside down orientation landscape', 'delete-pdf-pages': 'pdf remove page extract', 'mute-video': 'mp4 mov remove audio sound silent without strip', 'url-shortener': 'link short tiny qr code custom',
  'trim-video': 'mp4 mov cut clip shorten cutter', 'trim-audio': 'mp3 wav m4a song music sound cut cutter ringtone shorten',
};
export function searchTools(query: string): Tool[] {
  const words = query.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !['a', 'an', 'the', 'to', 'my', 'from'].includes(w));
  if (!words.length) return [];
  return TOOLS.filter((t) => {
    const all = `${t.name.toLowerCase()} ${WORDS[t.slug]}`.split(' ');
    return words.every((w) => all.some((x) => x.startsWith(w)));
  });
}
