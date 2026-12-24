import {
  createElement,
  parseXml,
  QTI_ASI_NAMESPACE,
  serializeXml,
  text,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import { elementsOf, textOf, withAttr, withChildren } from './model';

/**
 * Pure helpers on the XML of a portable custom interaction (overige.md section 2.6, 6, 7.6). The
 * PCI is not a typed model written out again: the element keeps everything it has (comments,
 * unknown attributes and elements, spaces) and a change replaces only the part it is about.
 */

export const PCI = 'qti-portable-custom-interaction';
const MODULES = 'qti-interaction-modules';
const MODULE = 'qti-interaction-module';
const MARKUP = 'qti-interaction-markup';

/** Order of the children (XSD): prompt, modules, markup, template variables, context variables, ... */
const CHILD_ORDER = [
  'qti-prompt',
  MODULES,
  MARKUP,
  'qti-template-variable',
  'qti-context-variable',
  'qti-stylesheet',
  'qti-catalog-info',
];

export interface PciModule {
  id: string;
  primary: string;
  fallback: string;
}

export interface PciInfo {
  type: string;
  module: string;
  modules: PciModule[];
  hasModules: boolean;
  primaryConfiguration: string;
  secondaryConfiguration: string;
  /** ADR 0010: the attribute of the Implementation Guide that the XSD does not know. */
  fallbackConfiguration: string;
  templateVariables: string[];
  contextVariables: string[];
  sheets: number;
  classes: string;
}

const attr = (el: XmlElement, name: string): string => el.attributes[name] ?? '';

export function pciInfo(xml: XmlElement): PciInfo {
  const list = elementsOf(xml, MODULES)[0];
  return {
    type: attr(xml, 'custom-interaction-type-identifier'),
    module: attr(xml, 'module'),
    modules: list
      ? elementsOf(list, MODULE).map((m) => ({
          id: attr(m, 'id'),
          primary: attr(m, 'primary-path'),
          fallback: attr(m, 'fallback-path'),
        }))
      : [],
    hasModules: list !== undefined,
    primaryConfiguration: list ? attr(list, 'primary-configuration') : '',
    secondaryConfiguration: list ? attr(list, 'secondary-configuration') : '',
    fallbackConfiguration: list ? attr(list, 'fallback-configuration') : '',
    templateVariables: elementsOf(xml, 'qti-template-variable').map((v) =>
      attr(v, 'template-identifier'),
    ),
    contextVariables: elementsOf(xml, 'qti-context-variable').map((v) => attr(v, 'identifier')),
    sheets: elementsOf(xml, 'qti-stylesheet').length,
    classes: attr(xml, 'class'),
  };
}

// ---- settings (data-*) --------------------------------------------------------------------------

export interface Setting {
  /** Name without `data-`. */
  name: string;
  value: string;
}

export const settingsOf = (xml: XmlElement): Setting[] =>
  Object.entries(xml.attributes)
    .filter((e): e is [string, string] => e[0].startsWith('data-') && e[1] !== undefined)
    .map(([k, v]) => ({ name: k.slice(5), value: v }));

export const SETTING_NAME = /^[a-z][a-z0-9_.-]*$/;

/** An i18n key (`editor.ix.pci.name*`) why `name` cannot be a setting name, or `null`. */
export function settingNameProblem(name: string, others: readonly string[]): string | null {
  if (!SETTING_NAME.test(name)) return 'editor.ix.pci.nameBad';
  if (others.includes(name)) return 'editor.ix.pci.nameTaken';
  return null;
}

export const setSetting = (xml: XmlElement, name: string, value: string): XmlElement =>
  withAttr(xml, `data-${name}`, value);

export const removeSetting = (xml: XmlElement, name: string): XmlElement =>
  withAttr(xml, `data-${name}`, null);

/** Renames a setting and keeps its place among the attributes. */
export function renameSetting(xml: XmlElement, from: string, to: string): XmlElement {
  const attributes: XmlElement['attributes'] = {};
  for (const [k, v] of Object.entries(xml.attributes))
    attributes[k === `data-${from}` ? `data-${to}` : k] = v;
  return { ...xml, attributes };
}

export function addSetting(xml: XmlElement): { xml: XmlElement; name: string } {
  const taken = new Set(settingsOf(xml).map((s) => s.name));
  let n = 1;
  while (taken.has(`setting${String(n)}`)) n += 1;
  const name = `setting${String(n)}`;
  return { xml: setSetting(xml, name, ''), name };
}

export type SettingGuess = 'empty' | 'yesNo' | 'number' | 'colour' | 'text';

/** What a setting value looks like. Only a help for the author: nothing is enforced. */
export function guessSetting(value: string): SettingGuess {
  const v = value.trim();
  if (v === '') return 'empty';
  if (v === 'true' || v === 'false') return 'yesNo';
  if (/^-?\d+(\.\d+)?$/.test(v)) return 'number';
  if (/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v) || /^(rgb|hsl)a?\(.*\)$/i.test(v))
    return 'colour';
  return 'text';
}

// ---- children -----------------------------------------------------------------------------------

const rank = (name: string): number => {
  const r = CHILD_ORDER.indexOf(name);
  return r < 0 ? CHILD_ORDER.length : r;
};

/** Puts `el` where the XSD wants it: after the last child that comes before it. */
export function insertChild(xml: XmlElement, el: XmlElement): XmlElement {
  const children = [...xml.children];
  let at = 0;
  children.forEach((c, i) => {
    if (c.kind === 'element' && rank(c.name) <= rank(el.name)) at = i + 1;
  });
  children.splice(at, 0, el);
  return withChildren(xml, children);
}

const replaceChild = (xml: XmlElement, old: XmlElement, next: XmlElement | null): XmlElement =>
  withChildren(
    xml,
    xml.children.flatMap((c) => (c === old ? (next ? [next] : []) : [c])),
  );

export function setModule(xml: XmlElement, value: string): XmlElement {
  return withAttr(xml, 'module', value === '' ? null : value);
}

export function setModulesAttribute(xml: XmlElement, name: string, value: string): XmlElement {
  const list = elementsOf(xml, MODULES)[0];
  if (!list) return xml;
  return replaceChild(xml, list, withAttr(list, name, value === '' ? null : value));
}

export function setModuleField(
  xml: XmlElement,
  index: number,
  name: 'id' | 'primary-path' | 'fallback-path',
  value: string,
): XmlElement {
  const list = elementsOf(xml, MODULES)[0];
  const target = list ? elementsOf(list, MODULE)[index] : undefined;
  if (!list || !target) return xml;
  const next = withAttr(target, name, value === '' && name === 'fallback-path' ? null : value);
  return replaceChild(xml, list, replaceChild(list, target, next));
}

export function addModule(xml: XmlElement): { xml: XmlElement; index: number } {
  const list = elementsOf(xml, MODULES)[0];
  const count = list ? elementsOf(list, MODULE).length : 0;
  const made = createElement(MODULE, {
    id: `module${String(count + 1)}`,
    'primary-path': 'modules/',
  });
  if (!list) return { xml: insertChild(xml, createElement(MODULES, {}, [made])), index: 0 };
  return {
    xml: replaceChild(xml, list, withChildren(list, [...list.children, made])),
    index: count,
  };
}

/** The last module cannot go while the interaction has no `module` attribute (PCI-03). */
export function removeModule(xml: XmlElement, index: number): XmlElement | null {
  const list = elementsOf(xml, MODULES)[0];
  const target = list ? elementsOf(list, MODULE)[index] : undefined;
  if (!list || !target) return xml;
  const left = elementsOf(list, MODULE).length - 1;
  if (left === 0) {
    if (attr(xml, 'module') === '') return null;
    return replaceChild(xml, list, null);
  }
  return replaceChild(xml, list, replaceChild(list, target, null));
}

/** Where the module that starts the interaction stands in the list: `@module`, else the first. */
export function mainModuleIndex(xml: XmlElement): number {
  const { module, modules } = pciInfo(xml);
  if (module === '') return modules.length > 0 ? 0 : -1;
  return modules.findIndex((m) => m.id === module);
}

/** The module of the interaction becomes `id`, loaded from `path`; other modules stay. */
export function setMainModule(xml: XmlElement, id: string, path: string): XmlElement {
  const list = elementsOf(xml, MODULES)[0];
  const made = createElement(MODULE, { id, 'primary-path': path });
  const named = withAttr(xml, 'module', id);
  if (!list) return insertChild(named, createElement(MODULES, {}, [made]));
  const entries = elementsOf(list, MODULE);
  const old = entries[mainModuleIndex(xml)] ?? entries.find((m) => attr(m, 'id') === id);
  const next = old ? replaceChild(list, old, made) : withChildren(list, [...list.children, made]);
  return replaceChild(named, list, next);
}

/** Whether a variable element with `name` is in the interaction (and put it in or take it out). */
export function setVariable(
  xml: XmlElement,
  tag: 'qti-template-variable' | 'qti-context-variable',
  attribute: 'template-identifier' | 'identifier',
  name: string,
  on: boolean,
): XmlElement {
  const found = elementsOf(xml, tag).find((v) => attr(v, attribute) === name);
  if (on && !found) return insertChild(xml, createElement(tag, { [attribute]: name } as never));
  if (!on && found) return replaceChild(xml, found, null);
  return xml;
}

// ---- markup -------------------------------------------------------------------------------------

export const markupOf = (xml: XmlElement): XmlElement | undefined => elementsOf(xml, MARKUP)[0];

/** The markup as the author edits it: what stands between `<qti-interaction-markup>` and its end. */
export function markupSource(xml: XmlElement): string {
  const markup = markupOf(xml);
  if (!markup) return '';
  const whole = serializeXml(
    { declaration: undefined, prologue: [], root: markup, epilogue: [] } as never,
    { declaration: false },
  ).trimEnd();
  if (/^<qti-interaction-markup[^>]*\/>$/.test(whole)) return '';
  return whole
    .replace(/^<qti-interaction-markup[^>]*>/, '')
    .replace(/<\/qti-interaction-markup>$/, '');
}

/** The markup element for `source`, or `null` when it is not well-formed XML. */
export function parseMarkup(source: string): XmlElement | null {
  try {
    const doc = parseXml(
      `<qti-interaction-markup xmlns="${QTI_ASI_NAMESPACE}">${source}</qti-interaction-markup>`,
    );
    return doc.root;
  } catch {
    return null;
  }
}

/** `xml` with its markup replaced by `source`; `null` when `source` is not well-formed. */
export function setMarkup(xml: XmlElement, source: string): XmlElement | null {
  const next = parseMarkup(source);
  if (!next) return null;
  const old = markupOf(xml);
  return old ? replaceChild(xml, old, next) : insertChild(xml, next);
}

// ---- ADR 0010 -----------------------------------------------------------------------------------

/** What the conversion of `fallback-configuration` would do: the new value, or why it cannot. */
export function fallbackConversion(
  xml: XmlElement,
): { ok: true; value: string } | { ok: false; reason: 'none' | 'conflict' } {
  const info = pciInfo(xml);
  if (info.fallbackConfiguration === '') return { ok: false, reason: 'none' };
  if (
    info.secondaryConfiguration !== '' &&
    info.secondaryConfiguration !== info.fallbackConfiguration
  )
    return { ok: false, reason: 'conflict' };
  return { ok: true, value: info.fallbackConfiguration };
}

/** `fallback-configuration` becomes `secondary-configuration`, on the same element. */
export function convertFallbackConfiguration(xml: XmlElement): XmlElement | null {
  const conversion = fallbackConversion(xml);
  const list = elementsOf(xml, MODULES)[0];
  if (!conversion.ok || !list) return null;
  const attributes: XmlElement['attributes'] = {};
  for (const [k, v] of Object.entries(list.attributes)) {
    if (k === 'fallback-configuration') attributes['secondary-configuration'] = conversion.value;
    else attributes[k] = v;
  }
  return replaceChild(xml, list, { ...list, attributes });
}

/** The author keeps `kept` (`secondary` or `fallback`) when both are present and differ. */
export function resolveFallbackConflict(
  xml: XmlElement,
  keep: 'secondary' | 'fallback',
): XmlElement {
  const list = elementsOf(xml, MODULES)[0];
  if (!list) return xml;
  const value =
    keep === 'fallback'
      ? attr(list, 'fallback-configuration')
      : attr(list, 'secondary-configuration');
  return replaceChild(
    xml,
    list,
    withAttr(withAttr(list, 'fallback-configuration', null), 'secondary-configuration', value),
  );
}

// ---- new interaction ----------------------------------------------------------------------------

export const DEFAULT_PCI_TYPE = 'urn:fdc:example.com:pci:custom';

export function createPci(
  responseIdentifier: string,
  args: { module?: string; type?: string; path?: string } = {},
): XmlElement {
  const attributes: Record<string, string> = {
    'response-identifier': responseIdentifier,
    'custom-interaction-type-identifier': args.type || DEFAULT_PCI_TYPE,
  };
  if (args.module) attributes['module'] = args.module;
  const modules =
    args.module && args.path
      ? [
          createElement(MODULES, {}, [
            createElement(MODULE, { id: args.module, 'primary-path': args.path }),
          ]),
        ]
      : [];
  return createElement(
    PCI,
    attributes as { 'response-identifier': string; 'custom-interaction-type-identifier': string },
    [createElement('qti-prompt', {}, []), ...modules, createElement(MARKUP, {}, [])] as never,
  );
}

/** A module name for a file: its name without `.js`, as an NCName (the XSD type of `id`). */
export function moduleNameFor(path: string): string {
  const stem = path
    .slice(path.lastIndexOf('/') + 1)
    .replace(/\.js$/i, '')
    .replace(/[^A-Za-z0-9_.-]+/g, '-');
  if (stem === '') return 'module';
  return /^[A-Za-z_]/.test(stem) ? stem : `_${stem}`;
}

/** Text of the prompt (for the footer and the name). */
export const promptText = (xml: XmlElement): string => {
  const p = elementsOf(xml, 'qti-prompt')[0];
  return p ? textOf(p).trim() : '';
};

export const textNode = (value: string): XmlNode => text(value);
