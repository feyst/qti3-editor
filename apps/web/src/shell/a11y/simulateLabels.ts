import { supportLabelKey } from '@qti3-editor/editor';
import { editorT } from '../editorTexts';

/** The author-facing name of a card support (`sign-language`, `ext:own`). */
export function supportLabel(support: string): string {
  const { key, params } = supportLabelKey(support);
  return editorT(key, params);
}
