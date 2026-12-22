import type { MarkdownRequest, MarkdownResponse } from './markdown_worker';

let worker: Worker | undefined;
let nextId = 0;
const pending = new Map<number, { resolve: (html: string) => void; reject: (error: Error) => void }>();

export function parseMarkdownInWorker(content: string): Promise<string> {
  if (!worker) {
    worker = new Worker(new URL('./markdown_worker.ts', import.meta.url), { type: 'module' });
    worker.addEventListener('message', (event: MessageEvent<MarkdownResponse>) => {
      const response = event.data;
      const request = pending.get(response.id);
      if (!request) return;
      pending.delete(response.id);
      if (response.kind === 'success') request.resolve(response.html);
      else request.reject(new Error(response.message));
    });
    worker.addEventListener('error', (event) => {
      for (const request of pending.values()) request.reject(new Error(event.message));
      pending.clear();
      worker?.terminate();
      worker = undefined;
    });
  }

  const id = nextId++;
  const result = new Promise<string>((resolve, reject) => pending.set(id, { resolve, reject }));
  worker.postMessage({ id, content } satisfies MarkdownRequest);
  return result;
}
