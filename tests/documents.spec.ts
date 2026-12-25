/** Word to PDF and PDF to Word with the things that real documents contain. The files are made here, so that each one holds a known case. */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib';
import { strToU8, zipSync } from 'fflate';
import { add, convertAndSave, OUT, pdfText, text, unzip } from './helpers.ts';

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml';
const para = (inner: string) => `<w:p>${inner}</w:p>`, run = (t: string, look = '') => `<w:r>${look && `<w:rPr>${look}</w:rPr>`}<w:t xml:space="preserve">${t}</w:t></w:r>`;

/** The smallest Word file that holds a body, a footnote and a header. */
function word(name: string, body: string, header = '') {
  const path = join(OUT, name);
  writeFileSync(path, zipSync({
    '[Content_Types].xml': strToU8(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${TYPE}.document.main+xml"/><Override PartName="/word/footnotes.xml" ContentType="${TYPE}.footnotes+xml"/></Types>`),
    '_rels/.rels': strToU8(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="${REL}/officeDocument" Target="word/document.xml"/></Relationships>`),
    'word/_rels/document.xml.rels': strToU8(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r2" Type="${REL}/footnotes" Target="footnotes.xml"/></Relationships>`),
    'word/footnotes.xml': strToU8(`<w:footnotes ${W}><w:footnote w:id="2">${para(run('The words of the footnote'))}</w:footnote></w:footnotes>`),
    'word/header1.xml': strToU8(`<w:hdr ${W}>${para(run(header))}</w:hdr>`),
    'word/document.xml': strToU8(`<w:document ${W}><w:body>${body}</w:body></w:document>`),
  }));
  return path;
}

test('Word to PDF leaves out hidden text and the arrow behind a footnote, and says what is missing', async ({ page }) => {
  const file = word('real.docx', [
    para(run('Seen before ') + run('SECRET', '<w:vanish/>') + run('and shown', '<w:vanish w:val="0"/>')),
    para(`${run('With a note')}<w:r><w:footnoteReference w:id="2"/></w:r>`),
    para('<m:oMath><m:r><m:t>x=1</m:t></m:r></m:oMath>'),
  ].join(''), 'Letterhead');
  await page.goto('/docx-to-pdf');
  await add(page, file);
  const out = pdfText(await convertAndSave(page, 'pdf', 'd-real'));
  expect(out).toContain('Seen before and shown');
  expect(out).toContain('The words of the footnote');
  expect(out).not.toMatch(/SECRET|↑|Letterhead/);
  await expect(page.locator('.job').getByText('Equations were left out')).toBeVisible();
  await expect(page.locator('.job').getByText('Headers and footers were left out')).toBeVisible();
  // The arrow is not in the font, so without it there is nothing to warn about.
  await expect(page.locator('.job').getByText('are missing')).toHaveCount(0);
});

test('a Word file without special things is converted without any warning', async ({ page }) => {
  await page.goto('/docx-to-pdf');
  await add(page, word('plain.docx', para(run('Only this line'))));
  expect(pdfText(await convertAndSave(page, 'pdf', 'd-plain'))).toContain('Only this line');
  await expect(page.locator('.job').getByText(/left out|are missing/)).toHaveCount(0);
});

test('signs that the PDF font does not have are mentioned', async ({ page }) => {
  const path = join(OUT, 'arrows.md');
  writeFileSync(path, 'From here → to there\n');
  await page.goto('/md-to-pdf');
  await add(page, path);
  await convertAndSave(page, 'pdf', 'd-arrows');
  await expect(page.locator('.job').getByText('such as emoji, arrows or Asian scripts, are missing')).toBeVisible();
});

test('a PDF never ends with an empty page, however long the table in it is', async ({ page }) => {
  const files = [...Array(24).keys()].map((i) => {
    const path = join(OUT, `rows${i + 24}.md`);
    writeFileSync(path, `# Title\n\n| A | B |\n|---|---|\n${`| one | two |\n`.repeat(i + 24)}`);
    return path;
  });
  await page.goto('/md-to-pdf');
  await add(page, ...files);
  const zip = await convertAndSave(page, 'pdf', 'd-rows'), dir = join(OUT, 'd-rows');
  execFileSync('unzip', ['-qo', zip, '-d', dir]);
  for (const f of files) {
    const pages = pdfText(join(dir, f.split('/').at(-1)!.replace('.md', '.pdf'))).split('\f').slice(0, -1);
    expect(pages.at(-1), `${f}, ${pages.length} pages`).toContain('one');
  }
});

test('PDF to Word joins the lines of narrow columns into paragraphs and keeps an address apart', async ({ page }) => {
  const pdf = await PDFDocument.create(), font = await pdf.embedFont(StandardFonts.Helvetica), sheet = pdf.addPage([612, 792]);
  const line = (t: string, x: number, y: number, size = 9) => sheet.drawText(t, { x, y, size, font });
  ['Jane Example', '12 Garden Street', 'Springfield'].forEach((t, i) => line(t, 420, 740 - i * 11));
  // As wide as the page, and starting where the first column does.
  line('A line above the columns that is as wide as the whole page and has nothing to do with the text in them, not even here', 42, 690);
  /** Fills a column of 150 points, splits "information" at the end of one line, and returns where it ended. */
  const column = (word: string, x: number) => {
    const lines: string[] = [];
    for (const w of `${word} starts here and tells the reader about many small things that nobody asked for but that fill the lines quite well, with some infor- mation in the middle, until the text has gone on for long enough to be a real column of a real page.`.split(' ')) {
      const last = lines.at(-1);
      if (last && !last.endsWith('infor-') && font.widthOfTextAtSize(`${last} ${w}`, 9) < 150) lines[lines.length - 1] += ` ${w}`;
      else lines.push(w);
    }
    lines.forEach((t, i) => line(t, x, 660 - i * 11));
    // List items with a larger sign in front, as print programs make them.
    [0, 1].forEach((n) => { const y = 640 - (lines.length + n) * 11; line('•', x, y, 11); line(`${word} item ${n + 1}`, x + 9, y); });
  };
  column('Alpha', 42); column('Beta', 215); column('Gamma', 390);
  const path = join(OUT, 'columns.pdf');
  writeFileSync(path, await pdf.save());
  await page.goto('/pdf-to-docx');
  await add(page, path);
  const xml = unzip(await convertAndSave(page, 'docx', 'd-columns'), 'word/document.xml');
  const paragraphs = xml.split('</w:p>').map((p) => ({ text: p.replace(/<[^>]+>/g, ''), list: p.includes('<w:numPr>') }));
  for (const w of ['Alpha', 'Beta', 'Gamma']) {
    const whole = paragraphs.filter((p) => p.text.startsWith(`${w} starts here`));
    expect(whole, w).toHaveLength(1);
    expect(whole[0].text).toMatch(/some information in the middle.*a real column of a real page\.$/);
    expect(paragraphs.filter((p) => p.list && p.text.includes(`${w} item`)), w).toHaveLength(2);
  }
  for (const t of ['Jane Example', '12 Garden Street', 'Springfield']) expect(paragraphs.map((p) => p.text), t).toContain(t);
});

test('PDF to text joins lines with wide spacing between them', async ({ page }) => {
  const pdf = await PDFDocument.create(), font = await pdf.embedFont(StandardFonts.Helvetica), sheet = pdf.addPage([612, 792]);
  for (let i = 0; i < 24; i++) sheet.drawText(i === 12 ? 'Second part begins on this line and goes on like the one before it did, for a while' : 'these words are repeated on every line of the page so that there is enough of a text', { x: 72, y: 720 - i * 24 - (i >= 12 ? 24 : 0), size: 12, font });
  const path = join(OUT, 'spaced.pdf');
  writeFileSync(path, await pdf.save());
  await page.goto('/pdf-to-txt');
  await add(page, path);
  const out = text(await convertAndSave(page, 'txt', 'd-spaced')).trim().split(/\n\s*\n/);
  expect(out).toHaveLength(2);
  expect(out[1]).toMatch(/^Second part/);
});
