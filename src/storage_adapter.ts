import { invoke } from '@tauri-apps/api/core';

export interface AppConfig {
  theme_style?: string;
  theme_mode?: string;
}

export interface StorageAdapter {
  readFile(path: string): Promise<string>;
  writeFile(path: string, content: string): Promise<void>;
  loadConfig(): Promise<AppConfig>;
  saveConfig(config: AppConfig): Promise<void>;
  openFileDialog(): Promise<{ path: string } | null>;
  saveFileDialog(content: string, defaultName: string): Promise<string | null>;
  openLocalFileInNewWindow(currentPath: string | null, targetPath: string): Promise<void>;
  getPendingFile(): Promise<string | null>;
}

export class TauriStorageAdapter implements StorageAdapter {
  async readFile(path: string): Promise<string> {
    return invoke<string>('read_file', { path });
  }

  async writeFile(path: string, content: string): Promise<void> {
    return invoke('write_file', { path, content });
  }

  async loadConfig(): Promise<AppConfig> {
    return invoke<AppConfig>('load_config');
  }

  async saveConfig(config: AppConfig): Promise<void> {
    return invoke('save_config', { config });
  }

  async openFileDialog(): Promise<{ path: string } | null> {
    return invoke<{ path: string } | null>('open_file_dialog');
  }

  async saveFileDialog(content: string, defaultName: string): Promise<string | null> {
    return invoke<string | null>('save_file_dialog', { content, defaultName });
  }

  async openLocalFileInNewWindow(currentPath: string | null, targetPath: string): Promise<void> {
    return invoke('open_local_file_in_new_window', { currentPath, targetPath });
  }

  async getPendingFile(): Promise<string | null> {
    return invoke<string | null>('get_pending_file');
  }
}

export class InMemoryStorageAdapter implements StorageAdapter {
  private files = new Map<string, string>();
  private config: AppConfig = { theme_style: 'Minimalism', theme_mode: 'light' };
  private pendingFile: string | null = null;

  async readFile(path: string): Promise<string> {
    const val = this.files.get(path);
    if (val === undefined) {
      throw new Error(`File not found: ${path}`);
    }
    return val;
  }

  async writeFile(path: string, content: string): Promise<void> {
    this.files.set(path, content);
  }

  async loadConfig(): Promise<AppConfig> {
    return this.config;
  }

  async saveConfig(config: AppConfig): Promise<void> {
    this.config = { ...this.config, ...config };
  }

  async openFileDialog(): Promise<{ path: string } | null> {
    return null;
  }

  async saveFileDialog(content: string, defaultName: string): Promise<string | null> {
    const path = `mock-path/${defaultName}`;
    this.files.set(path, content);
    return path;
  }

  async openLocalFileInNewWindow(_currentPath: string | null, targetPath: string): Promise<void> {
    this.pendingFile = targetPath;
  }

  async getPendingFile(): Promise<string | null> {
    return this.pendingFile;
  }
}
