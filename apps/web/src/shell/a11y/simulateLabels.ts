import { supportLabelKey } from '@qti3-editor/editor';
import { editorT } from '../editorTexts';

/** The author-facing name of a card support (`sign-language`, `ext:own`). */
export function supportLabel(support: string): string {
  const { key, params } = supportLabelKey(support);
  return editorT(key, params);
}

import type { PresetId } from './simulate';

export const PRESET_KEY = {
  nothing: 'a11y.simulate.preset.nothing',
  signTts: 'a11y.simulate.preset.signTts',
  screenReader: 'a11y.simulate.preset.screenReader',
  secondLanguage: 'a11y.simulate.preset.secondLanguage',
  dyslexia: 'a11y.simulate.preset.dyslexia',
} as const satisfies Record<PresetId, string>;

export const READER_KEY = {
  '': 'a11y.simulate.reader.none',
  'computer-read-aloud': 'a11y.simulate.reader.tts',
  'screen-reader': 'a11y.simulate.reader.screenReader',
} as const;

/** Languages offered for "the student prefers" (the alternatives are chosen by language). */
export const SIM_LANGS = ['en-GB', 'es', 'nl', 'de', 'fr', 'ar', 'tr'] as const;
