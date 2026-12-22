type PreviewOptions = {
  parse: (content: string) => Promise<string>;
  renderDiagram: (id: string, code: string) => Promise<string>;
  resolveImage: (src: string, path: string) => string;
};

const yieldToBrowser = () => new Promise<void>(resolve => setTimeout(resolve, 0));

export class MarkdownPreview {
  private revision = 0;
  private diagramId = 0;
  private diagrams = new Map<string, string>();
  private ready: Promise<void> = Promise.resolve();
  private requested: { content: string; path: string | null } | null = null;

  constructor(private container: HTMLElement, private options: PreviewOptions) {}

  render(content: string, path: string | null): Promise<void> {
    if (this.requested?.content === content && this.requested.path === path) return this.ready;
    const revision = ++this.revision;
    this.requested = { content, path };
    this.ready = this.update(content, path, revision).catch(error => {
      if (revision === this.revision) this.requested = null;
      throw error;
    });
    return this.ready;
  }

  cancel(): void {
    ++this.revision;
    this.requested = null;
  }

  async whenReady(): Promise<void> {
    let pending: Promise<void>;
    do {
      pending = this.ready;
      await pending;
    } while (pending !== this.ready);
  }

  private async update(content: string, path: string | null, revision: number): Promise<void> {
    const html = await this.options.parse(content);
    if (revision !== this.revision) return;

    const template = document.createElement('template');
    template.innerHTML = html;
    if (path !== null) {
      for (const image of template.content.querySelectorAll('img')) {
        const src = image.getAttribute('src');
        if (src) image.src = this.options.resolveImage(src, path);
      }
    }

    const elements = Array.from(template.content.querySelectorAll<HTMLElement>('.mermaid'));
    const keys = elements.map((el, index) => `${index}\0${el.textContent ?? ''}`);
    const codes = elements.map(el => el.textContent ?? '');
    elements.forEach((el, index) => {
      const cached = this.diagrams.get(keys[index]);
      if (cached) el.innerHTML = cached;
    });

    const previous = Array.from(this.container.childNodes);
    const next = Array.from(template.content.childNodes);
    let start = 0;
    while (start < previous.length && start < next.length && previous[start].isEqualNode(next[start])) start++;
    let oldEnd = previous.length;
    let newEnd = next.length;
    while (oldEnd > start && newEnd > start && previous[oldEnd - 1].isEqualNode(next[newEnd - 1])) {
      oldEnd--;
      newEnd--;
    }
    const anchor = previous[oldEnd] ?? null;
    for (let i = start; i < oldEnd; i++) previous[i].remove();
    for (let i = start; i < newEnd;) {
      const batch = document.createDocumentFragment();
      const end = Math.min(i + 100, newEnd);
      for (; i < end; i++) {
        batch.appendChild(next[i]);
      }
      this.container.insertBefore(batch, anchor);
      await yieldToBrowser();
      if (revision !== this.revision) return;
    }

    const mountedElements = this.container.querySelectorAll<HTMLElement>('.mermaid');
    const nextDiagrams = new Map<string, string>();
    for (let i = 0; i < elements.length; i++) {
      if (revision !== this.revision) return;
      const el = mountedElements[i];
      const cached = this.diagrams.get(keys[i]);
      if (cached) {
        nextDiagrams.set(keys[i], cached);
        continue;
      }
      const id = `mermaid-preview-${++this.diagramId}`;
      try {
        const svg = await this.options.renderDiagram(id, codes[i]);
        if (revision !== this.revision) return;
        el.innerHTML = svg;
        nextDiagrams.set(keys[i], svg);
      } catch (error) {
        document.getElementById(id)?.remove();
        document.getElementById(`d${id}`)?.remove();
        if (revision !== this.revision) return;
        const message = document.createElement('div');
        message.className = 'mermaid-error-container';
        message.textContent = `⚠️ Mermaid Syntax Error\n${error instanceof Error ? error.message : String(error)}`;
        el.replaceChildren(message);
      }
      await yieldToBrowser();
    }
    if (revision !== this.revision) return;
    this.diagrams = nextDiagrams;
  }
}
