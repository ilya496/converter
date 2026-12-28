/** A website that uses the widget. It has another address than the widget, as in real life. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { fixture, OUT } from '../helpers.ts';

export const WIDGET = `http://localhost:${process.env.WIDGET_PORT}`;
/** Opens a website with this content. */
export const visit = (page: Page, html: string, isolated = false) => page.goto(`http://127.0.0.1:${process.env.WEBSITE_PORT}/?html=${encodeURIComponent(html)}${isolated ? '&isolated' : ''}`);
export async function host(page: Page, body: string, isolated = false) {
  await visit(page, `<script async src="${WIDGET}/widget.js"></script><body>${body}`, isolated);
  await expect(page.frameLocator('iframe').first().getByTestId('file-input')).toBeAttached();
}
export const widget = (page: Page) => page.frameLocator('iframe').first();
export const put = (page: Page, ...names: string[]) => widget(page).getByTestId('file-input').setInputFiles(names.map(fixture));

export interface Got { name: string; type: string; size: number; data: string }
/** What the website has received once nothing is waiting any more. */
export async function received(page: Page): Promise<Got[]> {
  await expect(widget(page).getByTestId('status')).toHaveText(/ready, |added to the form, |did not work/, { timeout: 45_000 });
  return page.evaluate(async () => {
    const files = (document.querySelector('pleat-converter') as HTMLElement & { files: File[] }).files;
    return Promise.all(files.map(async (f) => ({ name: f.name, type: f.type, size: f.size, data: await new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.readAsDataURL(f); }) })));
  });
}
export function store(got: Got, folder: string): string {
  const dir = join(OUT, 'widget', folder), path = join(dir, got.name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path, Buffer.from(got.data, 'base64'));
  return path;
}
