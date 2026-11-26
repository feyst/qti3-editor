/** Tauri platform (ADR 0004). Only bundled in the Tauri build (`vite build --mode tauri`). */
import { createTauriPlatform } from '@qti3-editor/platform/tauri';
import { i18n } from '../../i18n';

export const platform = createTauriPlatform({ translate: (key) => i18n.t(key) });
