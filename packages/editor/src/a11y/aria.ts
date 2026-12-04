/**
 * The `aria-*` attributes and the roles the editor offers (ADR 0043, ADR 0008, ADR 0011).
 *
 * QTI 3.0.1 ASI gives every content element the same 46 `aria-*` attributes (`info§5.2#Data_ARIABase`,
 * XSD type `ARIABaseDType`). Empty elements (`img`, `br`, `hr`, ...) have `ARIABaseEmptyDType`, which
 * has a typo: `aria-keyshorts` instead of `aria-keyshortcuts`. ADR 0011: `aria-keyshorts` is never
 * offered (kept when read). `aria-keyshortcuts` on an empty element is not known to QTI there, so it is
 * written as `data-qti-aria-keyshortcuts` (`vocab§1.1.1.4`).
 *
 * The attribute names and value spaces below are read from the XSD (`imsqti_asiv3p0_v1p0.xsd`).
 */

export type AriaKind =
  | 'boolean'
  | 'enum'
  | 'tokens'
  | 'integer'
  | 'positive'
  | 'nonNegative'
  | 'decimal'
  | 'string'
  | 'idref'
  | 'idrefs';

export interface AriaAttribute {
  /** Short name without `aria-`. */
  readonly name: string;
  readonly kind: AriaKind;
  /** The allowed values of an `enum` or the tokens of `tokens`. */
  readonly options?: readonly string[];
}

const attr = (name: string, kind: AriaKind, options?: readonly string[]): AriaAttribute => ({
  name,
  kind,
  ...(options ? { options } : {}),
});

const TRI = ['true', 'false', 'undefined'] as const;

/** All 46 attributes, in the order of the XSD. */
export const ARIA_ATTRIBUTES: readonly AriaAttribute[] = [
  attr('controls', 'idrefs'),
  attr('describedby', 'idrefs'),
  attr('flowto', 'idrefs'),
  attr('label', 'string'),
  attr('labelledby', 'idrefs'),
  attr('level', 'positive'),
  attr('live', 'enum', ['off', 'polite', 'assertive']),
  attr('orientation', 'enum', ['vertical', 'horizontal']),
  attr('owns', 'idrefs'),
  attr('hidden', 'boolean'),
  attr('activedescendant', 'idref'),
  attr('atomic', 'boolean'),
  attr('autocomplete', 'enum', ['inline', 'list', 'both', 'none']),
  attr('busy', 'boolean'),
  attr('checked', 'enum', ['true', 'false', 'mixed', 'undefined']),
  attr('disabled', 'boolean'),
  attr('expanded', 'enum', TRI),
  attr('haspopup', 'boolean'),
  attr('invalid', 'enum', ['true', 'false', 'grammar', 'spelling']),
  attr('multiline', 'boolean'),
  attr('multiselectable', 'boolean'),
  attr('posinset', 'positive'),
  attr('pressed', 'enum', ['true', 'false', 'mixed', 'undefined']),
  attr('readonly', 'boolean'),
  attr('relevant', 'tokens', ['additions', 'removals', 'text', 'all']),
  attr('required', 'boolean'),
  attr('selected', 'enum', TRI),
  attr('setsize', 'integer'),
  attr('sort', 'enum', ['ascending', 'descending', 'none', 'other']),
  attr('valuemax', 'decimal'),
  attr('valuemin', 'decimal'),
  attr('valuenow', 'decimal'),
  attr('valuetext', 'string'),
  attr('modal', 'boolean'),
  attr('current', 'enum', [
    'page',
    'step',
    'location',
    'date',
    'time',
    'true',
    'false',
    'undefined',
  ]),
  attr('placeholder', 'string'),
  attr('colcount', 'nonNegative'),
  attr('rowcount', 'nonNegative'),
  attr('colindex', 'nonNegative'),
  attr('rowindex', 'nonNegative'),
  attr('colspan', 'nonNegative'),
  attr('rowspan', 'nonNegative'),
  attr('keyshortcuts', 'string'),
  attr('roledescription', 'string'),
  attr('errormessage', 'idref'),
  attr('details', 'idref'),
];

export type AriaName =
  | 'controls'
  | 'describedby'
  | 'flowto'
  | 'label'
  | 'labelledby'
  | 'level'
  | 'live'
  | 'orientation'
  | 'owns'
  | 'hidden'
  | 'activedescendant'
  | 'atomic'
  | 'autocomplete'
  | 'busy'
  | 'checked'
  | 'disabled'
  | 'expanded'
  | 'haspopup'
  | 'invalid'
  | 'multiline'
  | 'multiselectable'
  | 'posinset'
  | 'pressed'
  | 'readonly'
  | 'relevant'
  | 'required'
  | 'selected'
  | 'setsize'
  | 'sort'
  | 'valuemax'
  | 'valuemin'
  | 'valuenow'
  | 'valuetext'
  | 'modal'
  | 'current'
  | 'placeholder'
  | 'colcount'
  | 'rowcount'
  | 'colindex'
  | 'rowindex'
  | 'colspan'
  | 'rowspan'
  | 'keyshortcuts'
  | 'roledescription'
  | 'errormessage'
  | 'details';

/** Attributes with a row of their own in Properties › Accessibility (label, describedby, live, hidden). */
export const DEDICATED_ARIA: readonly AriaName[] = ['label', 'describedby', 'live', 'hidden'];

/** The attributes of the general list: all of them except the dedicated rows. */
export const GENERAL_ARIA: readonly AriaAttribute[] = ARIA_ATTRIBUTES.filter(
  (a) => !(DEDICATED_ARIA as readonly string[]).includes(a.name),
);

/** Document node types that are empty elements in QTI (`BaseSequenceEmpty`: `ARIABaseEmptyDType`). */
const EMPTY_ELEMENTS = new Set(['image', 'hard_break', 'horizontal_rule']);

export type AriaPlace = 'aria' | 'data';

/**
 * Where an attribute is written on this element: `aria` (`aria-<name>`) or `data`
 * (`data-qti-aria-<name>`, `vocab§1.1.1.4`) when QTI does not know it on the element.
 */
export function ariaPlace(nodeType: string, name: string): AriaPlace {
  return name === 'keyshortcuts' && EMPTY_ELEMENTS.has(nodeType) ? 'data' : 'aria';
}

export const ariaAttributeName = (name: string): string => `aria-${name}`;
export const dataAriaName = (name: string): string => `data-qti-aria-${name}`;

/** The name the attribute is written under on this element. */
export function writtenName(nodeType: string, name: string): string {
  return ariaPlace(nodeType, name) === 'data' ? dataAriaName(name) : ariaAttributeName(name);
}

/** The value of an attribute from the `aria` and `data` records of a node; `''` when not set. */
export function readAria(
  nodeType: string,
  aria: Readonly<Record<string, string>>,
  data: Readonly<Record<string, string>>,
  name: string,
): string {
  const record = ariaPlace(nodeType, name) === 'data' ? data : aria;
  return record[writtenName(nodeType, name)] ?? '';
}

/** New `aria` and `data` records with the attribute set (`''` removes it). The inputs are not changed. */
export function writeAria(
  nodeType: string,
  aria: Readonly<Record<string, string>>,
  data: Readonly<Record<string, string>>,
  name: string,
  value: string,
): { aria: Record<string, string>; data: Record<string, string> } {
  const key = writtenName(nodeType, name);
  const place = ariaPlace(nodeType, name);
  const put = (record: Readonly<Record<string, string>>) => {
    const next = Object.fromEntries(Object.entries(record).filter(([k]) => k !== key));
    if (value !== '') next[key] = value;
    return next;
  };
  return place === 'data'
    ? { aria: { ...aria }, data: put(data) }
    : { aria: put(aria), data: { ...data } };
}

// ---- values ---------------------------------------------------------------------------------

/** Is `value` a valid lexical value of the attribute? (For the UI: invalid text is not written.) */
export function validAriaValue(attribute: AriaAttribute, value: string): boolean {
  if (value === '') return true;
  switch (attribute.kind) {
    case 'boolean':
      return value === 'true' || value === 'false';
    case 'enum':
      return attribute.options?.includes(value) ?? false;
    case 'tokens':
      return value.split(/\s+/).every((t) => attribute.options?.includes(t));
    case 'positive':
      return /^\+?\d+$/.test(value) && Number(value) >= 1;
    case 'nonNegative':
      return /^\+?\d+$/.test(value);
    case 'integer':
      return /^[+-]?\d+$/.test(value);
    case 'decimal':
      return /^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(value);
    case 'idref':
      return /^[A-Za-z_][\w.-]*$/.test(value);
    case 'idrefs':
      return value.split(/\s+/).every((t) => /^[A-Za-z_][\w.-]*$/.test(t));
    case 'string':
      return true;
  }
}

// ---- roles ----------------------------------------------------------------------------------

/** ARIA-02: a heading takes only these roles (the Schematron says it for `h1`; the editor keeps all headings to it). */
export const HEADING_ROLES: readonly string[] = ['heading', 'tab', 'presentation'];

/**
 * The roles offered for an element (ARIA-01, ARIA-02): `source` takes none, a heading only
 * {@link HEADING_ROLES}, everything else all of `all`.
 */
export function allowedRoles(nodeType: string, all: readonly string[]): readonly string[] {
  if (nodeType === 'source') return [];
  if (nodeType === 'heading') return HEADING_ROLES;
  return all;
}

/** The values of `data-qti-a11y-content-role` (`vocab§1.1.1.5`); no attribute means a normal text. */
export const CONTENT_ROLES = ['screen-reader-orientation', 'long-description'] as const;
export const CONTENT_ROLE_ATTRIBUTE = 'data-qti-a11y-content-role';
