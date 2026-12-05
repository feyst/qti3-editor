import type { TemplateVariable } from '@qti3-editor/editor';
import { editorT } from '../editorTexts';

/** What a variable is, as the author reads it: "a whole number from 2 to 9". */
export function saysOf(v: Pick<TemplateVariable, 'kind' | 'formula'>): string {
  const k = v.kind;
  if (k?.kind === 'integer')
    return editorT(k.step === 1 ? 'template.says.integer' : 'template.says.integerStep', {
      min: k.min,
      max: k.max,
      step: k.step,
    });
  if (k?.kind === 'decimal')
    return editorT('template.says.decimal', { min: k.min, max: k.max, decimals: k.decimals });
  if (k?.kind === 'words') return editorT('template.says.words', { words: k.words.join(', ') });
  return v.formula
    ? editorT('template.says.formula', { formula: v.formula })
    : editorT('template.says.own');
}
