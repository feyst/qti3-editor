import { cp } from '@qti3-editor/qti-model';
import { LIST_KEYS } from './listKeys';
import type { LabelTextKey } from './texts';

/**
 * Every line a label can have (variant C kaart §3, `md§2.7`), by LOM category. The editor writes a
 * line only when the model can: `supported` names the field of `cp.LomFields` behind it. The rest
 * of the table is the plan for what the model still has to learn (reported to model-pakket); such a
 * line is not offered, but one that arrives in a file is shown by its words as *Kept as it arrived*.
 *
 * `na`: the QTI profile advises against it (`md§2.7`); it is offered last, with that remark.
 */
export type LomCategory =
  | 'general'
  | 'lifeCycle'
  | 'metaMetadata'
  | 'technical'
  | 'educational'
  | 'rights'
  | 'relation'
  | 'annotation'
  | 'classification';

export interface LineDef {
  readonly key: string;
  readonly cat: LomCategory;
  /** The LOM element name. */
  readonly el: string;
  /** Text key of the line's name (`pkgLabel.line.<key>`). */
  readonly label: LabelTextKey;
  readonly na?: true;
  /** The `LomFields` member that holds it; `undefined`: the model cannot write it yet. */
  readonly supported?: 'version' | 'identifiers' | 'simple' | 'list';
  /** Shown on the card itself (not under *Add a line…*). */
  readonly common?: true;
}

/** The values a one-value card can write (`simpleLines.ts`); the rest of the table is a gap. */
const SIMPLE_VALUES: ReadonlySet<cp.LomLineValue> = new Set([
  'text',
  'texts',
  'localised',
  'localisedList',
  'vocabulary',
  'vocabularies',
  'boolean',
  'duration',
  'language',
  'languages',
]);

function defOf(line: cp.LomLine): LineDef {
  const supported: LineDef['supported'] =
    line.key === 'version'
      ? 'version'
      : line.key === 'otherId'
        ? 'identifiers'
        : SIMPLE_VALUES.has(line.value)
          ? 'simple'
          : LIST_KEYS.has(line.key)
            ? 'list'
            : undefined;
  return {
    key: line.key,
    cat: line.category,
    el: line.element.includes('/')
      ? line.element.slice(line.element.indexOf('/') + 1)
      : line.element,
    label: `line.${line.key}` as LabelTextKey,
    ...(line.notAdvised ? { na: true as const } : {}),
    ...(supported ? { supported } : {}),
    ...(line.common || line.key === 'format' ? { common: true as const } : {}),
  };
}

/** Every line of the table of the model (`cp.LOM_LINES`), as the label offers it. */
export const LINES: readonly LineDef[] = cp.LOM_LINES.map(defOf);

/** The rubrics of the *Add a line…* menu, in order. */
export const CATEGORIES: readonly LomCategory[] = [
  'general',
  'lifeCycle',
  'metaMetadata',
  'technical',
  'educational',
  'rights',
  'relation',
  'annotation',
  'classification',
];

/** The lines the model can write and that are not on the card itself. */
export const OFFERED: readonly LineDef[] = LINES.filter((d) => d.supported && !d.common);

/** The lines in the table that the model cannot write yet (reported as a gap). */
export const MODEL_GAPS: readonly LineDef[] = LINES.filter((d) => !d.supported && !d.common);

/** The line definition for an element met in a record (`cat`/`el`), the first one that names it. */
export function lineFor(cat: string, el: string): LineDef | undefined {
  return LINES.find((d) => d.cat === cat && d.el === el);
}
