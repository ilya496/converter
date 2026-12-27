import type { Cut, Plan } from '../crop.ts';
import type { Settings } from '../types.ts';
import type { Block } from '../doc/blocks.ts';

/** A PDF, with the password that opens it if it needs one. */
export interface PdfFile { file: Blob; password?: string }
/** A page of one of the files, turned by a number of degrees. Page -1 is an empty one, as large as the page before it. */
export interface PageRef { file: number; page: number; turn: number }

/** What should happen to a picture. */
export interface Shape {
  target: string;
  quality: number;
  /** Largest file size in bytes. The quality is then found by trying, and the picture made smaller if that is not enough. */
  limit?: number;
  /** The longest side in pixels, for small copies. */
  longest?: number;
  /** The part that stays and its new size, see crop.ts. */
  cut?: Cut; plan?: Plan;
  /** Everything outside a circle is left out. */
  round?: boolean;
  /** For empty space: a color, 'blur' for the picture itself, or 'none'. */
  back?: string;
}
export interface PictureInfo { width: number; height: number; fromWidth: number; fromHeight: number; quality: number }

export type PdfLevel = 'sharp' | 'balanced' | 'small' | 'tiny';
/** A picture on a page. x and y are its lower left corner, in the page's own coordinates. */
export interface Stamp { page: number; x: number; y: number; width: number; height: number; angle: number; png: ArrayBuffer }

/** Invisible text for a page of the source, or for a picture that becomes a page. */
export interface TextLayer { page?: number; /** Turns the page for good, as it was turned for reading. */ turn?: number; /** The page was read after turning it by this much more, in degrees. The page itself stays as it is. */ tilt?: number; image?: Blob; width: number; height: number; text?: ArrayBuffer }

export type Payload =
  | { op: 'warm'; image: boolean; heic: boolean; data: boolean }
  | { op: 'image'; file: File; bitmap?: ImageBitmap; format: string; target: string; settings: Settings }
  | { op: 'imagesToPdf'; files: { file: File; bitmap?: ImageBitmap; format: string }[]; settings: Settings }
  | { op: 'data'; file: File; format: string; target: string; base: string; settings: Settings; language: string }
  | ({ op: 'picture'; file: File; format: string } & Shape)
  | { op: 'layer'; source?: PdfFile; pages: TextLayer[] }
  | { op: 'assemble'; files: PdfFile[]; outputs: { name: string; pages: PageRef[]; /** Writes 1, 2, 3 at the bottom. */ numbers?: boolean; /** Names in the reader's side bar, with the page each one opens. */ marks?: { title: string; at: number }[] }[] }
  | ({ op: 'compressPdf'; level: PdfLevel } & PdfFile)
  | ({ op: 'stamp'; stamps: Stamp[]; /** Form fields become part of the page, so that nothing covers what was written on them. */ flatten?: boolean } & PdfFile)
  | { op: 'docx' | 'pdf'; blocks: Block[]; title: string; settings: Settings };

export type Reply =
  | { type: 'progress'; stage: string; progress: number | null }
  | { type: 'done'; files: { name?: string; blob: Blob }[]; notes: string[]; info?: unknown }
  | { type: 'error'; message: string; hint?: string; known: boolean };

export type Report = (stage: string, progress?: number | null) => void;
export interface WorkerResult { files: { name?: string; blob: Blob }[]; notes: string[]; info?: unknown }
