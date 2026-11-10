import { isTauri } from '@tauri-apps/api/core';
import type { Platform } from './types';

let platform: Promise<Platform> | undefined;

/** Picks the web or desktop implementation once. Tauri code only loads on desktop. */
export function getPlatform(): Promise<Platform> {
  platform ??= isTauri()
    ? import('./tauri').then((m) => m.tauriPlatform)
    : import('./web').then((m) => m.webPlatform);
  return platform;
}

export type { FileFilter, Platform } from './types';
