import type { Translate } from './types';

/** A text between the quotation marks of the language of the app: “x”, „x“, « x », 「x」. */
export const quoted = (t: Translate, text: string): string => t('editor.quoted', { text });
