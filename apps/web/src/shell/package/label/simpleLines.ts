import { cp } from '@qti3-editor/qti-model';
import type { ControlId } from '../../controls';
import { primaryKey, withText } from './model';

/**
 * The lines of *More lines* that are one value: a text, a choice from a LOM vocabulary, a plain
 * string or a yes/no. They are read from and written to the fields `LomExtraFields` of the model
 * (`cp/lom-extra.ts`). A field that may occur more than once (`coverage`, `location`, `context`…)
 * shows its first value; a write of it changes the first and leaves the others as they are
 * (the model keeps the rest of a record untouched, ADR 0013).
 */
export type Shape =
  | 'loc' // a text in the label's language (`Localised`)
  | 'locList' // the first of a list of such texts
  | 'str' // a plain string
  | 'strList' // the first of a list of plain strings
  | 'bool'; // yes / no

export type Vocabulary = keyof typeof cp.LOM_VOCABULARIES;

export interface SimpleSpec {
  readonly field: keyof cp.LomExtraFields;
  readonly shape: Shape;
  /** A choice from this vocabulary, else free text. */
  readonly vocab?: Vocabulary;
  readonly control: ControlId;
  /** A hint for free text (key of `pkgLabel`). */
  readonly hint?: 'hint.duration' | 'hint.age' | 'hint.language' | 'hint.size' | 'hint.address';
}

const SHAPE: Partial<Record<cp.LomLineValue, Shape>> = {
  text: 'str',
  texts: 'strList',
  localised: 'loc',
  localisedList: 'locList',
  vocabulary: 'str',
  vocabularies: 'strList',
  boolean: 'bool',
  duration: 'str',
  language: 'str',
  languages: 'strList',
};

const HINT: Partial<Record<string, SimpleSpec['hint']>> = {
  metaLang: 'hint.language',
  eduLanguage: 'hint.language',
  size: 'hint.size',
  location: 'hint.address',
  duration: 'hint.duration',
  time: 'hint.duration',
  age: 'hint.age',
};

/** The one-value lines, from the model's table `cp.LOM_LINES`; the cards of *More lines* are built from it. */
export const SIMPLE: Readonly<Record<string, SimpleSpec>> = Object.fromEntries(
  cp.LOM_LINES.flatMap((l) => {
    const shape = SHAPE[l.value];
    if (!shape || l.common || l.key === 'format' || l.key === 'version' || l.key === 'otherId')
      return [];
    const hint = HINT[l.key];
    const spec: SimpleSpec = {
      field: l.field as keyof cp.LomExtraFields,
      shape,
      ...(l.vocabulary
        ? { vocab: l.vocabulary }
        : l.value === 'boolean'
          ? { vocab: 'cost' as const }
          : {}),
      ...(hint ? { hint } : {}),
      control: `label.line.${l.key}` as ControlId,
    };
    return [[l.key, spec] as const];
  }),
);

/** Whether the value is a text per language (it then follows the language shown). */
export const isLocalised = (s: SimpleSpec): boolean => s.shape === 'loc' || s.shape === 'locList';

/** The value as the card shows it (`''` when the record has none); `key` is the language key of a localised text. */
export function readSimple(fields: cp.LomFields, s: SimpleSpec, key: string): string {
  const v: unknown = fields[s.field];
  switch (s.shape) {
    case 'loc':
      return (v as cp.Localised | undefined)?.[key] ?? '';
    case 'locList':
      return (v as readonly cp.Localised[] | undefined)?.[0]?.[key] ?? '';
    case 'str':
      return (v as string | undefined) ?? '';
    case 'strList':
      return (v as readonly string[] | undefined)?.[0] ?? '';
    case 'bool':
      return v === undefined ? '' : v === true ? 'yes' : 'no';
  }
}

/** The language key under which the first text of a localised field is shown. */
export function simpleKey(
  fields: cp.LomFields,
  s: SimpleSpec,
  content: string,
  view: string,
  other: boolean,
): string {
  if (!isLocalised(s)) return '';
  if (other) return view;
  const v: unknown = fields[s.field];
  const first =
    s.shape === 'locList'
      ? (v as readonly cp.Localised[] | undefined)?.[0]
      : (v as cp.Localised | undefined);
  return primaryKey(first ?? {}, content);
}

/** The patch that sets the line to `value` (an empty value removes it, the other values of a list stay). */
export function writeSimple(
  fields: cp.LomFields,
  s: SimpleSpec,
  key: string,
  value: string,
): cp.LomPatch {
  const v: unknown = fields[s.field];
  const clean = value.trim();
  switch (s.shape) {
    case 'loc': {
      const next = withText((v as cp.Localised | undefined) ?? {}, key, value);
      return { [s.field]: Object.keys(next).length === 0 ? undefined : next };
    }
    case 'locList': {
      const list = (v as readonly cp.Localised[] | undefined) ?? [];
      const first = withText(list[0] ?? {}, key, value);
      const next = Object.keys(first).length === 0 ? list.slice(1) : [first, ...list.slice(1)];
      return { [s.field]: next.length === 0 ? undefined : next };
    }
    case 'str':
      return { [s.field]: clean === '' ? undefined : clean };
    case 'strList': {
      const rest = ((v as readonly string[] | undefined) ?? []).slice(1);
      const next = clean === '' ? rest : [clean, ...rest];
      return { [s.field]: next.length === 0 ? undefined : next };
    }
    case 'bool':
      return { [s.field]: value === '' ? undefined : value === 'yes' };
  }
}
