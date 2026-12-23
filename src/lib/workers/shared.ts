import type { Settings } from '../types.ts';
import type { Block } from '../doc/blocks.ts';

export type Payload =
  | { op: 'warm'; image: boolean; heic: boolean; data: boolean }
  | { op: 'image'; file: File; bitmap?: ImageBitmap; format: string; target: string; settings: Settings }
  | { op: 'imagesToPdf'; files: { file: File; bitmap?: ImageBitmap; format: string }[]; settings: Settings }
  | { op: 'data'; file: File; format: string; target: string; base: string; settings: Settings; language: string }
  | { op: 'docx' | 'pdf'; blocks: Block[]; title: string; settings: Settings };

export type Reply =
  | { type: 'progress'; stage: string; progress: number | null }
  | { type: 'done'; files: { name?: string; blob: Blob }[]; notes: string[] }
  | { type: 'error'; message: string; hint?: string; known: boolean };

export type Report = (stage: string, progress?: number | null) => void;
export interface WorkerResult { files: { name?: string; blob: Blob }[]; notes: string[] }
