import { describe, expect, it, vi } from 'vitest';
import hljs from 'highlight.js/lib/common';
import { parseMarkdownToHtml } from './markdown_parser';

describe('Markdown code blocks', () => {
  it('preserves code verbatim without interpreting inline markup or HTML', () => {
    const html = parseMarkdownToHtml('```html\n<div title="x">`code` **literal**</div>\n```');
    const container = document.createElement('div');
    container.innerHTML = html;

    expect(container.querySelector('pre code')?.textContent)
      .toBe('<div title="x">`code` **literal**</div>\n');
    expect(container.querySelector('pre div')).toBeNull();
  });

  it('recognizes Mermaid fences in files with Windows line endings', () => {
    const container = document.createElement('div');
    container.innerHTML = parseMarkdownToHtml('~~~mermaid\r\nflowchart LR\r\n A-->B\r\n~~~');

    expect(container.querySelector('.mermaid')?.textContent).toContain('A-->B');
  });

  it('restores every code block in a large mixed document', () => {
    const markdown = Array.from({ length: 2000 }, (_, i) =>
      `## Section ${i}\n\n\`\`\`text\nblock-${i} <tag>\n\`\`\`\n\n`).join('');
    const container = document.createElement('div');
    container.innerHTML = parseMarkdownToHtml(markdown);
    const blocks = container.querySelectorAll('pre code');

    expect(blocks).toHaveLength(2000);
    expect(blocks[0].textContent).toBe('block-0 <tag>\n');
    expect(blocks[1999].textContent).toBe('block-1999 <tag>\n');
    expect(container.innerHTML).not.toContain('PLACEHOLDER_');
  });

  it('renders indented fenced code blocks and strips the fence indentation', () => {
    const markdown = [
      '* **프론트엔드 유닛 테스트 (Vitest)**',
      '```bash',
      '  npm run test',
      '```',
      '* **Rust 백엔드 유닛 테스트 (Cargo Test)**',
      '  ```bash',
      '  cd src-tauri',
      '  cargo test',
      '    --nocapture',
      '  ```',
    ].join('\n');
    const container = document.createElement('div');
    container.innerHTML = parseMarkdownToHtml(markdown);
    const blocks = container.querySelectorAll('pre code');

    expect(blocks).toHaveLength(2);
    expect(blocks[0].textContent).toBe('  npm run test\n');
    expect(blocks[1].textContent).toBe('cd src-tauri\ncargo test\n  --nocapture\n');
  });

  it('renders indented Mermaid fences with dedented content', () => {
    const container = document.createElement('div');
    container.innerHTML = parseMarkdownToHtml('  ```mermaid\n  flowchart LR\n    A-->B\n  ```');

    expect(container.querySelector('.mermaid')?.textContent).toBe('flowchart LR\n  A-->B\n');
  });

  it('highlights bash and powershell code blocks while preserving text content', () => {
    const bashCode = '# run tests\nif [ -z "$1" ]; then\n  echo "ok"\nfi\n';
    const psCode = '# launch app\nfunction levity {\n  param([string]$Path)\n}\n';
    const container = document.createElement('div');
    container.innerHTML = parseMarkdownToHtml(
      `\`\`\`bash\n${bashCode}\`\`\`\n\n\`\`\`powershell\n${psCode}\`\`\``
    );

    const blocks = container.querySelectorAll('pre code');
    expect(blocks).toHaveLength(2);
    expect(blocks[0].classList.contains('hljs')).toBe(true);
    expect(blocks[0].querySelector('.hljs-comment')?.textContent).toBe('# run tests');
    expect(blocks[0].querySelector('.hljs-keyword')).not.toBeNull();
    expect(blocks[0].textContent).toBe(bashCode);

    expect(blocks[1].classList.contains('hljs')).toBe(true);
    expect(blocks[1].querySelector('.hljs-comment')?.textContent).toBe('# launch app');
    expect(blocks[1].querySelector('.hljs-keyword')).not.toBeNull();
    expect(blocks[1].textContent).toBe(psCode);
  });

  it('highlights comments in jsonc and cmd code blocks', () => {
    const container = document.createElement('div');
    container.innerHTML = parseMarkdownToHtml(
      '```jsonc\n{\n  // comment\n  "enabled": true\n}\n```\n\n```cmd\n@echo off\nREM batch comment\n```'
    );

    const blocks = container.querySelectorAll('pre code');
    expect(blocks).toHaveLength(2);
    expect(blocks[0].querySelector('.hljs-comment')?.textContent).toBe('// comment');
    expect(blocks[1].querySelector('.hljs-comment')?.textContent).toBe('REM batch comment');
  });

  it('leaves plain text and untagged code blocks unhighlighted and escaped', () => {
    const container = document.createElement('div');
    container.innerHTML = parseMarkdownToHtml(
      '```text\n<tag> # not highlighted\n```\n\n```\n<div>plain</div>\n```'
    );

    const blocks = container.querySelectorAll('pre code');
    expect(blocks).toHaveLength(2);
    expect(blocks[0].classList.contains('hljs')).toBe(false);
    expect(blocks[0].querySelector('span')).toBeNull();
    expect(blocks[0].textContent).toBe('<tag> # not highlighted\n');
    expect(blocks[1].classList.contains('hljs')).toBe(false);
    expect(blocks[1].querySelector('span')).toBeNull();
    expect(blocks[1].textContent).toBe('<div>plain</div>\n');
  });

  it('reuses cached highlighted output when code and language are unchanged', () => {
    const spy = vi.spyOn(hljs, 'highlight');
    try {
      const code = 'fn cache_test_example() { let x = 1; }\n';
      parseMarkdownToHtml(`Before\n\n\`\`\`rust\n${code}\`\`\``);
      parseMarkdownToHtml(`After\n\n\`\`\`rust\n${code}\`\`\``);
      expect(spy).toHaveBeenCalledTimes(1);

      parseMarkdownToHtml(`After\n\n\`\`\`ts\n${code}\`\`\``);
      expect(spy).toHaveBeenCalledTimes(2);
    } finally {
      spy.mockRestore();
    }
  });
});
