/**
 * Longer help for the most used converters and tools. Every number comes from using this site with real files (December 2026),
 * so measure again after changing an engine or a starting value. [Text](/page) makes a link.
 */
export interface Facts {
  about: string;
  /** The first row holds the headings. */
  table: string[][];
  note?: string;
}
export interface Extra {
  /** When this is the right page, and when another is better. */
  choose: string[];
  settings: string[];
  sizes: Facts;
  /** A second table, in words. */
  compare?: Facts & { title: string };
  /** Common jobs from start to finish. */
  guides?: { title: string; steps: string[] }[];
  problems: [problem: string, answer: string][];
}

export const EXTRA: Record<string, Extra> = {
  'heic-to-jpg': {
    choose: [
      'Choose JPG when a website, an older program or a Windows PC refuses an iPhone photo, or when you do not know what the other person uses.',
      'Keep the HEIC files as your originals if you have room. They also hold the extra brightness that iPhones show on their own screens, which the JPG does not.',
      'For pictures on your own website, [HEIC to WebP](/heic-to-webp) makes smaller files. To put several photos into one document, use [HEIC to PDF](/heic-to-pdf).',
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
    guides: [
      { title: 'Convert all photos of a trip at once', steps: [
        'Drag the whole folder onto this page. Videos in it get a card of their own, so nothing is mixed up.',
        'Set the quality once. It counts for all photos.',
        'Press Convert, then Download. You get one ZIP file with all the JPGs.',
        'On Windows, right-click the ZIP file and choose Extract All. On a Mac, double-click it.',
      ] },
      { title: 'Make the iPhone take JPGs from now on', steps: [
        'Open Settings, tap Camera, then Formats.',
        'Pick Most Compatible. New photos are then saved as JPG and need more room.',
        'Photos you took before stay HEIC. Convert those here.',
      ] },
      { title: 'Get JPGs when you copy photos by cable', steps: [
        'On the iPhone, open Settings, tap Apps, then Photos.',
        'Scroll down to “Transfer to Mac or PC” and pick Automatic. With “Keep Originals” you always get HEIC files.',
        'Connect the phone and copy the photos as usual. They are usually turned into JPGs on the way.',
      ] },
      { title: 'Make a photo fit an upload form', steps: [
        'Read what the form allows. Most name a size in MB or KB.',
        'If it names megabytes, set the longest side to 1920 px here. The test photo went from 2.2 to 0.6 MB.',
        'If it names an exact size such as 200 KB, open the photo in [Compress image](/compress-image) instead. It takes HEIC files too, and you type the size.',
      ] },
    ],
    problems: [
      ['The photo cannot be opened', 'It is often only partly downloaded from iCloud. Open it on the iPhone first, so that the full version loads, then send or export it again.'],
      ['Windows says that you need an extension', 'The Photos app cannot show HEIC until you add an extension from the Microsoft Store. If you convert the photo here, you do not need it.'],
      ['I renamed the file to .jpg and it still does not open', 'A new name does not change what is inside. The file is still HEIC. Convert the photo to get a real JPG.'],
      ['The JPG shows the wrong date', 'The date, place and camera details are not copied. Programs that sort by date then use the day you converted the photo.'],
      ['A Live Photo does not move', 'The HEIC file holds only the still picture. The moving part is a separate MOV file, which you can turn into [an MP4](/mov-to-mp4).'],
      ['The files end in .heif, not .heic', 'HEIF is the name of the whole family of formats, and HEIC is the kind iPhones use. This page takes both.'],
    ],
  },

  'webp-to-png': {
    choose: [
      'Choose PNG when a program refuses WebP and you want to edit the picture or keep its transparent background.',
      'For a photo you only want to send or upload, [WebP to JPG](/webp-to-jpg) makes a much smaller file.',
      'The PNG is not sharper than the WebP. It is larger because it stores every pixel exactly, flaws included.',
      'For the small icon in a browser tab, use [WebP to ICO](/webp-to-ico).',
    ],
    settings: [
      'Leave the longest side as it is if you want to edit the picture.',
      'Pick a smaller one if the PNG gets too large to upload. At 800 px, a picture of 1280 × 720 px went from 2.1 to 0.9 MB.',
    ],
    sizes: {
      about: 'Four pictures that were saved as WebP:',
      table: [['Picture', 'WebP', 'PNG', 'JPG'], ['Tree, 1024 × 772 px', '0.18 MB', '1.6 MB', '0.28 MB'], ['Game screenshot, 1600 × 900 px', '0.27 MB', '3.2 MB', '0.34 MB'], ['Building, 3648 × 2736 px', '0.47 MB', '9.3 MB', '0.97 MB'], ['Dice without a background, 800 × 600 px', '0.15 MB', '0.29 MB', '0.03 MB']],
      note: 'The dice show why PNG is the right choice for cutouts: it keeps them see-through. The JPG is smaller, but has a white box around the dice.',
    },
    guides: [
      { title: 'Save a picture from a website as PNG', steps: [
        'Right-click the picture and choose “Save image as”. It often arrives as WebP, even if the page shows it as a PNG or JPG.',
        'Drop the saved file on this page. PNG is already picked.',
        'Press Convert, then Download.',
        'Check who owns the picture before you publish it anywhere. Converting it does not change that.',
      ] },
      { title: 'Keep the see-through background of a logo', steps: [
        'Convert the logo to PNG, not to JPG.',
        'Open the PNG in the program where you need it and place it on a colored area.',
        'If there is a white box around it, the white was already in the WebP. Take it out with [Remove background](/remove-background).',
      ] },
      { title: 'Get the PNG below a size limit', steps: [
        'Pick a smaller longest side first. A website rarely needs more than 1920 px, and a logo rarely more than 800.',
        'If it is still too large, open the PNG in [Compress image](/compress-image) and type the size you need.',
        'For photos, change to JPG. In the tests it was six to ten times smaller than the PNG.',
      ] },
    ],
    problems: [
      ['An animated WebP stands still', 'PNG files from this site are still pictures, so you get the first frame.'],
      ['The picture ends in .jpg or .png but does not open', 'Some websites send WebP under another name. Add the file anyway: this page looks at what is inside, not at the name.'],
      ['Changing the name to .png did not help', 'A new name does not change what is inside. Some programs open the file anyway, others report an error. Convert it to get a real PNG.'],
      ['The PNG is too large', 'That is normal for photos. Use JPG for them, and keep PNG for logos, drawings and anything see-through.'],
      ['The see-through area looks black', 'The PNG is fine, but the program does not show transparency. Some photo viewers and chat apps put black behind it.'],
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
      'The pages stay pictures, so their text cannot be searched or copied. If you need that, use [Image to text](/image-to-text), which can save a searchable PDF.',
      'To mix photos with PDFs you already have, use [Merge PDF](/merge-pdf). It takes both.',
    ],
    settings: [
      '“Match each image” gives every photo a page of its own size, which works best on a screen.',
      'Pick A4 or US Letter for printing. Each photo then gets a narrow white border.',
      'Turn off “Put all images in one PDF” to get a separate PDF for each photo. The switch appears once you add a second one.',
    ],
    sizes: {
      about: 'Real photos, before and after:',
      table: [['Photos', 'JPG', 'PDF'], ['One from an iPhone 6', '2.0 MB', '1.6 MB'], ['One from an iPhone 12', '4.5 MB', '3.9 MB'], ['Three in one PDF', '10.3 MB', '9.3 MB'], ['One without camera details', '2.3 MB', '2.3 MB']],
      note: 'Photos with camera details inside are turned the right way up and saved again in high quality. A JPG without them goes into the PDF unchanged.',
    },
    compare: {
      title: 'If the PDF is too large',
      about: 'The PDF with three photos after a visit to Compress PDF:',
      table: [['Level', 'Size'], ['Before', '9.3 MB'], ['Sharper', '5.6 MB'], ['Balanced', '4.4 MB'], ['Small', '3.0 MB'], ['Smallest', '1.2 MB']],
      note: 'Open [Compress PDF](/compress-pdf) with your new PDF, and it shows all four sizes at once.',
    },
    guides: [
      { title: 'Turn a paper document into a PDF', steps: [
        'Put the paper on a darker table near a window. Photograph every page straight from above, without your own shadow on it.',
        'Cut off the table with [Crop image](/crop-image). It can also straighten a crooked photo.',
        'Add the pictures here and put them in order with the arrows.',
        'Pick A4 or US Letter, press Convert, and read through the PDF once before you send it.',
      ] },
      { title: 'Scan with an iPhone, without photos', steps: [
        'Open the Files app, tap the More button (three dots), then Scan Documents.',
        'Hold the phone over the page until it is captured. Drag the corners if needed, and tap Keep Scan.',
        'Scan the other pages, then save. The scan is a PDF already, so there is nothing to convert.',
      ] },
      { title: 'Send the PDF by email', steps: [
        'Check its size. Gmail, Outlook.com and Yahoo Mail take up to 25 MB in one message, and iCloud Mail takes 20 MB.',
        'Phone photos often have 2 to 5 MB each, so a message is full after five to twelve of them.',
        'If it is too large, make it smaller with [Compress PDF](/compress-pdf). “Balanced” halved the test file.',
      ] },
    ],
    problems: [
      ['The pages are in the wrong order', 'Use the arrows next to each file before you convert. The PDF follows the order of the list.'],
      ['A photo lies on its side', 'The page follows the direction the camera has stored. Turn the photo in your gallery app and add it again, or turn the page in [Rotate PDF](/rotate-pdf).'],
      ['There is a white border around my photo', 'That comes from the A4 or US Letter page. Pick “Match each image” to get rid of it.'],
      ['The pages have different sizes', 'With “Match each image”, a large photo makes a large page. Pick A4 or US Letter to make them all the same.'],
      ['I forgot a photo', 'Add the finished PDF and the photo to [Merge PDF](/merge-pdf), and drag the photo to its place.'],
      ['The form only takes JPG, not PDF', 'Then upload the photos themselves. To get pictures back out of a PDF, use [PDF to JPG](/pdf-to-jpg).'],
    ],
  },

  'pdf-to-jpg': {
    choose: [
      'Choose JPG to put a page into a slide or a post, or for a form that only takes pictures.',
      'For pages that are mostly text, [PDF to PNG](/pdf-to-png) is sharper. In the test below it was smaller too.',
      'To change the text, use [PDF to Word](/pdf-to-docx) instead. In a picture, text can no longer be selected.',
      'Answers in form fields and signatures on the page show up in the picture.',
    ],
    settings: ['150 dpi reads well on a screen. Pick 300 for printing or for small print, and 96 for quick previews.'],
    sizes: {
      about: 'A tax form with 8 pages, all pictures together:',
      table: [['File', 'Size'], ['PDF original', '0.2 MB'], ['JPG, 96 dpi', '2.0 MB'], ['JPG, 150 dpi', '3.7 MB'], ['JPG, 300 dpi', '9.3 MB'], ['PNG, 150 dpi', '2.6 MB']],
      note: 'A picture book with 200 pages went from 40.8 to 34.7 MB at 96 dpi, 68.1 MB at 150 and 202 MB at 300. That took about half a minute on a desktop computer.',
    },
    compare: {
      title: 'How many pixels you get',
      about: 'For a page in A4:',
      table: [['Sharpness', 'Pixels', 'Good for'], ['96 dpi', '794 × 1123', 'Previews, chats'], ['150 dpi', '1240 × 1754', 'Slides, websites, reading on a screen'], ['300 dpi', '2480 × 3508', 'Printing, small print, cutting out a detail']],
    },
    guides: [
      { title: 'Turn a single page into a picture', steps: [
        'Open the PDF in [Split PDF](/split-pdf) and click the page you need.',
        'Save it. You get a PDF with just that page.',
        'Add this new PDF here and convert it. You get one JPG, without a ZIP file around it.',
      ] },
      { title: 'Put a page into PowerPoint or Word', steps: [
        'Convert at 150 dpi for a slide, or at 300 dpi for a document that will be printed.',
        'In PowerPoint or Word, choose Insert, then Pictures, and pick the JPG.',
        'If letters look rough, convert the page to [PNG](/pdf-to-png) instead.',
      ] },
      { title: 'Cut a chart or a photo out of a page', steps: [
        'Convert the PDF at 300 dpi, so that the detail has enough pixels.',
        'Open the picture of the page in [Crop image](/crop-image) and drag across the part you want.',
        'Save it. The part stays as sharp as it was.',
      ] },
    ],
    problems: [
      ['The PDF is locked with a password', 'Open it in [Split PDF](/split-pdf) with the password, press All and save the pages. The copy has no password, so you can convert it here.'],
      ['The pictures come as a ZIP file', 'A PDF with several pages gives several pictures. On Windows, right-click the ZIP file and choose Extract All. On an iPhone, tap it in the Files app.'],
      ['Small print is hard to read', 'Convert again at 300 dpi.'],
      ['There are grey specks around the letters', 'JPG does that to sharp edges. Use [PDF to PNG](/pdf-to-png) for pages with a lot of text.'],
      ['The pictures are much larger than the PDF', 'That is normal. A PDF stores text as letters, and a picture stores every pixel of the page. Pick 96 dpi if they only need to be readable.'],
      ['Which picture is which page?', 'The page number is in each name, for example “report - page 07.jpg”.'],
    ],
  },

  'pdf-to-docx': {
    choose: [
      'Choose Word to correct or reuse the text of a PDF.',
      'It is the wrong tool if the page has to look the same afterwards, for example for a brochure or a form.',
      'If you have Word on your computer, try to open the PDF there first, with File, then Open. Word also tries to copy the layout, which this page does not. Microsoft says it works best with files that are mostly text.',
      'If you only need the words, [PDF to TXT](/pdf-to-txt) is simpler to work with.',
    ],
    settings: [],
    sizes: {
      about: 'How much of the text arrives, tested with four public documents:',
      table: [['Document', 'Words in the PDF', 'Found in Word'], ['Tax form, 8 pages', '3,690', '100%'], ['Picture book, 200 pages', '18,672', '98.6%'], ['Tax booklet, 126 pages', '58,077', '99.6%'], ['Tax guide, 142 pages in three columns', '112,108', '99.8%']],
      note: 'Only words with three letters or more were counted. Words that were split at the end of a line are put together again.',
    },
    compare: {
      title: 'What arrives in the Word file',
      about: 'So that you know before you start:',
      table: [['In the PDF', 'In Word'], ['Text', 'Yes, joined into paragraphs, also on pages with columns'], ['Headings', 'Yes, found by the size of the letters'], ['Lists', 'Bullets become real lists. Numbers stay as typed text'], ['Tables', 'The words, but as plain lines'], ['Links', 'The words, but nothing to click'], ['Bold, italic, colors, fonts', 'No'], ['Pictures and charts', 'No'], ['Headers, page numbers', 'As normal lines between the text']],
    },
    guides: [
      { title: 'Correct a text and send it back as a PDF', steps: [
        'Convert the PDF here and open the result in Word, Google Docs or LibreOffice.',
        'Make your changes and set the bold parts again where you need them.',
        'Save it as a PDF from the same program. In Word, use File, Save a Copy, and pick PDF as the type.',
      ] },
      { title: 'Add a few words without changing the page', steps: [
        'You do not need Word for that. Open the PDF in [Sign PDF](/sign-pdf).',
        'Press Text, type your words and drag them into place. Form fields can be filled in directly.',
        'Save the PDF. Everything else on the page stays as it was.',
      ] },
      { title: 'Get the text out of a scan', steps: [
        'Open the PDF in [Image to text](/image-to-text). It reads the letters in the picture, on your own device.',
        'Pick the language of the text, then compare a few lines with the scan.',
        'Press Word to save the text as a Word file.',
      ] },
      { title: 'Take the pictures along', steps: [
        'Convert the same PDF to [PNG](/pdf-to-png) at 300 dpi.',
        'Cut out each picture with [Crop image](/crop-image).',
        'In Word, put them back with Insert, then Pictures.',
      ] },
    ],
    problems: [
      ['The page says the PDF has no text', 'It is a scan, so its pages are pictures. [Image to text](/image-to-text) can read them and save a Word file.'],
      ['The PDF is locked with a password', 'Open it in [Split PDF](/split-pdf) with the password, press All and save the pages. The copy has no password, so you can convert it here.'],
      ['The text is full of strange signs', 'Some PDFs do not store which letter each shape stands for. Copying from a PDF reader gives the same signs. Convert the pages to [PNG](/pdf-to-png) and read those with [Image to text](/image-to-text).'],
      ['Page numbers appear in the middle of the text', 'A PDF does not mark them as page numbers, so they arrive like any other line, and so do repeated headers. Find and Replace in Word removes repeated lines quickly.'],
      ['Some headings are normal text', 'A PDF does not say what a heading is, so this page goes by the size of the letters. Set the missing ones with the styles in Word.'],
      ['A sentence is cut in two', 'Lines are joined when they look like one paragraph, and sometimes that guess is wrong. Put the cursor at the end of the first part and press Delete.'],
    ],
  },

  'docx-to-pdf': {
    choose: [
      'Choose this page if you have no Word at hand, for example on a phone or a borrowed computer, or to convert many files at once. It suits letters, reports, homework and other plain text.',
      'If the page has to look exactly as in Word, make the PDF there. Use File, Save a Copy, and pick PDF as the type. In Word on the web, use File, Print, and pick “Save as PDF” as the printer.',
      'A document in Google Docs does not need a converter. Use File, Download, PDF Document.',
    ],
    settings: ['Pick A4 or US Letter. The page size and the margins that are set in Word are not used.'],
    sizes: {
      about: 'Three public Word files:',
      table: [['Document', 'Word', 'PDF', 'Pages'], ['Guide with pictures and its own fonts', '1.31 MB', '0.08 MB', '7'], ['Form with many tables', '0.07 MB', '0.12 MB', '16'], ['A single table', '0.03 MB', '0.02 MB', '1']],
      note: 'The guide shrank so much because its fonts are left out. The PDF uses one clean font of its own.',
    },
    compare: {
      title: 'What arrives in the PDF',
      about: 'Tested with a Word file that holds one of everything:',
      table: [['In Word', 'In the PDF'], ['Headings, links', 'Yes'], ['Bold, italic, underlined, crossed out', 'Yes'], ['Lists', 'Yes, but the numbers start again at 1 after a table or a paragraph in between'], ['Tables, also with joined cells', 'Yes, without colors'], ['Pictures', 'Yes, each on a line of its own'], ['Footnotes', 'Yes, all together at the end'], ['Text boxes', 'The words, as normal text'], ['Tracked changes', 'As if all were accepted'], ['Fonts, text sizes, colors, centered lines', 'No'], ['Headers and footers', 'No, but pages are numbered'], ['Columns, page breaks, sideways pages', 'No'], ['Comments, equations, hidden text', 'No']],
    },
    guides: [
      { title: 'Convert and sign a letter', steps: [
        'Drop the Word file here, press Convert, then Download.',
        'Open the PDF in [Sign PDF](/sign-pdf). Draw your signature, type it, or use a photo of it.',
        'Drag it into place and save.',
      ] },
      { title: 'Make one PDF from several Word files', steps: [
        'Add all of them here at once and convert them. They download together as a ZIP file.',
        'Unpack the ZIP file and add the PDFs to [Merge PDF](/merge-pdf).',
        'Drag them into order and save one PDF. It gets a bookmark for each file.',
      ] },
      { title: 'Check the PDF before you send it', steps: [
        'Read the message under the finished file. It says if equations, headers or footers were left out.',
        'Look at numbered lists and at the page where a new chapter should start.',
        'If something important is missing, make the PDF in Word or upload the file to Google Docs, which copies more of the layout.',
      ] },
    ],
    problems: [
      ['The logo or address at the top is missing', 'It is in the header, which is left out. In Word, copy it into the text of the first page, or make the PDF in Word itself.'],
      ['The numbers of my list are wrong', 'After a table or a paragraph in between, a list starts again at 1. For contracts and other texts that refer to their numbers, make the PDF in Word.'],
      ['Some characters show as boxes', 'The font has Latin, Greek and Cyrillic letters. Chinese, Arabic, emoji, arrows and check boxes are missing, and the page tells you when that happens.'],
      ['The table of contents shows wrong pages', 'It keeps the page numbers from Word, but the pages are laid out afresh. Take it out of the document, or make the PDF in Word.'],
      ['My file ends in .doc', 'That is the format from before 2007, which is not supported. Open it in Word, Google Docs or LibreOffice and save it as .docx.'],
      ['The document could not be opened', 'It may have a password. In Word, choose File, Info, Protect Document, then Encrypt with Password. Empty the box, save the file and add it again.'],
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
      'If you need only a part of the video, start with [Trim video](/trim-video). It can save the part as MP3 right away.',
    ],
    settings: [
      '96 kbps is enough for speech.',
      '192 kbps suits music, and it is the starting value.',
      '320 kbps cannot bring back what the sound in the video has already lost.',
    ],
    sizes: {
      about: 'The sound of a 42-second Full HD video:',
      table: [['File', 'Size'], ['MP4 original', '82.6 MB'], ['MP3, 192 kbps', '1.0 MB'], ['MP3, 320 kbps', '1.7 MB']],
      note: 'The size of an MP3 depends only on its length and quality, not on the size of the video.',
    },
    compare: {
      title: 'How large your MP3 will be',
      about: 'You can work it out before you start:',
      table: [['Length', '96 kbps', '192 kbps', '320 kbps'], ['Song, 3.5 minutes', '2.5 MB', '5 MB', '8.4 MB'], ['Podcast, 30 minutes', '22 MB', '43 MB', '72 MB'], ['Lecture, 90 minutes', '65 MB', '130 MB', '216 MB']],
    },
    guides: [
      { title: 'Take a lecture with you', steps: [
        'Drop the recording here and pick 96 kbps. A 90-minute talk then takes about 65 MB.',
        'Convert it and copy the MP3 to your phone. You can also open this page on the phone and convert it there.',
        'To listen faster, open the MP3 in [Trim audio](/trim-audio) and raise the speed. Voices keep their pitch.',
      ] },
      { title: 'Save one song or one answer from a long video', steps: [
        'Open the video in [Trim video](/trim-video).',
        'Pull the yellow handles to the start and the end of the part.',
        'Under “Save as”, choose “MP3, only the sound”, then save.',
      ] },
      { title: 'Make a quiet recording louder', steps: [
        'Open the video in [Trim video](/trim-video) and move the volume above 100%. It goes up to 300%.',
        'Play it. The sound wave shows how loud it gets.',
        'If it crackles, go back a little. Then save it as MP3.',
      ] },
    ],
    problems: [
      ['The page says the video has no sound', 'Many screen recordings are silent. Play the video with the volume up to check.'],
      ['I only have a link to a video', 'This page works with files on your device. It does not download videos or music from other websites.'],
      ['The MP3 is too quiet', 'The volume stays as it is in the video. You can raise it in [Trim video](/trim-video) or [Trim audio](/trim-audio).'],
      ['The wrong language plays', 'If the video holds several sound tracks, the main one is used.'],
      ['The title and artist are missing', 'Videos rarely hold them. Add them in your music program, for example in the details of the song.'],
      ['It stops on the phone', 'Very long videos can need more memory than a phone has. Try it on a computer, and keep the tab open until it is done.'],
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

  'merge-pdf': {
    choose: [
      'Use it for an application, a set of invoices, or chapters that came as separate files.',
      'Pictures can go in between. Each one becomes a page in A4, or in US Letter if your browser is set to the US, Canada or Mexico.',
      'If you only have photos, [JPG to PDF](/jpg-to-pdf) lets you pick the page size.',
      'To add a signature at the end, merge first and then use [Sign PDF](/sign-pdf).',
    ],
    settings: [
      '“Files” moves whole documents. “Every page” shows all pages, so that you can move, turn or remove a single one.',
      '“Page numbers” writes new numbers at the bottom, from the first page to the last. Leave it off if the pages have numbers already.',
      '“Sort by name” puts scan-2 before scan-10, as you would expect.',
    ],
    sizes: {
      about: 'Three merges, with all parts added up:',
      table: [['Files', 'Before', 'Merged'], ['Color scan, form and a guide, 142 pages', '16.3 MB', '15.2 MB'], ['Form and two phone photos', '8.5 MB', '7.6 MB'], ['The same form twice', '0.46 MB', '0.22 MB']],
      note: 'The first one took 4 seconds on a desktop computer.',
    },
    compare: {
      title: 'What happens to your pages',
      about: 'Pages are copied, not converted. A few things around them change:',
      table: [['In your files', 'In the merged PDF'], ['Text, pictures, links', 'The same as before'], ['Pages of different sizes', 'Each one keeps its size and direction'], ['Answers in form fields', 'They stay, but can no longer be changed'], ['Bookmarks', 'Replaced by one for each file'], ['Password', 'Gone. You need it once, to open the file'], ['Certified digital signature', 'The picture may stay, but the signature is no longer valid']],
    },
    guides: [
      { title: 'Put an application together', steps: [
        'Add the letter, the CV and the certificates. Photos of certificates work too.',
        'Drag them into order, with the letter first.',
        'Switch to “Every page” and remove empty pages or old cover sheets.',
        'Save the PDF. If the website sets a limit, run it through [Compress PDF](/compress-pdf).',
      ] },
      { title: 'Replace one page of a PDF', steps: [
        'Add the PDF and the file with the new page.',
        'Switch to “Every page”. Remove the old page with the X in its corner.',
        'Drag the new page to that place and save.',
      ] },
      { title: 'Print several documents on both sides', steps: [
        'If a document has an odd number of pages, the next one would start on its back.',
        'Switch to “Every page” and press “Add empty page”. The empty page appears at the end.',
        'Drag it behind the last page of the odd document, then save and print.',
      ] },
      { title: 'Take a merged PDF apart again', steps: [
        'Open it in [Split PDF](/split-pdf) and choose “Cut apart”.',
        'Press the button that cuts at the chapters. Every file you merged here counts as one.',
        'Save. The parts get the names of the old files.',
      ] },
    ],
    problems: [
      ['The form can no longer be filled in', 'Forms are fixed when files are merged, because two forms often use the same names for their fields. Fill them in first, then merge.'],
      ['One file was left out', 'The page names the file and the reason. It is often only partly downloaded. Download it again and add it once more.'],
      ['The pages have different sizes on paper', 'Choose “Fit” or “Fit to page” in the print window. The PDF itself keeps the size of every page.'],
    ],
  },

  'compress-pdf': {
    choose: [
      'Use it for color scans and for PDFs made from photos. They hold large pictures and shrink the most.',
      'A PDF that was saved from Word or Excel is mostly text and usually small already. The page tells you so, and you keep the original.',
      'Office scanners often save black and white pages in a very tight form. Those do not get smaller here either.',
      'Files made for a printing house often store pictures in print colors (CMYK). These pictures are left as they are, so such a file hardly shrinks.',
    ],
    settings: [
      'Start with “Balanced”. For files below 40 MB, all four sizes are worked out for you, so you can compare them before you download.',
      'Zoom into the smallest print in the preview before you pick “Small” or “Smallest”.',
    ],
    sizes: {
      about: 'Four files at each level, in MB: a color scan with 8 pages, a PDF with three photos, a picture book made for printing with 200 pages, and a tax guide with 142 pages of text.',
      table: [['Level', 'Scan', 'Photos', 'Print', 'Text'], ['Before', '11.7', '9.3', '40.8', '3.1'], ['Sharper', '4.9', '5.6', '38.7', '3.1'], ['Balanced', '2.1', '4.4', '38.7', '3.1'], ['Small', '0.8', '3.0', '38.3', '3.1'], ['Smallest', '0.3', '1.2', '38.1', '3.1']],
      note: 'The scan was made from form pages, saved as color pictures with 300 dots per inch, the way an office scanner does it.',
    },
    compare: {
      title: 'What the levels do',
      about: 'Each level sets how many pixels a picture may have for each inch of the page:',
      table: [['Level', 'Pixels per inch', 'Good for'], ['Sharper', '220', 'Printing'], ['Balanced', '150', 'Screens and email'], ['Small', '96', 'Reading on a screen. In the test, normal text stayed easy to read'], ['Smallest', '64', 'Strict limits. The text of a scan gets fuzzy']],
      note: 'Text that is real text, and not part of a picture, stays sharp at every level.',
    },
    guides: [
      { title: 'Get a scan under 2 MB', steps: [
        'Drop the scan here and look at the size next to each level.',
        'Pick the first level below your limit. Eight color pages went from 11.7 to 2.1 MB with “Balanced” and to 0.8 MB with “Small”.',
        'Go to the page with the smallest print and check that you can still read it.',
        'If the limit is stricter than that, send the document in parts with [Split PDF](/split-pdf).',
      ] },
      { title: 'Send a PDF by email', steps: [
        'Know the limit. Gmail, Outlook.com and Yahoo Mail take up to 25 MB in one message, and iCloud Mail takes 20 MB.',
        'All attachments of a message count together, and the other side may have a lower limit. With 10 MB you are usually safe.',
        'Pick “Balanced”, download the file and attach it.',
      ] },
      { title: 'Make smaller scans from the start', steps: [
        'Set the scanner to 150 or 200 dpi for normal letters. Use 300 only for small print, or if the text will be read by a computer.',
        'Choose black and white or gray if color does not matter.',
        'Save as PDF. The file is often small enough without any further step.',
      ] },
    ],
    problems: [
      ['Can the form still be filled in?', 'Yes. Form fields, links and bookmarks stay as they are.'],
      ['The PDF asks for a password', 'Type the password that opens it. It is only used on your device. The smaller file has none.'],
      ['Only one page is large', 'The preview opens at a page with large pictures. If you do not need that page, take it out with [Delete PDF pages](/delete-pdf-pages).'],
    ],
  },

  'remove-background': {
    choose: [
      'Use it for one clear subject: a person, an animal, a product or a car.',
      'Landscapes, buildings and crowds have no single subject. In our test, a photo of a house came out empty. You can still paint what you want to keep with Restore.',
      'For a signature on white paper, use [Sign PDF](/sign-pdf). It takes the paper away and puts the signature on your document.',
      'If you only want to cut off the edges of a photo, [Crop image](/crop-image) is simpler.',
    ],
    settings: [
      'PNG keeps the background see-through and opens everywhere. WebP does too and is far smaller, but some older programs refuse it.',
      'JPG cannot be see-through. You can pick it once you have chosen a background.',
      '“Tight” cuts the picture down to the subject. The fixed shapes let you move the subject and change its size.',
    ],
    sizes: {
      about: 'Three photos, saved in their full size, in MB:',
      table: [['Photo', 'Original', 'PNG', 'WebP', 'JPG on white'], ['Shoes, 14 megapixels', '3.4', '5.6', '0.5', '0.7'], ['Small dog, 16 megapixels', '5.8', '1.0', '0.1', '0.2'], ['Jumping dog, 8 megapixels', '2.0', '1.1', '0.1', '0.2']],
      note: 'The more of the photo the subject fills, the larger the file.',
    },
    compare: {
      title: 'What online shops ask for',
      about: 'Rules for product photos:',
      table: [['Shop', 'Background', 'Product and size'], ['Amazon', 'White (255, 255, 255)', 'Fills 85% or more. 500 to 10,000 pixels on the longest side'], ['Google Shopping', 'No border, text or logo on top', 'Fills 75 to 90%. At least 500 × 500 pixels from January 31, 2027, and 1500 × 1500 is better'], ['eBay', 'No border or added text', 'At least 500 pixels on the longest side']],
      note: 'From the help pages of [Amazon](https://sell.amazon.com/blog/product-photos), [Google](https://support.google.com/merchants/answer/6324350) and [eBay](https://www.ebay.com/help/policies/listing-policies/picture-policy?id=4370) in December 2026. Look there for all rules.',
    },
    guides: [
      { title: 'Make a product photo for a shop', steps: [
        'Photograph the product in daylight, in front of something plain in another color.',
        'Drop the photo here, pick White as the background and 1:1 as the shape.',
        'Move the Size slider until the product fills most of the square.',
        'Pick JPG and a longest side of 2000 px, then download.',
      ] },
      { title: 'Turn a pet or a person into a sticker', steps: [
        'Drop the photo and leave the background transparent.',
        'Choose the effect Sticker for a white outline, and the shape Tight.',
        'Pick PNG and a longest side of 512 px, then download.',
      ] },
      { title: 'Put somebody in front of another place', steps: [
        'Press the plus sign next to the colors and choose a photo of your own.',
        'Drag the person to the right place and change the size with the slider.',
        'Add a shadow if the picture looks cut and pasted. Similar light in both photos helps the most.',
      ] },
      { title: 'Repair the edges', steps: [
        'Zoom in with the plus button, or with two fingers.',
        'Choose Restore to bring back a missing ear or strap, and Erase for leftovers. Use a small brush near the edge.',
        'Undo takes back one stroke at a time.',
      ] },
    ],
    problems: [
      ['The picture is empty', 'No clear subject was found. Choose Restore and paint over what you want to keep, or try a photo with more distance between the subject and the background.'],
      ['Only one of two people stayed', 'Choose Restore and paint over the other one.'],
      ['The shadow of the product is gone', 'It belongs to the background. Choose the effect Shadow to add a new, soft one.'],
      ['I have many photos', 'Add them all. They are done one after the other, and the download is one ZIP file. The background you pick counts for all of them.'],
    ],
  },
};

/** Splits "see [this](/page)" into pieces of text and links. */
export const pieces = (text: string) =>
  text.split(/(\[[^\]]+\]\([^)]+\))/).filter(Boolean).map((part) => {
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    return link ? { text: link[1], href: link[2] } : { text: part, href: '' };
  });
