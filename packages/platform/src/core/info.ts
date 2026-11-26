import type { OperatingSystem, PlatformInfo, StorageMode } from '../types';

/** Best-effort OS from the user agent (web and Tauri webviews). */
export function detectOperatingSystem(nav: {
  platform?: string;
  userAgent?: string;
  userAgentData?: { platform?: string };
}): OperatingSystem {
  const text = `${nav.userAgentData?.platform ?? ''} ${nav.platform ?? ''} ${nav.userAgent ?? ''}`;
  if (/mac|iphone|ipad/i.test(text)) return 'macos';
  if (/win/i.test(text)) return 'windows';
  if (/linux|x11|cros/i.test(text)) return 'linux';
  return 'other';
}

export function createPlatformInfo(
  os: OperatingSystem,
  storageMode: StorageMode,
  version: string | null,
): PlatformInfo {
  return {
    os,
    storageMode,
    primaryModifier: os === 'macos' ? 'meta' : 'ctrl',
    dialogButtonOrder: os === 'windows' ? 'default-first' : 'default-last',
    version,
  };
}

export type CloseDialogButton = 'save' | 'dontSave' | 'cancel';

/** Order of the buttons in "Save changes?" (schil.md §7). */
export function orderCloseDialogButtons(os: OperatingSystem): readonly CloseDialogButton[] {
  return createPlatformInfo(os, 'native', null).dialogButtonOrder === 'default-first'
    ? ['save', 'dontSave', 'cancel']
    : ['dontSave', 'cancel', 'save'];
}
