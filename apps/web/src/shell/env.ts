import type { Platform, StorageMode } from '@qti3-editor/platform';
import type { Environment, Os, Runtime } from '@qti3-editor/ui';

export interface ShellEnvironment extends Environment {
  readonly storageMode: StorageMode;
  /** Desktop and Chromium write back to the file; Firefox and Safari keep a copy and download. */
  readonly canSaveInPlace: boolean;
  /** macOS desktop has the system menu bar instead of an in-window one. */
  readonly nativeMenu: boolean;
  /** A desktop build with the updater (Cargo feature `updater`): Help has "Check for updates…". */
  readonly updates: boolean;
}

const OS: Record<string, Os> = { windows: 'win', macos: 'mac', linux: 'linux' };

/**
 * Environment from the platform. In `e2e` builds `?env=runtime:tauri,os:mac` can override
 * runtime and native-menu so platform differences are testable in one browser.
 */
export function detectEnvironment(platform: Platform, search = ''): ShellEnvironment {
  const override = new Map<string, string>();
  if (import.meta.env.MODE === 'e2e') {
    for (const pair of (new URLSearchParams(search).get('env') ?? '').split(',')) {
      const [key, value] = pair.split(':');
      if (key && value) override.set(key, value);
    }
  }
  const os = OS[platform.info.os] ?? 'linux';
  const runtime: Runtime = override.get('runtime') === 'tauri' ? 'tauri' : platform.kind;
  return {
    os,
    runtime,
    storageMode: platform.storage.capabilities.mode,
    canSaveInPlace: platform.storage.capabilities.writeBack,
    nativeMenu: platform.menu.native || (runtime === 'tauri' && os === 'mac'),
    updates: platform.updates !== undefined,
  };
}
