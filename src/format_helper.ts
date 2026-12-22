export type EditorFormat = 'txt' | 'md' | 'json' | 'jsonc' | 'html';

const LOCAL_EXTENSIONS = new Set(['txt', 'md', 'json', 'jsonc', 'html', 'htm']);

export function detectFormat(filePath: string): EditorFormat {
  const ext = filePath.split('.').pop()?.toLowerCase();
  if (ext === 'md') return 'md';
  if (ext === 'json') return 'json';
  if (ext === 'jsonc') return 'jsonc';
  if (ext === 'html' || ext === 'htm') return 'html';
  return 'txt';
}

export function isLocalFileLink(href: string): boolean {
  if (/^(?:https?:\/\/|mailto:|tel:)/.test(href)) return false;
  const ext = href.split(/[?#]/, 1)[0].split('.').pop()?.toLowerCase();
  return ext !== undefined && LOCAL_EXTENSIONS.has(ext);
}
