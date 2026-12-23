import {
  COMPLEX_TYPES,
  ELEMENTS,
  type AttributeInfo,
  type ComplexTypeInfo,
  type QtiElementName,
} from './generated/schema';
import { typeChain } from './schema-info';

/**
 * The attributes an element takes, read from the XSD (`generated/schema.ts`), and among them the
 * "shared" ones that every content element has in the same form: `id`, `class`, `label`, `lang`,
 * `xml:lang`, `dir`, the `aria-*` family and `role` (`info§5.2#Data_ARIABase`), the accessibility
 * attributes `data-catalog-idref`, `data-qti-suppress-tts` and `data-ssml`, and `xml:base`. One source
 * for a Properties section on any element (interactions, inline elements, `li`, `td`, `th`, `audio`,
 * `video`, ...), so the UI keeps no table of its own.
 *
 * - The shared set is what the base types of the XSD declare (`ARIABaseDType`, `ARIABaseEmptyDType`,
 *   `BaseSequence*DType`); an element's own attributes (`max-choices`, `src`, ...) are not in it.
 * - `data-*` (and other unprefixed names) are free where the XSD has `anyAttribute` (`##any`), see
 *   `ElementAttributes.dataAttributes`; a name is valid when `isDataAttributeName` says so (EXT-01).
 * - Empty elements (`img`, `br`, `hr`, ...) use `ARIABaseEmptyDType`, which has the typo
 *   `aria-keyshorts` for `aria-keyshortcuts` (ADR 0011): the typo is listed with `offered: false`
 *   (kept when read, never offered); the right name is not known to QTI there, so `keyshortcuts` says
 *   to write `data-qti-aria-keyshortcuts` (`vocab§1.1.1.4`).
 */

export type SharedAttributeGroup =
  | 'identity' // id, class, label
  | 'language' // lang, xml:lang, dir
  | 'aria' // role, aria-*
  | 'accessibility' // data-catalog-idref, data-qti-suppress-tts, data-ssml
  | 'base'; // xml:base

export interface AttributeDescription extends AttributeInfo {
  readonly name: string;
}

export interface SharedAttribute extends AttributeDescription {
  readonly group: SharedAttributeGroup;
  /** False for `aria-keyshorts` (XSD typo, ADR 0011): kept when read, never offered. */
  readonly offered: boolean;
}

export interface ElementAttributes {
  readonly element: string;
  /** Every attribute the XSD declares for the element, in declaration order (base types first). */
  readonly all: readonly AttributeDescription[];
  /** The shared ones, in the order of {@link SharedAttributeGroup}, then XSD order. */
  readonly shared: readonly SharedAttribute[];
  /** The XSD accepts unprefixed `data-*` attributes (and other names) on this element (`##any`). */
  readonly dataAttributes: boolean;
  /** The element has `ARIABaseEmptyDType`, the variant with the `aria-keyshorts` typo. */
  readonly emptyAriaVariant: boolean;
  /** Where a keyboard shortcut goes: `aria-keyshortcuts`, or `data-qti-aria-keyshortcuts` on empty elements. */
  readonly keyshortcuts: 'aria-keyshortcuts' | 'data-qti-aria-keyshortcuts' | undefined;
}

const SHARED_BASES = [
  'ARIABaseDType',
  'ARIABaseEmptyDType',
  'BaseSequenceDType',
  'BaseSequenceEmptyDType',
  'BaseSequenceXBaseDType',
  'BaseSequenceXBaseEmptyDType',
];

const GROUP_OF: Readonly<Record<string, SharedAttributeGroup>> = {
  id: 'identity',
  class: 'identity',
  label: 'identity',
  lang: 'language',
  'xml:lang': 'language',
  dir: 'language',
  'data-catalog-idref': 'accessibility',
  'data-qti-suppress-tts': 'accessibility',
  'data-ssml': 'accessibility',
  'xml:base': 'base',
};
const GROUP_ORDER: readonly SharedAttributeGroup[] = [
  'identity',
  'language',
  'aria',
  'accessibility',
  'base',
];

const types = COMPLEX_TYPES as Readonly<Record<string, ComplexTypeInfo | undefined>>;
const elements = ELEMENTS as Readonly<
  Record<string, { readonly types: readonly string[] } | undefined>
>;

const SHARED_NAMES: ReadonlySet<string> = new Set(
  SHARED_BASES.flatMap((t) => Object.keys(types[t]?.attributes ?? {})),
);

const groupOf = (name: string): SharedAttributeGroup | undefined =>
  name === 'role' || name.startsWith('aria-') ? 'aria' : GROUP_OF[name];

const cache = new Map<string, ElementAttributes | undefined>();

/**
 * The attributes of a QTI element (local name, e.g. `qti-choice-interaction`, `td`, `audio`), or
 * `undefined` for an unknown name. When a name has several XSD types (the same name in different
 * parents) the attributes of the first type count; the shared ones are the same in all of them.
 */
export function attributesOf(elementName: string): ElementAttributes | undefined {
  if (cache.has(elementName)) return cache.get(elementName);
  const typeName = elements[elementName]?.types[0];
  let result: ElementAttributes | undefined;
  if (typeName !== undefined && types[typeName]) {
    const chain = typeChain(typeName);
    const merged = new Map<string, AttributeInfo>();
    for (const t of [...chain].reverse())
      for (const [name, info] of Object.entries(t.attributes)) merged.set(name, info);
    const all = [...merged].map(([name, info]) => ({ name, ...info }));
    const shared = all
      .filter((a) => SHARED_NAMES.has(a.name) && groupOf(a.name) !== undefined)
      .map((a): SharedAttribute => ({
        ...a,
        group: groupOf(a.name) as SharedAttributeGroup,
        offered: a.name !== 'aria-keyshorts',
      }))
      .sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group));
    const emptyAriaVariant = merged.has('aria-keyshorts');
    const hasAria = shared.some((a) => a.group === 'aria');
    result = {
      element: elementName,
      all,
      shared,
      dataAttributes: chain.some((t) => t.anyAttribute === true && t.anyAttributeOther !== true),
      emptyAriaVariant,
      keyshortcuts: !hasAria
        ? undefined
        : emptyAriaVariant
          ? 'data-qti-aria-keyshortcuts'
          : 'aria-keyshortcuts',
    };
  }
  cache.set(elementName, result);
  return result;
}

/** The shared attributes of an element, or `[]` for an unknown one. */
export function sharedAttributesOf(elementName: string): readonly SharedAttribute[] {
  return attributesOf(elementName)?.shared ?? [];
}

/** Every QTI element name that has attributes declared (for tests and tools). */
export function elementNames(): QtiElementName[] {
  return Object.keys(elements) as QtiElementName[];
}

const NCNAME = /^[\p{L}_][\p{L}\p{N}_.\-·]*$/u;
const XML_NAME = /^[\p{L}_:][\p{L}\p{N}_:.\-·]*$/u;

/**
 * Whether `name` is a usable custom data attribute name (EXT-01): `data-` plus lower-case, a valid
 * XML name.
 */
export function isDataAttributeName(name: string): boolean {
  return /^data-[^A-Z]+$/.test(name) && XML_NAME.test(name);
}

const outOfRange = (info: AttributeDescription, n: number): boolean =>
  (info.min !== undefined && n < info.min) || (info.max !== undefined && n > info.max);

/**
 * Checks a value against what the XSD says for the attribute kind: enumeration, boolean, integer,
 * number, list of enumeration tokens (`aria-relevant`), identifier (`xs:ID`/NCName, also the IDREF attributes of `aria-*`),
 * an `xs:IDREFS` list (`aria-controls` ...) as ids. Returns a code
 * (`invalid-enum-value`, `invalid-boolean`, `invalid-integer`, `invalid-number`, `out-of-range` for
 * `min`/`max`, `invalid-identifier`)
 * or `undefined` when the value passes. Other kinds are not restricted here.
 */
export function checkAttributeValue(info: AttributeDescription, value: string): string | undefined {
  const v = value.trim();
  switch (info.kind) {
    case 'enum':
      return info.values && !info.values.includes(v) ? 'invalid-enum-value' : undefined;
    case 'boolean':
      return /^(true|false|1|0)$/.test(v) ? undefined : 'invalid-boolean';
    case 'integer':
      if (!/^[+-]?\d+$/.test(v)) return 'invalid-integer';
      return outOfRange(info, Number(v)) ? 'out-of-range' : undefined;
    case 'number':
      if (!/^([+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?|[+-]?INF|NaN)$/.test(v))
        return 'invalid-number';
      return outOfRange(info, Number(v)) ? 'out-of-range' : undefined;
    case 'list':
      if (info.itemKind === 'enum' && info.itemValues) {
        const words = new Set(info.itemValues.flatMap((x) => x.split(/\s+/)));
        return v.split(/\s+/).every((t) => t === '' || words.has(t))
          ? undefined
          : 'invalid-enum-value';
      }
      return undefined;
    case 'identifier':
      return NCNAME.test(v) ? undefined : 'invalid-identifier';
    default:
      // xs:IDREFS (aria-controls, -describedby, -flowto, -labelledby, -owns): one or more ids.
      if (info.integrity === 'idrefs')
        return v.split(/\s+/).every((t) => NCNAME.test(t)) ? undefined : 'invalid-identifier';
      return undefined;
  }
}
