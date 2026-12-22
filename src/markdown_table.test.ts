import { describe, it, expect } from 'vitest';
import { parseMarkdownToHtml } from './markdown_parser';

describe('Markdown Table Parser Unit Tests', () => {
  it('should parse simple markdown table to HTML correctly', () => {
    const markdown = [
      '| Header 1 | Header 2 |',
      '| --- | --- |',
      '| Cell 1 | Cell 2 |',
      '| Cell 3 | Cell 4 |'
    ].join('\n');

    const expectedHtml = [
      '<div class="table-container"><table>',
      '<thead><tr><th>Header 1</th><th>Header 2</th></tr></thead>',
      '<tbody>',
      '<tr><td>Cell 1</td><td>Cell 2</td></tr>',
      '<tr><td>Cell 3</td><td>Cell 4</td></tr>',
      '</tbody>',
      '</table></div>'
    ].join('');

    const output = parseMarkdownToHtml(markdown).replace(/\s+/g, '');
    const expectedClean = expectedHtml.replace(/\s+/g, '');

    expect(output).toContain(expectedClean);
  });

  it('should parse markdown table with alignments correctly', () => {
    const markdown = [
      '| Left | Center | Right |',
      '| :--- | :---: | ---: |',
      '| L | C | R |'
    ].join('\n');

    const expectedHtml = [
      '<div class="table-container"><table>',
      '<thead><tr><th style="text-align: left">Left</th><th style="text-align: center">Center</th><th style="text-align: right">Right</th></tr></thead>',
      '<tbody>',
      '<tr><td style="text-align: left">L</td><td style="text-align: center">C</td><td style="text-align: right">R</td></tr>',
      '</tbody>',
      '</table></div>'
    ].join('');

    const output = parseMarkdownToHtml(markdown).replace(/\s+/g, '');
    const expectedClean = expectedHtml.replace(/\s+/g, '');

    expect(output).toContain(expectedClean);
  });

  it('should not wrap table container in paragraph tags', () => {
    const markdown = [
      '| Header |',
      '| --- |',
      '| Cell |'
    ].join('\n');

    const output = parseMarkdownToHtml(markdown);
    expect(output).not.toContain('<p><div class="table-container">');
    expect(output).toContain('<div class="table-container">');
  });

  it('should parse headers H4 to H6 correctly', () => {
    const markdown = [
      '#### Header 4',
      '##### Header 5',
      '###### Header 6'
    ].join('\n');

    const output = parseMarkdownToHtml(markdown);

    expect(output).toContain('<h4>Header 4</h4>');
    expect(output).toContain('<h5>Header 5</h5>');
    expect(output).toContain('<h6>Header 6</h6>');
  });

  it('should parse horizontal rules correctly', () => {
    const markdown = [
      '---',
      '***',
      '___'
    ].join('\n');

    const output = parseMarkdownToHtml(markdown);

    expect(output).toContain('<hr>');
    const hrCount = (output.match(/<hr>/g) || []).length;
    expect(hrCount).toBe(3);
  });

  it('should parse links correctly', () => {
    const markdown = '[Google](https://google.com)';
    const output = parseMarkdownToHtml(markdown);
    expect(output).toContain('<a href="https://google.com" target="_blank" rel="noopener noreferrer">Google</a>');
  });

  it('should parse images correctly', () => {
    const markdown = '![Beautiful View](https://example.com/image.png)';
    const output = parseMarkdownToHtml(markdown);
    expect(output).toContain('<img src="https://example.com/image.png" alt="Beautiful View" style="max-width: 100%; height: auto;" />');
  });

  it('should parse blockquotes correctly and merge consecutive blockquote lines', () => {
    const markdown = [
      '> This is line 1',
      '> This is line 2'
    ].join('\n');
    const output = parseMarkdownToHtml(markdown);
    expect(output).toContain('<blockquote>This is line 1<br>This is line 2</blockquote>');
  });

  it('should not wrap blockquotes in paragraph tags', () => {
    const markdown = [
      '> This is a blockquote line'
    ].join('\n');
    const output = parseMarkdownToHtml(markdown);
    expect(output).not.toContain('<p><blockquote>');
    expect(output).toContain('<blockquote>This is a blockquote line</blockquote>');
  });
});
