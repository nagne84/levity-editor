import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { ZoomModal } from './zoom_modal';

describe('ZoomModal', () => {
  let modalEl: HTMLDivElement;
  let closeBtnEl: HTMLButtonElement;
  let zoomBodyEl: HTMLDivElement;
  let zoomContainerEl: HTMLDivElement;
  let zoomModal: ZoomModal;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0);
      return 0;
    });

    modalEl = document.createElement('div');
    closeBtnEl = document.createElement('button');
    zoomBodyEl = document.createElement('div');
    zoomContainerEl = document.createElement('div');

    zoomModal = new ZoomModal(modalEl, closeBtnEl, zoomBodyEl, zoomContainerEl);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should initialize with default states', () => {
    expect(zoomModal.isOpen()).toBe(false);
  });

  it('should open modal and insert parsed SVG safely', () => {
    const sampleSvg = '<svg id="test-svg"><g><rect width="10" height="10"/></g></svg>';
    zoomModal.open(`<pre class="mermaid">${sampleSvg}</pre>`);

    expect(zoomModal.isOpen()).toBe(true);
    expect(modalEl.style.display).toBe('flex');
    expect(modalEl.classList.contains('active')).toBe(true);

    const insertedSvg = zoomContainerEl.querySelector('svg');
    expect(insertedSvg).not.toBeNull();
    expect(insertedSvg?.getAttribute('id')).toBe('test-svg');
  });

  it('should close modal, clear SVG innerHTML after transition delay', () => {
    zoomModal.open('<svg id="test-svg"></svg>');
    expect(zoomModal.isOpen()).toBe(true);

    zoomModal.close();

    expect(zoomModal.isOpen()).toBe(false);
    expect(modalEl.classList.contains('active')).toBe(false);

    vi.advanceTimersByTime(300);

    expect(modalEl.style.display).toBe('none');
    expect(zoomContainerEl.innerHTML).toBe('');
  });
});
