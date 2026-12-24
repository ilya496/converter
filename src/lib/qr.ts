import { encode } from 'uqr';

/** The empty edge that scanners need, in squares. */
const EDGE = 4;

export interface Qr { size: number; path: string; rows: boolean[][] }
export function qrOf(text: string): Qr {
  const { data } = encode(text, { ecc: 'M', border: 0 });
  // Squares next to each other become one bar, so no hairlines show between them.
  const path = data.flatMap((row, y) => {
    const bars: string[] = [];
    for (let x = 0; x < row.length; x++) {
      if (!row[x]) continue;
      let end = x;
      while (row[end + 1]) end++;
      bars.push(`M${x + EDGE} ${y + EDGE}h${end - x + 1}v1h-${end - x + 1}z`);
      x = end;
    }
    return bars;
  }).join('');
  return { size: data.length + EDGE * 2, path, rows: data };
}

export const qrSvg = (q: Qr) => new Blob([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${q.size} ${q.size}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${q.size}v${q.size}H0z"/><path d="${q.path}"/></svg>`], { type: 'image/svg+xml' });

export async function qrPng(q: Qr): Promise<Blob> {
  // Every square is a whole number of pixels, so the edges stay sharp.
  const unit = Math.ceil(1024 / q.size), canvas = document.createElement('canvas'), c = canvas.getContext('2d')!;
  canvas.width = canvas.height = unit * q.size;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = '#000';
  q.rows.forEach((row, y) => row.forEach((on, x) => { if (on) c.fillRect((x + EDGE) * unit, (y + EDGE) * unit, unit, unit); }));
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('No picture'))), 'image/png'));
}
