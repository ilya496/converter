/**
 * iPhones save photos in Display P3, which has stronger colors than the sRGB that JPG and PNG files are read as.
 * The HEIC decoder hands over the bare numbers, so without this step every photo comes out paler than it was.
 */

/** Looks into the file's color information, which is either a short code or a full color profile. */
export function isDisplayP3(file: Uint8Array): boolean {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const is = (at: number, name: string) => [...name].every((c, i) => file[at + i] === c.charCodeAt(0));
  for (let i = 4; i < Math.min(file.length - 200, 262_144); i++) {
    if (file[i] !== 0x63 || !is(i, 'colr')) continue;
    if (is(i + 4, 'nclx') && view.getUint16(i + 8) === 12) return true;
    if (!is(i + 4, 'prof')) continue;
    const profile = i + 8;
    const tags = view.getUint32(profile + 128);
    for (let t = 0; t < Math.min(tags, 50); t++) {
      const tag = profile + 132 + t * 12;
      if (tag + 12 > file.length || !is(tag, 'rXYZ')) continue;
      const value = profile + view.getUint32(tag + 4) + 8;
      // How far red reaches: 0.436 in sRGB, 0.515 in Display P3, 0.610 in Adobe RGB.
      if (value + 4 <= file.length && Math.abs(view.getInt32(value) / 65536 - 0.515) < 0.01) return true;
    }
  }
  return false;
}

const LEVELS = 4096;
let toLight: Float32Array, toByte: Uint8ClampedArray;

/** Changes Display P3 numbers into the sRGB numbers that look the same. Colors sRGB cannot show become the nearest it can. */
export function p3ToSrgb(data: Uint8ClampedArray) {
  toLight ??= Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
  toByte ??= Uint8ClampedArray.from({ length: LEVELS + 1 }, (_, i) => 255 * (i / LEVELS <= 0.0031308 ? (i / LEVELS) * 12.92 : 1.055 * (i / LEVELS) ** (1 / 2.4) - 0.055));
  const byte = (x: number) => toByte[x <= 0 ? 0 : x >= 1 ? LEVELS : (x * LEVELS + 0.5) | 0];
  for (let i = 0; i < data.length; i += 4) {
    const r = toLight[data[i]], g = toLight[data[i + 1]], b = toLight[data[i + 2]];
    data[i] = byte(1.22494 * r - 0.22494 * g);
    data[i + 1] = byte(-0.042057 * r + 1.042057 * g);
    data[i + 2] = byte(-0.019638 * r - 0.078636 * g + 1.098274 * b);
  }
}
