/** Web platform (ADR 0004): File System Access in Chromium, downloads in Firefox and Safari. */
import { createWebPlatform } from '@qti3-editor/platform/web';
import { i18n } from '../../i18n';

export const platform = createWebPlatform({ translate: (key) => i18n.t(key) });
