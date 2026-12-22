import { describe, it, expect } from 'vitest';
import { detectFormat, isLocalFileLink } from './format_helper';

describe('format_helper - detectFormat', () => {
  it('should detect md extension as md', () => {
    expect(detectFormat('document.md')).toBe('md');
    expect(detectFormat('PATH/TO/FILE.MD')).toBe('md');
  });

  it('should detect json and jsonc extensions', () => {
    expect(detectFormat('data.json')).toBe('json');
    expect(detectFormat('config.jsonc')).toBe('jsonc');
    expect(detectFormat('PATH/TO/SETTINGS.JSONC')).toBe('jsonc');
  });

  it('should detect html and htm extensions as html', () => {
    expect(detectFormat('index.html')).toBe('html');
    expect(detectFormat('template.htm')).toBe('html');
  });

  it('should fallback to txt for other extensions', () => {
    expect(detectFormat('script.js')).toBe('txt');
    expect(detectFormat('style.css')).toBe('txt');
    expect(detectFormat('readme')).toBe('txt');
  });
});

describe('format_helper - isLocalFileLink', () => {
  it('should return false for web and mail links', () => {
    expect(isLocalFileLink('http://google.com')).toBe(false);
    expect(isLocalFileLink('https://github.com')).toBe(false);
    expect(isLocalFileLink('mailto:test@example.com')).toBe(false);
    expect(isLocalFileLink('tel:010-0000-0000')).toBe(false);
  });

  it('should return true for relative local txt, md, json, jsonc files', () => {
    expect(isLocalFileLink('./notes.md')).toBe(true);
    expect(isLocalFileLink('../package.json')).toBe(true);
    expect(isLocalFileLink('./settings.jsonc')).toBe(true);
    expect(isLocalFileLink('info.txt')).toBe(true);
  });

  it('should return true for relative local html, htm files', () => {
    expect(isLocalFileLink('./index.html')).toBe(true);
    expect(isLocalFileLink('../docs/setup.htm')).toBe(true);
  });

  it('should handle queries and hashes in links correctly', () => {
    expect(isLocalFileLink('index.html?param=value#section')).toBe(true);
    expect(isLocalFileLink('document.md#header')).toBe(true);
  });

  it('should return false for unsupported formats', () => {
    expect(isLocalFileLink('image.png')).toBe(false);
    expect(isLocalFileLink('script.js')).toBe(false);
  });
});
