import { parseMarkdownToHtml } from './markdown_parser';

export type MarkdownRequest = { id: number; content: string };
export type MarkdownResponse =
  | { id: number; kind: 'success'; html: string }
  | { id: number; kind: 'error'; message: string };

self.addEventListener('message', (event: MessageEvent<MarkdownRequest>) => {
  const { id, content } = event.data;
  try {
    self.postMessage({ id, kind: 'success', html: parseMarkdownToHtml(content) } satisfies MarkdownResponse);
  } catch (error) {
    self.postMessage({ id, kind: 'error', message: error instanceof Error ? error.message : String(error) } satisfies MarkdownResponse);
  }
});
