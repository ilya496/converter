import { zip, type ZipOptions } from 'fflate';
import { formatFromExt } from './formats.ts';
import type { Job } from './store.svelte.ts';
import { trackResult } from './track.ts';
import type { OutFile } from './types.ts';

/** The ending can come from the visitor's own file name, so only known formats are counted by name. */
export function save({ blob, name }: OutFile, as = formatFromExt(name) ?? 'other') {
  trackResult(as);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  // Never added to the page, where scripts that watch clicks on links could read the file's name.
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}

/** Marked as made on Unix. Some programs on Linux read names with special letters wrongly otherwise. */
const UNIX: ZipOptions = { level: 0, os: 3, attrs: 0o644 << 16 };
async function zipFiles(files: OutFile[]): Promise<Blob> {
  const entries: Record<string, [Uint8Array, ZipOptions]> = {};
  for (const f of files) {
    const dot = f.name.lastIndexOf('.');
    let name = f.name;
    for (let n = 2; name in entries; n++) name = `${f.name.slice(0, dot)} (${n})${f.name.slice(dot)}`;
    entries[name] = [new Uint8Array(await f.blob.arrayBuffer()), UNIX];
  }
  return new Promise((ok, fail) => zip(entries, (e, data) => (e ? fail(e) : ok(new Blob([data as Uint8Array<ArrayBuffer>], { type: 'application/zip' })))));
}

export async function saveAll(files: OutFile[], zipName: string) {
  if (files.length === 1) save(files[0]);
  else if (files.length) save({ blob: await zipFiles(files), name: `${zipName}.zip` }, 'zip');
}

export async function downloadJobs(jobs: Job[], zipName: string) {
  await saveAll(jobs.flatMap((j) => j.files), zipName);
  for (const j of jobs) j.downloaded = true;
}
