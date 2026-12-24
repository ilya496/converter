export type Kind = 'image' | 'video' | 'audio' | 'document' | 'data';
/** Files in one group share the same set of targets and are converted together. */
export type GroupKey = 'image' | 'gif' | 'video' | 'audio' | 'pdf' | 'document' | 'data';

export interface Format {
  id: string;
  label: string;
  name: string;
  kind: Kind;
  ext: string[];
  mime: string;
}

const f = (id: string, kind: Kind, name: string, mime: string, ext = [id], label = id.toUpperCase()): Format => ({
  id, kind, name, mime, ext, label,
});

export const FORMATS: Record<string, Format> = Object.fromEntries(
  [
    f('jpg', 'image', 'JPEG image', 'image/jpeg', ['jpg', 'jpeg', 'jpe', 'jfif']),
    f('png', 'image', 'PNG image', 'image/png', ['png', 'apng']),
    f('webp', 'image', 'WebP image', 'image/webp', ['webp'], 'WebP'),
    f('avif', 'image', 'AVIF image', 'image/avif'),
    f('heic', 'image', 'iPhone photo', 'image/heic', ['heic', 'heif', 'hif']),
    f('gif', 'image', 'GIF image', 'image/gif'),
    f('svg', 'image', 'SVG drawing', 'image/svg+xml'),
    f('bmp', 'image', 'Bitmap image', 'image/bmp', ['bmp', 'dib']),
    f('tiff', 'image', 'TIFF image', 'image/tiff', ['tiff', 'tif']),
    f('ico', 'image', 'Icon', 'image/x-icon', ['ico', 'cur']),

    f('mp4', 'video', 'MP4 video', 'video/mp4', ['mp4', 'm4v']),
    f('mov', 'video', 'QuickTime video', 'video/quicktime', ['mov', 'qt']),
    f('webm', 'video', 'WebM video', 'video/webm', ['webm'], 'WebM'),
    f('mkv', 'video', 'Matroska video', 'video/x-matroska'),
    f('avi', 'video', 'AVI video', 'video/x-msvideo'),
    f('wmv', 'video', 'Windows Media video', 'video/x-ms-wmv', ['wmv', 'asf']),
    f('flv', 'video', 'Flash video', 'video/x-flv'),
    f('mpg', 'video', 'MPEG video', 'video/mpeg', ['mpg', 'mpeg', 'vob', 'ts', 'mts', 'm2ts']),
    f('3gp', 'video', 'Phone video', 'video/3gpp', ['3gp', '3g2']),

    f('mp3', 'audio', 'MP3 audio', 'audio/mpeg'),
    f('wav', 'audio', 'WAV audio', 'audio/wav', ['wav', 'wave']),
    f('m4a', 'audio', 'M4A audio', 'audio/mp4', ['m4a', 'm4b', 'm4r']),
    f('ogg', 'audio', 'Ogg audio', 'audio/ogg', ['ogg', 'oga']),
    f('flac', 'audio', 'FLAC audio', 'audio/flac'),
    f('opus', 'audio', 'Opus audio', 'audio/ogg', ['opus'], 'Opus'),
    f('aac', 'audio', 'AAC audio', 'audio/aac'),
    f('wma', 'audio', 'Windows Media audio', 'audio/x-ms-wma'),
    f('aiff', 'audio', 'AIFF audio', 'audio/aiff', ['aiff', 'aif']),
    f('amr', 'audio', 'Voice recording', 'audio/amr'),

    f('pdf', 'document', 'PDF document', 'application/pdf'),
    f('docx', 'document', 'Word document', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ['docx', 'docm'], 'DOCX'),
    f('md', 'document', 'Markdown text', 'text/markdown', ['md', 'markdown', 'mdown'], 'Markdown'),
    f('html', 'document', 'Web page', 'text/html', ['html', 'htm', 'xhtml']),
    f('epub', 'document', 'E-book', 'application/epub+zip'),
    f('txt', 'document', 'Plain text', 'text/plain', ['txt', 'text', 'log']),

    f('xlsx', 'data', 'Excel spreadsheet', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ['xlsx', 'xlsm']),
    f('csv', 'data', 'Comma-separated table', 'text/csv'),
    f('tsv', 'data', 'Tab-separated table', 'text/tab-separated-values', ['tsv', 'tab']),
    f('json', 'data', 'JSON data', 'application/json', ['json', 'geojson']),
    f('xml', 'data', 'XML data', 'application/xml', ['xml', 'rss', 'gpx', 'kml']),
    f('yaml', 'data', 'YAML data', 'application/yaml', ['yaml', 'yml']),
    f('toml', 'data', 'TOML config', 'application/toml'),
  ].map((x) => [x.id, x]),
);

const byExt = new Map(Object.values(FORMATS).flatMap((x) => x.ext.map((e) => [e, x.id] as const)));
export const formatFromExt = (name: string): string | null => {
  const dot = name.lastIndexOf('.');
  return dot < 0 ? null : (byExt.get(name.slice(dot + 1).toLowerCase()) ?? null);
};

export const TARGETS: Record<GroupKey, string[]> = {
  image: ['jpg', 'png', 'webp', 'avif', 'pdf', 'gif', 'tiff', 'bmp', 'ico'],
  gif: ['mp4', 'webm', 'mov', 'webp', 'png', 'jpg'],
  video: ['mp4', 'webm', 'mov', 'mkv', 'avi', 'gif', 'mp3', 'wav', 'm4a', 'ogg', 'flac'],
  audio: ['mp3', 'wav', 'm4a', 'ogg', 'flac', 'opus'],
  pdf: ['jpg', 'png', 'docx', 'txt', 'md', 'html'],
  document: ['pdf', 'docx', 'html', 'md', 'txt', 'epub'],
  data: ['xlsx', 'csv', 'json', 'pdf', 'xml', 'yaml', 'tsv', 'toml'],
};

export const GROUP_NOUN: Record<GroupKey, [one: string, many: string]> = {
  image: ['image', 'images'],
  gif: ['GIF', 'GIFs'],
  video: ['video', 'videos'],
  audio: ['audio file', 'audio files'],
  pdf: ['PDF', 'PDFs'],
  document: ['document', 'documents'],
  data: ['data file', 'data files'],
};

export function groupOf(format: string): GroupKey {
  if (format === 'gif') return 'gif';
  if (format === 'pdf') return 'pdf';
  return FORMATS[format].kind;
}

/** Re-saving in the same format is useful for media (smaller, resized) but pointless for text and data. */
export const canResave = (group: GroupKey) => group === 'image' || group === 'video' || group === 'audio';

export function targetsFor(format: string): string[] {
  const group = groupOf(format);
  return TARGETS[group].filter((t) => t !== format || canResave(group));
}

const DEFAULTS: Record<string, string> = {
  jpg: 'png', svg: 'png', ico: 'png', webp: 'png',
  gif: 'mp4', mp4: 'mp3', mp3: 'wav', pdf: 'jpg',
  csv: 'xlsx', tsv: 'csv', xlsx: 'csv', json: 'csv', xml: 'json', yaml: 'json', toml: 'json',
  docx: 'pdf', md: 'pdf', html: 'pdf', txt: 'pdf', epub: 'pdf',
};
const KIND_DEFAULT: Record<Kind, string> = { image: 'jpg', video: 'mp4', audio: 'mp3', document: 'pdf', data: 'csv' };

export const defaultTarget = (format: string) => DEFAULTS[format] ?? KIND_DEFAULT[FORMATS[format].kind];
