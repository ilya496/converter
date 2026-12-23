type Workspace = typeof import('../workspace.ts');

/**
 * The first page only needs the drop area and the links, so everything that handles files loads separately:
 * in the background once the page is ready, or right away when files arrive first.
 */
class Session {
  workspace = $state.raw<Workspace | null>(null);
  opening = $state(0);
  failed = $state(false);
  #loading: Promise<Workspace> | null = null;

  load(): Promise<Workspace> {
    this.#loading ??= import('../workspace.ts').catch((e) => {
      this.#loading = null;
      throw e;
    });
    return this.#loading;
  }

  async #use(count: number, fn: (w: Workspace) => unknown) {
    this.opening += count;
    this.failed = false;
    try {
      this.workspace = await this.load();
    } catch {
      this.failed = true;
      return;
    } finally {
      this.opening -= count;
    }
    await fn(this.workspace);
  }

  async add(files: File[]) {
    if (files.length) await this.#use(files.length, (w) => w.store.add(files));
  }
  async addText(text: string) {
    if (text.trim()) await this.#use(1, (w) => w.store.addText(text));
  }

  get working() {
    const s = this.workspace?.store;
    return !!s && (s.items.length > 0 || s.rejected.length > 0);
  }
}
export const session = new Session();
