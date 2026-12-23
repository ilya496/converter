/** The help below each tool, and what search engines show about it. Not needed to use a tool, so the first page does not load it. */
export interface ToolHelp {
  description: string;
  steps: string[];
  facts: string[];
  /** Answers can hold links, such as [Compress PDF](/compress-pdf). */
  problems: [problem: string, answer: string][];
}

export const HELP: Record<string, ToolHelp> = {
  'merge-pdf': {
    description: 'Merge PDF files and pictures into one PDF, in the order you like. Free, without an account, and your files never leave your device.',
    steps: ['Drop your PDFs on the yellow area, or press Choose files. Pictures work too, and each one becomes a page.', 'Drag the files into order, or sort them by name. Switch to “Every page” to move, turn or remove single pages.', 'Press Save, and you get one PDF.'],
    facts: ['Pages are copied as they are. Text stays selectable and pictures keep their quality.', 'Links inside the pages keep working. The new PDF has a bookmark for each file, so it is easy to find your way around.', 'Files locked with a password can be added if you know the password. The merged file has none.'],
    problems: [['The merged file is large', 'It is as large as its parts together. Run it through [Compress PDF](/compress-pdf) afterwards.'], ['A page is sideways', 'Switch to “Every page” and press the turn button on that page.'], ['A file asks for a password', 'Type the password that opens it. It is only used on your device.']],
  },
  'split-pdf': {
    description: 'Split a PDF, save only the pages you need, or remove, turn and reorder pages. Free, and your file never leaves your device.',
    steps: ['Drop your PDF on the yellow area. You see all of its pages.', 'Pick pages to keep, click between pages to cut the file apart, or drag pages into a new order.', 'Press Save. Several parts download together as one ZIP file.'],
    facts: ['Pages are copied as they are, so nothing gets blurry.', 'You can type page numbers such as 1-3, 8 instead of clicking.', 'The original file on your device is never changed.'],
    problems: [['I want to delete a few pages', 'Click them, choose “Remove picked”, and save. Everything else stays.'], ['I need one file for each page', 'Choose “Cut apart”, then “Every page”. If the PDF has bookmarks, “At chapters” makes one file for each chapter.'], ['A part is almost as large as the whole file', 'Some PDFs share fonts and pictures between all pages, and each part needs its own copy. [Compress PDF](/compress-pdf) can help.']],
  },
  'compress-pdf': {
    description: 'Make PDF files smaller for email and upload forms. Text stays sharp, and your files never leave your device. Free, no account.',
    steps: ['Drop your PDFs on the yellow area. They are compressed right away.', 'Compare before and after, and pick a stronger or lighter level if you like.', 'Press Download.'],
    facts: ['Pictures inside the PDF are saved again with less detail. Text, links and drawings are not touched.', 'Scans and files full of photos shrink the most. A PDF with only text is small already, and the page tells you so.', 'If the result is not smaller, you keep the original.'],
    problems: [['It hardly got smaller', 'The file probably holds text and drawings, not pictures. [Splitting it](/split-pdf) may help you more.'], ['Pictures look blurry', 'Pick “Sharper”, which keeps enough detail for printing.'], ['A form only accepts 2 MB', 'Each level shows the size you get. Try “Smallest”. If that is not enough, [send fewer pages](/split-pdf).']],
  },
  'sign-pdf': {
    description: 'Sign a PDF by drawing, typing or adding a photo of your signature. Add text and dates too. Free, and the document never leaves your device.',
    steps: ['Drop your PDF on the yellow area.', 'Press Signature and draw it with your mouse or finger. You can also type it or use a photo.', 'Drag it into place, pull the corner to resize it, and press Save.'],
    facts: ['The signature becomes part of the page and shows in every PDF reader.', 'Your signature is forgotten when you close the page. If you tick “Remember it in this browser”, it stays on this device until you remove it.', 'This is a picture of a signature, like signing on paper and scanning it. Some contracts require a certified digital signature, which this is not.'],
    problems: [['My signature looks shaky', 'Draw it on a phone or tablet, or choose Type. A photo of your signature on white paper works too.'], ['I need to fill in a form', 'If the PDF has fields, they are marked blue: click one and type, and Tab goes to the next. Otherwise press Text and put your answers where they belong.'], ['Every page needs my initials', 'Place them once and press “On every page”.'], ['The other side did not accept it', 'They may need a certified signature from a trust service. Ask them which one they use.']],
  },
  'image-to-text': {
    description: 'Turn photos, screenshots and scanned PDFs into text you can copy, or into a searchable PDF. Free, and your files never leave your device.',
    steps: ['Drop a picture or a scanned PDF on the yellow area.', 'Check the language. The right one makes a big difference for accents and special letters.', 'Copy the text, or save it as a text file, a Word file or a searchable PDF.'],
    facts: ['It reads printed text in 12 languages. Handwriting usually does not work.', 'A searchable PDF looks like your scan, but you can select, copy and search the words.', 'The first time, about 5 MB have to download. After that it also works offline.'],
    problems: [['There are many mistakes', 'Check the language first. Then use a sharper picture: straight, well lit and close up.'], ['Columns are mixed up', 'Drag across one column in the picture and copy it, then the next one.'], ['The photo is sideways', 'Press “Turn the picture” until the text is upright. It is read again right away.'], ['My PDF already has text', 'Then [PDF to Word](/pdf-to-docx) is faster and makes no reading mistakes.']],
  },
  'compress-image': {
    description: 'Compress JPG, PNG, WebP and HEIC pictures by quality or to an exact size such as 200\u00a0KB. Free, and your files never leave your device.',
    steps: ['Drop your pictures on the yellow area. They are compressed right away.', 'Drag the line to compare. Move the quality slider, or choose the largest size a file may have.', 'Press Download. Several pictures come as one ZIP file.'],
    facts: ['JPG and WebP files get smaller by dropping detail that is hard to see.', 'PNG files keep their size in pixels and their transparency, but use fewer colors. That is hard to notice in screenshots and logos.', 'The place, date and camera details inside a photo are left out, which is good for privacy.'],
    problems: [['A form wants less than 100 KB', 'Choose “To a size” and type 100. If the quality alone is not enough, the picture is made smaller too, and the page says so.'], ['A PNG photo is still large', 'Pick JPG or WebP as the format. PNG is not made for photos.'], ['The result is larger than the original', 'Then the picture was compressed well already, and you keep the original.']],
  },
  'crop-image': {
    description: 'Crop pictures to any part, a fixed shape or a circle. Straighten, turn and mirror them too. Free, and your files never leave your device.',
    steps: ['Drop your pictures on the yellow area.', 'Drag across the part you want, or pull the corners. Pick a shape such as 1:1 if you need one.', 'Straighten or turn the picture if you like, then press Download.'],
    facts: ['The part you keep stays as sharp as the original. Nothing is scaled unless you type a size.', 'A circle is saved as a PNG, so its corners are see-through.', 'Add many pictures and use the same area for all of them with one click.'],
    problems: [['I need an exact size in pixels', 'Type the width and height, or open “Exact area” to set the place to the pixel.'], ['The frame gets smaller when I straighten', 'It has to stay on the picture, so that no empty corners appear. It grows back when you turn less.'], ['The corners of my circle are white', 'JPG cannot be see-through. Save as PNG or WebP.']],
  },
  'resize-image': {
    description: 'Resize pictures to exact pixels, by percent, or to sizes for Instagram, YouTube and more. Free, and your files never leave your device.',
    steps: ['Drop your pictures on the yellow area.', 'Type a width or height, pick a percentage, or choose a ready-made size.', 'If the shape is different, move the frame to choose what stays. Then press Download.'],
    facts: ['Width and height stay linked, so nothing gets stretched unless you want it to.', 'Making a picture larger does not add detail, so it can look soft.', 'All pictures you add get the same size. You can set what stays visible for each one.'],
    problems: [['My picture gets cut off', 'Choose “Borders”. The whole picture stays, and the empty space is filled with a color or a blurred copy.'], ['The file is still too large', 'Use [Compress image](/compress-image), where you can set a limit in KB.'], ['It looks blurry', 'The original is probably smaller than the size you chose. The page tells you when that happens.']],
  },
  'remove-background': {
    description: 'Remove the background from photos of people, animals and products, with clean hair and edges. Free, in full size, without upload.',
    steps: ['Drop a photo on the yellow area. The background disappears by itself.', 'Keep it transparent, or pick a color, a blur or a photo of your own. Add a shadow, or a white outline like a sticker.', 'Press Download. You get the full size of your photo.'],
    facts: ['It works best with a clear subject that stands out from the background. Hair and fur are fine.', 'The first time, about 45 MB have to download. After that it starts right away and also works offline.', 'Press and hold the picture button to compare with the original. The edges keep getting finer for a moment after the first result.'],
    problems: [['Part of the subject is missing', 'Choose Restore and paint over the missing part. You can zoom in for small places.'], ['Something was left behind', 'Choose Erase and paint over it.'], ['It takes long', 'A graphics card makes it fast, in a current Chrome or Edge. Without one it takes some seconds longer, with the same result.'], ['The background is black after saving', 'The program you opened it in does not show transparency. Pick white as the background and download it again.']],
  },
  'compress-video': {
    description: 'Compress a video to the size you need for email, WhatsApp or Discord. Free, without a watermark, and your video never leaves your device.',
    steps: ['Drop your video on the yellow area.', 'Pick how large it may be. The page shows how good it will look at that size.', 'Press Compress, watch the result, and download it.'],
    facts: ['You get an MP4 that plays on phones, computers and TVs. There is no watermark.', 'The picture size is lowered only when that looks better than a full-size picture with visible blocks.', 'Most browsers use the video chip of your device, so it is quick and nothing has to be uploaded.'],
    problems: [['It looks blocky', 'The size you picked is small for such a long video. [Trim it](/trim-video) first, or allow a larger file.'], ['It takes very long', 'Close other tabs, and keep this one open and visible. AVI, WMV and FLV files take longer than MP4 and MOV.'], ['I only need part of the video', 'Use [Trim video](/trim-video) first. A shorter video looks better at the same size.']],
  },
  'trim-video': {
    description: 'Cut videos in your browser: take out pieces, crop for stories, change the speed, save a GIF. Free, no watermark, no upload.',
    steps: ['Drop your video on the yellow area.', 'Pull the yellow handles to the start and end you want. “Take out a piece” removes something from the middle.', 'Crop it, change the speed or the sound if you like, and press Save.'],
    facts: ['“Exact” cuts at the very moment you chose. “Instant” copies the video as it is, but may start a little earlier.', 'There is no watermark and no limit on the length.', 'Keys: Space plays, I and O set the start and end, X takes out a piece, and the arrows go picture by picture.'],
    problems: [['The cut starts too early', 'Choose “Exact” instead of “Instant”.'], ['The file is still too large', 'Use [Compress video](/compress-video) and pick the size you need.'], ['I only want the sound', 'Choose “MP3, only the sound” under “Save as”.']],
  },
  'trim-audio': {
    description: 'Cut MP3, WAV, M4A and other audio files. Take out pieces, fade in and out, change volume and speed. Free, and nothing is uploaded.',
    steps: ['Drop your audio file on the yellow area. You see its sound wave.', 'Pull the yellow handles to the start and end you want. “Take out a piece” removes something from the middle.', 'Press Play to listen to what stays, then press Save.'],
    facts: ['If you only cut the start and end, MP3, M4A, WAV and FLAC files are not converted, so the sound stays exactly as it was.', 'Voices and music keep their pitch when you change the speed.', 'The wave shows volume and fades before you save.'],
    problems: [['I need to hit the exact moment', 'Zoom in with the plus button, or click a handle and use the arrow keys. Each press moves it by a tenth of a second.'], ['The recording is very quiet', 'Move the volume above 100%. The wave shows how loud it gets.'], ['I want the sound of a video', 'Open the video in [Trim video](/trim-video) and save it as MP3.']],
  },
};
