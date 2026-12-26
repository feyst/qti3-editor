import type { RowTrace } from '@qti3-editor/editor';
import { rp } from '@qti3-editor/qti-model';
import { editorT } from '../editorTexts';

type Value = rp.Value;

/** A value in formula notation: TRUE/FALSE, #option, "text", 1.0, NULL (scoring.md 7.3, `fmtValF`). */
export function fmtValue(v: Value | undefined): string {
  if (v === null || v === undefined) return 'NULL';
  if (v.cardinality === 'record') {
    return `{${Object.entries(v.value)
      .map(([k, f]) => `${k}: ${rp.formatScalar(f.baseType, f.value)}`)
      .join(', ')}}`;
  }
  const one = (x: rp.Scalar): string => {
    const t = rp.formatScalar(v.baseType, x);
    if (v.baseType === 'boolean') return x ? 'TRUE' : 'FALSE';
    if (v.baseType === 'identifier') return `#${t}`;
    if (v.baseType === 'float' && /^-?\d+$/.test(t)) return `${t}.0`;
    if (v.baseType === 'string') return `"${t.replace(/"/g, '""')}"`;
    return t;
  };
  if (v.cardinality === 'single') return one(v.value);
  const [open, close] = v.cardinality === 'ordered' ? ['⟨', '⟩'] : ['{', '}'];
  return `${open}${v.value.map(one).join(', ')}${close}`;
}

/** A number as a teacher reads it, in the language of the app: "2", "1.5" ("1,5" in Dutch). */
export const fmtNumber = (n: number, language: string): string =>
  new Intl.NumberFormat(language, { maximumFractionDigits: 6, useGrouping: false }).format(n);

/** An outcome of Try scoring: numbers as the points table writes them, the rest in formula notation. */
export function fmtOutcome(v: Value | undefined, language: string): string {
  if (
    v?.cardinality === 'single' &&
    (v.baseType === 'float' || v.baseType === 'integer') &&
    typeof v.value === 'number'
  )
    return fmtNumber(v.value, language);
  return fmtValue(v);
}

const isTrue = (v: Value | undefined): boolean =>
  v?.cardinality === 'single' && v.baseType === 'boolean' && v.value === true;

/** Text of one cell of a trace column, and the same for the row name (scoring.md section 8 table). */
export function traceText(
  t: RowTrace | undefined,
  kind: 'branch' | 'rule',
  isElse: boolean,
  tr: (key: string) => string,
): { cell: string; sr: string } {
  const none = { cell: '·', sr: tr('notReached') };
  if (!t) return none;
  switch (t.st) {
    case 'taken':
      return isElse
        ? { cell: tr('yes'), sr: tr('yesSr') }
        : {
            cell: editorT('editor.arrowPair', { from: fmtValue(t.v), to: tr('yes') }),
            sr: `${fmtValue(t.v)}, ${tr('yes')}`,
          };
    case 'skipped':
      return t.v === null || t.v === undefined
        ? { cell: tr('nullNo'), sr: tr('nullNo') }
        : {
            cell: editorT('editor.arrowPair', { from: fmtValue(t.v), to: tr('no') }),
            sr: `${fmtValue(t.v)}, ${tr('no')}`,
          };
    case 'notreached':
      return none;
    case 'exit':
      return { cell: tr('stops'), sr: tr('stops') };
    case 'draft':
      return { cell: '–', sr: tr('draft') };
    case 'skip':
      return { cell: tr('otherFile'), sr: tr('otherFile') };
    case 'done':
      return t.v === undefined
        ? { cell: kind === 'rule' ? '✓' : '·', sr: tr('ran') }
        : { cell: `= ${fmtValue(t.v)}`, sr: fmtValue(t.v) };
  }
}

export { isTrue };
