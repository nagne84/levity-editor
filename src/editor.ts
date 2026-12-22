import { EditorState, Compartment } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { basicSetup } from 'codemirror';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown } from '@codemirror/lang-markdown';
import { json } from '@codemirror/lang-json';
import { html } from '@codemirror/lang-html';
import { search } from '@codemirror/search';
import { EditorFormat } from './format_helper';

const languageCompartment = new Compartment();

const baseTheme = EditorView.theme({
  '&': {
    height: '100%',
    backgroundColor: 'var(--editor-bg)',
    color: 'var(--editor-text)',
    fontSize: '14px',
    fontFamily: '"Fira Code", monospace, "Inter", sans-serif',
  },
  '.cm-content': {
    caretColor: 'var(--editor-caret)',
    padding: '10px 0',
  },
  '.cm-cursor, .cm-dropCursor': {
    borderLeftColor: 'var(--editor-caret)',
  },
  '.cm-gutters': {
    backgroundColor: 'var(--editor-bg)',
    color: 'var(--text-color)',
    border: 'none',
    borderRight: '1px solid var(--border-color)',
    opacity: 0.6,
  },
  '.cm-activeLine': {
    backgroundColor: 'rgba(128, 128, 128, 0.08)',
  },
  '.cm-activeLineGutter': {
    backgroundColor: 'rgba(128, 128, 128, 0.15)',
  },
  '&.cm-focused': {
    outline: 'none',
  },
});

export function createEditor(
  parent: HTMLElement,
  initialValue: string,
  onChange: (value: string) => void,
  onSearchTrigger?: (type: 'find' | 'replace') => void
): EditorView {
  const updateListener = EditorView.updateListener.of((update) => {
    if (update.docChanged) {
      onChange(update.state.doc.toString());
    }
    if (update.docChanged || update.selectionSet) {
      parent.dispatchEvent(new CustomEvent('editor-update'));
    }
  });

  const state = EditorState.create({
    doc: initialValue,
    extensions: [
      keymap.of([
        {
          key: 'Mod-f',
          run: () => {
            onSearchTrigger?.('find');
            return true;
          },
        },
        {
          key: 'Mod-r',
          run: () => {
            onSearchTrigger?.('replace');
            return true;
          },
        },
      ]),
      basicSetup,
      history(),
      keymap.of([...defaultKeymap, ...historyKeymap]),
      updateListener,
      baseTheme,
      languageCompartment.of([]),
      search({ top: true }),
    ],
  });

  return new EditorView({ state, parent });
}

function languageExtension(format: EditorFormat) {
  switch (format) {
    case 'md':
      return markdown();
    case 'json':
    case 'jsonc':
      return json();
    case 'html':
      return html();
    default:
      return [];
  }
}

export function setEditorLanguage(view: EditorView, languageType: EditorFormat): void {
  view.dispatch({
    effects: languageCompartment.reconfigure(languageExtension(languageType)),
  });
}
