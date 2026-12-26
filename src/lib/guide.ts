/**
 * The text under each converter. Everything here describes what this site's own engines do,
 * so when an engine changes, check the sentences about it.
 */
import { FORMATS, groupOf } from './formats.ts';
import { marked, pairAdvice, spoken, type Pair } from './pairs.ts';
import { settingsFor } from './settings.ts';

/** What a format is, and what opens it. */
export const FACTS: Record<string, string> = {
  jpg: 'JPG is the most common photo format. It keeps files small by dropping detail that is hard to see, so a little quality is lost each time a picture is saved. Every phone, computer and browser opens it.',
  png: 'PNG keeps every pixel exactly and can have a transparent background. That suits screenshots, logos and drawings, but makes photos large. Every browser and image program opens it.',
  webp: 'WebP was made by Google for websites. It is usually smaller than JPG or PNG at a similar quality, and it can be transparent or animated. Current browsers open it, but some older programs do not.',
  avif: 'AVIF is a newer format that often makes smaller files than JPG or WebP at a similar quality. Current browsers open it, but many other programs still cannot.',
  heic: 'HEIC is what iPhones have saved photos as since 2017. It takes about half the space of a similar JPG. Apple devices open it, Windows may need an extra download, and most browsers cannot show it.',
  gif: 'GIF is an old format for short, silent animations. It is limited to 256 colors in each frame, so photos look rough and files get large. Practically everything opens it.',
  svg: 'SVG describes a drawing with shapes instead of pixels, so it stays sharp at any size. Browsers and drawing programs open it, but many photo apps and upload forms do not accept it.',
  bmp: 'BMP is an old Windows format that stores pixels with little or no compression, so files are very large. Windows and most image programs open it.',
  tiff: 'TIFF is used for scans, printing and archives. It can hold several pages and usually keeps full quality. Photo and print programs open it, but most browsers do not.',
  ico: 'ICO holds one small picture in several sizes. Windows uses it for program icons, and websites use it for the icon in the browser tab.',
  mp4: 'MP4 is the standard format for sharing video. Phones, TVs, browsers and social networks all accept it.',
  mov: 'MOV is Apple’s QuickTime format, and what iPhones and Macs record. Apple devices play it. Players on Windows and Android may not, depending on the video inside.',
  webm: 'WebM is an open format made for websites. Current browsers play it, but many TVs and video editors do not.',
  mkv: 'MKV can hold many picture, sound and subtitle tracks in one file, which makes it popular for films and recordings. VLC and many TVs play it. Phones, browsers and video editors often do not.',
  avi: 'AVI is a Windows format from 1992. Its files are usually large by today’s standards. VLC and most Windows players open it, but phones and browsers usually do not.',
  wmv: 'WMV is Microsoft’s older Windows Media format. Windows plays it. Macs, phones and browsers usually need extra software.',
  flv: 'FLV was the format of Flash video, which older video sites used. Flash was switched off at the end of 2020, so browsers and phones no longer play it. VLC does.',
  mpg: 'MPG covers MPEG-1 and MPEG-2 video, found on DVDs, older cameras and TV recordings. Desktop players such as VLC open it, but phones and browsers usually do not.',
  '3gp': '3GP was made for early mobile phones, so the picture is usually small and heavily compressed. Most phones and VLC still play it.',
  mp3: 'MP3 is the best-known audio format. It keeps files small by dropping parts that are hard to hear. Practically every device and app plays it.',
  wav: 'WAV stores sound without compression. One minute of stereo takes about 10 MB. Every computer and audio editor opens it.',
  m4a: 'M4A is an MP4 file with only sound in it, usually AAC. iPhone voice memos use it. Apple devices, Android and current Windows play it, but some older players do not.',
  ogg: 'OGG is an open audio format that usually holds Vorbis sound. Games and Linux programs use it a lot. Android and VLC play it, but many Apple apps do not.',
  flac: 'FLAC makes sound files smaller without dropping anything, usually to a bit over half the size of a WAV. Most current phones, computers and music players open it.',
  opus: 'Opus is a modern open format that sounds good even in very small files. WhatsApp uses it for voice messages. Browsers, Android and VLC play it, but many music apps do not.',
  aac: 'AAC came after MP3 and sounds better at the same size. A plain .aac file holds only the sound stream, without the M4A wrapper that many apps expect.',
  wma: 'WMA is Microsoft’s older Windows Media audio format. Windows plays it. Phones and Macs usually need extra software.',
  aiff: 'AIFF is Apple’s counterpart to WAV: sound without compression, used in music production. Macs and audio editors open it.',
  amr: 'AMR was made for speech on mobile phones, and older phones use it for voice recordings. Files are tiny and sound like a phone call. VLC plays it, but most music apps do not.',
  pdf: 'PDF keeps pages looking the same on every device and printer, which also makes it hard to edit. Every computer, phone and browser opens it.',
  docx: 'DOCX is the format Word has used since 2007. Word, Google Docs, LibreOffice and Apple Pages open it.',
  md: 'Markdown is plain text with simple marks for headings, lists and links. README files and many note apps use it. Any text editor opens it.',
  html: 'HTML is the format of web pages. Every browser opens it, and any text editor can change it.',
  epub: 'EPUB is the standard e-book format. The text adapts to the size of the screen. Apple Books, Kobo and most reading apps open it, and Kindle accepts it through Send to Kindle.',
  txt: 'TXT is plain text without any formatting. Everything that shows text can open it.',
  xlsx: 'XLSX is the format Excel has used since 2007. It can hold several sheets, formulas and formatting. Excel, Google Sheets, LibreOffice and Apple Numbers open it.',
  csv: 'CSV is a table stored as plain text, with one row on each line and commas between the columns. Almost every program that handles data can read it.',
  tsv: 'TSV is a table stored as plain text with tabs between the columns, so commas inside the text cause no trouble. Spreadsheets and databases read it.',
  json: 'JSON is how most web services and apps exchange data. Lists and records can sit inside one another. Any text editor opens it.',
  xml: 'XML stores data between named tags. Older web services, RSS feeds and GPS tracks (GPX) use it. Any text editor opens it.',
  yaml: 'YAML stores data as indented text that is easy to read and edit. Tools such as Docker Compose and GitHub Actions use it for their settings.',
  toml: 'TOML is a settings format made of simple “name = value” lines. Rust’s Cargo and Python’s pyproject.toml use it.',
};

const LOSSY_IMAGE = ['jpg', 'heic', 'webp', 'avif'];
const LOSSLESS_AUDIO = ['wav', 'flac', 'aiff'];
const START_QUALITY: Record<string, number> = { jpg: 85, webp: 80, avif: 60 };
/** Formats whose video can be copied instead of converted. */
const COPYABLE = ['mp4', 'mov', 'mkv', '3gp', 'flv'];

/** What happens to a file on the way from one format to the other. */
export function changes({ from, to }: Pair): string[] {
  const A = FORMATS[from].label, B = FORMATS[to].label;
  const out: (string | false)[] = [];
  const kind = FORMATS[to].kind;

  switch (groupOf(from)) {
    case 'gif':
      if (['png', 'jpg'].includes(to)) { out.push(`To get the whole animation in a smaller file, convert the GIF to MP4 or WebP instead.`); break; }
      out.push(to === 'webp' ? 'Every frame is kept, so the WebP is animated too.' : `${B} files made from a GIF have no sound, because GIFs never have any.`);
      out.push('The first conversion takes longer, because the video engine (about 12 MB) has to download once.');
      break;

    case 'image':
      if (to === 'pdf') out.push('Each picture becomes one page that fits it exactly. You can pick A4 or US Letter pages instead.', 'Several pictures go into one PDF in the order shown, or into one PDF each.');
      else if (to === 'ico') out.push('The picture is fitted into a square without stretching it. A simple, square picture looks best at 16 pixels.');
      else if (to === 'gif') out.push('GIF is limited to 256 colors, so photos can look speckled. The result is one still picture, not an animation.');
      else if (from === 'svg') out.push('The drawing is turned into pixels, at least 512 on the longest side. Pick a larger size if you need one, and it is drawn sharp at that size.');
      else if (to in START_QUALITY) {
        out.push(LOSSY_IMAGE.includes(from)
          ? `The picture is saved again at quality ${START_QUALITY[to]}. Move the slider up for a better picture or down for a smaller file.`
          : `${B} files are usually much smaller, because detail that is hard to see is dropped. Keep the ${A} if you want to edit the picture later.`);
      } else if (LOSSY_IMAGE.includes(from)) out.push(`The ${B} is usually a larger file. It keeps the picture as it is now, but cannot bring back detail that the ${A} has already dropped.`);
      else if (from === 'bmp' && to === 'png') out.push('The picture stays exactly the same, and the file is usually much smaller.');
      else if (['tiff', 'bmp'].includes(to)) out.push(`The ${B} is saved without compression, so expect a large file.`);
      if (from === 'ico') out.push('Icons are small pictures, usually 256 pixels or less, so the result is small too.');
      out.push(
        to === 'bmp' && !['jpg', 'heic'].includes(from) && 'BMP cannot be see-through, so transparent areas turn white.',
        from === 'tiff' && (to === 'pdf' ? 'If the TIFF has several pages, all of them go into the PDF, in the size of the paper that was scanned.' : 'If the TIFF has several pages, only the first one is converted. To get them all, convert it to PDF first, then the PDF to pictures.'),
        from === 'webp' && to !== 'gif' && 'If the WebP is animated, only the first frame is saved.',
        ['jpg', 'heic'].includes(from) && `The place, date and camera details stored inside the ${A} are not copied, which is good for privacy.`,
      );
      break;

    case 'video':
      if (kind === 'audio') {
        out.push(
          to === 'wav' ? 'WAV does not compress the sound, so expect about 10 MB for each minute.' : to === 'flac' ? 'FLAC keeps the sound as it is in the video, but cannot make it better.' : `The sound is saved at 192 kbps. You can pick anything from 96 to 320.`,
          'If the video has no sound, the page tells you instead of saving an empty file.',
        );
        break;
      }
      if (to === 'gif') { out.push('The GIF starts out 480 pixels wide with 12 frames per second, which keeps the file manageable. You can change both, or use only the first seconds.'); break; }
      if (to === 'avi') out.push('The AVI gets MPEG-4 video and MP3 sound, which is what older players expect. For an old DVD player, pick its size under “Resolution”.');
      else if (to === 'mkv' && ['mp4', 'mov', 'webm'].includes(from)) out.push('MKV can hold almost any video, so the picture is normally copied as it is. That takes seconds and loses nothing.');
      else if ((['mp4', 'mov'].includes(to) && COPYABLE.includes(from)) || (from === 'flv' && to === 'mkv')) out.push('If the video inside is H.264, it is copied as it is. That takes seconds and loses nothing. Anything else is converted to H.264, which plays nearly everywhere.');
      else if (['mp4', 'mov', 'mkv'].includes(to)) out.push('The video is converted to H.264, which plays nearly everywhere.');
      else out.push('The video is converted from start to finish, so long videos take a while.');
      out.push(
        from === 'mpg' && 'DVDs and other MPEG-2 recordings often store each picture as two halves. They are put together again, so moving things do not get striped edges.',
        from === 'mkv' && 'Only the main picture and sound are kept. Other languages and subtitles are left out.',
        !['mp4', 'mov', 'webm', 'mkv', 'mpg', '3gp'].includes(from) && 'The first conversion takes longer, because the video engine (about 12 MB) has to download once.',
        'You can also lower the resolution, make the file smaller or remove the sound.',
      );
      break;

    case 'audio': {
      const before = LOSSLESS_AUDIO.includes(from), after = LOSSLESS_AUDIO.includes(to);
      if (before && after) out.push(to === 'flac' ? 'FLAC sounds the same and usually takes a bit over half the space.' : `The file gets larger, because ${B} does not compress the sound. It sounds the same.`);
      else if (before) out.push(`At 192 kbps the ${B} is only a fraction of the size and sounds the same to most people. You can pick anything from 96 to 320.`);
      else if (after) out.push(`The ${B} is a larger file. It keeps the sound as it is now, but cannot bring back what the ${A} has already dropped.`);
      else out.push(`Both formats drop a little sound to save space, so each conversion loses a bit. Pick 320 kbps to lose as little as possible.`);
      break;
    }

    case 'pdf':
      if (kind === 'image') out.push('Every page becomes its own picture. If there are several, they download together as one ZIP file.', 'The pictures have 150 dots per inch, which is good for screens. Pick 300 for printing.', 'Text in a picture can no longer be selected or searched.');
      else out.push('Lines that belong together are joined into paragraphs again.', 'Scanned pages are pictures of text, so there is nothing to convert. The tool “Image to text” can read them.');
      break;

    case 'document':
      out.push(
        to === 'pdf' && 'The pages are laid out afresh on A4 or US Letter paper. The text can still be selected and searched.',
        to === 'docx' && 'Headings, lists, tables and links become their Word versions, so you can keep editing.',
        to === 'md' && 'Headings, lists, links and tables are written as Markdown. Pictures stored inside the document are left out.',
        to === 'txt' && 'Only the words stay. Bold text, colors and pictures are dropped, and table columns are separated by tabs.',
        to === 'html' && 'You get one web page with a simple, readable style.',
        to === 'epub' && 'A new chapter starts at every main heading, so reading apps can show a table of contents.',
        from === 'epub' && 'Books with copy protection (DRM) cannot be converted.',
      );
      break;

    case 'data': {
      const table = ['csv', 'tsv', 'xlsx'];
      const [flat, toFlat] = [table.includes(from), table.includes(to) || to === 'pdf'];
      out.push(
        from === 'xlsx' && (to === 'pdf' ? 'If the workbook has several sheets, each one starts on a new page under its name.' : toFlat ? `If the workbook has several sheets, you get one ${B} file for each.` : 'If the workbook has several sheets, each one becomes a named list.'),
        from === 'xlsx' && 'Formulas are saved as their results. Colors, charts and other formatting are left out.',
        flat && from !== 'xlsx' && 'Codes such as 00701 keep their leading zeros.',
        from === 'csv' && 'Files with semicolons instead of commas are recognized too.',
        flat && !toFlat && 'The first row is used for the names of the fields.',
        !flat && toFlat && 'Fields inside other fields become columns such as address.city. If the file holds several lists, the longest one is used and the page tells you which.',
        !flat && !toFlat && `The ${B} holds the same data in the same order. Only the way it is written changes.`,
        from === 'xml' && !toFlat && 'Attributes get an @ in front of their name, so they can be told apart from tags.',
        (from === 'yaml' || from === 'toml') && 'Comments in the file are not carried over.',
        to === 'xml' && 'Lists become repeated tags.',
        to === 'toml' && 'TOML has no empty value, so empty fields are left out.',
        to === 'csv' && 'If Excel shows everything in one column, convert again with semicolons as the separator.',
        to === 'xlsx' && 'The first row is bold and stays in view when you scroll.',
        to === 'pdf' && 'The first row is repeated at the top of every page, and numbers line up on the right.',
        to === 'pdf' && 'Wide tables get smaller text and a page on its side. If that is not enough, they continue on more pages with the first column repeated.',
      );
    }
  }
  return out.filter((x) => x !== false);
}

export function steps({ from, to }: Pair): string[] {
  const A = FORMATS[from].label, B = FORMATS[to].label;
  const options = settingsFor(groupOf(from), to, 1).map((s) => s.label.charAt(0).toLowerCase() + s.label.slice(1).replace(/ \(.*\)/, ''));
  return [
    `Drop your ${A} files on the yellow area, or press Choose files. You can add many at once.`,
    `${B} is already selected.${options.length ? ` Below it you can change: ${options.join(', ')}.` : ''}`,
    'Press the Convert button, then Download. Several files download together as one ZIP file.',
  ];
}

/** The text search engines show under the link. They cut it off after about 160 characters. */
export function describe(pair: Pair): string {
  const start = `Convert ${spoken(pair.from)} to ${spoken(pair.to)} for free${marked(pair.to) ? ', without a watermark' : ' in your browser'}. Files are never uploaded.`;
  const more = [pairAdvice(pair.from, pair.to), ...changes(pair)].flatMap((t) => (t ? [t, t.split(/(?<=\.) /)[0]] : []));
  const fits = more.find((t) => start.length + t.length < 160);
  return fits ? `${start} ${fits}` : start;
}
