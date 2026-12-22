import { describe, it, expect, beforeEach } from 'vitest';
import { applyTheme } from './theme';

describe('Theme switcher', () => {
  beforeEach(() => {
    document.body.className = '';
    document.body.removeAttribute('data-theme-mode');
  });

  it('should apply Minimalism Light theme correctly', () => {
    applyTheme('Minimalism', 'Light');

    expect(document.body.classList.contains('theme-minimalism')).toBe(true);
    expect(document.body.getAttribute('data-theme-mode')).toBe('light');
  });

  it('should apply NeoBrutalism Dark theme correctly', () => {
    applyTheme('NeoBrutalism', 'Dark');

    expect(document.body.classList.contains('theme-neobrutalism')).toBe(true);
    expect(document.body.getAttribute('data-theme-mode')).toBe('dark');
  });

  it('should fallback to Minimalism Light for invalid input styles or modes', () => {
    applyTheme('BrokenStyle', 'BrokenMode');

    expect(document.body.classList.contains('theme-minimalism')).toBe(true);
    expect(document.body.getAttribute('data-theme-mode')).toBe('light');
  });

  it('should apply Paper, Neumorphism, and Cyberpunk themes', () => {
    applyTheme('Paper', 'Light');
    expect(document.body.classList.contains('theme-paper')).toBe(true);
    expect(document.body.getAttribute('data-theme-mode')).toBe('light');

    applyTheme('Neumorphism', 'Dark');
    expect(document.body.classList.contains('theme-neumorphism')).toBe(true);
    expect(document.body.classList.contains('theme-paper')).toBe(false);
    expect(document.body.getAttribute('data-theme-mode')).toBe('dark');

    applyTheme('Cyberpunk', 'Dark');
    expect(document.body.classList.contains('theme-cyberpunk')).toBe(true);
    expect(document.body.classList.contains('theme-neumorphism')).toBe(false);
    expect(document.body.getAttribute('data-theme-mode')).toBe('dark');
  });
});
