/**
 * Longer help for the most used converters. Every size comes from converting real files with this site (December 2026),
 * so measure again after changing an engine or a starting value. [Text](/page) makes a link.
 */
export interface Extra {
  /** When this conversion is the right one, and when another is better. */
  choose: string[];
  settings: string[];
  /** The first row of the table holds the headings. */
  sizes: { about: string; table: string[][]; note?: string };
  problems: [problem: string, answer: string][];
}

export const EXTRA: Record<string, Extra> = {
  'heic-to-jpg': {
    choose: [
      'Choose JPG when a website, an older program or a Windows PC refuses an iPhone photo, or when you do not know what the other person uses.',
      'Keep the HEIC files as your originals if you have room. They also hold the extra brightness that iPhones show on their own screens, which the JPG does not.',
      'For pictures on your own website, [HEIC to WebP](/heic-to-webp) makes smaller files.',
    ],
    settings: [
      'Quality 85 suits most photos. At normal size it is hard to tell from the original.',
      'Quality 95 makes sense for large prints or further editing. The file gets almost twice as big.',
      'If a form limits the file size, set the longest side to 1920 px before you lower the quality. That saves more and still looks good on a screen.',
    ],
    sizes: {
      about: 'One 12-megapixel photo from an iPhone 13 Pro Max:',
      table: [['File', 'Size'], ['HEIC original', '2.2 MB'], ['JPG, quality 70', '1.6 MB'], ['JPG, quality 85', '2.3 MB'], ['JPG, quality 95', '4.1 MB'], ['JPG, quality 85, 1920 px', '0.6 MB'], ['PNG', '21.8 MB']],
      note: 'With seven photos from the iPhone 8 to the 13 Pro Max, the JPG at quality 85 was between 23% smaller and 22% larger than the HEIC. HEIC packs photos better, so at the same size the JPG holds a little less detail.',
    },
    problems: [
      ['The photo cannot be opened', 'It is often only partly downloaded from iCloud. Open it on the iPhone first, so that the full version loads, then send or export it again.'],
      ['The JPG shows the wrong date', 'The date, place and camera details are not copied. Programs that sort by date then use the day you converted the photo.'],
      ['A Live Photo does not move', 'The HEIC file holds only the still picture. The moving part is a separate MOV file, which you can turn into [an MP4](/mov-to-mp4).'],
      ['The iPhone should take JPGs from the start', 'Open Settings, then Camera, then Formats, and pick Most Compatible. New photos are then saved as JPG.'],
    ],
  },

  'webp-to-png': {
    choose: [
      'Choose PNG when a program refuses WebP and you want to edit the picture or keep its transparent background.',
      'For a photo you only want to send or upload, [WebP to JPG](/webp-to-jpg) makes a much smaller file.',
      'The PNG is not sharper than the WebP. It is larger because it stores every pixel exactly, flaws included.',
    ],
    settings: ['Leave the longest side as it is if you want to edit the picture. Pick a smaller one if the PNG gets too large to upload.'],
    sizes: {
      about: 'Three pictures that were saved as WebP:',
      table: [['Picture', 'WebP', 'PNG', 'JPG'], ['Tree, 1024 × 772 px', '0.18 MB', '1.6 MB', '0.28 MB'], ['Game screenshot, 1600 × 900 px', '0.27 MB', '3.2 MB', '0.34 MB'], ['Building, 3648 × 2736 px', '0.47 MB', '9.3 MB', '0.97 MB']],
    },
    problems: [
      ['An animated WebP stands still', 'PNG files from this site are still pictures, so you get the first frame.'],
      ['The picture ends in .jpg or .png but does not open', 'Some websites send WebP under another name. Add the file anyway: this page looks at what is inside, not at the name.'],
      ['The PNG is too large', 'That is normal for photos. Use JPG for them, and keep PNG for logos, drawings and anything see-through.'],
    ],
  },

  'png-to-jpg': {
    choose: [
      'Choose JPG for photos and scans, or when a form only takes JPG or limits the file size.',
      'Keep screenshots, logos and drawings as PNG. JPG blurs sharp edges and letters, and the file can even get larger, as the table shows.',
      'For a small file with a transparent background, use [PNG to WebP](/png-to-webp).',
    ],
    settings: [
      'Quality 85 suits photos. For pictures with text in them go to 95, or the letters get fuzzy edges.',
      'Some forms limit the number of pixels as well as the file size. A longest side of 1920 or 1280 px usually passes.',
    ],
    sizes: {
      about: 'The same two pictures in three formats, with the starting settings of this site:',
      table: [['Picture', 'PNG', 'JPG', 'WebP'], ['Photo, 12 megapixels', '21.8 MB', '2.3 MB', '1.3 MB'], ['Screenshot, 1920 × 1080 px', '0.11 MB', '0.16 MB', '0.07 MB']],
    },
    problems: [
      ['The background turned white', 'JPG cannot be see-through. Keep the PNG, or use WebP if you need a smaller file.'],
      ['The JPG is larger than the PNG', 'The picture probably has large areas in one color, which PNG stores very well. Keep the PNG.'],
      ['There are blurry marks around letters', 'JPG does that to sharp edges. Convert again with a quality of 95, or stay with PNG.'],
    ],
  },

  'jpg-to-pdf': {
    choose: [
      'Choose PDF to send several photos as one file, such as receipts, homework or the pages of a signed form.',
      'The pages stay pictures. Text in them cannot be searched or copied, because this site does not read text from pictures.',
    ],
    settings: [
      '“Match each image” gives every photo a page of its own size, which works best on a screen.',
      'Pick A4 or US Letter for printing. Each photo then gets a narrow white border.',
      'Turn off “Put all images in one PDF” to get a separate PDF for each photo. The switch appears once you add a second one.',
    ],
    sizes: {
      about: 'Real photos, before and after:',
      table: [['Photos', 'JPG', 'PDF'], ['One from an iPhone 6', '2.0 MB', '1.6 MB'], ['Three in one PDF', '6.5 MB', '5.7 MB'], ['One without camera details', '2.3 MB', '2.3 MB']],
      note: 'Photos with camera details inside are turned the right way up and saved again in high quality. A JPG without them goes into the PDF unchanged.',
    },
    problems: [
      ['The pages are in the wrong order', 'Use the arrows next to each file before you convert. The PDF follows the order of the list.'],
      ['The PDF is too large for an email', 'Make the photos smaller first. Add them on the [home page](/), choose JPG with a longest side of 1920 px, and use the results for the PDF. That took the iPhone 6 photo from 2.0 to 0.5 MB.'],
      ['A photo lies on its side', 'The page follows the direction the camera has stored. Turn the photo in your gallery app, save it and add it again.'],
    ],
  },

  'pdf-to-jpg': {
    choose: [
      'Choose JPG to put a page into a slide or a post, or for a form that only takes pictures.',
      'For pages that are mostly text, [PDF to PNG](/pdf-to-png) is sharper. In the test below it was smaller too.',
      'To change the text, use [PDF to Word](/pdf-to-docx) instead.',
    ],
    settings: [
      '150 dpi reads well on a screen. Pick 300 for printing or for small print, and 96 for quick previews.',
      'An A4 page becomes 794 × 1123 pixels at 96 dpi, 1240 × 1754 at 150 and 2480 × 3508 at 300.',
    ],
    sizes: {
      about: 'A tax form with 8 pages, all pictures together:',
      table: [['File', 'Size'], ['PDF original', '0.2 MB'], ['JPG, 96 dpi', '2.0 MB'], ['JPG, 150 dpi', '3.7 MB'], ['JPG, 300 dpi', '9.3 MB'], ['PNG, 150 dpi', '2.6 MB']],
      note: 'A report with 32 pages went from 1.5 to 10.3 MB. Pictures of text pages are nearly always larger than the PDF.',
    },
    problems: [
      ['The PDF is locked with a password', 'Open it in a PDF reader with the password, print or save it as a new PDF, and add that one.'],
      ['You only need one page', 'All pages are converted. Open the ZIP file and take the one you need: the page number is in each name.'],
      ['Small print is hard to read', 'Convert again at 300 dpi.'],
    ],
  },

  'pdf-to-docx': {
    choose: [
      'Choose Word to correct or reuse the text of a PDF.',
      'It is the wrong tool if the page has to look the same afterwards, for example for a brochure or a form. Pictures are left out, and tables arrive as plain lines of text.',
      'If you only need the words, [PDF to TXT](/pdf-to-txt) is simpler to work with.',
    ],
    settings: [],
    sizes: {
      about: 'How much of the text arrives, tested with two public documents:',
      table: [['Document', 'Words in the PDF', 'In the Word file'], ['Report, 32 pages', '7,662', '7,648'], ['Tax form, 8 pages', '3,693', '3,689']],
      note: 'Only words with three letters or more were counted.',
    },
    problems: [
      ['The page says the PDF has no text', 'It is a scan, so its pages are pictures. You need a program that recognizes text (OCR). Google Drive can do it if you open the PDF with Google Docs, but that uploads the file to Google.'],
      ['Page numbers appear in the middle of the text', 'A PDF does not mark them as page numbers, so they arrive like any other line, and so do repeated headers. Find and Replace in Word removes repeated lines quickly.'],
      ['Some headings are normal text', 'A PDF does not say what a heading is, so this page goes by the size of the letters. Set the missing ones with the styles in Word.'],
    ],
  },

  'mov-to-mp4': {
    choose: [
      'Choose MP4 when a video from an iPhone or Mac does not play on a Windows PC, an Android phone or a TV, or when a website refuses it.',
      'Keep the MOV if you want to edit it on a Mac or an iPhone.',
    ],
    settings: [
      '“Same as original” is right if you only need another file type.',
      '“Smaller file” helps with email and chat apps. In the test it left about a fifth of the size.',
      '720p is enough for watching on a phone.',
    ],
    sizes: {
      about: 'A Full HD video of 42 seconds with H.264 inside:',
      table: [['File', 'Size'], ['MOV original', '82.6 MB'], ['MP4, same as original', '82.6 MB'], ['MP4, 720p', '15.3 MB'], ['MP4, smaller file', '17.4 MB'], ['MP4, smallest file', '9.5 MB']],
      note: 'A 3-second HEVC clip from an iPhone 14 Pro had to be converted fully and went from 5.2 to 3.1 MB.',
    },
    problems: [
      ['The conversion takes long', 'The video is probably HEVC, which iPhones call High Efficiency, so every frame has to be converted. A computer is much faster than a phone. Keep the tab open until it is done.'],
      ['The browser runs out of room', 'Long 4K videos can need more memory than a phone has. Pick 1080p or 720p, or use a computer.'],
      ['The iPhone should record videos that play everywhere', 'Open Settings, then Camera, then Formats, and pick Most Compatible. The highest settings, such as 4K at 60 frames per second, still need High Efficiency.'],
    ],
  },

  'mkv-to-mp4': {
    choose: [
      'Choose MP4 when a phone, TV or video editor does not open the MKV, for example a screen recording made with OBS.',
      'Keep the MKV if you want to switch between languages or subtitles. The free VLC player opens it on nearly every device.',
    ],
    settings: [
      '“Same as original” copies the video if it is H.264, so nothing is lost.',
      'Pick 720p or “Smaller file” if the video is too large to send. Then every frame is converted, which takes longer.',
    ],
    sizes: {
      about: 'A Full HD video of 42 seconds with H.264 inside:',
      table: [['File', 'Size'], ['MKV original', '82.6 MB'], ['MP4, same as original', '82.6 MB'], ['MP4, 720p', '15.3 MB'], ['MP4, smaller file', '17.4 MB']],
    },
    problems: [
      ['The subtitles are gone', 'Only the picture and one sound track are carried over. Keep the MKV, or play the MP4 together with a separate subtitle file.'],
      ['The wrong language plays', 'The page takes the sound track that the file treats as its main one. Another track cannot be picked here.'],
      ['It takes much longer than a few seconds', 'The video inside is not H.264. Newer films often use HEVC or AV1, which has to be converted frame by frame.'],
    ],
  },

  'mp4-to-mp3': {
    choose: [
      'Choose MP3 to listen to a talk, a lecture or an interview without the picture, on any player.',
      'If you want to edit the sound afterwards, use [MP4 to WAV](/mp4-to-wav). It is larger, but nothing more is dropped.',
    ],
    settings: [
      '96 kbps is enough for speech. An hour takes about 43 MB.',
      '192 kbps suits music. An hour takes about 86 MB.',
      '320 kbps cannot bring back what the sound in the video has already lost.',
    ],
    sizes: {
      about: 'The sound of a 42-second Full HD video:',
      table: [['File', 'Size'], ['MP4 original', '82.6 MB'], ['MP3, 192 kbps', '1.0 MB'], ['MP3, 320 kbps', '1.7 MB']],
      note: 'The size of an MP3 depends only on its length and quality, not on the size of the video.',
    },
    problems: [
      ['The page says the video has no sound', 'Many screen recordings are silent. Play the video with the volume up to check.'],
      ['The MP3 is too quiet', 'The volume stays as it is in the video. A free sound editor such as Audacity can raise it.'],
      ['You only need a part of it', 'The whole length is converted here. Cut the MP3 with [Trim audio](/trim-audio) afterwards.'],
    ],
  },

  'm4a-to-mp3': {
    choose: [
      'Choose MP3 for older car stereos, players and programs that do not know M4A, or when a website asks for it.',
      'Current phones and computers play M4A, so try the original first. Every conversion drops a little of the sound.',
    ],
    settings: [
      '96 kbps is enough for voice memos.',
      '192 kbps or more suits music.',
      'A higher number than the original has makes the file larger, but not better.',
    ],
    sizes: {
      about: 'A 42-second M4A recorded at 128 kbps:',
      table: [['File', 'Size'], ['M4A original', '0.68 MB'], ['MP3, 96 kbps', '0.51 MB'], ['MP3, 128 kbps', '0.68 MB'], ['MP3, 192 kbps', '1.0 MB']],
    },
    problems: [
      ['Getting a voice memo off the iPhone', 'Open Voice Memos, tap the recording, then the three dots, and share it or save it to Files. It arrives as an M4A file.'],
      ['A song from Apple Music does not convert', 'Songs downloaded with the subscription are copy protected and only play in Apple’s own app.'],
      ['The MP3 is larger than the M4A', 'Pick 128 kbps. That was the same size as the original in the test.'],
    ],
  },
};

/** Splits "see [this](/page)" into pieces of text and links. */
export const pieces = (text: string) =>
  text.split(/(\[[^\]]+\]\([^)]+\))/).filter(Boolean).map((part) => {
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    return link ? { text: link[1], href: link[2] } : { text: part, href: '' };
  });
