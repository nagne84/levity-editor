import { describe, expect, it, vi } from 'vitest';
import { MarkdownPreview } from './markdown_preview';
import { parseMarkdownToHtml } from './markdown_parser';

function setup(parse = async (content: string) => parseMarkdownToHtml(content)) {
  const container = document.createElement('div');
  const renderDiagram = vi.fn(async (id: string, code: string) => `<svg id="${id}"><text>${code}</text></svg>`);
  const preview = new MarkdownPreview(container, {
    parse,
    renderDiagram,
    resolveImage: (src, path) => `asset://${path}/${src}`,
  });
  return { container, preview, renderDiagram };
}

describe('Markdown preview rendering', () => {
  it('reuses diagrams when only surrounding text changes', async () => {
    const { preview, container, renderDiagram } = setup();
    const diagram = '```mermaid\nflowchart LR\n A-->B\n```';
    await preview.render(`Before\n\n${diagram}`, null);
    const svg = container.querySelector('svg');
    await preview.render(`After\n\n${diagram}`, null);

    expect(container.textContent).toContain('After');
    expect(container.querySelector('svg')).toBe(svg);
    expect(renderDiagram).toHaveBeenCalledTimes(1);
  });

  it('does not let an older parse replace a newer preview', async () => {
    let finishOld: (html: string) => void = () => {};
    const oldParse = new Promise<string>(resolve => { finishOld = resolve; });
    const { preview, container } = setup(content => content === 'old' ? oldParse : Promise.resolve('<p>new</p>'));
    const old = preview.render('old', null);
    await preview.render('new', null);
    finishOld('<p>old</p>');
    await old;

    expect(container.textContent).toBe('new');
  });

  it('stops obsolete diagram work when the active document changes', async () => {
    let finish: (svg: string) => void = () => {};
    const firstDiagram = new Promise<string>(resolve => { finish = resolve; });
    const container = document.createElement('div');
    const renderDiagram = vi.fn(() => firstDiagram);
    const preview = new MarkdownPreview(container, {
      parse: async () => parseMarkdownToHtml('```mermaid\nfirst\n```\n\n```mermaid\nsecond\n```'),
      renderDiagram,
      resolveImage: src => src,
    });
    const old = preview.render('old', null);
    await vi.waitFor(() => expect(renderDiagram).toHaveBeenCalledTimes(1));
    preview.cancel();
    finish('<svg/>');
    await old;

    expect(renderDiagram).toHaveBeenCalledTimes(1);
    expect(container.querySelector('svg')).toBeNull();
  });

  it('shares an in-progress render for identical requests', async () => {
    const parse = vi.fn(async (content: string) => parseMarkdownToHtml(content));
    const { preview } = setup(parse);
    await Promise.all([preview.render('# Same', null), preview.render('# Same', null)]);

    expect(parse).toHaveBeenCalledTimes(1);
  });

  it('resolves images again when identical content is opened in another directory', async () => {
    const { preview, container } = setup();
    await preview.render('![image](a.png)', '/one/file.md');
    await preview.render('![image](a.png)', '/two/file.md');

    expect(container.querySelector('img')?.getAttribute('src')).toBe('asset:///two/file.md/a.png');
  });

  it('waits for the latest render before reporting readiness for export', async () => {
    let finish: (html: string) => void = () => {};
    const pending = new Promise<string>(resolve => { finish = resolve; });
    const { preview, container } = setup(content => content === 'slow' ? pending : Promise.resolve('<p>latest</p>'));
    const old = preview.render('slow', null);
    const ready = preview.whenReady();
    const latest = preview.render('latest', null);
    finish('<p>old</p>');
    await Promise.all([ready, old, latest]);

    expect(container.textContent).toBe('latest');
  });
});
