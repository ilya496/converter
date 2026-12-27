/** Finding out how far a page of text is tilted. The reading engine gives up at about 3 degrees, and photos of paper are rarely that straight. */

/** The size of a picture after it was turned a little, with room for its corners. */
export function grown(w: number, h: number, degrees: number): [number, number] {
  const a = (Math.abs(degrees) * Math.PI) / 180;
  return [w * Math.cos(a) + h * Math.sin(a), w * Math.sin(a) + h * Math.cos(a)];
}

const MOST = 20;

/**
 * How many degrees the lines of text rise to the right, or 0 when there are none or they are straight.
 * Seen along the lines, a page has full and empty rows. The angle with the sharpest changes between them is the right one.
 */
export function tiltOf({ data, width, height }: ImageData): number {
  // Ink is darker than its surroundings. That also holds in the shadow of a hand. Sums over areas give the average around each pixel.
  const w = width + 1, sum = new Float64Array(w * (height + 1)), gray = new Uint8Array(width * height);
  for (let y = 0, i = 0; y < height; y++) for (let x = 0, row = 0; x < width; x++, i++) {
    row += gray[i] = data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11;
    sum[(y + 1) * w + x + 1] = sum[y * w + x + 1] + row;
  }
  const r = 12, ink: number[] = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const x0 = Math.max(0, x - r), x1 = Math.min(width, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(height, y + r + 1);
    const around = (sum[y1 * w + x1] - sum[y0 * w + x1] - sum[y1 * w + x0] + sum[y0 * w + x0]) / ((x1 - x0) * (y1 - y0));
    if (gray[y * width + x] < around * 0.86 - 4) ink.push(x - width / 2, y - height / 2);
  }
  const points = ink.length / 2, skip = Math.max(1, Math.floor(points / 60_000)) * 2;
  if (points < 400) return 0;
  const half = Math.ceil(Math.hypot(width, height) / 2) + 1, rows = new Float64Array(half * 2 + 1);
  const sharp = (degrees: number) => {
    const s = Math.sin((degrees * Math.PI) / 180), c = Math.cos((degrees * Math.PI) / 180);
    rows.fill(0);
    for (let i = 0; i < ink.length; i += skip) rows[Math.round(ink[i + 1] * c + ink[i] * s) + half]++;
    let n = 0;
    for (let i = 1; i < rows.length; i++) n += (rows[i] - rows[i - 1]) ** 2;
    return n;
  };
  let best = 0, top = 0;
  const all: [angle: number, sharp: number][] = [];
  const look = (from: number, to: number, step: number) => { for (let a = from; a <= to + 1e-9; a += step) { const n = sharp(a); all.push([a, n]); if (n > top) { top = n; best = a; } } };
  look(-MOST, MOST, 0.5);
  // Text is at least 7 times as clear from its own side as from any other. Photos with straight things in them reach 2.5 times.
  const rival = Math.max(...all.map(([a, n]) => (Math.abs(a - best) > 3 ? n : 0)));
  if (top < rival * 4) return 0;
  look(best - 0.4, best + 0.4, 0.1);
  return Math.abs(best) < 0.5 || top < sharp(0) * 1.15 ? 0 : Math.round(best * 10) / 10;
}

/** The picture turned by quarters and then made straight. */
export async function upright(picture: Blob, quarters: number): Promise<{ image: Blob; width: number; height: number; tilt: number }> {
  const bitmap = await createImageBitmap(picture), across = quarters % 2 === 1, w = across ? bitmap.height : bitmap.width, h = across ? bitmap.width : bitmap.height;
  const paint = (width: number, height: number, scale: number, degrees: number, back: string) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(width), height: Math.round(height) }), c = canvas.getContext('2d', { willReadFrequently: true })!;
    c.fillStyle = back;
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.imageSmoothingQuality = 'high';
    c.translate(canvas.width / 2, canvas.height / 2);
    c.rotate((degrees + quarters * 90) * (Math.PI / 180));
    c.drawImage(bitmap, (-bitmap.width * scale) / 2, (-bitmap.height * scale) / 2, bitmap.width * scale, bitmap.height * scale);
    return { canvas, c };
  };
  try {
    const small = Math.min(1, 1100 / Math.max(w, h)), { canvas, c } = paint(w * small, h * small, small, 0, '#fff');
    const pixels = c.getImageData(0, 0, canvas.width, canvas.height), tilt = tiltOf(pixels);
    if (!tilt && !quarters) return { image: picture, width: w, height: h, tilt: 0 };
    // The new corners get the color of the paper, which is the most usual one.
    const tones = new Uint32Array(4096);
    for (let i = 0; i < pixels.data.length; i += 16) tones[((pixels.data[i] >> 4) << 8) | ((pixels.data[i + 1] >> 4) << 4) | (pixels.data[i + 2] >> 4)]++;
    const tone = tones.indexOf(Math.max(...tones)), part = (n: number) => ((tone >> n) & 15) * 16 + 8;
    const out = paint(...grown(w, h, tilt), 1, tilt, `rgb(${part(8)} ${part(4)} ${part(0)})`).canvas;
    const image = (await new Promise<Blob | null>((ok) => out.toBlob(ok, 'image/jpeg', 0.93)))!;
    return { image, width: out.width, height: out.height, tilt };
  } finally {
    bitmap.close();
  }
}
