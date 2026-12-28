/** What the widget in its frame and the website around it tell each other. */

/** The attributes of the element. config.ts reads them. */
export type Options = Record<string, string>;
export interface Setup { options: Options; /** The website is dark right now. */ dark: boolean; /** The results go into a form. */ form: boolean; /** Several files at once. */ many: boolean }

/** The first message, together with the port that all others go through. */
export interface Hello { pleat: 'hello'; setup: Setup }

export type ToFrame = { type: 'setup'; setup: Setup } | { type: 'add'; files: File[] } | { type: 'convert' } | { type: 'clear' };

export type ToPage =
  | { type: 'height'; height: number }
  /** Something is not finished. `why` is for visitors who send the form too early. */
  | { type: 'waiting'; count: number; why: string }
  /** All results that are there now. Only sent when nothing is waiting. */
  | { type: 'files'; files: File[]; failed: number };
