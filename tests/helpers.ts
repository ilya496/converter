import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { FORMATS } from '../src/lib/formats.ts';

export const FIXTURES = join(import.meta.dirname, 'fixtures');
export { OUT };
const OUT = process.env.OUT ?? join(import.meta.dirname, '../test-results/out');
mkdirSync(OUT, { recursive: true });

export const fixture = (name: string) => (name.startsWith('/') ? name : join(FIXTURES, name));

export async function add(page: Page, ...names: string[]) {
  await page.getByTestId('file-input').setInputFiles(names.map(fixture));
}
export async function pick(page: Page, target: string) {
  await page.locator(`input[type=radio][value="${target}"]`).first().check({ force: true });
}

/** Presses the yellow button, waits for a result and saves it. */
export async function convertAndSave(page: Page, target: string, as: string): Promise<string> {
  await pick(page, target);
  await page.locator('[data-testid^="convert-"]').first().click();
  const download = page.locator('[data-testid^="download-"]').first();
  const failure = page.locator('.job.error').first();
  await expect(download.or(failure).first()).toBeVisible({ timeout: 50_000 });
  if (await failure.isVisible()) throw new Error(`${as}: ${await failure.innerText()}`);
  const [d] = await Promise.all([page.waitForEvent('download'), download.click()]);
  const path = join(OUT, `${as}${d.suggestedFilename().endsWith('.zip') ? '.zip' : `.${target}`}`);
  await d.saveAs(path);
  return path;
}

const run = (cmd: string, ...args: string[]) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
export const probe = (path: string) =>
  JSON.parse(run('ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', path)) as {
    format: { format_name: string; duration?: string }; streams: { codec_type: string; codec_name: string; width?: number; height?: number }[];
  };
export const unzip = (path: string, entry: string) => run('unzip', '-p', path, entry);
export const text = (path: string) => readFileSync(path, 'utf8');
export const pdfText = (path: string) => run('pdftotext', '-layout', path, '-');
export const identify = (path: string) => run('magick', 'identify', '-format', '%m %w %h\n', path).trim().split('\n').map((l) => l.split(' '));

const CONTAINER: Record<string, string> = { mp4: 'mp4', mov: 'mov', mkv: 'matroska', webm: 'webm', avi: 'avi', mp3: 'mp3', wav: 'wav', m4a: 'mp4', ogg: 'ogg', opus: 'ogg', flac: 'flac' };
const MAGICK: Record<string, string> = { jpg: 'JPEG', png: 'PNG', webp: 'WEBP', avif: 'AVIF', gif: 'GIF', bmp: 'BMP3', tiff: 'TIFF' };

/** Opens the result with tools that have nothing to do with this project. */
export function verify(path: string, target: string) {
  const kind = FORMATS[target].kind;
  if (path.endsWith('.zip')) return void run('unzip', '-tq', path);
  if (kind === 'video' || kind === 'audio') {
    const p = probe(path);
    expect(p.format.format_name).toContain(CONTAINER[target]);
    expect(Number(p.format.duration)).toBeGreaterThan(0.8);
    expect(Number(p.format.duration)).toBeLessThan(2.6);
    expect(p.streams.some((s) => s.codec_type === kind)).toBe(true);
    // Decoding every frame catches files that only look right from the outside.
    run('ffmpeg', '-v', 'error', '-xerror', '-i', path, '-f', 'null', '-');
  } else if (target === 'ico') {
    expect([...readFileSync(path).subarray(0, 4)]).toEqual([0, 0, 1, 0]);
    expect(identify(path).map((i) => Number(i[1]))).toEqual([16, 32, 48, 256]);
  } else if (kind === 'image') expect(identify(path)[0][0]).toBe(MAGICK[target]);
  else if (target === 'pdf') run('pdftotext', path, '-');
  else if (['docx', 'xlsx', 'epub'].includes(target)) run('unzip', '-tq', path);
  else expect(text(path).trim().length).toBeGreaterThan(3);
}
