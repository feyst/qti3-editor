import {
  attributesOf as xsdAttributesOf,
  checkAttributeValue,
  isDataAttributeName,
  type AttributeDescription,
  type SharedAttribute,
  type SharedAttributeGroup,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { MARK_SPECIFIC_ATTRS, MARK_TAGS, SECTION_TAGS, SPECIFIC_ATTRS } from './schema';

/**
 * The attributes shared by every content element (`id`, `class`, `lang`, `dir`, `aria-*`, `role`,
 * `data-ssml`, `data-*`, ...) read and written on any object of the page: a text block, a list item,
 * a table cell, an inline mark, an interaction, an audio or video object. What an element takes comes
 * from the XSD through `attributesOf` of the model (info§5.2#Data_ARIABase); this file keeps no table
 * of attributes, only the two things the XSD cannot say: which XML element a page node is, and where
 * the node keeps an attribute.
 *
 * A node keeps its attributes in one of three ways:
 * - `common`: `id`, `classes`, `lang`, `xmlLang`, `dir`, `label`, `role`, `aria`, `data`, `extra`
 *   (text blocks, lists, tables, images, marks);
 * - `xml`: the stored XML element, as a whole (interactions, `audio`/`video`, ...);
 * - `xmlAttrs`: a record of the attributes (gap match and hottext parts).
 *
 * ADR 0011: `aria-keyshorts` (the XSD typo of the empty elements) is kept when read and never
 * offered; `aria-keyshortcuts` on an empty element is written as `data-qti-aria-keyshortcuts`.
 * ADR 0016: the editor writes `lang`; `xml:lang` is shown only when the element has one.
 */

/** Anything that carries attributes: a node or a mark of the page. */
export interface AttributeHolder {
  readonly type: { readonly name: string };
  readonly attrs: Readonly<Record<string, unknown>>;
  /** True for a mark (not `mark`: a node has a method of that name) (`strong`, `link`, ...); false or absent for a node. */
  readonly isMark?: boolean;
}

/** The XML element of the page nodes that keep their attributes in the `common` form. */
const NODE_ELEMENTS: Readonly<Record<string, string>> = {
  paragraph: 'p',
  code_block: 'pre',
  address: 'address',
  blockquote: 'blockquote',
  horizontal_rule: 'hr',
  hard_break: 'br',
  bullet_list: 'ul',
  ordered_list: 'ol',
  list_item: 'li',
  definition_list: 'dl',
  definition_term: 'dt',
  definition_description: 'dd',
  table: 'table',
  table_caption: 'caption',
  table_colgroup: 'colgroup',
  table_col: 'col',
  table_head: 'thead',
  table_body: 'tbody',
  table_foot: 'tfoot',
  table_row: 'tr',
  table_cell: 'td',
  table_header: 'th',
  figure: 'figure',
  figcaption: 'figcaption',
  details: 'details',
  summary: 'summary',
  image: 'img',
  feedback_block: 'qti-feedback-block',
  feedback_inline: 'qti-feedback-inline',
  template_block: 'qti-template-block',
  template_inline: 'qti-template-inline',
  rubric_block: 'qti-rubric-block',
  // parts of gap match and hottext: their attributes are a record (`xmlAttrs`)
  gap_match_interaction: 'qti-gap-match-interaction',
  hottext_interaction: 'qti-hottext-interaction',
  qti_prompt: 'qti-prompt',
  gap_text: 'qti-gap-text',
  gap_img: 'qti-gap-img',
  gm_paragraph: 'p',
  ht_paragraph: 'p',
  gap: 'qti-gap',
  hottext: 'qti-hottext',
};

type Storage = 'common' | 'xml' | 'xmlAttrs';

function storageOf(holder: AttributeHolder): Storage {
  if (holder.isMark !== true && holder.attrs['xml'] !== undefined) return 'xml';
  if (holder.isMark !== true && holder.attrs['xmlAttrs'] !== undefined) return 'xmlAttrs';
  return 'common';
}

/** Attributes the node or mark keeps as a node attribute of the same name (`colspan`, `cite`, `open`, ...). */
const specificOf = (holder: AttributeHolder): readonly string[] =>
  (holder.isMark === true ? MARK_SPECIFIC_ATTRS : SPECIFIC_ATTRS)[holder.type.name] ?? [];

const xmlOf = (holder: AttributeHolder): XmlElement | null => {
  const xml = holder.attrs['xml'] as XmlElement | null | undefined;
  return xml?.kind === 'element' ? xml : null;
};

/**
 * The QTI element the node or mark is written as (`td`, `qti-choice-interaction`, `video`, ...), or
 * `undefined` for an object that is not an element with attributes (text, the document).
 */
export function elementNameOf(holder: AttributeHolder): string | undefined {
  if (holder.isMark === true) return MARK_TAGS[holder.type.name];
  if (storageOf(holder) === 'xml') return xmlOf(holder)?.name;
  // One node for `div`, `section`, `article`, ...: the tag says which (`SECTION_TAGS`).
  if (holder.type.name === 'section_block') return (holder.attrs['tag'] as string | null) ?? 'div';
  if (holder.type.name === 'heading') {
    const level = holder.attrs['level'];
    return typeof level === 'number' ? `h${String(level)}` : undefined;
  }
  return NODE_ELEMENTS[holder.type.name];
}

/** The name an attribute is written under: `aria-keyshortcuts` of an empty element goes to `data-qti-aria-keyshortcuts`. */
function writtenName(element: string, name: string): string {
  return name === 'aria-keyshortcuts' &&
    xsdAttributesOf(element)?.keyshortcuts === 'data-qti-aria-keyshortcuts'
    ? 'data-qti-aria-keyshortcuts'
    : name;
}

const commonSlot = (
  name: string,
): 'id' | 'classes' | 'lang' | 'xmlLang' | 'dir' | 'label' | 'role' | 'aria' | 'data' | 'extra' => {
  switch (name) {
    case 'id':
      return 'id';
    case 'class':
      return 'classes';
    case 'lang':
      return 'lang';
    case 'xml:lang':
      return 'xmlLang';
    case 'dir':
      return 'dir';
    case 'label':
      return 'label';
    case 'role':
      return 'role';
    default:
      if (name.startsWith('aria-')) return 'aria';
      if (name.startsWith('data-')) return 'data';
      return 'extra';
  }
};

/** The value of an attribute as written (`''` when the object does not have it). */
export function readAttribute(holder: AttributeHolder, name: string): string {
  const element = elementNameOf(holder);
  const written = element === undefined ? name : writtenName(element, name);
  switch (storageOf(holder)) {
    case 'xml':
      return xmlOf(holder)?.attributes[written] ?? '';
    case 'xmlAttrs':
      return (holder.attrs['xmlAttrs'] as Record<string, string> | undefined)?.[written] ?? '';
    case 'common': {
      if (specificOf(holder).includes(written))
        return (holder.attrs[written] as string | null | undefined) ?? '';
      const slot = commonSlot(written);
      const value = holder.attrs[slot];
      if (slot === 'classes') return ((value as string[] | undefined) ?? []).join(' ');
      if (slot === 'aria' || slot === 'data' || slot === 'extra')
        return (value as Record<string, string> | undefined)?.[written] ?? '';
      return (value as string | null | undefined) ?? '';
    }
  }
}

const without = (record: Readonly<Record<string, string>>, key: string): Record<string, string> =>
  Object.fromEntries(Object.entries(record).filter(([k]) => k !== key));

/**
 * The node attributes to give `setNodeAttrs` (or the mark) for one attribute set to `value`
 * (`''` removes it). Nothing is checked here; see {@link editAttribute}.
 */
export function attributePatch(
  holder: AttributeHolder,
  name: string,
  value: string,
): Record<string, unknown> {
  const element = elementNameOf(holder);
  const written = element === undefined ? name : writtenName(element, name);
  const put = (record: Readonly<Record<string, string>>): Record<string, string> =>
    value === '' ? without(record, written) : { ...record, [written]: value };
  switch (storageOf(holder)) {
    case 'xml': {
      const xml = xmlOf(holder);
      return xml
        ? { xml: { ...xml, attributes: put(xml.attributes as Record<string, string>) } }
        : {};
    }
    case 'xmlAttrs':
      return {
        xmlAttrs: put((holder.attrs['xmlAttrs'] as Record<string, string> | undefined) ?? {}),
      };
    case 'common': {
      if (specificOf(holder).includes(written)) return { [written]: value === '' ? null : value };
      const slot = commonSlot(written);
      if (slot === 'classes') return { classes: value.split(/\s+/).filter(Boolean) };
      if (slot === 'aria' || slot === 'data' || slot === 'extra')
        return { [slot]: put((holder.attrs[slot] as Record<string, string> | undefined) ?? {}) };
      return { [slot]: value === '' ? null : value };
    }
  }
}

/** One row of the Properties section. */
export interface SharedAttributeRow extends SharedAttribute {
  /** The value now, `''` when not set. */
  readonly value: string;
  /** The name the attribute is stored under (differs from `name` for `aria-keyshortcuts` on empty elements). */
  readonly storedAs: string;
}

export interface AttributeSection {
  /** The QTI element name. */
  readonly element: string;
  /** The shared attributes the element takes, in the order of the groups; the ones never offered only when they have a value. */
  readonly rows: readonly SharedAttributeRow[];
  /** Free `data-*` attributes the object has (not one of the rows). */
  readonly data: ReadonlyArray<{ readonly name: string; readonly value: string }>;
  /** The element takes free `data-*` attributes (XSD `anyAttribute`). */
  readonly dataAttributes: boolean;
}

const KEYSHORTCUTS: SharedAttribute = {
  name: 'aria-keyshortcuts',
  kind: 'string',
  group: 'aria',
  offered: true,
};

/**
 * What Properties shows for an object: the shared attributes of its element, with their values, and
 * the free `data-*` attributes it has. `undefined` for an object that is not an element.
 */
export function attributeSection(holder: AttributeHolder): AttributeSection | undefined {
  const element = elementNameOf(holder);
  const info = element === undefined ? undefined : xsdAttributesOf(element);
  if (element === undefined || !info) return undefined;
  const shared: SharedAttribute[] = [...info.shared];
  if (info.keyshortcuts === 'data-qti-aria-keyshortcuts') {
    const at = shared.reduce((n, a, i) => (a.group === 'aria' ? i + 1 : n), shared.length);
    shared.splice(at, 0, KEYSHORTCUTS);
  }
  const hasLang = shared.some((a) => a.name === 'lang');
  const rows = shared
    .map((a): SharedAttributeRow => ({
      ...a,
      value: readAttribute(holder, a.name),
      storedAs: writtenName(element, a.name),
    }))
    // The typo `aria-keyshorts` is kept when read, never offered (ADR 0011). `xml:lang` is offered
    // only where the element has no `lang` (ADR 0016 §1: the editor writes `lang` where it can, so
    // on `qti-item-body`, `qti-printed-variable` and the like it writes `xml:lang`).
    .filter((r) => (r.offered && (r.name !== 'xml:lang' || !hasLang)) || r.value !== '');
  const known = new Set(rows.map((r) => r.storedAs).concat(rows.map((r) => r.name)));
  const data = allDataNames(holder)
    .filter((n) => !known.has(n) && !isSharedDataName(n, info.shared))
    .map((name) => ({ name, value: readAttribute(holder, name) }));
  return { element, rows, data, dataAttributes: info.dataAttributes };
}

/**
 * The attributes of the element that are not shared ones (`headers`, `scope`, `cite`, `open`, `poster`,
 * ...), with their values: the "Specific to this element" rows of Properties (ADR 0055). Only for the
 * HTML elements of the content (`td`, `q`, `details`, `video`, ...); the `qti-` elements have their own
 * panels. The caller leaves out the ones another row of Properties already sets.
 */
export function ownAttributes(holder: AttributeHolder): SharedAttributeRow[] {
  const element = elementNameOf(holder);
  if (element === undefined) return [];
  return ownDescriptions(element).map((a): SharedAttributeRow => ({
    ...a,
    // Not one of the shared groups; the rows of this block are not grouped.
    group: 'own' as SharedAttributeGroup,
    offered: true,
    value: readAttribute(holder, a.name),
    storedAs: a.name,
  }));
}

/** The own attributes of an HTML element of the content as the XSD describes them (empty for a `qti-` element). */
export function ownDescriptions(element: string): readonly AttributeDescription[] {
  if (element.startsWith('qti-')) return [];
  const info = xsdAttributesOf(element);
  if (!info) return [];
  const shared = new Set(info.shared.map((a) => a.name));
  return info.all.filter(
    (a) => !shared.has(a.name) && !a.name.startsWith('data-') && commonSlot(a.name) === 'extra',
  );
}

/** The HTML elements the page can hold as a node or a mark, plus the media file elements (ADR 0055). */
export const ATTRIBUTE_ELEMENTS: readonly string[] = [
  ...new Set([
    ...SECTION_TAGS,
    ...Object.values(NODE_ELEMENTS),
    ...Object.values(MARK_TAGS),
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'audio',
    'video',
    'source',
  ]),
].filter((e) => !e.startsWith('qti-'));

const isSharedDataName = (name: string, shared: readonly SharedAttribute[]): boolean =>
  name === 'data-qti-aria-keyshortcuts' || shared.some((s) => s.name === name);

function allDataNames(holder: AttributeHolder): string[] {
  switch (storageOf(holder)) {
    case 'xml':
      return Object.keys(xmlOf(holder)?.attributes ?? {}).filter((n) => n.startsWith('data-'));
    case 'xmlAttrs':
      return Object.keys(
        (holder.attrs['xmlAttrs'] as Record<string, string> | undefined) ?? {},
      ).filter((n) => n.startsWith('data-'));
    case 'common':
      return Object.keys((holder.attrs['data'] as Record<string, string> | undefined) ?? {});
  }
}

/** The result of an edit: the patch to apply, or the reason the value was refused. */
export type AttributeEdit =
  | { readonly ok: true; readonly patch: Record<string, unknown> }
  | { readonly ok: false; readonly error: string };

/**
 * Checks `value` for `name` against the XSD (`checkAttributeValue`) and returns the patch, or the
 * error code (`invalid-enum-value`, `invalid-boolean`, `invalid-integer`, `invalid-number`,
 * `out-of-range`, `invalid-identifier`, `unknown-attribute`, `invalid-data-name`). An empty value
 * always removes the attribute. A name that is not a shared attribute is accepted only as a free
 * `data-*` attribute of an element that takes them (EXT-01).
 */
export function editAttribute(holder: AttributeHolder, name: string, value: string): AttributeEdit {
  const section = attributeSection({ ...holder });
  if (!section) return { ok: false, error: 'unknown-attribute' };
  if (value === '') return { ok: true, patch: attributePatch(holder, name, '') };
  const row =
    section.rows.find((r) => r.name === name) ?? ownAttributes(holder).find((r) => r.name === name);
  if (row) {
    // A span is a whole number of one or more (the XSD takes any `xs:int`; 0 or a negative one means nothing).
    if (
      row.group === ('own' as SharedAttributeGroup) &&
      SPANS.has(row.name) &&
      !/^[1-9]\d*$/.test(value)
    )
      return { ok: false, error: 'out-of-range' };
    const error = checkAttributeValue(describe(row), value);
    return error === undefined
      ? { ok: true, patch: attributePatch(holder, name, value) }
      : { ok: false, error };
  }
  if (name.startsWith('data-') && section.dataAttributes) {
    return isDataAttributeName(name)
      ? { ok: true, patch: attributePatch(holder, name, value) }
      : { ok: false, error: 'invalid-data-name' };
  }
  return { ok: false, error: 'unknown-attribute' };
}

const SPANS: ReadonlySet<string> = new Set(['colspan', 'rowspan', 'span']);

const describe = (row: SharedAttributeRow): AttributeDescription => row;

/** The groups of the rows in display order, only those that have a row. */
export function groupedRows(
  rows: readonly SharedAttributeRow[],
): Array<{ group: SharedAttributeGroup; rows: SharedAttributeRow[] }> {
  const out: Array<{ group: SharedAttributeGroup; rows: SharedAttributeRow[] }> = [];
  for (const row of rows) {
    const last = out[out.length - 1];
    if (last?.group === row.group) last.rows.push(row);
    else out.push({ group: row.group, rows: [row] });
  }
  return out;
}
