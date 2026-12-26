export type Settings = Record<string, string | number | boolean>;

export interface OutFile { name: string; blob: Blob }
export interface Output { files: OutFile[]; notes: string[] }

export interface Ctx {
  /** progress is 0..1, or null while the amount of work is unknown. */
  report(stage: string, progress?: number | null): void;
  signal: AbortSignal;
  /** What people should know about the result. */
  notes?: string[];
}

export interface Source { file: File; format: string; base: string }

/** An error written for the person using the site: what happened, and what to do about it. */
export class ConvertError extends Error {
  hint?: string;
  constructor(message: string, hint?: string) {
    super(message);
    this.name = 'ConvertError';
    this.hint = hint;
  }
}

export const aborted = () => new DOMException('Cancelled', 'AbortError');
export const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';
