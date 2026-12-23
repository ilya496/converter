import { ConvertError } from '../types.ts';
import type { Payload, Reply, Report } from './shared.ts';

const post = (r: Reply) => self.postMessage(r);
const report: Report = (stage, progress = null) => post({ type: 'progress', stage, progress });

self.onmessage = async ({ data }: MessageEvent<Payload>) => {
  if (data.op === 'warm') {
    if (data.image) void import('./image.ts');
    if (data.heic) void import('heic-to/csp');
    if (data.data) void import('./data.ts');
    return;
  }
  try {
    const result = await run(data);
    post({ type: 'done', ...result });
  } catch (e) {
    const known = e instanceof ConvertError;
    if (!known) console.error(e);
    post({ type: 'error', message: e instanceof Error ? e.message : String(e), hint: known ? e.hint : undefined, known });
  }
};

async function run(p: Exclude<Payload, { op: 'warm' }>) {
  switch (p.op) {
    case 'image': return (await import('./image.ts')).convertImage(p, report);
    case 'imagesToPdf': return (await import('./image.ts')).imagesToPdf(p, report);
    case 'picture': return (await import('./picture.ts')).shapePicture(p, report);
    case 'assemble': return (await import('./pdftools.ts')).assemble(p, report);
    case 'layer': return (await import('./pdftools.ts')).layer(p, report);
    case 'compressPdf': return (await import('./pdfshrink.ts')).compressPdf(p, report);
    case 'stamp': return (await import('./pdftools.ts')).stamp(p, report);
    case 'data': return (await import('./data.ts')).convertData(p, report);
    case 'docx': return (await import('./docx.ts')).writeDocx(p.blocks, p.title);
    case 'pdf': return (await import('./pdfwriter.ts')).writePdf(p.blocks, p.title, String(p.settings.paper ?? 'A4'));
  }
}
