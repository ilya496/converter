/** The help below each tool and each converter in hubs.ts, and what search engines show about it. Not needed to use a tool, so the first page does not load it. */
export interface ToolHelp {
  description: string;
  steps: string[];
  /** Like the answers below, these can hold links. */
  facts: string[];
  /** Answers can hold links, such as [Compress PDF](/compress-pdf). */
  problems: [problem: string, answer: string][];
}

export const HELP: Record<string, ToolHelp> = {
  'merge-pdf': {
    description: 'Merge PDF files and pictures into one PDF, in the order you like. Free, no watermark, no account, and your files never leave your device.',
    steps: ['Drop your PDFs on the yellow area, or press Choose files. Pictures work too, and each one becomes a page.', 'Drag the files into order, or sort them by name. Switch to “Every page” to move, turn or remove single pages.', 'Press Save, and you get one PDF.'],
    facts: ['Pages are copied as they are. Text stays selectable and pictures keep their quality.', 'Links inside the pages keep working. The new PDF has a bookmark for each file, so it is easy to find your way around.', 'Files locked with a password can be added if you know the password. The merged file has none.'],
    problems: [['The merged file is large', 'It is as large as its parts together. Run it through [Compress PDF](/compress-pdf) afterwards.'], ['A page is sideways', 'Switch to “Every page” and press the turn button on that page.'], ['A file asks for a password', 'Type the password that opens it. It is only used on your device.']],
  },
  'split-pdf': {
    description: 'Split a PDF, save only the pages you need, or remove, turn and reorder pages. Free, no watermark, and your file never leaves your device.',
    steps: ['Drop your PDF on the yellow area. You see all of its pages.', 'Pick pages to keep, click between pages to cut the file apart, or drag pages into a new order.', 'Press Save. Several parts download together as one ZIP file.'],
    facts: ['Pages are copied as they are, so nothing gets blurry.', 'You can type page numbers such as 1-3, 8 instead of clicking.', 'The original file on your device is never changed.'],
    problems: [['I want to delete a few pages', 'Click them, choose “Remove picked”, and save. Everything else stays.'], ['I need one file for each page', 'Choose “Cut apart”, then “Every page”. If the PDF has bookmarks, “At chapters” makes one file for each chapter.'], ['A part is almost as large as the whole file', 'Some PDFs share fonts and pictures between all pages, and each part needs its own copy. [Compress PDF](/compress-pdf) can help.']],
  },
  'compress-pdf': {
    description: 'Make PDF files smaller for email and upload forms. Text stays sharp, and your files never leave your device. Free, no watermark.',
    steps: ['Drop your PDFs on the yellow area. They are compressed right away.', 'Compare before and after, and pick a stronger or lighter level if you like.', 'Press Download.'],
    facts: ['Pictures inside the PDF are saved again with less detail. Text, links and drawings are not touched.', 'Scans and files full of photos shrink the most. A PDF with only text is small already, and the page tells you so.', 'If the result is not smaller, you keep the original.'],
    problems: [['It hardly got smaller', 'The file probably holds text and drawings, not pictures. [Splitting it](/split-pdf) may help you more.'], ['Pictures look blurry', 'Pick “Sharper”, which keeps enough detail for printing.'], ['A form only accepts 2 MB', 'Each level shows the size you get. Try “Smallest”. If that is not enough, [send fewer pages](/split-pdf).']],
  },
  'sign-pdf': {
    description: 'Sign a PDF by drawing, typing or adding a photo of your signature. Add text and dates too. Free, no watermark, and the document never leaves your device.',
    steps: ['Drop your PDF on the yellow area.', 'Press Signature and draw it with your mouse or finger. You can also type it or use a photo.', 'Drag it into place, pull the corner to resize it, and press Save.'],
    facts: ['The signature becomes part of the page and shows in every PDF reader.', 'Your signature is forgotten when you close the page. If you tick “Remember it in this browser”, it stays on this device until you remove it.', 'This is a picture of a signature, like signing on paper and scanning it. Some contracts require a certified digital signature, which this is not.'],
    problems: [['My signature looks shaky', 'Draw it on a phone or tablet, or choose Type. A photo of your signature on white paper works too.'], ['I need to fill in a form', 'If the PDF has fields, they are marked blue: click one and type, and Tab goes to the next. Otherwise press Text and put your answers where they belong.'], ['Every page needs my initials', 'Place them once and press “On every page”.'], ['The other side did not accept it', 'They may need a certified signature from a trust service. Ask them which one they use.']],
  },
  'image-to-text': {
    description: 'Turn photos, screenshots and scanned PDFs into text you can copy, or into a searchable PDF. Free, and your files never leave your device.',
    steps: ['Drop a picture or a scanned PDF on the yellow area.', 'Check the language. The right one makes a big difference for accents and special letters.', 'Copy the text, or save it as a text file, a Word file or a searchable PDF.'],
    facts: ['It reads printed text in 12 languages. Handwriting usually does not work.', 'A searchable PDF looks like your scan, but you can select, copy and search the words.', 'The first time, about 5 MB have to download. After that it also works offline.'],
    problems: [['There are many mistakes', 'Check the language first. Then use a sharper picture: well lit and close up. A tilted page is made straight by itself.'], ['Columns are mixed up', 'Drag across one column in the picture and copy it, then the next one.'], ['The photo is sideways', 'Press “Turn the picture” until the text is upright. It is read again right away.'], ['My PDF already has text', 'Then [PDF to Word](/pdf-to-docx) is faster and makes no reading mistakes.']],
  },
  'compress-image': {
    description: 'Compress JPG, PNG, WebP and HEIC pictures by quality or to an exact size such as 200\u00a0KB. Free, no watermark, and your files never leave your device.',
    steps: ['Drop your pictures on the yellow area. They are compressed right away.', 'Drag the line to compare. Move the quality slider, or choose the largest size a file may have.', 'Press Download. Several pictures come as one ZIP file.'],
    facts: ['JPG and WebP files get smaller by dropping detail that is hard to see.', 'PNG files keep their size in pixels and their transparency, but use fewer colors. That is hard to notice in screenshots and logos.', 'The place, date and camera details inside a photo are left out, which is good for privacy.'],
    problems: [['A form wants less than 100 KB', 'Choose “To a size” and type 100. If the quality alone is not enough, the picture is made smaller too, and the page says so.'], ['A PNG photo is still large', 'Pick JPG or WebP as the format. PNG is not made for photos.'], ['The result is larger than the original', 'Then the picture was compressed well already, and you keep the original.']],
  },
  'crop-image': {
    description: 'Crop pictures to any part, a fixed shape or a circle. Straighten, turn and mirror them too. Free, no watermark, and your files never leave your device.',
    steps: ['Drop your pictures on the yellow area.', 'Drag across the part you want, or pull the corners. Pick a shape such as 1:1 if you need one.', 'Straighten or turn the picture if you like, then press Download.'],
    facts: ['The part you keep stays as sharp as the original. Nothing is scaled unless you type a size.', 'A circle is saved as a PNG, so its corners are see-through.', 'Add many pictures and use the same area for all of them with one click.'],
    problems: [['I need an exact size in pixels', 'Type the width and height, or open “Exact area” to set the place to the pixel.'], ['The frame gets smaller when I straighten', 'It has to stay on the picture, so that no empty corners appear. It grows back when you turn less.'], ['The corners of my circle are white', 'JPG cannot be see-through. Save as PNG or WebP.']],
  },
  'resize-image': {
    description: 'Resize pictures to exact pixels, by percent, or to sizes for Instagram, YouTube and more. Free, no watermark, and your files never leave your device.',
    steps: ['Drop your pictures on the yellow area.', 'Type a width or height, pick a percentage, or choose a ready-made size.', 'If the shape is different, move the frame to choose what stays. Then press Download.'],
    facts: ['Width and height stay linked, so nothing gets stretched unless you want it to.', 'Making a picture larger here does not add detail, so it can look soft. The [Image upscaler](/image-upscaler) draws new detail.', 'All pictures you add get the same size. You can set what stays visible for each one.'],
    problems: [['My picture gets cut off', 'Choose “Borders”. The whole picture stays, and the empty space is filled with a color or a blurred copy.'], ['The file is still too large', 'Use [Compress image](/compress-image), where you can set a limit in KB.'], ['It looks blurry', 'The original is probably smaller than the size you chose. The page tells you when that happens. Use the [Image upscaler](/image-upscaler) instead.']],
  },
  'remove-background': {
    description: 'Remove the background from photos of people, animals and products, with clean hair and edges. Free, in full size, no watermark, no upload.',
    steps: ['Drop a photo on the yellow area. The background disappears by itself.', 'Keep it transparent, or pick a color, a blur or a photo of your own. Add a shadow, or a white outline like a sticker.', 'Press Download. You get the full size of your photo.'],
    facts: ['It works best with a clear subject that stands out from the background. Hair and fur are fine.', 'The first time, about 45 MB have to download. After that it starts right away and also works offline.', 'Press and hold the picture button to compare with the original. The edges keep getting finer for a moment after the first result.'],
    problems: [['Part of the subject is missing', 'Choose Restore and paint over the missing part. You can zoom in for small places.'], ['Something was left behind', 'Choose Erase and paint over it.'], ['It takes long', 'A graphics card makes it fast, in a current Chrome or Edge. Without one it takes some seconds longer, with the same result.'], ['The background is black after saving', 'The program you opened it in does not show transparency. Pick white as the background and download it again.']],
  },
  'image-upscaler': {
    description: 'Upscale images 2×, 4× or to 4K with AI, in your browser. Photos, logos and drawings get sharp edges. Free, no watermark, no upload.',
    steps: ['Drop your pictures on the yellow area. You can watch them get sharper, piece by piece.', 'Choose 2×, 4× or a size of your own, such as 4K. Drag the line to compare with the original.', 'Try Finest for hair, fur and fabric. Then press Download.'],
    facts: ['It draws the detail that a small picture lacks, and takes out the noise and the blocks of strong JPG compression. Colors stay as they were.', 'Transparent parts stay transparent, so logos and stickers keep their clean edges.', 'The first time, 5 to 9 MB have to download, and 18 MB more for Finest. After that it also works offline.'],
    problems: [['It takes long', 'A graphics card makes it fast, in a current Chrome or Edge. Without one, a small picture takes some seconds and a phone photo some minutes. Fast is about 10 to 20 times as quick as Finest.'], ['It still looks blurry', 'A photo that is out of focus or shaky stays that way. The upscaler helps with pictures that are too small or were compressed too much.'], ['Some text turned into scribbles', 'Letters that cannot be read in the original cannot be brought back. Look for a larger original.'], ['I want a smaller file', 'Send the result to [Compress image](/compress-image) and choose the size.']],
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
    facts: ['If you only cut the start and end, M4A, WAV and FLAC files are not converted, so the sound stays exactly as it was. For MP3 files that is true when you only cut the end.', 'Voices and music keep their pitch when you change the speed.', 'The wave shows volume and fades before you save.'],
    problems: [['I need to hit the exact moment', 'Zoom in with the plus button, or click a handle and use the arrow keys. Each press moves it by a tenth of a second.'], ['The recording is very quiet', 'Move the volume above 100%. The wave shows how loud it gets.'], ['I want the sound of a video', 'Open the video in [Trim video](/trim-video) and save it as MP3.']],
  },
  'rotate-pdf': {
    description: 'Rotate one page of a PDF or all of them, and save it the right way up for good. Free, no watermark, and your file never leaves your device.',
    steps: ['Drop your PDF on the yellow area. You see all of its pages.', 'Click a page to turn it a quarter to the right. Click again to turn it further, or use “Turn all left” and “Turn all right”.', 'Press Save PDF. The pages stay turned in every program.'],
    facts: ['PDF readers often turn a page only on the screen. Here the change is saved in the file.', 'Pages are not converted, so text stays selectable and pictures keep their quality.', 'You can also drag pages into a new order or remove some before you save.'],
    problems: [['Only some pages are sideways', 'Click just those. The small number below each page tells you where you are.'], ['I turned the wrong page', 'Press Undo, or click the page three more times.'], ['The text on a scan is crooked, not sideways', 'This tool turns by quarters. For a single scan, save it as [a picture](/pdf-to-jpg) and straighten it in [Crop image](/crop-image).']],
  },
  'delete-pdf-pages': {
    description: 'Delete pages from a PDF: click the ones you do not need and save the rest. Free, no watermark, no account, and nothing is uploaded.',
    steps: ['Drop your PDF on the yellow area. You see all of its pages.', 'Click the pages to remove, or type their numbers, such as 2, 5-7.', 'Press Save. You get a new PDF without those pages.'],
    facts: ['The original file on your device is not changed, so you can always go back.', 'The pages that stay are copied as they are. Nothing gets blurry.', 'Hold Shift to pick a whole range, or use Odd and Even, for example to remove the empty backs of a scan.'],
    problems: [['I want to keep only a few pages', 'Switch to “Keep picked”, then click the pages you need.'], ['The file is about as large as before', 'Pages often share fonts and pictures that have to stay. [Compress PDF](/compress-pdf) can help.'], ['The PDF asks for a password', 'Type the password that opens it. It is only used on your device, and the new file has none.']],
  },
  'mute-video': {
    description: 'Remove the audio from MP4, MOV and other videos. The picture stays as sharp as it was. Free, no watermark, and nothing is uploaded.',
    steps: ['Drop your video on the yellow area.', 'The sound is taken out right away. Play the video to check it.', 'Press Download without sound.'],
    facts: ['The picture is copied, not converted, so nothing is lost and even long videos are quick.', 'You get the same kind of file that you put in. Only MPG videos become MP4. Subtitles inside MKV files are left out.', 'The sound is really gone from the file, not just turned down, so nobody can bring it back.'],
    problems: [['I only want to mute a part', 'Cut the video with [Trim video](/trim-video) first, then take the sound out of the part you want.'], ['I want to keep the sound instead', 'Use [Video to MP3](/mp4-to-mp3), which saves only the sound.'], ['It says there is no sound', 'Then the file never had any. Screen recordings are often silent.']],
  },
  'url-shortener': {
    description: 'Turn a long link into a short one with a name you choose, and get a QR code for it. Free, without an account, and links do not expire.',
    steps: ['Paste your long link into the box.', 'Type a name if you want one, such as “summer-party”. Without it, you get six random letters and numbers.', 'Press Shorten, then copy the link or save its QR code.'],
    facts: ['Links work until you turn them off. They do not expire, and neither do their QR codes.', 'Links to websites that are known for scams or viruses are refused, and checked again later.', 'Unlike the other tools here, this one needs a server: the long link has to be stored so that the short one can find it. Never shorten a link that is a secret, because anyone with the short one can open it.', 'Put a plus sign at the end of any short link to see where it leads before you open it.'],
    problems: [['The name is taken', 'Somebody else uses it already. Add a word or a number.'], ['I made a mistake in the link', 'Press “Turn off” next to it under “Your links” and make a new one. The old one can take five minutes to stop everywhere.'], ['My links are gone from the list', 'The list is kept in this browser only. The links still work, but they can no longer be turned off from here. Write to us if you need that.'], ['My link was refused', 'Links from other shorteners and to known dangerous websites are not accepted. If you think that is a mistake, write to us.']],
  },

  'image-converter': {
    description: 'Convert pictures to JPG, PNG, WebP, AVIF, PDF and more, many at once. Free, no watermark, and your pictures are never uploaded.',
    steps: ['Drop your pictures on the yellow area, or press Choose files. Different formats can be mixed.', 'Pick the new format. You can also change the quality and the size.', 'Press Convert, then Download. Several pictures come as one ZIP file.'],
    facts: ['It opens HEIC, JPG, PNG, WebP, AVIF, SVG, GIF, BMP, TIFF and ICO.', 'JPG suits photos and works everywhere. PNG keeps sharp lines and see-through areas. WebP makes the smallest files for websites.', 'The place, date and camera details inside a photo are not copied, which is good for privacy.'],
    problems: [['I do not know which format to pick', 'Pick JPG for photos and PNG for logos and screenshots. If a website asks for something else, it usually names the format.'], ['The file is still too large', 'Lower the quality, or use [Compress image](/compress-image) to get an exact size in KB.'], ['I need several pictures in one PDF', 'Pick PDF and leave “Put all images in one PDF” on. To mix them with other PDFs, use [Merge PDF](/merge-pdf).']],
  },
  'video-converter': {
    description: 'Convert MOV, MKV, AVI, WebM and other videos to MP4, GIF or MP3. Free, no watermark, no time limit, and nothing is uploaded.',
    steps: ['Drop your videos on the yellow area, or press Choose files.', 'Pick a format. MP4 plays nearly everywhere, and MP3 saves only the sound.', 'Press Convert, then Download.'],
    facts: ['It opens MP4, MOV, WebM, MKV, AVI, WMV, FLV, MPG and 3GP.', 'If the picture already fits the new format, it is copied instead of converted. That takes seconds and loses nothing.', 'There is no watermark and no waiting for an upload. Long videos depend on how fast your device is.'],
    problems: [['It takes very long', 'Keep the tab open and visible. AVI, WMV and FLV files take longer, because the browser needs an extra engine for them.'], ['The file is too large to send', 'Use [Compress video](/compress-video) and pick the size you need.'], ['I only need a part', 'Cut it out with [Trim video](/trim-video) first.']],
  },
  'audio-converter': {
    description: 'Convert M4A, WAV, FLAC, OGG, Opus, WMA and other audio files to MP3 or WAV, many at once. Free, and nothing is uploaded.',
    steps: ['Drop your audio files on the yellow area, or press Choose files.', 'Pick a format. MP3 plays on everything, and WAV keeps every detail.', 'Press Convert, then Download. Several files come as one ZIP file.'],
    facts: ['It opens MP3, WAV, M4A, OGG, FLAC, Opus, AAC, WMA, AIFF and AMR, and it takes the sound out of videos too.', 'MP3 files are saved at 192 kbps unless you pick something else, up to 320.', 'Voice messages from WhatsApp are Opus files, and iPhone voice memos are M4A files. Both can become MP3.'],
    problems: [['Which quality should I pick?', '192 kbps sounds good for music. 96 is enough for speech and makes small files.'], ['It does not sound better as WAV or FLAC', 'It cannot. These formats keep the sound as it is now, but what an MP3 has dropped is gone.'], ['I only need a part of it', 'Cut it with [Trim audio](/trim-audio), which also makes ringtones.']],
  },
  'pdf-converter': {
    description: 'Turn Word, Excel, JPG, HEIC and text files into PDF, or a PDF into Word, JPG or PNG. Free, no watermark, and nothing is uploaded.',
    steps: ['Drop your files on the yellow area. Pictures, documents and spreadsheets can become a PDF.', 'PDF is already picked. If you added a PDF, choose what it should become, such as JPG or Word.', 'Press the Convert button, then Download.'],
    facts: ['Several pictures go into one PDF, in the order you choose.', 'Word files keep their text, headings, lists, tables and pictures. Fonts and page breaks can differ from Word.', 'Excel sheets become clean tables. Colors and charts are left out.'],
    problems: [['I want to put several PDFs together', 'Use [Merge PDF](/merge-pdf). It takes pictures as well.'], ['The text of my PDF does not come out', 'It is probably a scan, which is only a picture of text. [Image to text](/image-to-text) can read it.'], ['My PDF is too large', 'Make it smaller with [Compress PDF](/compress-pdf).']],
  },
  'mp3-converter': {
    description: 'Convert MP4, MOV, M4A, WAV, FLAC and other files on your device to MP3, up to 320 kbps. Free, many at once, and nothing is uploaded.',
    steps: ['Drop your videos or audio files on the yellow area. You can mix them.', 'MP3 is already picked. Choose the quality if you like, from 96 to 320 kbps.', 'Press Convert, then Download. Several files come as one ZIP file.'],
    facts: ['From a video, only the sound is saved. The picture is left out.', '192 kbps, the starting value, sounds good for music. 96 is enough for speech.', 'It works with files on your device. It does not download music or videos from other websites.'],
    problems: [['It says there is no sound', 'Then the video is silent, so there is nothing to save as MP3.'], ['I need a shorter piece', 'Cut it with [Trim audio](/trim-audio), or pick MP3 under “Save as” in [Trim video](/trim-video).'], ['My editor wants WAV', 'Convert [MP3 to WAV](/mp3-to-wav), or go straight from [MP4 to WAV](/mp4-to-wav).']],
  },
  'mp4-converter': {
    description: 'Turn MOV, MKV, AVI, WebM, WMV and GIF files into MP4 that plays on every phone and TV. Free, no watermark, nothing is uploaded.',
    steps: ['Drop your videos on the yellow area, or press Choose files.', 'MP4 is already picked. You can also lower the resolution or make the file smaller.', 'Press Convert, then Download.'],
    facts: ['The MP4 holds H.264 video, which phones, TVs, browsers and social networks all play.', 'If the video inside is H.264 already, it is copied. That takes seconds and loses nothing.', 'iPhones often record in HEVC, which some computers cannot play. Converting it to MP4 here fixes that.'],
    problems: [['My MP4 does not play on another device', 'It may hold a newer kind of video. Add it here and convert it to MP4 again, which makes it H.264.'], ['The file is too large', 'Use [Compress video](/compress-video) to fit an email or a chat.'], ['I want only the sound', 'Use the [MP3 converter](/mp3-converter).']],
  },
  'jpg-converter': {
    description: 'Turn HEIC, PNG, WebP, AVIF, SVG, TIFF or PDF files into JPG, many at once, with the quality you choose. Free, no watermark, and nothing is uploaded.',
    steps: ['Drop your pictures on the yellow area, or press Choose files.', 'JPG is already picked. Move the quality slider if you want a smaller file or a better picture.', 'Press Convert, then Download. Several pictures come as one ZIP file.'],
    facts: ['JPG and JPEG are the same format. Only the name ending is different.', 'Every app, website and printer takes JPG, which makes it the safe choice for photos.', 'JPG cannot be see-through, so transparent areas turn white. Use the [image converter](/image-converter) and pick PNG to keep them.'],
    problems: [['A form asks for JPEG, not JPG', 'They are the same thing. If the form only looks at the name, rename the ending to .jpeg.'], ['The file is too large', 'Use [Compress image](/compress-image), where you can type the size you need.'], ['The picture looks speckled', 'JPG struggles with sharp lines and text. PNG is better for screenshots and logos.']],
  },
  'jfif-to-jpg': {
    description: 'Turn JFIF pictures into normal JPG files that every app and website accepts, many at once. Free, and nothing is uploaded.',
    steps: ['Drop your JFIF files on the yellow area, or press Choose files.', 'JPG is already picked. You can also choose PNG or PDF.', 'Press Convert, then Download. Several pictures come as one ZIP file.'],
    facts: ['JFIF is the original name of the JPG file format, so the picture inside is the same.', 'Windows sometimes saves pictures from websites as .jfif. Many upload forms then refuse them, only because of the name.', 'The picture is saved again at quality 85. Move the slider to 100 if you want to lose as little as possible.'],
    problems: [['I only want to change the name', 'That works too: rename the file from photo.jfif to photo.jpg. Windows warns you, but the picture is fine.'], ['Windows keeps saving pictures as JFIF', 'Save the picture with another browser, or convert the files here when you need them.'], ['I need a see-through background', 'JFIF and JPG cannot have one. [Remove the background](/remove-background) and save the picture as PNG.']],
  },
};
