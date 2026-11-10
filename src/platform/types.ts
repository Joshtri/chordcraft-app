export interface FileFilter {
  name: string;
  /** Without the dot: ["chordcraft"] */
  extensions: string[];
}

export interface SaveTextFileOptions {
  suggestedName: string;
  contents: string;
  mimeType: string;
  filters: FileFilter[];
}

export interface OpenedFile {
  name: string;
  contents: string;
}

/**
 * The only things that differ between the website and the desktop app.
 * Everything else (storage, drawing, printing) is shared code.
 */
export interface Platform {
  kind: 'web' | 'desktop';
  /** Resolves false when the person cancels. */
  saveTextFile(options: SaveTextFileOptions): Promise<boolean>;
  /** Resolves null when the person cancels. */
  openTextFile(filters: FileFilter[]): Promise<OpenedFile | null>;
  print(): Promise<void>;
}
