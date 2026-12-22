import { describe, it, expect, beforeEach } from 'vitest';
import { LayoutManager } from './layout_manager';

describe('LayoutManager', () => {
  let workspaceContainer: HTMLElement;
  let btnLayoutSplit: HTMLButtonElement;
  let btnLayoutSingle: HTMLButtonElement;
  let editorPanel: HTMLElement;
  let previewPanel: HTMLElement;
  let layoutManager: LayoutManager;

  beforeEach(() => {
    workspaceContainer = document.createElement('div');
    btnLayoutSplit = document.createElement('button');
    btnLayoutSingle = document.createElement('button');
    editorPanel = document.createElement('div');
    previewPanel = document.createElement('div');

    layoutManager = new LayoutManager(
      workspaceContainer,
      btnLayoutSplit,
      btnLayoutSingle,
      editorPanel,
      previewPanel
    );
  });

  it('should initialize with default split horizontal layout', () => {
    expect(layoutManager.getLayoutMode()).toBe('split');
    expect(layoutManager.getSplitOrientation()).toBe('horizontal');
    expect(layoutManager.getSingleViewActivePanel()).toBe('editor');
  });

  it('should lock layout to single view and disable buttons when format is plain text', () => {
    layoutManager.setFormat('txt');

    expect(layoutManager.getLayoutMode()).toBe('single');
    expect(layoutManager.getSingleViewActivePanel()).toBe('editor');
    expect(btnLayoutSplit.disabled).toBe(true);
    expect(btnLayoutSingle.disabled).toBe(true);
    expect(workspaceContainer.classList.contains('single-view')).toBe(true);
    expect(workspaceContainer.classList.contains('preview-only')).toBe(false);
  });

  it('should restore previous split layout when switching back from txt to md', () => {
    expect(layoutManager.getLayoutMode()).toBe('split');

    layoutManager.setFormat('txt');
    expect(layoutManager.getLayoutMode()).toBe('single');

    layoutManager.setFormat('md');
    expect(layoutManager.getLayoutMode()).toBe('split');
    expect(btnLayoutSplit.disabled).toBe(false);
    expect(btnLayoutSingle.disabled).toBe(false);
  });

  it('should restore previous split layout when switching back from txt to html', () => {
    expect(layoutManager.getLayoutMode()).toBe('split');

    layoutManager.setFormat('txt');
    expect(layoutManager.getLayoutMode()).toBe('single');

    layoutManager.setFormat('html');
    expect(layoutManager.getLayoutMode()).toBe('split');
    expect(btnLayoutSplit.disabled).toBe(false);
    expect(btnLayoutSingle.disabled).toBe(false);
  });

  it('should restore previous split layout when switching back from txt to jsonc', () => {
    expect(layoutManager.getLayoutMode()).toBe('split');

    layoutManager.setFormat('txt');
    expect(layoutManager.getLayoutMode()).toBe('single');

    layoutManager.setFormat('jsonc');
    expect(layoutManager.getLayoutMode()).toBe('split');
    expect(btnLayoutSplit.disabled).toBe(false);
    expect(btnLayoutSingle.disabled).toBe(false);
  });

  it('should toggle orientation and reset ratio when split view is active and split clicked again', () => {
    layoutManager.handleSplitClick('md');
    expect(layoutManager.getSplitOrientation()).toBe('vertical');
    expect(workspaceContainer.classList.contains('split-vertical')).toBe(true);

    layoutManager.handleSplitClick('md');
    expect(layoutManager.getSplitOrientation()).toBe('horizontal');
    expect(workspaceContainer.classList.contains('split-vertical')).toBe(false);
  });

  it('should toggle single active panel between editor and preview when single view is active', () => {
    layoutManager.handleSingleClick('md');
    expect(layoutManager.getLayoutMode()).toBe('single');
    expect(layoutManager.getSingleViewActivePanel()).toBe('editor');

    layoutManager.handleSingleClick('md');
    expect(layoutManager.getSingleViewActivePanel()).toBe('preview');
    expect(workspaceContainer.classList.contains('preview-only')).toBe(true);
  });

  it('should reset panel flex ratios to 5:5 (1:1) when resetLayoutRatio is called', () => {
    editorPanel.style.flex = '0.3';
    previewPanel.style.flex = '0.7';

    layoutManager.resetLayoutRatio();

    expect(editorPanel.style.flex).toContain('1');
    expect(previewPanel.style.flex).toContain('1');
  });
});
