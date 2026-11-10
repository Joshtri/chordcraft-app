import { open, save } from '@tauri-apps/plugin-dialog';
import { readTextFile, writeTextFile } from '@tauri-apps/plugin-fs';
import type { Platform } from './types';

/**
 * Desktop version: native Save/Open dialogs. A path picked in a dialog is
 * automatically allowed for the fs plugin, so no extra file scope is needed.
 */
export const tauriPlatform: Platform = {
  kind: 'desktop',

  async saveTextFile({ suggestedName, contents, filters }) {
    const path = await save({ defaultPath: suggestedName, filters });
    if (!path) return false;
    await writeTextFile(path, contents);
    return true;
  },

  async openTextFile(filters) {
    const path = await open({ multiple: false, directory: false, filters });
    if (!path) return null;
    const contents = await readTextFile(path);
    return { name: path.split(/[\\/]/).pop() ?? path, contents };
  },

  async print() {
    window.print();
  },
};
