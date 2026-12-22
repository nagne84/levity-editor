import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { PreviewSync } from './preview_sync';

describe('PreviewSync', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('cancels work for a document that is no longer active', () => {
    const render = vi.fn();
    const sync = new PreviewSync(render);
    sync.updateContent('old document', false);
    sync.cancel();
    vi.advanceTimersByTime(1000);
    expect(render).not.toHaveBeenCalled();
  });

  it('allows the same text to render in a newly opened document', () => {
    const render = vi.fn();
    const sync = new PreviewSync(render);
    sync.updateContent('same text', false);
    vi.advanceTimersByTime(250);
    sync.cancel();
    sync.updateContent('same text', false);
    vi.advanceTimersByTime(250);
    expect(render).toHaveBeenCalledTimes(2);
  });

  it('should trigger render after 250ms for plain markdown without Mermaid', () => {
    const onRenderMock = vi.fn();
    const sync = new PreviewSync(onRenderMock);

    sync.updateContent('# Hello', false);

    vi.advanceTimersByTime(200);
    expect(onRenderMock).not.toHaveBeenCalled();

    vi.advanceTimersByTime(50);
    expect(onRenderMock).toHaveBeenCalledWith('# Hello');
    expect(onRenderMock).toHaveBeenCalledTimes(1);
  });

  it('should trigger render after 800ms for markdown with Mermaid', () => {
    const onRenderMock = vi.fn();
    const sync = new PreviewSync(onRenderMock);

    sync.updateContent('```mermaid\nflowchart\n```', true);

    vi.advanceTimersByTime(700);
    expect(onRenderMock).not.toHaveBeenCalled();

    vi.advanceTimersByTime(100);
    expect(onRenderMock).toHaveBeenCalledWith('```mermaid\nflowchart\n```');
  });

  it('should trigger immediately and cancel debounce when triggerImmediately is called', () => {
    const onRenderMock = vi.fn();
    const sync = new PreviewSync(onRenderMock);

    sync.updateContent('# Fast', false);

    vi.advanceTimersByTime(100);
    expect(onRenderMock).not.toHaveBeenCalled();

    sync.triggerImmediately('# Fast');
    expect(onRenderMock).toHaveBeenCalledWith('# Fast');
    expect(onRenderMock).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(250);
    expect(onRenderMock).toHaveBeenCalledTimes(1);
  });

  it('refreshes the current file even when no edit has been debounced yet', () => {
    const render = vi.fn();
    const sync = new PreviewSync(render);
    sync.triggerImmediately('# Newly opened file');
    sync.updateContent('', false);
    vi.advanceTimersByTime(250);

    expect(render.mock.calls).toEqual([['# Newly opened file'], ['']]);
  });
});
