/** How large an upscaled picture gets. The page shows it before the worker makes it, so both ask here. */

/** 2 or 4 times as wide and high, or anything larger: the longest side in pixels. */
export type Size = number;
export const TIMES = [2, 4] as const;
/** WebP files cannot have longer sides. */
const LONGEST = 16383;

/** The most pixels a result can have. Phones and devices with little memory get smaller ones, or the browser would close the page. */
export function mostPixels(): number {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return (memory ? memory <= 4 : /iPhone|iPad|Android/.test(navigator.userAgent)) ? 24e6 : 64e6;
}
export const fits = (w: number, h: number, times: number, most = mostPixels()) => w * h * times * times <= most && Math.max(w, h) * times <= LONGEST;

export interface Plan { width: number; height: number; /** How far the network has to go, or 0 when the picture is too large for it. */ scale: 4 | 2 | 0; note: string }

export function planFor(w: number, h: number, size: Size, most = mostPixels()): Plan {
  const scale = fits(w, h, 4, most) ? 4 : fits(w, h, 2, most) ? 2 : 0;
  if (!scale) return { width: w, height: h, scale, note: '' };
  const own = size > 4, wanted = own ? size / Math.max(w, h) : size;
  const times = Math.max(1, Math.min(scale, wanted));
  const width = Math.max(1, Math.round(w * times)), height = Math.max(1, Math.round(h * times));
  const note =
    wanted < 1 ? 'This picture is that large already. It keeps its size, and only noise is taken out'
    : wanted <= scale ? ''
    : scale === 4 ? `4 times as wide and high is the most, so you get ${width} × ${height} pixels`
    : `This picture is large already, so you get ${width} × ${height} pixels. More does not fit into the browser`;
  return { width, height, scale, note };
}

/** How far the network goes for that. Small pictures always get the full 4 times, so that every size can be made from it. */
export function reach(w: number, h: number, size: Size, most = mostPixels()): 4 | 2 | 0 {
  const { scale, width } = planFor(w, h, size, most);
  return scale === 4 && width <= w * 2 && w * h * 16 > 24e6 ? 2 : scale;
}
