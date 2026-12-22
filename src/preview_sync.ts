export class PreviewSync {
  private timerId: ReturnType<typeof setTimeout> | null = null;
  private lastRenderedContent: string | null = null;

  constructor(private onRender: (content: string) => void) {}

  updateContent(content: string, hasMermaid: boolean): void {
    this.clearTimer();
    const delay = hasMermaid ? 800 : 250;
    this.timerId = setTimeout(() => {
      this.executeRender(content);
      this.timerId = null;
    }, delay);
  }

  triggerImmediately(content: string): void {
    this.clearTimer();
    this.onRender(content);
    this.lastRenderedContent = content;
  }

  cancel(): void {
    this.clearTimer();
    this.lastRenderedContent = null;
  }

  private clearTimer(): void {
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  private executeRender(content: string): void {
    if (this.lastRenderedContent === content) return;
    this.onRender(content);
    this.lastRenderedContent = content;
  }
}
