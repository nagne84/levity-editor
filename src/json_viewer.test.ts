import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderJsonTree } from './json_viewer';

describe('JSON Tree Viewer', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
  });

  it('should render simple JSON values correctly', () => {
    const data = '{"name": "Tauri", "version": 2}';
    renderJsonTree(container, data);

    expect(container.innerHTML).toContain('name');
    expect(container.innerHTML).toContain('Tauri');
    expect(container.innerHTML).toContain('version');
    expect(container.innerHTML).toContain('2');
  });

  it('should toggle collapse state of nested object when toggle clicked', () => {
    const data = '{"config": {"theme": "minimalism"}}';
    renderJsonTree(container, data);

    const toggleBtn = container.querySelector('.json-toggle') as HTMLElement;
    expect(toggleBtn).not.toBeNull();

    const nestedEl = container.querySelector('.json-nested') as HTMLElement;
    expect(nestedEl).not.toBeNull();
    expect(nestedEl.classList.contains('open')).toBe(true);

    toggleBtn.click();
    expect(nestedEl.classList.contains('closed')).toBe(true);
    expect(nestedEl.classList.contains('open')).toBe(false);

    toggleBtn.click();
    expect(nestedEl.classList.contains('open')).toBe(true);
    expect(nestedEl.classList.contains('closed')).toBe(false);
  });

  it('should parse and render JSONC with single-line, multi-line comments and trailing commas', () => {
    const jsoncData = `
      // Configuration header comment
      {
        /* Multi-line
           comment block */
        "appName": "Levity Editor", // inline comment
        "features": [
          "markdown",
          "jsonc", // trailing comma in array
        ],
        "enabled": true, // trailing comma in object
      }
    `;
    renderJsonTree(container, jsoncData);

    expect(container.querySelector('.invalid-json-error')).toBeNull();
    expect(container.innerHTML).toContain('appName');
    expect(container.innerHTML).toContain('Levity Editor');
    expect(container.innerHTML).toContain('features');
    expect(container.innerHTML).toContain('jsonc');
    expect(container.innerHTML).toContain('enabled');
    expect(container.innerHTML).toContain('true');
  });

  it('should render error message for invalid JSON string', () => {
    const brokenData = '{"broken": ';
    renderJsonTree(container, brokenData);

    expect(container.innerHTML).toContain('invalid-json-error');
    expect(container.innerHTML).toContain('JSON');
  });
});
