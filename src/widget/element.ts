/**
 * The script that other websites load. It turns <pleat-converter> into a frame with the converter in it.
 *
 *   <script async src="https://…/widget.js"></script>
 *   <input type="file" id="photos" name="photos" multiple>
 *   <pleat-converter for="photos" from="image" to="jpg" compress></pleat-converter>
 *
 * With `for`, the results go into that file input, and the form sends them like any other files. Without it, visitors download them.
 * All other options are in config.ts, inside the frame, so that new ones need no change here.
 *
 * Events:  "converting" (detail.count), "converted" (detail.files, detail.failed)
 * Methods: add(files), convert(), clear(). With these and the events, a website can also hide the element and draw everything itself.
 * If the widget cannot be loaded, the website's own input stays in place.
 */
import type { Hello, Options, Setup, ToFrame, ToPage } from './messages.ts';

const HOME = new URL((document.currentScript as HTMLScriptElement).src).origin;
/** After this long, the website's own input is the better choice. */
const PATIENCE = 15_000;
/** Attributes that mean something to the website, not to the widget. */
const NOT_OURS = /^(id|class|style|slot|hidden|title|lang|dir|role|part|tabindex|data-.*|aria-.*|on.*)$/;

class PleatConverter extends HTMLElement {
  /** The finished files. */
  files: File[] = [];
  #frame: HTMLIFrameElement | null = null;
  #port: MessagePort | null = null;
  /** Said before the frame was ready to listen. */
  #early: ToFrame[] = [];
  #input: HTMLInputElement | null = null;
  #ownStyle = '';
  #gone = new AbortController();

  connectedCallback() {
    this.#gone = new AbortController();
    const { signal } = this.#gone;
    this.style.display ||= 'block';
    const frame = (this.#frame = document.createElement('iframe'));
    frame.src = `${HOME}/widget/frame`;
    frame.title = 'File converter';
    // The frame can run its scripts and save files, but not touch the website around it.
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-downloads allow-popups allow-popups-to-escape-sandbox');
    // On websites that are isolated themselves, old video formats then convert on several processor cores.
    if (crossOriginIsolated) frame.allow = 'cross-origin-isolated';
    frame.style.cssText = `display:block;width:100%;height:${this.getAttribute('layout') === 'bar' ? 4 : 11.5}rem;border:0;background:none`;
    this.append(frame);

    addEventListener('message', (e) => {
      if (e.source === frame.contentWindow && e.origin === HOME && e.data?.pleat === 'ready') this.#connect();
    }, { signal });
    const again = () => this.#send({ type: 'setup', setup: this.#setup() });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', again, { signal });
    const watch = new MutationObserver(again);
    watch.observe(this, { attributes: true });
    // The input may come after this element, and not be there yet.
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => this.#adopt(), { signal });
    else this.#adopt();
    const late = setTimeout(() => { if (!this.#port) { this.#release(); frame.remove(); } }, PATIENCE);
    signal.addEventListener('abort', () => { clearTimeout(late); watch.disconnect(); });
  }

  disconnectedCallback() {
    this.#gone.abort();
    this.#port?.close();
    this.#port = null;
    this.#release();
    this.#frame?.remove();
  }

  /** Takes the place of the website's own input. */
  #adopt() {
    const id = this.getAttribute('for'), input = id ? (this.getRootNode() as Document | ShadowRoot).getElementById(id) : null;
    if (this.#input) return;
    if (!(input instanceof HTMLInputElement && input.type === 'file')) {
      if (id) console.warn(`<pleat-converter for="${id}">: there is no file input with this id.`);
      return;
    }
    const { signal } = this.#gone;
    this.#input = input;
    this.#ownStyle = input.style.cssText;
    // Not hidden completely, because browsers show their hint about a missing file next to it.
    input.style.cssText += ';position:absolute;width:1px;height:1px;opacity:0;pointer-events:none';
    input.tabIndex = -1;
    // Its label would open a second picker, whose files nobody converts.
    input.addEventListener('click', (e) => { e.preventDefault(); this.#frame?.focus(); }, { signal });
    input.form?.addEventListener('reset', () => this.clear(), { signal });
  }
  #release() {
    if (!this.#input) return;
    this.#input.style.cssText = this.#ownStyle;
    this.#input.removeAttribute('tabindex');
    this.#input.setCustomValidity('');
    this.#input = null;
  }

  #connect() {
    this.#adopt();
    const { port1, port2 } = new MessageChannel();
    this.#port?.close();
    this.#port = port1;
    port1.onmessage = ({ data }: MessageEvent<ToPage>) => this.#hear(data);
    this.#frame!.contentWindow!.postMessage({ pleat: 'hello', setup: this.#setup() } satisfies Hello, HOME, [port2]);
    for (const m of this.#early.splice(0)) port1.postMessage(m);
  }

  #hear(m: ToPage) {
    if (m.type === 'height') this.#frame!.style.height = `${m.height}px`;
    else if (m.type === 'waiting') {
      this.#input?.setCustomValidity(m.why);
      this.dispatchEvent(new CustomEvent('converting', { bubbles: true, detail: { count: m.count } }));
    } else {
      this.files = m.files;
      if (this.#input) {
        const list = new DataTransfer();
        for (const f of m.files) list.items.add(f);
        this.#input.files = list.files;
        this.#input.setCustomValidity('');
        for (const type of ['input', 'change']) this.#input.dispatchEvent(new Event(type, { bubbles: true }));
      }
      this.dispatchEvent(new CustomEvent('converted', { bubbles: true, detail: { files: m.files, failed: m.failed } }));
    }
  }

  #setup(): Setup {
    const options: Options = {};
    for (const { name, value } of this.attributes) if (!NOT_OURS.test(name)) options[name] = value;
    // Follows the website, not the visitor's device: a dark widget on a page that is always light would stand out.
    let scheme = getComputedStyle(this).colorScheme;
    if (!scheme || scheme === 'normal') scheme = document.querySelector<HTMLMetaElement>('meta[name=color-scheme]')?.content ?? '';
    const auto = /dark/.test(scheme) && (!/light/.test(scheme) || matchMedia('(prefers-color-scheme: dark)').matches);
    const dark = options.theme === 'dark' || (options.theme !== 'light' && auto);
    // Otherwise browsers paint a white or black sheet behind the frame.
    if (this.#frame) this.#frame.style.colorScheme = dark ? 'dark' : 'light';
    return { options, dark, form: !!this.#input, many: this.#input?.multiple ?? true };
  }
  #send(m: ToFrame) {
    if (this.#port) this.#port.postMessage(m);
    // The first setup goes out with the greeting.
    else if (m.type !== 'setup') this.#early.push(m);
  }

  /** Adds files, as if the visitor had chosen them. */
  add(files: Iterable<File>) { this.#send({ type: 'add', files: [...files] }); }
  /** Starts converting, where visitors would have to press the button. */
  convert() { this.#send({ type: 'convert' }); }
  /** Removes all files. */
  clear() { this.#send({ type: 'clear' }); }
}

if (!customElements.get('pleat-converter')) customElements.define('pleat-converter', PleatConverter);
