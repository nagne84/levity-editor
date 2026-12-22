import { applyTheme } from './theme';
import { createEditor, setEditorLanguage } from './editor';
import { PreviewSync } from './preview_sync';
import { renderJsonTree } from './json_viewer';
import { MarkdownPreview } from './markdown_preview';
import { parseMarkdownInWorker } from './markdown_worker_client';
import { createMarkdownPdf } from './pdf_export';
import { ZoomModal } from './zoom_modal';
import { LayoutManager } from './layout_manager';
import { TauriStorageAdapter } from './storage_adapter';
import { detectFormat, isLocalFileLink, EditorFormat } from './format_helper';
import mermaid from 'mermaid';
import { invoke, convertFileSrc } from '@tauri-apps/api/core';
import type { EditorView } from '@codemirror/view';
import { SearchQuery, setSearchQuery, findNext, findPrevious, replaceNext, replaceAll, SearchCursor } from '@codemirror/search';

mermaid.initialize({
  startOnLoad: false,
  securityLevel: 'loose',
  theme: 'forest',
});

const MERMAID_FENCE = /^[ \t]*(?:`{3,}|~{3,})mermaid[ \t]*$/m;
const FORMAT_NAMES: Record<EditorFormat, string> = {
  txt: 'Plain Text',
  md: 'Markdown',
  json: 'JSON Data',
  jsonc: 'JSONC Data',
  html: 'HTML Document',
};

let currentFilePath: string | null = null;
let currentContent = '';
let currentFormat: EditorFormat = 'txt';
const isMac = navigator.userAgent.includes('Mac');

let previewMatches: HTMLElement[] = [];
let previewActiveMatchIndex = -1;
let editorSearchCaseSensitive = false;
let previewSearchCaseSensitive = false;
let isMdHelpModalOpen = false;

let btnOpen: HTMLButtonElement;
let btnSave: HTMLButtonElement;
let btnNew: HTMLButtonElement;
let fileNameInput: HTMLInputElement;
let btnLayoutSplit: HTMLButtonElement;
let btnLayoutSingle: HTMLButtonElement;
let btnRefresh: HTMLButtonElement;
let btnExport: HTMLButtonElement;
let btnEditorRefresh: HTMLButtonElement;
let selectThemeStyle: HTMLSelectElement;
let btnThemeMode: HTMLButtonElement;
let editorFormatBadge: HTMLSpanElement;
let previewFormatBadge: HTMLSpanElement;
let markdownPreview: HTMLDivElement;
let markdownRenderer: MarkdownPreview;
let jsonPreview: HTMLDivElement;
let htmlPreview: HTMLIFrameElement;
let plainPreview: HTMLDivElement;
let workspaceContainer: HTMLElement;
let resizeGutter: HTMLDivElement;
let editorPanel: HTMLElement;
let previewPanel: HTMLElement;
let editorPathBar: HTMLElement;

let btnEditorSearchIcon: HTMLButtonElement;
let btnPreviewSearchIcon: HTMLButtonElement;
let editorSearchWidget: HTMLDivElement;
let editorSearchInput: HTMLInputElement;
let btnEditorSearchCase: HTMLButtonElement;
let editorSearchCount: HTMLSpanElement;
let btnEditorSearchToggle: HTMLButtonElement;
let btnEditorSearchPrev: HTMLButtonElement;
let btnEditorSearchNext: HTMLButtonElement;
let btnEditorSearchClose: HTMLButtonElement;
let editorReplaceRow: HTMLDivElement;
let editorReplaceInput: HTMLInputElement;
let btnEditorReplace: HTMLButtonElement;
let btnEditorReplaceAll: HTMLButtonElement;

let previewSearchWidget: HTMLDivElement;
let previewSearchInput: HTMLInputElement;
let btnPreviewSearchCase: HTMLButtonElement;
let previewSearchCount: HTMLSpanElement;
let btnPreviewSearchPrev: HTMLButtonElement;
let btnPreviewSearchNext: HTMLButtonElement;
let btnPreviewSearchClose: HTMLButtonElement;

let mermaidModal: HTMLDivElement;
let btnModalClose: HTMLButtonElement;
let modalZoomBody: HTMLDivElement;
let modalZoomContainer: HTMLDivElement;

let mdHelpModal: HTMLDivElement;
let btnMdHelp: HTMLButtonElement;
let btnMdHelpClose: HTMLButtonElement;

let editorView: EditorView;
let previewSync: PreviewSync;

const storageAdapter = new TauriStorageAdapter();
let zoomModal: ZoomModal;
let layoutManager: LayoutManager;

let themeStyle = 'Minimalism';
let themeMode = 'light';

function baseName(filePath: string, fallback = 'untitled.txt'): string {
  return filePath.split(/[/\\]/).pop() || fallback;
}

function setEditorContent(content: string): void {
  editorView.dispatch({
    changes: {
      from: 0,
      to: editorView.state.doc.length,
      insert: content,
    },
  });
}

function applyFileMeta(filePath: string, fallbackName = 'untitled.txt'): string {
  currentFilePath = filePath;
  const fileName = baseName(filePath, fallbackName);
  fileNameInput.value = fileName;
  fileNameInput.title = filePath;
  updateFilePathBar();
  updateFormatUI(detectFormat(filePath));
  return fileName;
}

function resetToNewFile(): void {
  setEditorContent('');
  currentFilePath = null;
  currentContent = '';
  fileNameInput.value = 'untitled.txt';
  fileNameInput.removeAttribute('title');
  updateFilePathBar();
  updateFormatUI('txt');
}

function getPreviewSearchRoot(): HTMLElement | null {
  if (currentFormat === 'md') return markdownPreview;
  if (currentFormat === 'json' || currentFormat === 'jsonc') return jsonPreview;
  if (currentFormat === 'html') return htmlPreview.contentDocument?.body ?? null;
  return null;
}

function showToast(message: string) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('fade-out');
    setTimeout(() => toast.remove(), 300);
  }, 4700);
}

async function exportMarkdownToPdf() {
  if (btnExport.disabled) return;

  const defaultName = fileNameInput.value.trim() || 'untitled.pdf';
  const originalLabel = btnExport.textContent;
  btnExport.disabled = true;
  showToast('PDF 변환을 시작합니다...');

  try {
    previewSync.cancel();
    await renderPreview();
    await markdownRenderer.whenReady();
    let savedPath: string | null;
    if (await invoke<boolean>('supports_native_pdf_export')) {
      btnExport.textContent = 'PDF 저장 중…';
      await document.fonts.ready;
      await Promise.all(Array.from(markdownPreview.querySelectorAll('img'), image => image.decode().catch(() => {})));
      savedPath = await invoke<string | null>('export_preview_pdf', { defaultName });
    } else {
      const pdfBytes = await createMarkdownPdf(markdownPreview, (page, total) => {
        btnExport.textContent = `PDF ${page}/${total}`;
      });
      savedPath = await invoke<string | null>('save_file_dialog_pdf', {
        pdfBytes: Array.from(pdfBytes),
        defaultName,
      });
    }

    if (savedPath) {
      showToast(`PDF 저장 완료: ${savedPath}`);
    }
  } catch (err) {
    console.error('PDF Export Error:', err);
    showToast(`PDF 저장 실패: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    btnExport.disabled = false;
    btnExport.textContent = originalLabel;
  }
}

function openMdHelpModal() {
  isMdHelpModalOpen = true;
  mdHelpModal.style.display = 'flex';
  requestAnimationFrame(() => mdHelpModal.classList.add('active'));
}

function closeMdHelpModal() {
  mdHelpModal.classList.remove('active');
  isMdHelpModalOpen = false;
  setTimeout(() => {
    if (!isMdHelpModalOpen) {
      mdHelpModal.style.display = 'none';
    }
  }, 300);
}

function updateFormatUI(format: EditorFormat) {
  previewSync.cancel();
  markdownRenderer.cancel();
  currentFormat = format;

  editorFormatBadge.textContent = FORMAT_NAMES[format];
  previewFormatBadge.textContent = FORMAT_NAMES[format];

  setEditorLanguage(editorView, format);

  markdownPreview.classList.toggle('active', format === 'md');
  jsonPreview.classList.toggle('active', format === 'json' || format === 'jsonc');
  htmlPreview.classList.toggle('active', format === 'html');
  plainPreview.classList.toggle('active', format === 'txt');

  btnMdHelp.style.display = format === 'md' ? 'inline-flex' : 'none';
  btnExport.style.display = format === 'md' ? 'inline-flex' : 'none';

  layoutManager.setFormat(format);
  previewSync.triggerImmediately(currentContent);
}

function resolveLocalImageSrc(src: string, baseDir: string): string {
  if (/^(https?:|data:|blob:|asset:)/i.test(src)) return src;

  let abs: string;
  if (src.startsWith('/') || /^[a-zA-Z]:[\\/]/.test(src)) {
    abs = src;
  } else {
    const parts = baseDir.split(/[\\/]/).filter(Boolean);
    for (const part of src.replace(/^\.\//, '').split(/[\\/]/)) {
      if (part === '..') parts.pop();
      else if (part !== '.' && part !== '') parts.push(part);
    }
    abs = '/' + parts.join('/');
  }
  return convertFileSrc(abs);
}

async function renderPreview(content = currentContent) {
  if (currentFormat === 'md') {
    await markdownRenderer.render(content, currentFilePath);
  } else if (currentFormat === 'json' || currentFormat === 'jsonc') {
    renderJsonTree(jsonPreview, content);
  } else if (currentFormat === 'html') {
    htmlPreview.srcdoc = content;
  }

  if (previewSearchWidget.style.display !== 'none' && currentFormat !== 'html') {
    updatePreviewSearch();
  }
}

function requestPreview(content: string): void {
  void renderPreview(content).catch(error => {
    showToast(`미리보기 렌더링 실패: ${error instanceof Error ? error.message : String(error)}`);
  });
}

function updateFilePathBar() {
  if (currentFilePath) {
    editorPathBar.textContent = currentFilePath;
    editorPathBar.title = currentFilePath;
    editorPathBar.classList.remove('unsaved');
  } else {
    editorPathBar.textContent = `${fileNameInput.value.trim() || 'untitled.txt'} — unsaved`;
    editorPathBar.title = '';
    editorPathBar.classList.add('unsaved');
  }
}

function handleEditorChange(value: string) {
  currentContent = value;

  if (currentFormat === 'md') {
    markdownRenderer.cancel();
    previewSync.updateContent(value, MERMAID_FENCE.test(value));
  } else if (currentFormat !== 'txt') {
    previewSync.updateContent(value, false);
  }
}

async function initTheme() {
  try {
    const config = await storageAdapter.loadConfig();
    themeStyle = config.theme_style || 'Minimalism';
    themeMode = config.theme_mode || 'light';

    selectThemeStyle.value = themeStyle;
    btnThemeMode.textContent = themeMode === 'light' ? '🌙 Dark' : '☀️ Light';

    applyTheme(themeStyle, themeMode);
  } catch (err) {
    console.error('Failed to load config:', err);
    applyTheme('Minimalism', 'light');
  }
}

async function saveThemeConfig() {
  try {
    await storageAdapter.saveConfig({
      theme_style: themeStyle,
      theme_mode: themeMode,
    });
  } catch (err) {
    console.error('Failed to save config:', err);
  }
}

async function loadFile(filePath: string) {
  try {
    const content = await storageAdapter.readFile(filePath);
    currentContent = content;
    setEditorContent(content);
    applyFileMeta(filePath, 'unknown.txt');
    layoutManager.resetLayoutRatio();
  } catch (err) {
    if (typeof err === 'string' && err.includes('File not found')) {
      currentContent = '';
      setEditorContent('');
      const fileName = applyFileMeta(filePath);
      layoutManager.resetLayoutRatio();
      showToast(`새 파일을 작성합니다: ${fileName}`);
    } else {
      showToast(`Failed to load file: ${err}`);
    }
  }
}

async function openFile() {
  try {
    const fileResult = await storageAdapter.openFileDialog();
    if (fileResult) {
      await loadFile(fileResult.path);
    }
  } catch (err) {
    showToast(`Failed to open file: ${err}`);
  }
}

async function openLocalFileInNewWindow(targetPath: string) {
  try {
    await storageAdapter.openLocalFileInNewWindow(currentFilePath, targetPath);
  } catch (err) {
    showToast(`Failed to open file in new window: ${err}`);
  }
}

async function checkPendingFile() {
  try {
    const pendingPath = await storageAdapter.getPendingFile();
    if (pendingPath) {
      await loadFile(pendingPath);
    }
  } catch (err) {
    console.error('Failed to load pending file:', err);
  }
}

async function saveFile() {
  try {
    const inputFileName = fileNameInput.value.trim();
    if (!inputFileName) {
      showToast('Please enter a valid file name.');
      return;
    }

    if (currentFilePath && inputFileName === baseName(currentFilePath, '')) {
      await storageAdapter.writeFile(currentFilePath, currentContent);
      showToast(`${currentFilePath} 저장 완료`);
      return;
    }

    const savedPath = await storageAdapter.saveFileDialog(currentContent, inputFileName);
    if (savedPath) {
      applyFileMeta(savedPath);
      showToast(`${savedPath} 저장 완료`);
    }
  } catch (err) {
    showToast(`Failed to save file: ${err}`);
  }
}

function updateEditorSearchQuery() {
  const query = new SearchQuery({
    search: editorSearchInput.value,
    replace: editorReplaceInput.value,
    caseSensitive: editorSearchCaseSensitive,
    literal: true,
  });

  editorView.dispatch({ effects: setSearchQuery.of(query) });
  updateEditorSearchStats();
}

function updateEditorSearchStats() {
  const searchText = editorSearchInput.value;
  if (!searchText) {
    editorSearchCount.textContent = '0/0';
    return;
  }

  const state = editorView.state;
  const cursor = new SearchCursor(
    state.doc,
    searchText,
    0,
    state.doc.length,
    editorSearchCaseSensitive ? undefined : s => s.toLowerCase()
  );
  let count = 0;
  let currentIndex = 0;
  const mainSelectionAnchor = state.selection.main.anchor;

  while (!cursor.next().done) {
    count++;
    if (cursor.value.from <= mainSelectionAnchor) {
      currentIndex = count;
    }
  }

  editorSearchCount.textContent = count === 0 ? '0/0' : `${currentIndex || 1}/${count}`;
}

function toggleEditorSearch(show?: boolean, showReplace?: boolean) {
  const shouldShow = show ?? (editorSearchWidget.style.display === 'none');

  if (shouldShow) {
    togglePreviewSearch(false);
    editorSearchWidget.style.display = 'flex';
    if (showReplace !== undefined) toggleEditorReplaceRow(showReplace);

    setTimeout(() => {
      editorSearchInput.focus();
      editorSearchInput.select();
    }, 50);

    updateEditorSearchQuery();
  } else {
    editorSearchWidget.style.display = 'none';
    const query = new SearchQuery({
      search: '',
      replace: '',
      caseSensitive: false,
      literal: true,
    });
    editorView.dispatch({ effects: setSearchQuery.of(query) });
    editorView.focus();
  }
}

function toggleEditorReplaceRow(show?: boolean) {
  const shouldShow = show ?? (editorReplaceRow.style.display === 'none');
  editorReplaceRow.style.display = shouldShow ? 'flex' : 'none';
  btnEditorSearchToggle.classList.toggle('expanded', shouldShow);
  btnEditorSearchToggle.textContent = shouldShow ? '▼' : '▶';
}

function runEditorSearch(command: (view: EditorView) => boolean): void {
  command(editorView);
  updateEditorSearchStats();
}

function highlightTextNodes(node: Node, query: string, matches: HTMLElement[], caseSensitive: boolean) {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.nodeValue || '';
    const lowerText = caseSensitive ? text : text.toLowerCase();
    const lowerQuery = caseSensitive ? query : query.toLowerCase();
    let index = lowerText.indexOf(lowerQuery);
    if (index === -1) return;

    const fragment = document.createDocumentFragment();
    let lastIdx = 0;

    while (index !== -1) {
      if (index > lastIdx) {
        fragment.appendChild(document.createTextNode(text.substring(lastIdx, index)));
      }
      const mark = document.createElement('mark');
      mark.className = 'preview-match';
      mark.textContent = text.substring(index, index + query.length);
      fragment.appendChild(mark);
      matches.push(mark);

      lastIdx = index + query.length;
      index = lowerText.indexOf(lowerQuery, lastIdx);
    }

    if (lastIdx < text.length) {
      fragment.appendChild(document.createTextNode(text.substring(lastIdx)));
    }
    (node as ChildNode).replaceWith(fragment);
  } else if (node.nodeType === Node.ELEMENT_NODE) {
    const name = node.nodeName;
    if (name !== 'SCRIPT' && name !== 'STYLE' && name !== 'MARK') {
      for (const child of Array.from(node.childNodes)) {
        highlightTextNodes(child, query, matches, caseSensitive);
      }
    }
  }
}

function clearPreviewHighlights(container: HTMLElement) {
  for (const mark of container.querySelectorAll('mark.preview-match')) {
    mark.replaceWith(document.createTextNode(mark.textContent || ''));
  }
  container.normalize();
}

function injectIframeStyles(iframeDoc: Document) {
  const styleId = 'preview-search-styles';
  if (iframeDoc.getElementById(styleId)) return;

  const style = iframeDoc.createElement('style');
  style.id = styleId;
  style.textContent = `
    .preview-match {
      background-color: rgba(234, 179, 8, 0.35) !important;
      border-bottom: 2px solid rgba(234, 179, 8, 0.7) !important;
      border-radius: 2px !important;
      color: inherit !important;
    }
    .preview-match.active-match {
      background-color: rgba(249, 115, 22, 0.6) !important;
      border-bottom: 2px solid rgb(249, 115, 22) !important;
    }
  `;
  iframeDoc.head.appendChild(style);
}

function togglePreviewSearch(show?: boolean) {
  const shouldShow = show ?? (previewSearchWidget.style.display === 'none');

  if (shouldShow) {
    toggleEditorSearch(false);
    previewSearchWidget.style.display = 'flex';

    setTimeout(() => {
      previewSearchInput.focus();
      previewSearchInput.select();
    }, 50);

    updatePreviewSearch();
  } else {
    previewSearchWidget.style.display = 'none';
    const root = getPreviewSearchRoot();
    if (root) clearPreviewHighlights(root);
    previewMatches = [];
    previewActiveMatchIndex = -1;
  }
}

function updatePreviewSearch() {
  const root = getPreviewSearchRoot();
  if (root) clearPreviewHighlights(root);

  previewMatches = [];
  previewActiveMatchIndex = -1;

  const query = previewSearchInput.value;
  if (!query || !root) {
    previewSearchCount.textContent = '0/0';
    return;
  }

  if (currentFormat === 'html' && htmlPreview.contentDocument) {
    injectIframeStyles(htmlPreview.contentDocument);
  }
  highlightTextNodes(root, query, previewMatches, previewSearchCaseSensitive);

  if (previewMatches.length > 0) {
    previewActiveMatchIndex = 0;
    previewMatches[0].classList.add('active-match');
    previewMatches[0].scrollIntoView({ block: 'center', behavior: 'smooth' });
    previewSearchCount.textContent = `1/${previewMatches.length}`;
  } else {
    previewSearchCount.textContent = '0/0';
  }
}

function navigatePreviewMatch(direction: 'next' | 'prev') {
  if (previewMatches.length === 0) return;

  previewMatches[previewActiveMatchIndex].classList.remove('active-match');
  const step = direction === 'next' ? 1 : -1;
  previewActiveMatchIndex = (previewActiveMatchIndex + step + previewMatches.length) % previewMatches.length;

  const activeElement = previewMatches[previewActiveMatchIndex];
  activeElement.classList.add('active-match');
  activeElement.scrollIntoView({ block: 'center', behavior: 'smooth' });
  previewSearchCount.textContent = `${previewActiveMatchIndex + 1}/${previewMatches.length}`;
}

function byId<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

window.addEventListener('DOMContentLoaded', () => {
  btnOpen = byId('btn-open');
  btnSave = byId('btn-save');
  btnNew = byId('btn-new');

  btnEditorSearchIcon = byId('btn-editor-search-icon');
  btnPreviewSearchIcon = byId('btn-preview-search-icon');
  editorSearchWidget = byId('editor-search-widget');
  editorSearchInput = byId('editor-search-input');
  btnEditorSearchCase = byId('btn-editor-search-case');
  editorSearchCount = byId('editor-search-count');
  btnEditorSearchToggle = byId('btn-editor-search-toggle');
  btnEditorSearchPrev = byId('btn-editor-search-prev');
  btnEditorSearchNext = byId('btn-editor-search-next');
  btnEditorSearchClose = byId('btn-editor-search-close');
  editorReplaceRow = byId('editor-replace-row');
  editorReplaceInput = byId('editor-replace-input');
  btnEditorReplace = byId('btn-editor-replace');
  btnEditorReplaceAll = byId('btn-editor-replace-all');

  previewSearchWidget = byId('preview-search-widget');
  previewSearchInput = byId('preview-search-input');
  btnPreviewSearchCase = byId('btn-preview-search-case');
  previewSearchCount = byId('preview-search-count');
  btnPreviewSearchPrev = byId('btn-preview-search-prev');
  btnPreviewSearchNext = byId('btn-preview-search-next');
  btnPreviewSearchClose = byId('btn-preview-search-close');
  fileNameInput = byId('file-name-input');
  btnLayoutSplit = byId('btn-layout-split');
  btnLayoutSingle = byId('btn-layout-single');
  btnRefresh = byId('btn-refresh');
  btnExport = byId('btn-export');
  btnEditorRefresh = byId('btn-editor-refresh');
  selectThemeStyle = byId('select-theme-style');
  btnThemeMode = byId('btn-theme-mode');
  editorFormatBadge = byId('editor-format-badge');
  previewFormatBadge = byId('preview-format-badge');
  markdownPreview = byId('markdown-preview');
  markdownRenderer = new MarkdownPreview(markdownPreview, {
    parse: parseMarkdownInWorker,
    renderDiagram: async (id, code) => (await mermaid.render(id, code)).svg,
    resolveImage: (src, path) => {
      const sep = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'));
      return resolveLocalImageSrc(src, sep >= 0 ? path.substring(0, sep) : '');
    },
  });
  jsonPreview = byId('json-preview');
  htmlPreview = byId('html-preview');
  plainPreview = byId('plain-preview');
  workspaceContainer = byId('workspace-container');
  resizeGutter = byId('resize-gutter');
  editorPanel = byId('editor-panel');
  previewPanel = byId('preview-panel');
  editorPathBar = byId('editor-path-bar');

  mermaidModal = byId('mermaid-modal');
  btnModalClose = byId('btn-modal-close');
  modalZoomBody = byId('modal-zoom-body');
  modalZoomContainer = byId('modal-zoom-container');

  mdHelpModal = byId('md-help-modal');
  btnMdHelp = byId('btn-md-help');
  btnMdHelpClose = byId('btn-md-help-close');

  zoomModal = new ZoomModal(mermaidModal, btnModalClose, modalZoomBody, modalZoomContainer);
  layoutManager = new LayoutManager(workspaceContainer, btnLayoutSplit, btnLayoutSingle, editorPanel, previewPanel);

  const editorParent = byId('editor-container');
  editorView = createEditor(editorParent, '', handleEditorChange, (type) => {
    toggleEditorSearch(true, type === 'replace');
  });

  editorParent.addEventListener('editor-update', () => {
    if (editorSearchWidget.style.display !== 'none') {
      updateEditorSearchStats();
    }
  });

  previewSync = new PreviewSync(requestPreview);
  initTheme();
  checkPendingFile();

  btnOpen.addEventListener('click', openFile);
  btnSave.addEventListener('click', saveFile);
  btnNew.addEventListener('click', () => {
    resetToNewFile();
    layoutManager.resetLayoutRatio();
  });
  fileNameInput.addEventListener('input', () => {
    const format = detectFormat(fileNameInput.value.trim());
    if (format !== currentFormat) {
      updateFormatUI(format);
    }
    if (!currentFilePath) {
      updateFilePathBar();
    }
  });

  btnLayoutSplit.addEventListener('click', () => layoutManager.handleSplitClick(currentFormat));
  btnLayoutSingle.addEventListener('click', () => layoutManager.handleSingleClick(currentFormat));

  btnRefresh.addEventListener('click', () => {
    markdownRenderer.cancel();
    previewSync.triggerImmediately(currentContent);
  });

  btnExport.addEventListener('click', exportMarkdownToPdf);

  btnEditorRefresh.addEventListener('click', async () => {
    if (currentFilePath !== null) {
      try {
        const fileContent = await storageAdapter.readFile(currentFilePath);
        currentContent = fileContent;
        setEditorContent(fileContent);
        previewSync.updateContent(fileContent, currentFormat === 'md' && MERMAID_FENCE.test(fileContent));
        showToast('수정 사항이 초기화되었습니다.');
      } catch (err) {
        showToast(`파일 읽기 실패: ${err}`);
      }
    } else {
      resetToNewFile();
      showToast('입력 항목이 초기화되었습니다.');
    }
  });

  selectThemeStyle.addEventListener('change', () => {
    themeStyle = selectThemeStyle.value;
    applyTheme(themeStyle, themeMode);
    saveThemeConfig();
  });

  btnThemeMode.addEventListener('click', () => {
    themeMode = themeMode === 'light' ? 'dark' : 'light';
    btnThemeMode.textContent = themeMode === 'light' ? '🌙 Dark' : '☀️ Light';
    applyTheme(themeStyle, themeMode);
    saveThemeConfig();
  });

  let isDragging = false;

  resizeGutter.addEventListener('mousedown', () => {
    isDragging = true;
    document.body.style.cursor = workspaceContainer.classList.contains('split-vertical') ? 'row-resize' : 'col-resize';
    document.body.style.userSelect = 'none';
    resizeGutter.classList.add('dragging');
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;

    const isVertical = workspaceContainer.classList.contains('split-vertical');
    const containerRect = workspaceContainer.getBoundingClientRect();
    const gutterRect = resizeGutter.getBoundingClientRect();
    const padding = 30;
    const gutterSize = isVertical ? gutterRect.height : gutterRect.width;
    const total = (isVertical ? containerRect.height : containerRect.width) - padding - gutterSize;
    const minSize = isVertical ? 100 : 200;
    const pointerPos = isVertical ? e.clientY - containerRect.top : e.clientX - containerRect.left;
    const firstSize = Math.min(total - minSize, Math.max(minSize, pointerPos - 15 - gutterSize / 2));
    const ratio = firstSize / total;

    editorPanel.style.flex = `${ratio}`;
    previewPanel.style.flex = `${1 - ratio}`;
  });

  window.addEventListener('mouseup', () => {
    if (!isDragging) return;
    isDragging = false;
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
    resizeGutter.classList.remove('dragging');
  });

  window.addEventListener('keydown', (e) => {
    let handled = false;
    const isModKey = isMac ? e.metaKey : e.ctrlKey;

    if (e.key === 'Escape') {
      if (zoomModal.isOpen()) {
        zoomModal.close();
        handled = true;
      } else if (isMdHelpModalOpen) {
        closeMdHelpModal();
        handled = true;
      } else if (editorSearchWidget.style.display !== 'none') {
        toggleEditorSearch(false);
        handled = true;
      } else if (previewSearchWidget.style.display !== 'none') {
        togglePreviewSearch(false);
        handled = true;
      }
    } else if (isModKey) {
      switch (e.key.toLowerCase()) {
        case 'f': {
          const isPreviewActive = workspaceContainer.classList.contains('preview-only') ||
            Boolean(document.activeElement && previewPanel.contains(document.activeElement));
          if (isPreviewActive) togglePreviewSearch();
          else toggleEditorSearch();
          handled = true;
          break;
        }
        case 'r':
          toggleEditorSearch(true, true);
          handled = true;
          break;
        case 'o':
          openFile();
          handled = true;
          break;
        case 's':
          saveFile();
          handled = true;
          break;
        case 'n':
          btnNew.click();
          handled = true;
          break;
        case '1':
          layoutManager.handleSplitClick(currentFormat);
          handled = true;
          break;
        case '2':
          layoutManager.handleSingleClick(currentFormat);
          handled = true;
          break;
      }
    } else if (e.key === 'F2') {
      fileNameInput.focus();
      fileNameInput.select();
      handled = true;
    }

    if (handled) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);

  markdownPreview.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const mermaidEl = target.closest('.mermaid');
    if (mermaidEl && !mermaidEl.querySelector('.mermaid-error-container')) {
      zoomModal.open(mermaidEl.innerHTML);
      return;
    }

    const anchor = target.closest('a');
    const href = anchor?.getAttribute('href');
    if (href && isLocalFileLink(href)) {
      e.preventDefault();
      openLocalFileInNewWindow(href);
    }
  });

  btnMdHelp.addEventListener('click', openMdHelpModal);
  btnMdHelpClose.addEventListener('click', closeMdHelpModal);
  mdHelpModal.addEventListener('click', (e) => {
    if (e.target === mdHelpModal) closeMdHelpModal();
  });

  btnEditorSearchIcon.addEventListener('click', () => toggleEditorSearch());

  btnEditorSearchCase.addEventListener('click', () => {
    editorSearchCaseSensitive = !editorSearchCaseSensitive;
    btnEditorSearchCase.classList.toggle('active', editorSearchCaseSensitive);
    updateEditorSearchQuery();
  });

  editorSearchInput.addEventListener('input', updateEditorSearchQuery);
  editorReplaceInput.addEventListener('input', updateEditorSearchQuery);

  editorSearchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runEditorSearch(e.shiftKey ? findPrevious : findNext);
    }
  });

  editorReplaceInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runEditorSearch(e.altKey ? replaceAll : replaceNext);
    }
  });

  btnEditorSearchToggle.addEventListener('click', () => toggleEditorReplaceRow());
  btnEditorSearchPrev.addEventListener('click', () => runEditorSearch(findPrevious));
  btnEditorSearchNext.addEventListener('click', () => runEditorSearch(findNext));
  btnEditorSearchClose.addEventListener('click', () => toggleEditorSearch(false));
  btnEditorReplace.addEventListener('click', () => runEditorSearch(replaceNext));
  btnEditorReplaceAll.addEventListener('click', () => runEditorSearch(replaceAll));

  btnPreviewSearchIcon.addEventListener('click', () => togglePreviewSearch());

  btnPreviewSearchCase.addEventListener('click', () => {
    previewSearchCaseSensitive = !previewSearchCaseSensitive;
    btnPreviewSearchCase.classList.toggle('active', previewSearchCaseSensitive);
    updatePreviewSearch();
  });

  previewSearchInput.addEventListener('input', updatePreviewSearch);

  previewSearchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      navigatePreviewMatch(e.shiftKey ? 'prev' : 'next');
    }
  });

  btnPreviewSearchPrev.addEventListener('click', () => navigatePreviewMatch('prev'));
  btnPreviewSearchNext.addEventListener('click', () => navigatePreviewMatch('next'));
  btnPreviewSearchClose.addEventListener('click', () => togglePreviewSearch(false));

  htmlPreview.addEventListener('load', () => {
    if (previewSearchWidget.style.display !== 'none') {
      updatePreviewSearch();
    }
  });

  updateFormatUI('txt');
});
