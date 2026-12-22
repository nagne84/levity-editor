import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryStorageAdapter, AppConfig } from './storage_adapter';

describe('StorageAdapter', () => {
  let adapter: InMemoryStorageAdapter;

  beforeEach(() => {
    adapter = new InMemoryStorageAdapter();
  });

  it('should successfully read and write dummy files in-memory', async () => {
    const filePath = 'documents/hello.md';
    const fileContent = '# Hello levity-editor';

    await expect(adapter.readFile(filePath)).rejects.toThrow('File not found');
    await adapter.writeFile(filePath, fileContent);
    expect(await adapter.readFile(filePath)).toBe(fileContent);
  });

  it('should read and write theme configurations persistently in memory', async () => {
    const defaultConfig = await adapter.loadConfig();
    expect(defaultConfig.theme_style).toBe('Minimalism');
    expect(defaultConfig.theme_mode).toBe('light');

    const newConfig: AppConfig = {
      theme_style: 'NeoBrutalism',
      theme_mode: 'dark',
    };
    await adapter.saveConfig(newConfig);

    const updatedConfig = await adapter.loadConfig();
    expect(updatedConfig.theme_style).toBe('NeoBrutalism');
    expect(updatedConfig.theme_mode).toBe('dark');
  });

  it('should simulate saveFileDialog and allocate dummy path in memory', async () => {
    const content = '{"name": "test"}';
    const allocatedPath = await adapter.saveFileDialog(content, 'project.json');

    expect(allocatedPath).toBe('mock-path/project.json');
    expect(await adapter.readFile(allocatedPath!)).toBe(content);
  });
});
