declare module 'mammoth/mammoth.browser.min.js' {
  const mammoth: {
    convertToHtml(input: { arrayBuffer: ArrayBuffer }, options?: { styleMap?: string[] }): Promise<{ value: string; messages: { type: string; message: string }[] }>;
  };
  export default mammoth;
}
declare module 'turndown-plugin-gfm' {
  import type TurndownService from 'turndown';
  export const gfm: TurndownService.Plugin;
}
declare module 'gifenc' {
  export function GIFEncoder(): { writeFrame(index: Uint8Array, w: number, h: number, opts: object): void; finish(): void; bytes(): Uint8Array<ArrayBuffer> };
  export function quantize(data: Uint8Array | Uint8ClampedArray, colors: number, opts?: object): number[][];
  export function applyPalette(data: Uint8Array | Uint8ClampedArray, palette: number[][], format?: string): Uint8Array;
}
declare module 'pdfmake/build/pdfmake.min.js';
declare module 'pdfmake/build/vfs_fonts.js';
