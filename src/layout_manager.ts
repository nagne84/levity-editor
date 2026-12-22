import { EditorFormat } from './format_helper';

export type LayoutMode = 'split' | 'single';
export type ActivePanel = 'editor' | 'preview';
export type SplitOrientation = 'horizontal' | 'vertical';

export class LayoutManager {
  private layoutMode: LayoutMode = 'split';
  private singleViewActivePanel: ActivePanel = 'editor';
  private splitOrientation: SplitOrientation = 'horizontal';

  private lastNonTxtLayoutMode: LayoutMode = 'split';
  private lastNonTxtSingleViewActivePanel: ActivePanel = 'editor';
  private lastNonTxtSplitOrientation: SplitOrientation = 'horizontal';

  constructor(
    private workspaceContainer: HTMLElement,
    private btnLayoutSplit: HTMLButtonElement,
    private btnLayoutSingle: HTMLButtonElement,
    private editorPanel: HTMLElement,
    private previewPanel: HTMLElement
  ) {}

  setFormat(format: EditorFormat): void {
    if (format === 'txt') {
      this.lastNonTxtLayoutMode = this.layoutMode;
      this.lastNonTxtSingleViewActivePanel = this.singleViewActivePanel;
      this.lastNonTxtSplitOrientation = this.splitOrientation;

      this.layoutMode = 'single';
      this.singleViewActivePanel = 'editor';
      this.btnLayoutSplit.disabled = true;
      this.btnLayoutSingle.disabled = true;
    } else {
      this.layoutMode = this.lastNonTxtLayoutMode;
      this.singleViewActivePanel = this.lastNonTxtSingleViewActivePanel;
      this.splitOrientation = this.lastNonTxtSplitOrientation;
      this.btnLayoutSplit.disabled = false;
      this.btnLayoutSingle.disabled = false;
    }

    this.updateLayoutUI();
  }

  handleSplitClick(currentFormat: EditorFormat): void {
    if (currentFormat === 'txt') return;

    if (this.layoutMode === 'split') {
      this.splitOrientation = this.splitOrientation === 'horizontal' ? 'vertical' : 'horizontal';
    } else {
      this.layoutMode = 'split';
      this.splitOrientation = 'horizontal';
    }
    this.resetLayoutRatio();
    this.updateLayoutUI();
  }

  handleSingleClick(currentFormat: EditorFormat): void {
    if (currentFormat === 'txt') return;

    if (this.layoutMode === 'single') {
      this.singleViewActivePanel = this.singleViewActivePanel === 'editor' ? 'preview' : 'editor';
    } else {
      this.layoutMode = 'single';
      this.singleViewActivePanel = 'editor';
    }
    this.updateLayoutUI();
  }

  resetLayoutRatio(): void {
    this.editorPanel.style.flex = '1';
    this.previewPanel.style.flex = '1';
  }

  updateLayoutUI(): void {
    this.workspaceContainer.classList.remove('single-view', 'preview-only', 'split-vertical');
    this.btnLayoutSplit.classList.remove('active');
    this.btnLayoutSingle.classList.remove('active');

    if (this.layoutMode === 'split') {
      this.btnLayoutSplit.classList.add('active');
      if (this.splitOrientation === 'vertical') {
        this.workspaceContainer.classList.add('split-vertical');
        this.btnLayoutSplit.textContent = 'Split View ↕';
      } else {
        this.btnLayoutSplit.textContent = 'Split View ↔';
      }
    } else {
      this.btnLayoutSplit.textContent = 'Split View';
      this.btnLayoutSingle.classList.add('active');
      this.workspaceContainer.classList.add('single-view');
      if (this.singleViewActivePanel === 'preview') {
        this.workspaceContainer.classList.add('preview-only');
      }
    }
  }

  getLayoutMode(): LayoutMode {
    return this.layoutMode;
  }

  getSingleViewActivePanel(): ActivePanel {
    return this.singleViewActivePanel;
  }

  getSplitOrientation(): SplitOrientation {
    return this.splitOrientation;
  }
}
