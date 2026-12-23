import { zip } from 'fflate';
import type { Job } from './store.svelte.ts';
import type { OutFile } from './types.ts';

function save(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}

async function zipFiles(files: OutFile[]): Promise<Blob> {
  const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
  for (const f of files) {
    const dot = f.name.lastIndexOf('.');
    let name = f.name;
    for (let n = 2; name in entries; n++) name = `${f.name.slice(0, dot)} (${n})${f.name.slice(dot)}`;
    entries[name] = [new Uint8Array(await f.blob.arrayBuffer()), { level: 0 }];
  }
  return new Promise((ok, fail) => zip(entries, (e, data) => (e ? fail(e) : ok(new Blob([data as Uint8Array<ArrayBuffer>], { type: 'application/zip' })))));
}

export async function downloadJobs(jobs: Job[], zipName: string) {
  const files = jobs.flatMap((j) => j.files);
  if (files.length === 1) save(files[0].blob, files[0].name);
  else save(await zipFiles(files), `${zipName}.zip`);
  for (const j of jobs) j.downloaded = true;
}
