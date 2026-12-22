import hljs from 'highlight.js/lib/common';
import powershell from 'highlight.js/lib/languages/powershell';
import dos from 'highlight.js/lib/languages/dos';
import dockerfile from 'highlight.js/lib/languages/dockerfile';

hljs.registerLanguage('powershell', powershell);
hljs.registerLanguage('dos', dos);
hljs.registerLanguage('dockerfile', dockerfile);

const PLAIN_LANGUAGES = new Set(['', 'text', 'txt', 'plaintext']);
const MAX_HIGHLIGHT_CACHE_ENTRIES = 500;
const highlightCache = new Map<string, string>();

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function highlightCode(code: string, language: string): string {
  const key = `${language}\0${code}`;
  const cached = highlightCache.get(key);
  if (cached !== undefined) {
    highlightCache.delete(key);
    highlightCache.set(key, cached);
    return cached;
  }
  const highlighted = hljs.highlight(code, { language, ignoreIllegals: true }).value;
  if (highlightCache.size >= MAX_HIGHLIGHT_CACHE_ENTRIES) {
    highlightCache.delete(highlightCache.keys().next().value!);
  }
  highlightCache.set(key, highlighted);
  return highlighted;
}

function renderHtmlTable(rows: string[][], aligns: ('left' | 'center' | 'right' | null)[]): string {
  let html = '<div class="table-container"><table><thead><tr>';
  const headers = rows[0];
  for (let j = 0; j < headers.length; j++) {
    const align = aligns[j] ? ` style="text-align: ${aligns[j]}"` : '';
    html += `<th${align}>${headers[j]}</th>`;
  }
  html += '</tr></thead>';

  if (rows.length > 1) {
    html += '<tbody>';
    for (let i = 1; i < rows.length; i++) {
      html += '<tr>';
      const cells = rows[i];
      for (let j = 0; j < headers.length; j++) {
        const align = aligns[j] ? ` style="text-align: ${aligns[j]}"` : '';
        html += `<td${align}>${cells[j] ?? ''}</td>`;
      }
      html += '</tr>';
    }
    html += '</tbody>';
  }

  return html + '</table></div>';
}

export function parseMarkdownToHtml(md: string): string {
  let html = md.replace(/\r\n?/g, '\n');
  const placeholders: string[] = [];

  // Protect fenced code before applying inline markup, then restore in one pass.
  html = html.replace(
    /^([ \t]*)(`{3,}|~{3,})([^\n]*)\n([\s\S]*?)^[ \t]*\2[ \t]*$/gm,
    (_, indent: string, _fence: string, language: string, code: string) => {
      const placeholder = `<!-- CODE_PLACEHOLDER_${placeholders.length} -->`;
      const dedented = indent
        ? code.replace(new RegExp(`^[ \\t]{1,${indent.length}}`, 'gm'), '')
        : code;
      const lang = language.trim().split(/\s+/, 1)[0].toLowerCase();
      if (lang === 'mermaid') {
        placeholders.push(`<pre class="mermaid">${escapeHtml(dedented)}</pre>`);
      } else {
        const resolvedLang = lang === 'jsonc' ? 'javascript' : lang;
        if (!PLAIN_LANGUAGES.has(lang) && hljs.getLanguage(resolvedLang)) {
          placeholders.push(`<pre><code class="hljs language-${lang}">${highlightCode(dedented, resolvedLang)}</code></pre>`);
        } else {
          placeholders.push(`<pre><code>${escapeHtml(dedented)}</code></pre>`);
        }
      }
      return placeholder;
    }
  );

  html = html.replace(/`([^`\n]+)`/g, '<code>$1</code>');

  const lines = html.split('\n');
  const processedLines: string[] = [];
  let inTable = false;
  let tableRows: string[][] = [];
  let tableAligns: ('left' | 'center' | 'right' | null)[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    const isTableRow = line.startsWith('|') && line.endsWith('|') && line.length > 1;

    if (isTableRow) {
      const cells = line.slice(1, -1).split('|').map(cell => cell.trim());

      if (!inTable) {
        inTable = true;
        tableRows = [cells];
        tableAligns = [];
      } else {
        const isSeparator = cells.every(cell => /^[:\-]+$/.test(cell));
        if (isSeparator && tableRows.length === 1) {
          tableAligns = cells.map(cell => {
            const left = cell.startsWith(':');
            const right = cell.endsWith(':');
            if (left && right) return 'center';
            if (right) return 'right';
            if (left) return 'left';
            return null;
          });
        } else {
          tableRows.push(cells);
        }
      }
    } else {
      if (inTable) {
        processedLines.push(renderHtmlTable(tableRows, tableAligns));
        inTable = false;
        tableRows = [];
        tableAligns = [];
      }
      processedLines.push(rawLine);
    }
  }

  if (inTable) {
    processedLines.push(renderHtmlTable(tableRows, tableAligns));
  }

  html = processedLines.join('\n');

  html = html.replace(/^\s*>\s*(.*$)/gm, '<blockquote>$1</blockquote>');
  html = html.replace(/<\/blockquote>\s*<blockquote>/g, '<br>');
  html = html.replace(/^\s*(\-{3,}|\*{3,}|\_{3,})\s*$/gm, '<hr>');
  html = html.replace(/^(#{1,6}) (.*$)/gm, (_, hashes: string, text: string) =>
    `<h${hashes.length}>${text}</h${hashes.length}>`);

  const listLines = html.split('\n');
  const resolvedListLines: string[] = [];
  const listStack: number[] = [];

  for (const line of listLines) {
    const match = line.match(/^(\s*)([\-\*])\s+(.*$)/);

    if (match) {
      const indent = match[1].length;
      const content = match[3];

      if (listStack.length === 0 || indent > listStack[listStack.length - 1]) {
        listStack.push(indent);
        resolvedListLines.push('<ul><li>' + content);
      } else {
        while (listStack.length > 0 && indent < listStack[listStack.length - 1]) {
          listStack.pop();
          resolvedListLines.push('</li></ul>');
        }

        if (listStack.length > 0 && indent === listStack[listStack.length - 1]) {
          resolvedListLines.push('</li><li>' + content);
        } else {
          listStack.push(indent);
          resolvedListLines.push('<ul><li>' + content);
        }
      }
    } else {
      while (listStack.length > 0) {
        listStack.pop();
        resolvedListLines.push('</li></ul>');
      }
      resolvedListLines.push(line);
    }
  }

  while (listStack.length > 0) {
    listStack.pop();
    resolvedListLines.push('</li></ul>');
  }

  html = resolvedListLines.join('\n');

  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" style="max-width: 100%; height: auto;" />');
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

  html = html.split('\n\n').map(p => {
    const trimmed = p.trim();
    if (
      trimmed === '' ||
      trimmed.startsWith('<h') ||
      trimmed.startsWith('<!-- CODE_PLACEHOLDER_') ||
      trimmed.startsWith('<ul') ||
      trimmed.startsWith('<li') ||
      trimmed.startsWith('<blockquote') ||
      trimmed.startsWith('<div class="table-container">')
    ) {
      return p;
    }
    return `<p>${p.replace(/\n/g, '<br>')}</p>`;
  }).join('\n');

  return html.replace(/<!-- CODE_PLACEHOLDER_(\d+) -->/g, (placeholder, index: string) =>
    placeholders[Number(index)] ?? placeholder);
}
