/** Downloads a file and reports the bytes that have arrived. */
export async function download(url: string, report: (bytes: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let got = 0;
  const reader = res.body.getReader();
  for (let r; !(r = await reader.read()).done; ) { parts.push(r.value); got += r.value.length; report(got); }
  const all = new Uint8Array(got);
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return all;
}

/** The same for a file made by scripts/packed.ts. */
export async function unpack(url: string, report: (bytes: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  const data = await download(url, report);
  // A server may have unpacked it already.
  if (data[0] !== 0x1f || data[1] !== 0x8b) return data;
  return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
