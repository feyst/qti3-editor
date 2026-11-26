/**
 * Tauri implementation of the platform interface (ADR 0004), with the official `fs` and
 * `dialog` plugins. Only bundled in the Tauri build (`vite build --mode tauri`).
 */
import type { Platform } from '../types';
import { createTauriPlatformWith, type TauriPlatformOptions } from './platform';
import { realDeps } from './real-deps';

export function createTauriPlatform(options: TauriPlatformOptions = {}): Platform {
  return createTauriPlatformWith(realDeps(), options);
}
export type { TauriPlatformOptions };
