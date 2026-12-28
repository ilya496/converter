/** Colors, corners and font from the website, applied to the frame. */
import type { Config } from './config.ts';

export function dress(c: Config, dark: boolean) {
  const root = document.documentElement, set = (name: string, value: string) => value ? root.style.setProperty(name, value) : root.style.removeProperty(name);
  const color = (text: string) => (text && CSS.supports('color', text) ? text : '');
  const accent = color(c.accent), back = color(c.background), ink = color(c.color);
  root.className = dark ? 'dark' : 'light';
  // The text on the button is black or white, whichever is easier to read on this color.
  const light = accent && brightness(accent) > 0.18;
  set('--go', accent);
  set('--go-hover', accent && `color-mix(in oklab, ${accent}, white ${light ? 30 : 12}%)`);
  set('--on-go', accent && (light ? '#17201d' : '#fff'));
  set('--go-edge', accent && `color-mix(in oklab, ${accent}, ${dark ? 'white 30%' : 'black 25%'})`);
  // Lines and quiet text are mixtures of the two, so they fit any pair of colors.
  const [paper, text] = [back || 'var(--card)', ink || 'var(--ink)'], mix = (n: number) => (back || ink ? `color-mix(in oklab, ${text} ${n}%, ${paper})` : '');
  set('--card', back);
  set('--ink', ink);
  set('--on-ink', ink && back ? back : '');
  if (ink || back) for (const [name, n] of [['--well', 6], ['--line', 18], ['--edge', 50], ['--muted', 72]] as const) set(name, mix(n));
  else for (const name of ['--well', '--line', '--edge', '--muted']) set(name, '');
  set('--r', /^\d+(\.\d+)?$/.test(c.radius) ? `${c.radius}px` : c.radius);
  root.style.fontFamily = c.font ? `${c.font}, system-ui, sans-serif` : '';
}

function brightness(color: string): number {
  const c = new OffscreenCanvas(1, 1).getContext('2d')!;
  c.fillStyle = color;
  c.fillRect(0, 0, 1, 1);
  const [r, g, b] = [...c.getImageData(0, 0, 1, 1).data].map((n) => ((n /= 255) <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
