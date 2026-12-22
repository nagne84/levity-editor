const MAX_DEPTH = 30;

export function stripJsonComments(input: string): string {
  let result = '';
  let inString = false;
  let inSingleComment = false;
  let inMultiComment = false;
  let isEscaped = false;

  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    const nextChar = input[i + 1];

    if (inSingleComment) {
      if (char === '\n' || char === '\r') {
        inSingleComment = false;
        result += char;
      }
    } else if (inMultiComment) {
      if (char === '*' && nextChar === '/') {
        inMultiComment = false;
        i++;
      } else if (char === '\n') {
        result += char;
      }
    } else if (inString) {
      result += char;
      if (isEscaped) {
        isEscaped = false;
      } else if (char === '\\') {
        isEscaped = true;
      } else if (char === '"') {
        inString = false;
      }
    } else if (char === '"') {
      inString = true;
      isEscaped = false;
      result += char;
    } else if (char === '/' && nextChar === '/') {
      inSingleComment = true;
      i++;
    } else if (char === '/' && nextChar === '*') {
      inMultiComment = true;
      i++;
    } else {
      result += char;
    }
  }

  return stripTrailingCommas(result);
}

function stripTrailingCommas(input: string): string {
  let result = '';
  let inString = false;
  let isEscaped = false;

  for (let i = 0; i < input.length; i++) {
    const char = input[i];

    if (inString) {
      result += char;
      if (isEscaped) {
        isEscaped = false;
      } else if (char === '\\') {
        isEscaped = true;
      } else if (char === '"') {
        inString = false;
      }
    } else if (char === '"') {
      inString = true;
      isEscaped = false;
      result += char;
    } else if (char === ',') {
      let j = i + 1;
      while (j < input.length && /\s/.test(input[j])) j++;
      if (input[j] === '}' || input[j] === ']') continue;
      result += char;
    } else {
      result += char;
    }
  }

  return result;
}

export function renderJsonTree(container: HTMLElement, jsonStr: string): void {
  container.innerHTML = '';

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripJsonComments(jsonStr).trim() || '{}');
  } catch (error) {
    const errorEl = document.createElement('div');
    errorEl.className = 'invalid-json-error';
    errorEl.textContent = `Invalid JSON format: ${error instanceof Error ? error.message : String(error)}`;
    container.appendChild(errorEl);
    return;
  }

  container.appendChild(createNode(parsed, '', 0));
}

function span(className: string, text: string): HTMLSpanElement {
  const el = document.createElement('span');
  el.className = className;
  el.textContent = text;
  return el;
}

function createNode(value: unknown, key: string, depth: number): HTMLElement {
  const nodeEl = document.createElement('div');
  nodeEl.className = 'json-node';

  const rowEl = document.createElement('div');
  rowEl.className = 'json-row';
  nodeEl.appendChild(rowEl);

  if (key !== '') {
    rowEl.appendChild(span('json-key', `"${key}": `));
  }

  if (depth > MAX_DEPTH) {
    rowEl.appendChild(span('json-value json-limit', '"[Depth Limit Exceeded]"'));
    return nodeEl;
  }

  if (value === null) {
    rowEl.appendChild(span('json-value json-null', 'null'));
    return nodeEl;
  }

  if (typeof value !== 'object') {
    const text = typeof value === 'string' ? `"${value}"` : String(value);
    rowEl.appendChild(span(`json-value json-${typeof value}`, text));
    return nodeEl;
  }

  const isArray = Array.isArray(value);
  const entries: ReadonlyArray<readonly [string, unknown]> = isArray
    ? value.map((v, i) => [String(i), v] as const)
    : Object.entries(value as Record<string, unknown>);

  const toggleEl = span('json-toggle', '▼');
  rowEl.insertBefore(toggleEl, rowEl.firstChild);
  rowEl.appendChild(span('json-brace', `${isArray ? '[' : '{'} (${entries.length} items)`));

  const nestedEl = document.createElement('div');
  nestedEl.className = 'json-nested open';

  const childFragment = document.createDocumentFragment();
  for (const [k, v] of entries) {
    childFragment.appendChild(createNode(v, k, depth + 1));
  }

  const braceCloseEl = document.createElement('div');
  braceCloseEl.className = 'json-brace';
  braceCloseEl.textContent = isArray ? ']' : '}';
  childFragment.appendChild(braceCloseEl);
  nestedEl.appendChild(childFragment);

  toggleEl.addEventListener('click', () => {
    const isOpen = nestedEl.classList.contains('open');
    nestedEl.classList.replace(isOpen ? 'open' : 'closed', isOpen ? 'closed' : 'open');
    toggleEl.textContent = isOpen ? '▶' : '▼';
  });

  nodeEl.appendChild(nestedEl);
  return nodeEl;
}
