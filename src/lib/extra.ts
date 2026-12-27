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

  'wma-to-mp3': {
    choose: [
      'Choose MP3 when a phone, a Mac, a car stereo or a speaker does not play your old Windows Media files. MP3 works on practically everything.',
      'If the files are WMA Lossless, use [WMA to FLAC](/wma-to-flac). It keeps the full CD quality. You can tell by the size: they take about 7 MB for each minute, normal WMA files take about 1 MB.',
      'Keep the WMA files until you have listened to a few results. An MP3 cannot be turned back into the original.',
    ],
    settings: [
      '192 kbps suits music, and it is the starting value. Most old WMA files have 128 kbps or less, so the MP3 has room to spare.',
      '128 kbps makes files about as large as a 128 kbps WMA. Pick it when space is short.',
      '320 kbps only makes sense for WMA Lossless. It cannot bring back what a smaller file has already dropped.',
    ],
    sizes: {
      about: 'A song of 3.5 minutes:',
      table: [['File', 'Size'], ['WMA original, 128 kbps', '3.6 MB'], ['MP3, 128 kbps', '3.4 MB'], ['MP3, 192 kbps', '5.0 MB'], ['MP3, 320 kbps', '8.4 MB']],
      note: 'A WMA Lossless file of 98 seconds went from 10.9 to 2.3 MB at 192 kbps.',
    },
    compare: {
      title: 'Which WMA files can be converted',
      about: 'WMA is a name for several formats. This is what happened with one real file of each kind:',
      table: [['Kind', 'Typical for', 'Result'], ['Standard', 'Music copied from CDs', 'Works'], ['Lossless', 'CDs in full quality', 'Works'], ['Professional', 'Surround sound', 'Works, and becomes stereo'], ['Voice', 'Speech at very small sizes', 'Works, but parts that switch to another encoding go missing. The page tells you'], ['Copy protected', 'Songs from old music stores', 'Cannot be converted. The page tells you']],
    },
    guides: [
      { title: 'Convert a whole music folder', steps: [
        'Drag the folder onto this page. Folders inside it are opened too.',
        'Album covers and other files get a card of their own. You can ignore them.',
        'Pick the quality once, press Convert, then Download. You get one ZIP file.',
        'All songs lie side by side in the ZIP. If you want to keep your album folders, convert one album at a time.',
      ] },
      { title: 'Find out if a song is copy protected', steps: [
        'Add the file here and press Convert.',
        'If it is protected, the page says so within seconds.',
        'Songs you copied from your own CDs are usually free. Songs bought from download stores in the 2000s are often locked.',
      ] },
      { title: 'Get better sound if you still have the CD', steps: [
        'Copy the CD again instead of converting the WMA. That way the music is compressed only once.',
        'Windows Media Player can do it: open its options, choose the tab for copying CDs, and set the format to MP3 or FLAC.',
        'For the best quality, choose FLAC and make the MP3s for your phone with [FLAC to MP3](/flac-to-mp3).',
      ] },
    ],
    problems: [
      ['The page says the file is copy protected', 'The store locked it to its own program with DRM. No normal converter can open it. Ask the store for an unprotected version, or look for the song in a store that sells MP3s.'],
      ['Does the MP3 sound as good as the WMA?', 'At 192 kbps most people hear no difference. A little is always lost when one compressed format is turned into another, so do not convert the same song several times.'],
      ['Are the title and the artist kept?', 'Yes. Title, artist and album are copied into the MP3.'],
      ['Can Windows Media Player do this?', 'It copies CDs as MP3, but it does not turn existing WMA files into MP3. That needs a converter.'],
      ['I have a WMV file', 'That is a video in the same family. [WMV to MP3](/wmv-to-mp3) saves its sound, and [WMV to MP4](/wmv-to-mp4) keeps the picture.'],
    ],
  },

  'ogg-to-mp3': {
    choose: [
      'Choose MP3 when a car stereo, a music app or a video editor does not take the OGG file.',
      'Keep OGG for games and websites. Many game engines expect it, and it sounds better than MP3 at small sizes.',
      'If you want to edit the sound or loop it, use [OGG to WAV](/ogg-to-wav). MP3 adds a tiny silence at the start, which you hear in a loop.',
    ],
    settings: [
      '96 kbps is enough for voice messages.',
      '192 kbps suits music, and it is the starting value.',
      '128 kbps makes files only a little larger than a typical OGG song.',
    ],
    sizes: {
      about: 'A song of 3.5 minutes, and a voice message of one minute:',
      table: [['File', 'Song', 'Voice message'], ['OGG original', '2.9 MB', '0.25 MB'], ['MP3, 96 kbps', '2.5 MB', '0.72 MB'], ['MP3, 192 kbps', '5.0 MB', '1.4 MB'], ['MP3, 320 kbps', '8.4 MB', 'no use']],
      note: 'Voice messages grow, because the format inside them is made for speech and MP3 is not.',
    },
    compare: {
      title: 'What is inside your OGG file',
      about: 'OGG is a container for different kinds of sound. All of these work here:',
      table: [['Kind', 'Where it comes from', 'File endings'], ['Vorbis', 'Music, games, Linux programs', '.ogg, .oga'], ['Opus', 'Voice messages from WhatsApp and Telegram', '.ogg, .oga, .opus']],
    },
    guides: [
      { title: 'Turn a WhatsApp voice message into MP3', steps: [
        'Open WhatsApp on a computer, in the browser or in its app.',
        'Point at the voice message, open its menu and choose Download. You get an OGG file.',
        'Drop it here, pick 96 kbps and convert it. You can add several messages at once.',
      ] },
      { title: 'Convert OGG to MP3 on Windows', steps: [
        'Open this page in Edge, Chrome or Firefox. Nothing has to be installed.',
        'Drag the files from the folder onto the page, press Convert, then Download.',
        'The MP3s are in your Downloads folder. Several files come as one ZIP: right-click it and choose Extract All.',
      ] },
      { title: 'Convert the sounds of a game', steps: [
        'Drag the whole sound folder onto this page. Folders inside it are opened too.',
        'Convert everything at once and download the ZIP.',
        'If you change the sounds and want to put them back, the game needs OGG again. Use [MP3 to OGG](/mp3-to-ogg) and keep the old file names.',
      ] },
    ],
    problems: [
      ['The MP3 is larger than the OGG', 'OGG packs sound more tightly. Pick 128 kbps for music or 96 for speech to stay close to its size.'],
      ['I only want to listen to it', 'Drag the OGG file into an empty browser tab. Chrome, Edge and Firefox play it without converting.'],
      ['Does it lose quality?', 'A little, because both formats drop parts of the sound. At 192 kbps you will hardly notice. For no further loss, use [OGG to FLAC](/ogg-to-flac).'],
      ['Are the title and the artist kept?', 'Yes. Title, artist and album are copied into the MP3.'],
      ['I need only a part of it', 'Cut it with [Trim audio](/trim-audio) first. It opens OGG files too.'],
    ],
  },

  'mkv-to-avi': {
    choose: [
      'Choose AVI for a device from the 2000s: a DVD player with a USB port, an old TV or media player, or an old Windows program.',
      'You do not need AVI for VLC. The free player opens MKV files as they are, on computers, phones and tablets.',
      'For anything newer, [MKV to MP4](/mkv-to-mp4) is the better choice. If the video inside is H.264, it is copied within seconds, without loss, and the file does not grow.',
    ],
    settings: [
      '“Old DVD player” under “Resolution” keeps the picture within 720 × 480. Many of these players refuse anything wider than 720 pixels, and the normal 480p is 854 wide.',
      '“Same as original” suits computers. In Full HD the AVI gets much larger than the MKV.',
      'An AVI made here can have up to 2 GB. Going by the test video, that is about 50 minutes in Full HD, an hour and a half in 720p, or more than three hours in the DVD player size.',
    ],
    sizes: {
      about: 'A film trailer of 52 seconds in Full HD with H.264 inside:',
      table: [['File', 'Size'], ['MKV original', '14.6 MB'], ['AVI, same as original', '34.5 MB'], ['AVI, smaller file', '23.1 MB'], ['AVI, 720p', '18.6 MB'], ['AVI, old DVD player', '8.4 MB'], ['MP4, for comparison', '14.6 MB']],
      note: 'It took 3 seconds on a fast computer. An older laptop needs several times as long.',
    },
    compare: {
      title: 'MKV, AVI or MP4?',
      about: 'The main differences:',
      table: [['Question', 'MKV', 'AVI', 'MP4'], ['From the year', '2002', '1992', '2001'], ['Several languages and subtitles', 'Yes', 'Hardly', 'Rarely used'], ['VLC', 'Plays it', 'Plays it', 'Plays it'], ['Phones and browsers', 'Often not', 'Usually not', 'Play it'], ['DVD players with USB', 'Rarely', 'Often', 'Rarely']],
    },
    guides: [
      { title: 'Watch a film on an old DVD player', steps: [
        'Add the MKV here and set “Resolution” to “Old DVD player (720 × 480)”.',
        'Convert it and copy the AVI to a USB stick. The stick should be formatted as FAT32, because old players rarely read anything else.',
        'Give the file a short name without accents or symbols, such as film1.avi.',
        'If the player has a DivX logo but no USB port, burn the AVI to a disc as a data file.',
      ] },
      { title: 'Get the right language into the AVI', steps: [
        'An AVI made here has one sound track: the one that the MKV marks as its main one.',
        'If that is the wrong language, open the MKV in the free program MKVToolNix and untick the other sound tracks.',
        'Save it as a new MKV. That takes seconds, because nothing is converted. Then convert that file here.',
      ] },
      { title: 'Convert a whole series', steps: [
        'Drag the folder with all episodes onto this page. You set the format once for all of them.',
        'Convert them, and save each episode with its own Download button when it is done.',
        'For large episodes, do a few at a time. The finished files stay in memory until you close the page.',
      ] },
    ],
    problems: [
      ['The DVD player shows an error or a black picture', 'Convert again with “Old DVD player (720 × 480)”. If it still fails, the player may only know real DVDs. A DivX or Xvid logo on the front means that it plays AVI.'],
      ['The AVI is much larger than the MKV', 'AVI files use an older kind of compression that needs more room for the same picture. Pick 720p, or use MP4 if your device plays it.'],
      ['The subtitles are gone', 'AVI has no room for them. Some players show a separate .srt file if it has the same name as the video and lies next to it.'],
      ['The page says the result would be larger than 2 GB', 'Pick 720p or the DVD player size. You can also cut the film in two with [Trim video](/trim-video) first.'],
      ['Does it work with HEVC or 10-bit MKV files?', 'Yes, both were tested. They are converted like everything else, so your old device does not have to know them.'],
      ['Is there a watermark?', 'No. Nothing is added to your video, and there is no time limit.'],
    ],
  },

  'mov-to-avi': {
    choose: [
      'Choose AVI when an old Windows program, DVD player or media player asks for it and does not take MP4.',
      'In all other cases, use [MOV to MP4](/mov-to-mp4). It plays on Windows, phones and TVs. H.264 video from an iPhone or a Mac is copied within a second and keeps its size.',
      'To put a video into PowerPoint, use MP4 from version 2013 on. Only older versions want AVI or WMV.',
    ],
    settings: [
      '“Same as original” keeps the picture size. Expect a file more than twice as large as an H.264 original.',
      '“Smaller file” together with 720p is enough for slides and small screens.',
      '“Old DVD player” keeps the picture within 720 × 480, which many old players need.',
    ],
    sizes: {
      about: 'A Full HD video of 52 seconds with H.264 inside:',
      table: [['File', 'Size'], ['MOV original', '14.6 MB'], ['AVI, same as original', '34.5 MB'], ['AVI, 720p', '18.6 MB'], ['AVI, old DVD player', '8.4 MB'], ['MP4, copied', '14.6 MB']],
      note: 'The AVI took 3 to 6 seconds on a fast computer, the MP4 less than one.',
    },
    guides: [
      { title: 'Open an iPhone video in an old Windows program', steps: [
        'Copy the video to the PC, or open this page on the iPhone and choose the video there.',
        'Pick AVI, and 720p if the program is slow with large videos.',
        'Convert it and open the AVI. If the program shows only a black picture, it lacks the codec. Installing Xvid, which is free, usually helps.',
      ] },
      { title: 'Keep upright videos upright', steps: [
        'Phones store upright videos lying on their side, with a note on how to turn them. AVI has no such note.',
        'That is why the picture itself is turned here. An upright video of 1080 × 1920 stays exactly that.',
        'On a wide screen you will see black bars left and right. To fill the screen, crop it in [Trim video](/trim-video) first.',
      ] },
      { title: 'Send it instead of converting it', steps: [
        'If the AVI is only meant for somebody else’s computer, send an MP4. Windows 10 and later play it without extra software.',
        'If it is too large for an email, use [Compress video](/compress-video) and pick the size.',
      ] },
    ],
    problems: [
      ['Why is the AVI larger than the MOV?', 'Newer video compression, as in your MOV, fits the same picture into less than half the space. AVI files for old devices cannot use it.'],
      ['The colors look pale', 'iPhones can record in HDR, which AVI cannot hold. For new videos, turn it off in the iPhone settings under Camera, Record Video, HDR Video.'],
      ['The page says the result would be larger than 2 GB', 'That is the most an AVI made here can have. Pick 720p, or cut the video with [Trim video](/trim-video) first.'],
      ['Windows says a codec is missing', 'Your MOV probably holds HEVC. You do not need AVI for that: [MOV to MP4](/mov-to-mp4) turns it into H.264, which Windows plays.'],
      ['Is there a watermark?', 'No. Nothing is added to your video, and there is no time limit.'],
    ],
  },

  'flv-to-mp4': {
    choose: [
      'Choose MP4 for old Flash videos. Browsers and phones stopped playing FLV when Flash was switched off, and MP4 works everywhere.',
      'If the FLV holds H.264, the video is copied as it is. That takes about a second and loses nothing.',
      'If you only need the sound, for example of a concert or a talk, use [FLV to MP3](/flv-to-mp3).',
    ],
    settings: [
      'Leave “Same as original” on. Only then can H.264 video be copied.',
      'Older videos have to be converted, and they grow a little so that nothing more gets lost. “Smaller file” makes them smaller than the FLV.',
      'You do not need to lower the resolution. Most Flash videos are already small, and making them larger would only blur them.',
    ],
    sizes: {
      about: 'Three real Flash videos:',
      table: [['Video', 'FLV', 'MP4', 'Time'], ['Full HD, 52 s, H.264 inside', '14.6 MB', '14.6 MB, copied', '1 s'], ['480 × 272, 87 s, VP6 inside', '6.0 MB', '7.2 MB', '4 s'], ['346 × 260, 3 min, from 2008', '11.1 MB', '14.8 MB', '5 s']],
      note: 'With “Smaller file”, the last one came out at 8.2 MB. The times are from a fast computer.',
    },
    compare: {
      title: 'What is inside your FLV',
      about: 'The age of the file tells you a lot. All of these were tested here:',
      table: [['Flash version', 'Kind of video', 'What happens'], ['Flash 6 and 7', 'Sorenson', 'Converted'], ['Flash 8, from 2005', 'VP6', 'Converted'], ['Late Flash 9 and newer, from 2007', 'H.264', 'Copied without loss'], ['Screen recordings', 'Screen Video', 'Converted, and gets much smaller']],
    },
    guides: [
      { title: 'Rescue a folder of old Flash videos', steps: [
        'Drag the whole folder onto this page. Folders inside it are opened too.',
        'Leave everything as it is and press Convert.',
        'Press Download. Several videos come as one ZIP file, with the old names.',
        'Play the MP4s once before you delete the FLV files.',
      ] },
      { title: 'Make a recording from OBS usable', steps: [
        'OBS can record in FLV, because such a file survives a crash. It holds H.264.',
        'Convert it here with “Same as original”. The picture is copied, so even a long recording is quick.',
        'The MP4 opens in video editors and on YouTube.',
      ] },
      { title: 'Deal with F4V and SWF files', steps: [
        'F4V is already an MP4 with another name. Add it here to get a clean MP4, or rename the ending.',
        'SWF is not a video but a small program, such as a game or an animation. It cannot be converted here.',
        'Many SWF files still run in Ruffle, a free player for old Flash content.',
      ] },
    ],
    problems: [
      ['The player shows no length, or you cannot jump forward', 'Recorded streams often lack that information. The MP4 made here has the right length, and you can jump to any place.'],
      ['Will it look better as MP4?', 'It looks the same. Detail that the old video never had cannot be added.'],
      ['How large may the file be?', 'The MP4 can have up to 2 GB. The FLV itself may be larger, because it is read piece by piece.'],
      ['The first conversion takes longer', 'The video engine, about 12 MB, has to download once. After that it is stored in your browser.'],
      ['Is there a watermark?', 'No. Nothing is added to your video, and there is no time limit.'],
    ],
  },

  'flv-to-avi': {
    choose: [
      'Choose AVI when an old video editor, DVD player or media player asks for it.',
      'For everything else, [FLV to MP4](/flv-to-mp4) is better. MP4 plays on phones, TVs and in browsers, the files are smaller, and H.264 video is copied without loss.',
      'If a program accepts both, take MP4. AVI is only the safer choice for devices and programs from before about 2010.',
    ],
    settings: [
      '“Same as original” keeps as much of the picture as possible. The AVI is then two to three times as large as the FLV.',
      '“Smaller file” suits most old Flash videos, because their picture is small anyway.',
      '“Old DVD player” only changes videos larger than 720 × 480. Smaller ones keep their size.',
    ],
    sizes: {
      about: 'Three real Flash videos, as AVI and as MP4:',
      table: [['Video', 'FLV', 'AVI', 'MP4'], ['346 × 260, 3 min', '11.1 MB', '27.2 MB', '14.8 MB'], ['480 × 272, 87 s', '6.0 MB', '11.9 MB', '7.2 MB'], ['Full HD, 52 s', '14.6 MB', '34.5 MB', '14.6 MB']],
      note: 'With “Smaller file”, the first AVI came out at 16.7 MB.',
    },
    compare: {
      title: 'AVI or MP4 for an old Flash video?',
      about: 'What speaks for each:',
      table: [['You want to', 'Take'], ['Watch it on a phone, tablet or new TV', 'MP4'], ['Put it on a website or YouTube', 'MP4'], ['Keep it for many years', 'MP4'], ['Play it on a DVD player with a DivX logo', 'AVI'], ['Open it in VirtualDub or another old editor', 'AVI']],
    },
    guides: [
      { title: 'Edit an old Flash video in an old program', steps: [
        'Convert the FLV here with “Same as original”, so the editor starts with the best picture.',
        'Open the AVI. It holds MPEG-4 video of the Xvid kind and MP3 sound.',
        'If the program asks for a codec, install Xvid, which is free.',
        'Save the finished video as MP4 if it is meant for other people.',
      ] },
      { title: 'Play it on a DVD player', steps: [
        'Set “Resolution” to “Old DVD player (720 × 480)”. That also keeps the amount of data low enough for old players.',
        'Copy the AVI to a USB stick formatted as FAT32.',
        'Use a short file name without accents or symbols.',
      ] },
      { title: 'Convert many videos at once', steps: [
        'Drag the folder onto this page. The settings count for all videos in it.',
        'Press Convert. The videos are done one after the other.',
        'Press Download to get them all as one ZIP file.',
      ] },
    ],
    problems: [
      ['The AVI is much larger than the FLV', 'AVI uses older compression, and every picture is saved again with room to spare. Pick “Smaller file”, or take MP4.'],
      ['The picture is small on my TV', 'Most Flash videos had fewer than 400 lines. The converter does not blow them up, because your player does that just as well.'],
      ['Picture and sound do not match', 'Play the FLV in VLC. If it is wrong there too, the fault is in the original.'],
      ['The page says the result would be larger than 2 GB', 'That is the most an AVI made here can have. Pick a lower resolution, or use MP4.'],
      ['Is there a watermark?', 'No. Nothing is added to your video, and there is no time limit.'],
    ],
  },

  'mpg-to-mp4': {
    choose: [
      'Choose MP4 for recordings from DVDs, camcorders and TV cards. Phones, browsers and most video editors do not take MPG.',
      'The MP4 is much smaller, because MPG uses compression from the 1990s.',
      'For a website, [MPG to WebM](/mpg-to-webm) also works, but MP4 plays on more devices.',
    ],
    settings: [
      '“Same as original” is the right choice for family videos. The file still shrinks a lot.',
      '“Smaller file” is fine for sending. On old recordings you will hardly see a difference.',
      'Leave the resolution alone. A DVD has at most 576 lines, so there is nothing to gain by lowering it.',
    ],
    sizes: {
      about: 'Two real recordings in DVD quality:',
      table: [['Recording', 'MPG', 'MP4', 'MP4, smaller file'], ['TV camera, 47 s', '41.7 MB', '10.0 MB', '2.4 MB'], ['From a DVD, 29 s', '29.7 MB', '2.1 MB', '1.0 MB']],
      note: 'Each took 3 to 5 seconds on a fast computer.',
    },
    compare: {
      title: 'Which files count as MPG',
      about: 'All of these can be added on this page:',
      table: [['File ending', 'Where it comes from', 'What happens'], ['.mpg, .mpeg', 'TV cards, older cameras', 'Converted to H.264'], ['.vob', 'The VIDEO_TS folder of a DVD', 'Converted to H.264'], ['.ts', 'TV receivers', 'H.264 is copied, older video is converted'], ['.mts, .m2ts', 'HD camcorders (AVCHD)', 'H.264 is copied']],
    },
    guides: [
      { title: 'Save a DVD that you recorded yourself', steps: [
        'Put in the disc and open the folder VIDEO_TS.',
        'The film is in the large files, such as VTS_01_1.VOB and VTS_01_2.VOB. Small files are only menus.',
        'Drag the large ones onto this page. Each becomes an MP4 of its own.',
        'This does not work with films you bought. Their discs are usually copy protected.',
      ] },
      { title: 'Bring camcorder videos to your phone', steps: [
        'Copy the files from the camera, its disc or its memory card to the computer.',
        'Add them all here and convert them with “Same as original”.',
        'Send the MP4s to the phone through your cloud storage, or open this page on the phone and convert them there.',
      ] },
      { title: 'Keep only the good parts', steps: [
        'Open the recording in [Trim video](/trim-video). It takes MPG files too.',
        'Pull the yellow handles to the start and the end. “Take out a piece” removes something from the middle.',
        'Save it. You get an MP4.',
      ] },
    ],
    problems: [
      ['Moving things had striped edges in other programs', 'DVDs and other MPEG-2 recordings often store each picture as two halves. This page notices that and puts them together, so the stripes are gone in the MP4. HD camcorder files (.mts) are copied, so they stay as they are.'],
      ['Is MP4 the same as MPEG-4?', 'Yes. MP4 is the file ending of the MPEG-4 standard. MPG files hold the older MPEG-1 or MPEG-2.'],
      ['The people look too wide or too thin', 'DVD pictures are stored squeezed, and the file says how to stretch them. The MP4 keeps that information. A few simple players ignore it, so try VLC.'],
      ['The wrong language plays', 'A DVD can hold several sound tracks. The page takes the first one.'],
      ['How large may the file be?', 'The MPG can be larger than 4 GB. The converted MP4 can have up to 2 GB, which is more than two hours in DVD quality.'],
      ['Is there a watermark?', 'No. Nothing is added to your video, and there is no time limit.'],
    ],
  },

  'mpg-to-webm': {
    choose: [
      'Choose WebM to put an old recording on your own website or into a wiki that asks for open formats.',
      'For phones, TVs and sending to people, use [MPG to MP4](/mpg-to-mp4). It is quicker to make and plays on more devices.',
      'Current browsers play WebM. iPhones do since iOS 17.4 from 2024, so older ones need an MP4 next to it.',
    ],
    settings: [
      '“Smaller file” suits most websites. DVD-quality video then needs about 1.6 megabits per second.',
      '“Smallest file” is good for previews and for visitors on mobile data.',
      '“Remove sound” is right for a video that plays by itself in the background. Browsers only start silent ones.',
    ],
    sizes: {
      about: 'Two real recordings in DVD quality:',
      table: [['File', 'TV camera, 47 s', 'From a DVD, 29 s'], ['MPG original', '41.7 MB', '29.7 MB'], ['WebM, same as original', '23.9 MB', '7.9 MB'], ['WebM, smaller file', '9.4 MB', '4.2 MB'], ['MP4, same as original', '10.0 MB', '2.1 MB']],
      note: 'The WebM files took 11 to 22 seconds on a fast computer, the MP4s 3 to 5. “Smallest file” made the first one 4.8 MB.',
    },
    guides: [
      { title: 'Put the video on your website', steps: [
        'Convert it with “Smaller file” and upload the WebM next to your page.',
        'Add this where the video should appear: <video src="film.webm" controls></video>',
        'Open the page on a phone to check that it starts quickly. If it does not, convert again with “Smallest file”.',
      ] },
      { title: 'Offer MP4 for older iPhones', steps: [
        'Make both files here, one with this page and one with [MPG to MP4](/mpg-to-mp4).',
        'Name both: <video controls><source src="film.webm" type="video/webm"><source src="film.mp4" type="video/mp4"></video>',
        'Each browser takes the first one that it can play.',
      ] },
      { title: 'Make a silent video that loops in the background', steps: [
        'Cut out a few seconds with [Trim video](/trim-video). You get an MP4.',
        'Turn it into WebM with [MP4 to WebM](/mp4-to-webm), and switch on “Remove sound”.',
        'Use this: <video src="loop.webm" autoplay muted loop playsinline></video>',
      ] },
    ],
    problems: [
      ['Why is the WebM larger than the MP4?', '“Same as original” gives WebM a lot of room, so that nothing visible gets lost. With “Smaller file” both are close.'],
      ['It takes long', 'WebM needs more work than MP4. Keep the tab open and visible until it is done.'],
      ['Moving things had striped edges in the MPG', 'DVDs and other MPEG-2 recordings often store each picture as two halves. This page puts them together, so the stripes are gone in the WebM.'],
      ['How large may the MPG be?', 'There is no fixed limit for the file you add. The finished WebM can have up to 2 GB.'],
      ['Is there a watermark?', 'No. Nothing is added to your video, and there is no time limit.'],
    ],
  },

  'tiff-to-pdf': {
    choose: [
      'Choose PDF to send or print a scan. Everybody can open it, and a TIFF with many pages becomes one document.',
      'Keep the TIFF as the original if it is for an archive or a print shop.',
      'If you need single pictures instead, make the PDF first and then use [PDF to JPG](/pdf-to-jpg). [TIFF to JPG](/tiff-to-jpg) only takes the first page.',
    ],
    settings: [
      '“Match each image” gives pages in the size of the paper that was scanned, if the TIFF says how fine the scan is. Nearly all scanners store that.',
      'A4 or US Letter puts every page on the same paper, with a small margin. Use it when the scans have different sizes.',
      'With several files, “Put all images in one PDF” makes one document. Switch it off to get one PDF for each TIFF.',
    ],
    sizes: {
      about: 'Scans at 300 dots per inch, and one photo:',
      table: [['TIFF', 'Size', 'PDF'], ['10 pages, black and white', '0.9 MB', '1.4 MB'], ['10 pages, gray', '8.7 MB', '7.7 MB'], ['3 pages, color, not compressed', '75.7 MB', '1.7 MB'], ['Photo, 6 megapixels', '44.2 MB', '2.1 MB']],
      note: 'Text and drawings are kept exactly. Photos and grainy color scans are saved as JPG at high quality, or the PDF would be huge.',
    },
    guides: [
      { title: 'Turn single scans into one document', steps: [
        'Select all TIFF files and drag them onto this page together.',
        'Put them in order with the arrows next to each file.',
        'Leave “Put all images in one PDF” on, press Convert, then Download.',
        'If a page is missing later, add it with [Merge PDF](/merge-pdf).',
      ] },
      { title: 'Make the scan searchable', steps: [
        'A scan is only a picture of text, in a TIFF as well as in a PDF.',
        'Open the finished PDF in [Image to text](/image-to-text). It reads the words on every page.',
        'Save it as a searchable PDF. It looks the same, but you can search it and copy text.',
      ] },
      { title: 'Get it small enough for an email', steps: [
        'Look at the size of the finished PDF. Black and white pages take about 0.15 MB each.',
        'If it is too large, open it in [Compress PDF](/compress-pdf).',
        'For the next scan, choose black and white in the scanner program if there are no photos on the page.',
      ] },
    ],
    problems: [
      ['What is the difference between TIF and TIFF?', 'None. Old versions of Windows only allowed three letters. Both endings work here.'],
      ['Are all pages converted?', 'Yes. Every page of the TIFF becomes a page of the PDF. Small previews that some programs hide in the file are left out.'],
      ['A page lies on its side', 'If the TIFF says how to hold the page, it is turned by itself. Otherwise use [Rotate PDF](/rotate-pdf).'],
      ['The pages are far too large', 'The TIFF does not say how fine the scan is. Choose A4 or US Letter under “Page size”.'],
      ['I cannot mark the text in the PDF', 'It is a picture. [Image to text](/image-to-text) puts invisible text behind it, so you can mark and search it.'],
      ['Can I do this on Windows without a converter?', 'For a single page, yes: open the TIFF in Photos, choose Print and pick “Microsoft Print to PDF”. For many pages or exact paper sizes, this page is quicker.'],
    ],
  },

  'docx-to-html': {
    choose: [
      'Choose HTML to put a text from Word on a website, into a blog or into an online shop, without the clutter that Word adds.',
      'If your blog or wiki uses Markdown, take [Word to Markdown](/docx-to-md).',
      'If the document should look the same everywhere, for example a CV or a form, use [Word to PDF](/docx-to-pdf). HTML drops fonts and page breaks on purpose.',
    ],
    settings: [],
    sizes: {
      about: 'A Word file of 3 pages with 6 tables, 4 pictures, footnotes and links:',
      table: [['File', 'Size'], ['Word document', '1.3 MB'], ['HTML, with the pictures inside', '32 KB'], ['Markdown, without pictures', '11 KB']],
      note: 'Most of the Word file was fonts, which a web page does not need. Pictures become about a third larger than they were, because HTML has to store them as text.',
    },
    compare: {
      title: 'What Word becomes in the code',
      about: 'Only plain tags are used, without classes, inline styles or anything made for Word:',
      table: [['In Word', 'In the HTML'], ['Title and headings', 'h1 to h6'], ['Bold, italic, underlined, crossed out', 'strong, em, u, s'], ['Lists', 'ul and ol, also inside one another'], ['Tables', 'table, with joined cells'], ['Links and footnotes', 'a, with the notes at the end'], ['Pictures', 'img, stored in the same file'], ['Fonts, colors, page layout', 'Left out'], ['Headers, footers, page numbers', 'Left out']],
    },
    guides: [
      { title: 'Paste it into WordPress', steps: [
        'Convert the document and open the HTML file in a text editor, such as Notepad.',
        'Copy everything between <body> and </body>.',
        'In WordPress, add a block of the type “Custom HTML” and paste it.',
        'Upload larger pictures to the media library instead. Pages load faster that way.',
      ] },
      { title: 'Put it online as a page of its own', steps: [
        'The file is a finished web page. Open it in a browser to check it.',
        'Rename it, for example to index.html, and upload it to your web space.',
        'To change how it looks, edit the few lines between <style> and </style>. They set the width, the font and the table lines.',
      ] },
      { title: 'Prepare the Word file for the best result', steps: [
        'Use the styles “Heading 1”, “Heading 2” and so on. Text that is only large and bold does not become a heading.',
        'Make lists with the list buttons, not with typed dashes.',
        'Write a description for each picture under “Alt text”. It is carried over, and it helps blind people and search engines.',
      ] },
    ],
    problems: [
      ['Where are the pictures?', 'Inside the HTML file, so nothing can get lost. To get them as separate files, rename the Word file from .docx to .zip and look in the folder word/media.'],
      ['The fonts and colors are gone', 'That is on purpose, so the text takes on the look of your website. Use [Word to PDF](/docx-to-pdf) if the look matters.'],
      ['How is this different from “Save as Web Page” in Word?', 'Word tries to copy the look of the page, so it writes a lot of extra code around the text. Here you get only the text and its structure.'],
      ['My file ends in .doc', 'That is the format from before 2007. Open it in Word, Google Docs or LibreOffice and save it as DOCX first.'],
      ['Are comments and tracked changes included?', 'Comments are left out. Inserted text is taken over and deleted text is not, as if you had accepted all changes. If you want something else, decide on the changes in Word first.'],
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
  'image-upscaler': {
    choose: [
      'Use it for pictures that are too small: a photo from an old website or a chat, a logo from an email, a drawing, or a part you cut out of a larger photo.',
      'If your picture is large enough and only needs other measurements, [Resize image](/resize-image) is quicker.',
      'The new detail is a good guess, not a fact. Do not use it to read a number plate, or for medical pictures. People who are only a few pixels tall can look painted.',
    ],
    settings: [
      '2× suits photos from a phone, and 4× suits small pictures. “Own size” sets the longest side, up to 4 times the original.',
      'Fast is enough for logos, drawings, screenshots and most photos. Finest is worth the wait for hair, fur, grass and fabric.',
      'Keep PNG for logos and screenshots. For photos, JPG makes far smaller files, and WebP even smaller ones.',
    ],
    sizes: {
      about: 'How long three photos took on a computer with 12 cores, with its graphics card (GeForce RTX 4070 Super) and without it:',
      table: [['Original', '512 × 384', '1024 × 768', '4000 × 3000'], ['Enlarged', '4×', '4×', '2×'], ['Fast, with card', '1 s', '1 s', '8 s'], ['Finest, with card', '2 s', '5 s', '1 min 26 s'], ['Fast, without', '2 s', '6 s', '1 min 27 s'], ['Finest, without', '36 s', '2 min 9 s', 'over 30 min']],
      note: 'Measured after the first download, except for the last value, which is an estimate. With 4 cores instead of 12, the work without a graphics card takes about two and a half times as long. Phones were not measured.',
    },
    compare: {
      title: 'How many pixels you need',
      about: 'For a sharp result, and the smallest original that gets there with 4×:',
      table: [['For', 'Pixels', 'Smallest original'], ['Full HD screen', '1920 × 1080', '480 × 270'], ['4K screen', '3840 × 2160', '960 × 540'], ['Photo print, 10 × 15 cm (4 × 6 in)', '1181 × 1772', '296 × 443'], ['A4 page', '2480 × 3508', '620 × 877'], ['A3 page', '3508 × 4961', '877 × 1241'], ['Poster, 50 × 70 cm', '2953 × 4134', '739 × 1034']],
      note: 'Prints are counted with 300 pixels for each inch, and the poster with 150, because people look at it from further away.',
    },
    guides: [
      { title: 'Make a small logo large', steps: [
        'Drop the logo here, best as a PNG file. See-through parts stay see-through.',
        'Pick 4× and leave the detail on Fast. It draws clean, straight edges.',
        'If that is still too small, download it, press “Start over” and drop the result again.',
      ] },
      { title: 'Print a small photo', steps: [
        'Look up the pixels you need in the table above.',
        'Drop the photo, choose “Own size” and type the longer number.',
        'Choose Finest, and double-click the faces to look at them up close.',
        'Save it as JPG.',
      ] },
      { title: 'Clean up an old JPG without making it larger', steps: [
        'Drop the picture and choose “Own size”.',
        'Type the longest side it has already. The size stays, and the blocks and the noise go.',
        'Press 200% and drag the line to compare.',
      ] },
      { title: 'Fill a 4K screen', steps: [
        'Cut the picture to 16:9 first, with [Crop image](/crop-image).',
        'Choose the image upscaler as the next step there, or drop the result here.',
        'Choose “Own size”, then 4K.',
      ] },
    ],
    problems: [
      ['It says that my picture is large already', 'The result can have up to 64 megapixels, or 24 on phones and on computers with little memory, because browsers cannot hold much more. So the original can have up to 16 megapixels, or 6 on a phone.'],
      ['Skin looks too smooth', 'Choose Finest, or 2× instead of 4×. The more pixels have to be made up, the more a photo looks like a painting.'],
      ['My computer gets loud', 'The work is done on your computer and not on a server, so it is busy for a moment.'],
      ['My animated GIF does not move any more', 'Only its first picture is upscaled.'],
      ['The place and date of my photo are gone', 'The result is a new file, without the details that cameras add. Keep the original if you need them.'],
    ],
  },
  'compress-image': {
    choose: [
      'Use it when an upload form, an email or a website refuses a picture because the file is too large.',
      'If the form also asks for a certain width and height, use [Resize image](/resize-image) first and compress after that.',
      'Keep the original. What compression takes away cannot be brought back.',
    ],
    settings: [
      '“By quality” starts at 75, which suits photos on a screen. Pick 90 for prints. Below 50, skies and smooth walls start to show blocks.',
      '“To a size” finds the best quality that fits. If the quality would get too low, it makes the picture smaller instead.',
      'WebP files are smaller than JPG at the same quality. Every current browser opens them, but some upload forms and older programs do not.',
      '“Longest side” with 1920 pixels saves more than going down to quality 50, and it is enough for a full screen.',
    ],
    sizes: {
      about: 'Two photos from an iPhone 13, both with 12 megapixels:',
      table: [['Setting', 'Photo 1', 'Photo 2'], ['Original', '3.7 MB', '7.1 MB'], ['Quality 90', '2.7 MB', '2.8 MB'], ['Quality 75', '1.3 MB', '1.5 MB'], ['Quality 50', '0.8 MB', '1.0 MB'], ['WebP, quality 75', '0.9 MB', '1.0 MB'], ['1920 pixels, quality 75', '0.3 MB', '0.4 MB']],
      note: 'A screenshot saved as PNG went from 118 KB to 45 KB and stayed a PNG.',
    },
    compare: {
      title: 'What fits into a size limit',
      about: 'How many pixels were left of the same two photos when only the limit was set:',
      table: [['Limit', 'Photo 1', 'Photo 2'], ['2 MB', '4032 × 3024, all', '4032 × 3024, all'], ['1 MB', '4032 × 3024, all', '4032 × 3024, all'], ['500 KB', '3437 × 2578', '2730 × 2048'], ['200 KB', '1957 × 1467', '1726 × 1295'], ['100 KB', '1307 × 980', '1112 × 834'], ['50 KB', '944 × 708', '787 × 590']],
      note: 'Photos with many small details, such as leaves or gravel, need more room than plain ones.',
    },
    guides: [
      { title: 'Get a photo under 200 KB for a form', steps: [
        'Drop the photo here and choose “To a size”.',
        'Press 200 KB, or type the limit of your form.',
        'Pick JPG under “Save as”, because nearly every form accepts it.',
        'Drag the line across the face or the text to check it, then download.',
      ] },
      { title: 'Send holiday photos by email', steps: [
        'Drop all of them here at once.',
        'Set the longest side to 1920 pixels and leave the quality at 75.',
        'Press Download. You get one ZIP file, and the page shows how much smaller it became.',
      ] },
      { title: 'Make a website load faster', steps: [
        'Find out how wide the picture is shown, and pick the next larger number under “Longest side”.',
        'Choose WebP and quality 75.',
        'Look at the result at 100%, then replace the old file.',
      ] },
    ],
    problems: [
      ['Text in my screenshot got blurry', 'JPG is made for photos. Save screenshots as PNG, or as WebP with quality 90.'],
      ['The colors of my PNG look striped', 'A compressed PNG has fewer colors, and that shows in soft shadows and skies. Choose WebP instead. It keeps the transparency too.'],
      ['The form still refuses the file', 'Check its other rules. Many forms want JPG only, or a certain width and height.'],
    ],
  },
  'crop-image': {
    choose: [
      'Use it to cut away the edges of a photo, to get a certain shape, or to cut out a round profile picture.',
      'If the whole picture should stay and only the number of pixels has to change, use [Resize image](/resize-image).',
      'To cut around a person or a thing, use [Remove background](/remove-background).',
    ],
    settings: [
      'Pick a shape such as 4:5 and the frame keeps it while you pull. Press the same shape again to lay it on its side.',
      '“Trim” finds the empty edges of a scan or a screenshot and cuts them off.',
      'Zoom in with the plus button before you place the frame on a fine line. The arrow keys move it step by step.',
    ],
    sizes: {
      about: 'What is left of a 12-megapixel photo (4032 × 3024, 3.7 MB) when each shape is as large as possible:',
      table: [['Shape', 'Pixels', 'Size'], ['1:1, square', '3024 × 3024', '2.1 MB'], ['4:5, post', '2419 × 3024', '1.7 MB'], ['9:16, story', '1701 × 3024', '1.2 MB'], ['16:9, screen', '4032 × 2268', '2.4 MB'], ['Circle, PNG', '3024 × 3024', '14.1 MB'], ['Circle, WebP', '3024 × 3024', '1.7 MB'], ['Circle, PNG, 800 pixels wide', '800 × 800', '1.1 MB']],
    },
    compare: {
      title: 'Which shape for what',
      about: 'The usual shapes, with the pixels that these places ask for:',
      table: [['For', 'Shape', 'Pixels'], ['Instagram post', '4:5', '1080 × 1350'], ['Story, reel or TikTok', '9:16', '1080 × 1920'], ['YouTube cover', '16:9', '1280 × 720'], ['Profile picture', '1:1', '400 × 400'], ['Photo print, 10 × 15 cm', '2:3', '1181 × 1772'], ['Passport photo, many countries', '35 × 45 mm', '413 × 531']],
      note: 'All of them are in the list “Ready-made sizes”. Pick one, and the frame gets the right shape.',
    },
    guides: [
      { title: 'Make a round profile picture', steps: [
        'Drop the photo and press Circle.',
        'Move the circle over the face and pull its corner until there is some room around the hair.',
        'Type 800 as the width, so that the file does not get too large.',
        'Download it. The corners are see-through.',
      ] },
      { title: 'Crop many screenshots the same way', steps: [
        'Add all of them and set the frame for the first one.',
        'Press “Use this area for all pictures”.',
        'Look through the small pictures below, correct single ones, and download them all.',
      ] },
      { title: 'Straighten a crooked horizon', steps: [
        'Move the slider “Straighten” until the horizon or a wall is level.',
        'The frame shrinks a little, so that no empty corner gets in.',
        'Pick a shape if you need one, and download.',
      ] },
      { title: 'Get a passport photo', steps: [
        'Open “Ready-made sizes” and pick the passport size of your country.',
        'Pull the frame until the head has the height that your authority asks for.',
        'Download it as JPG. If the file has to stay below a limit, send it to [Compress image](/compress-image).',
      ] },
    ],
    problems: [
      ['The file got larger after cropping', 'The cut picture is saved with high quality, and the original may have been compressed more. Send it to [Compress image](/compress-image).'],
      ['The result is too small for a print', 'Cropping takes pixels away. Pull the frame larger, or send the result to the [Image upscaler](/image-upscaler).'],
      ['Can others see what I cut off?', 'No. The file only holds what is inside the frame, and the place and the camera details are gone too.'],
    ],
  },
  'resize-image': {
    choose: [
      'Use it when a website, a form or a print shop asks for a certain number of pixels.',
      'If only the file is too large, [Compress image](/compress-image) keeps more of the picture.',
      'To make a small picture larger and sharper, use the [Image upscaler](/image-upscaler).',
    ],
    settings: [
      'Type only the width or only the height. The other number follows, so nothing gets stretched.',
      'For two fixed numbers, press the lock between them. Then choose what happens to the rest: “Crop” cuts it off, “Borders” adds an edge, and “Stretch” pulls the picture into shape.',
      'With “Borders” you can pick a color, a transparent edge, or a blurred copy of the picture.',
    ],
    sizes: {
      about: 'A photo from an iPhone 13 (4032 × 3024, 3.7 MB) in other sizes, saved as JPG:',
      table: [['New size', 'Pixels', 'File'], ['50%', '2016 × 1512', '0.73 MB'], ['25%', '1008 × 756', '0.19 MB'], ['4K screen', '3840 × 2160', '1.87 MB'], ['Full HD', '1920 × 1080', '0.47 MB'], ['Instagram post', '1080 × 1350', '0.31 MB'], ['Passport photo', '413 × 531', '57 KB'], ['Profile picture', '400 × 400', '42 KB']],
      note: 'Half the width and half the height is a quarter of the pixels. That is why the file shrinks so quickly.',
    },
    compare: {
      title: 'Pixels for paper',
      about: 'For a sharp print you need 300 pixels for each inch (118 for each centimeter):',
      table: [['Paper', 'Pixels'], ['A4', '2480 × 3508'], ['US Letter', '2550 × 3300'], ['Photo, 10 × 15 cm (4 × 6 in)', '1181 × 1772'], ['Passport photo, 35 × 45 mm', '413 × 531'], ['Passport photo, 2 × 2 in', '600 × 600']],
    },
    guides: [
      { title: 'Fit a wide photo into a square post without cutting', steps: [
        'Drop the photo and pick “Square post” from the ready-made sizes.',
        'Choose “Borders”.',
        'Pick the blurred picture or a color for the edge, then download.',
      ] },
      { title: 'Bring many pictures to the same width', steps: [
        'Add all of them.',
        'Type the width and leave the lock closed. Each picture keeps its own shape.',
        'Press Download to get them all in one ZIP file.',
      ] },
      { title: 'Reach the exact pixels of a form', steps: [
        'Open the lock between width and height, and type both numbers.',
        'Move the frame, so that the important part stays.',
        'Save it as JPG. If there is also a limit in KB, send it to [Compress image](/compress-image) next.',
      ] },
    ],
    problems: [
      ['People look too thin or too wide', '“Stretch” is on. Choose “Crop” or “Borders” instead.'],
      ['The form asks for centimeters, not pixels', 'Multiply the centimeters by 118. For 35 × 45 mm that makes 413 × 531 pixels.'],
      ['The form asks for 300 DPI', 'DPI only says how large a picture is printed. What counts is the number of pixels, so use the table above.'],
    ],
  },
  'split-pdf': {
    choose: [
      'Use “Pick pages” when you need a few pages out of a long file, or want to get rid of some.',
      'Use “Cut apart” when one file should become several, such as a stack of scans or a book with chapters.',
      'To only change the order or turn pages, use “Arrange”. To join files, use [Merge PDF](/merge-pdf).',
    ],
    settings: [
      'Hold Shift and click to pick a whole range. “Odd” and “Even” help with scans from both sides of the paper.',
      '“At chapters” appears when the PDF has bookmarks. Each part gets the name of its chapter.',
      '“After every” cuts after a fixed number of pages, for example after every 2 for scanned sheets.',
    ],
    sizes: {
      about: 'The 126-page tax guide of the US tax office (4.4 MB), taken apart in different ways:',
      table: [['What you save', 'Files', 'All together'], ['Pages 1 to 3', '1', '1.7 MB'], ['Pages 5 to 20', '1', '0.4 MB'], ['After every 10 pages', '13', '5.9 MB'], ['At chapters', '16', '6.0 MB'], ['Every page', '126', '25.3 MB']],
      note: 'Each one took about 4 seconds. The parts add up to more than the original, because fonts that all pages share are copied into every part. Page 1 is large because of its picture.',
    },
    compare: {
      title: 'What happens to your pages',
      about: 'Pages are copied, not converted:',
      table: [['In your file', 'In the parts'], ['Text, pictures, links', 'The same as before'], ['Size and direction of a page', 'The same as before'], ['Password', 'Gone. You need it once, to open the file'], ['Certified digital signature', 'The picture may stay, but the signature is no longer valid']],
    },
    guides: [
      { title: 'Send only one page of a contract', steps: [
        'Drop the PDF here. “Pick pages” is already chosen.',
        'Click the page, or type its number. The eye shows a page large.',
        'Press Save. The file name says which pages are inside.',
      ] },
      { title: 'Take a stack of scanned letters apart', steps: [
        'Choose “Cut apart”.',
        'Click between two pages wherever a new letter starts. The parts are marked, so you see where each one begins.',
        'Save. All letters come in one ZIP file.',
      ] },
      { title: 'Save a book as chapters', steps: [
        'Choose “Cut apart” and press “At chapters”.',
        'Remove cuts that you do not need by clicking them.',
        'Save. The parts are numbered and carry the names of the chapters.',
      ] },
      { title: 'Remove an empty page', steps: [
        'Click the empty page and choose “Remove picked”.',
        'Check the number of pages that are left, next to the button.',
        'Press Save.',
      ] },
    ],
    problems: [
      ['The button for chapters is missing', 'The PDF has no bookmarks. Click between the pages where the chapters start.'],
      ['The file asks for a password', 'Type it once. It never leaves your device. If you do not know it, the file cannot be opened.'],
      ['The page numbers do not match', 'The page counts from the first sheet, and many books start their own count later. Look at the small pictures, or add new numbers with “Page numbers”.'],
    ],
  },
  'image-to-text': {
    choose: [
      'Use it for photos of letters, receipts and book pages, for screenshots, and for scanned PDFs.',
      'If you can already select the text in your PDF, [PDF to Word](/pdf-to-docx) or [PDF to text](/pdf-to-txt) is faster and makes no mistakes.',
      'For handwriting it is the wrong tool. It knows printed letters only.',
    ],
    settings: [
      'Choose the language of the text, not your own. In a German text read as English, only 45 of 76 words were right.',
      '“Keep every line break” suits poems, addresses and tables. Without it, the lines of a paragraph are joined.',
      'Click a word in the picture to find it in the text. Words marked in red are worth checking.',
    ],
    sizes: {
      about: 'The same printed page with 249 words, as pictures of different quality:',
      table: [['Picture', 'Words read correctly'], ['Scan with 300 dots per inch', '249 of 249'], ['Scan with 150 dots per inch', '249 of 249'], ['Scan with 75 dots per inch', '246 of 249'], ['Tilted by 8 degrees', '249 of 249'], ['Photo at an angle, with a shadow', '249 of 249'], ['Blurry and grainy', '247 of 249']],
      note: 'Each page took 1 to 2 seconds. Real photos of creased paper or small print come out worse, so read the text through once.',
    },
    compare: {
      title: 'Which way to save it',
      about: 'The same text can be saved in four ways:',
      table: [['Button', 'Good for'], ['Copy text', 'Pasting it into an email or a chat'], ['Searchable PDF', 'Keeping the scan as it looks, but finding and copying words in it'], ['Word', 'Changing the text. The layout of the page is not copied'], ['Plain text', 'Notes and other programs']],
    },
    guides: [
      { title: 'Turn a paper letter into text', steps: [
        'Lay the paper flat near a window and take the photo from straight above.',
        'Drop it here and choose the language of the letter.',
        'Compare the words marked in red with the picture, and correct them in the box.',
        'Press Copy text, or save a Word file.',
      ] },
      { title: 'Make a scanned PDF searchable', steps: [
        'Drop the PDF here. All pages are read one after the other.',
        'Press “Searchable PDF”.',
        'Open the file and search for a word with Ctrl and F, or Cmd and F on a Mac.',
      ] },
      { title: 'Copy a phone number from a screenshot', steps: [
        'Take the screenshot, open this page and press Ctrl and V, or Cmd and V on a Mac.',
        'On a computer, drag across the number in the picture.',
        'Press the copy button that appears.',
      ] },
    ],
    problems: [
      ['Nothing was found', 'The page may be upside down or sideways. Press “Turn the picture”. A tilted page is made straight by itself, up to about 18 degrees.'],
      ['The table became a mess', 'It reads line by line and does not know cells. Tick “Keep every line break”, or drag across one column at a time.'],
      ['It mixes up 0 and O, or 1 and l', 'They look alike in many fonts. Check account numbers, codes and prices with care.'],
      ['My language is missing', 'English, German, French, Spanish, Italian, Portuguese, Dutch, Polish, Czech, Russian, Ukrainian and Turkish are there. For others, pick a related one with the same letters and expect mistakes in the accents.'],
    ],
  },
  'trim-video': {
    choose: [
      'Use it to cut the start and end of a recording, to take out a piece, or to make an upright clip for a story.',
      'If the whole video should stay and only the file is too large, use [Compress video](/compress-video).',
      'It has no titles, music or effects. For those you need a real editing program.',
    ],
    settings: [
      '“Exact” makes the video again and starts at the very picture you chose. “Instant” copies it, which takes less than a second but may start a little earlier.',
      'As soon as you crop, change the speed or take out a piece, the video is made again. It gets a little more data than before, so you will hardly see a difference.',
      '“Still” saves the picture you see as a PNG, in full size.',
    ],
    sizes: {
      about: 'Two public films from the Blender Foundation, cut on a desktop computer:',
      table: [['What was saved', 'Size', 'Time'], ['Trailer in Full HD, 52 seconds', '14.6 MB', ''], ['10 seconds of it, Instant', '3.7 MB', 'under 1 s'], ['10 seconds of it, Exact', '2.7 MB', '1 s'], ['10 seconds as a GIF, 480 pixels wide', '5.7 MB', '1 s'], ['10 seconds as an MP3', '0.4 MB', 'under 1 s'], ['Film, 10 minutes', '61.9 MB', ''], ['5 minutes of it, Instant', '31.7 MB', 'under 1 s']],
      note: 'The GIF is larger than the video, although it is smaller on the screen and has no sound. Use one only where videos are not possible.',
    },
    guides: [
      { title: 'Cut the start and end of a screen recording', steps: [
        'Drop the video and pull the yellow handles.',
        'Play it. You only see what stays.',
        'Press Save.',
      ] },
      { title: 'Take a mistake out of the middle', steps: [
        'Move to the mistake and press “Take out a piece”.',
        'Pull the edges of the gap until only the mistake is gone. Zoom in with the plus button for fine cuts.',
        'Play across the gap to check it, then save.',
      ] },
      { title: 'Make a story from a wide video', steps: [
        'Choose 9:16 under “Picture”.',
        'Drag the frame over the person or thing that matters.',
        'Shorten it to the length that the app allows, and save it as MP4.',
      ] },
      { title: 'Turn a moment into a GIF', steps: [
        'Pick a part of 2 to 5 seconds.',
        'Choose GIF under “Save as”.',
        'If it is too large, take a shorter part.',
      ] },
    ],
    problems: [
      ['The first pictures are frozen or black', 'That can happen with “Instant”, because the video cannot start everywhere. Choose “Exact”.'],
      ['It has to be converted first', 'Browsers cannot play AVI, WMV, FLV and some MOV files. They become an MP4 first, and then you can cut that.'],
      ['The crop cuts off a moving person', 'The frame stays in one place for the whole video. Pick a wider shape, or cut the video into parts and crop each one.'],
    ],
  },
  'trim-audio': {
    choose: [
      'Use it for ringtones, voice memos, interviews and recordings with silence at the start.',
      'If you only need another format, [WAV to MP3](/wav-to-mp3) and the other converters are quicker.',
      'It works on one file at a time and does not mix two sounds.',
    ],
    settings: [
      'Fades of 1 to 3 seconds make a cut in the middle of a song sound planned.',
      'The volume goes up to 300%. Parts that would get too loud are held back, so they do not crackle.',
      'Speeds of 1.25× and 1.5× suit lectures. Voices keep their pitch.',
    ],
    sizes: {
      about: 'The sound of a 10-minute film. From each file, 30 seconds from the middle were cut out:',
      table: [['Format', 'Whole', '30 seconds'], ['MP3, 192 kbps', '14.3 MB', '1.2 MB, 320 kbps'], ['M4A, 160 kbps', '12.0 MB', '0.6 MB, copied'], ['WAV', '105.2 MB', '5.3 MB, copied']],
      note: 'Each one took less than a second. An MP3 needs the quarter of a second before the cut, so it is made again when you cut its start. It gets up to 1.7 times the data, so that it sounds the same.',
    },
    guides: [
      { title: 'Make a ringtone', steps: [
        'Drop the song and pull the handles around the best 20 to 30 seconds.',
        'Set “Fade in” to 1 second and “Fade out” to 2.',
        'Save it as MP3 for Android. For an iPhone, save it as M4A and set it as a ringtone with GarageBand.',
      ] },
      { title: 'Clean up an interview', steps: [
        'Look for flat places in the wave. That is silence.',
        'Move there and press “Take out a piece”, then pull its edges.',
        'Press Play. It jumps over the gaps, so you hear the result right away.',
        'Save it. All parts are joined.',
      ] },
      { title: 'Make a quiet voice memo louder', steps: [
        'Drop the memo and move the volume to 200%.',
        'Watch the wave. It should nearly fill the height.',
        'Listen to the loudest part, then save.',
      ] },
    ],
    problems: [
      ['The MP3 got larger than I expected', 'When the start is cut, the MP3 is made again with more data than before. Cut only the end, or save it as M4A.'],
      ['I hear a click at the cut', 'The sound was cut in the middle of a wave. Set a fade of half a second.'],
      ['WMA and AMR files take longer to open', 'Browsers do not know them, so they are converted first. After that, everything works as usual.'],
      ['The title still says the name of the whole song', 'Title, artist and cover picture of an MP3 stay in the file. Change the title in your music player.'],
    ],
  },
  'xlsx-to-pdf': {
    choose: [
      'Use it for lists and tables that others should read but not change, when you have no Excel at hand, or for many files at once.',
      'It writes a clean table of its own. If colors, charts or your page setup matter, make the PDF in Excel: File, Save As, and pick PDF as the type.',
      'A table in Google Sheets needs no converter. Use File, Download, PDF.',
    ],
    settings: [
      'Leave “Direction” on “Whatever fits”. Narrow tables stay upright, and wide ones get a page on its side.',
      'Pick “Upright” for long lists with few columns. In the test below that saved 13 pages.',
    ],
    sizes: {
      about: 'The financial sample from Microsoft, with 700 rows and 16 columns (83 KB):',
      table: [['Direction', 'Pages in A4', 'PDF'], ['Whatever fits', '40, on their side', '276 KB'], ['Sideways', '40, on their side', '276 KB'], ['Upright', '27, upright', '251 KB']],
      note: 'It took less than a second. The table is too wide for one page, so the last columns follow on pages of their own, with the first column repeated.',
    },
    compare: {
      title: 'What arrives in the PDF',
      about: 'Tested with a workbook that holds one of everything:',
      table: [['In Excel', 'In the PDF'], ['Text and numbers', 'Yes, with up to 15 digits like in Excel'], ['Formulas', 'Their results'], ['Dates', 'Yes, written as 2026-12-20'], ['25% or 49.90 €', 'The bare number: 0.25 or 49.9'], ['Several sheets', 'Each one starts on a new page, under its name'], ['Hidden sheets, rows and columns', 'Left out, and the page tells you'], ['Merged cells', 'The text stands in the first cell'], ['Colors, bold text, borders', 'No'], ['Charts, pictures, comments', 'No']],
    },
    guides: [
      { title: 'Send a price list', steps: [
        'In Excel, write the currency into the heading, such as “Price in €”, because the sign next to each number is left out.',
        'Hide the columns that customers should not see, and save the file.',
        'Drop it here, convert it, and look through the PDF before you send it.',
      ] },
      { title: 'Print a wide table', steps: [
        'Hide columns that you do not need. They are left out here too.',
        'Choose “Sideways” and convert it.',
        'If it still runs over several pages, tape them together. The first column is on every page, so the rows are easy to match.',
      ] },
      { title: 'Turn several workbooks into one PDF', steps: [
        'Add all of them at once and convert them.',
        'Unpack the ZIP file and drop the PDFs into [Merge PDF](/merge-pdf).',
        'Put them in order and save.',
      ] },
    ],
    problems: [
      ['A column with formulas is empty', 'The file was made by another program and holds the formulas without results. Open it in Excel or LibreOffice once, save it, and convert it again.'],
      ['Percentages look wrong', 'Excel stores 25% as 0.25, and that is what you see. In Excel, multiply by 100 in a column of its own, or make the PDF there.'],
      ['A sheet is missing', 'Hidden and empty sheets are left out. In Excel, click a sheet tab with the right mouse button and choose Unhide.'],
      ['My file ends in .xls', 'That is the format from before 2007, which is not supported. Open it in Excel, Google Sheets or LibreOffice and save it as .xlsx.'],
    ],
  },
};

/** Splits "see [this](/page)" into pieces of text and links. */
export const pieces = (text: string) =>
  text.split(/(\[[^\]]+\]\([^)]+\))/).filter(Boolean).map((part) => {
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    return link ? { text: link[1], href: link[2] } : { text: part, href: '' };
  });
