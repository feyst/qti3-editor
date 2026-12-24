import type { ModelMessage } from '../messages';
import { MATHML_NAMESPACE, QTI_ASI_NAMESPACE } from '../namespaces';
import { buildPaths, pathToString } from '../validation/path';
import type { XmlElement, XmlNode } from '../xml/nodes';
import { resolveItemIncludes, type IncludeOptions } from '../xinclude';
import { formatPrintedVariable } from './printed-variable';
import { single, type Scalar, type SingleValue, type Value } from './value';
import { parseXsBoolean } from '../model';

/**
 * Template variables that are expanded into the content of an item (info§2.3.3 and info§7.29.2).
 * A pure function over the values template processing left behind, for the preview and for Draws.
 *
 * - `math-variable="true"` on a `qti-template-declaration` (info§5.151.5, info§2.3.3): "all
 *   instances of 'mi' and 'ci' that match the name of the template variable must be replaced by
 *   'mn' and 'cn' respectively with the template variable's value as their content". An instance
 *   matches when the text of the element, trimmed, is the name (MathML ignores the surrounding
 *   whitespace of token elements). The replacement keeps the prefix, namespace and attributes of
 *   the element it replaces. The spec gives no number format for this; the conversion of
 *   info§7.29.2 is used, the only one it defines for a template value as text.
 * - `param-variable="true"` (info§5.151.4, info§7.29.2): a `param` whose `value` is the name of the
 *   variable gets the variable's value as text instead: "%i" for integers, "%G" for floats and
 *   durations, "true" or "false" for booleans, two space-separated integers for a point, the two
 *   identifiers space-separated for pair and directedPair; identifiers, strings and uris as they
 *   are. A file cannot be used ({@link TemplateSubstitutionMessage} `rp.template-param-file`).
 *
 * Not substituted, and left as written: a NULL value, and (for math) a value that is not single.
 * Each case gives a message. Includes are resolved first, as everywhere in the engine. The returned
 * tree is a copy; the input is not changed.
 */
export interface TemplateSubstitution {
  readonly kind: 'math' | 'param';
  readonly identifier: string;
  /** The element that was replaced or changed: `mi`, `ci` or `param`. */
  readonly element: string;
  /** What it became: `mn`, `cn`, or `param` (the value attribute changed). */
  readonly became: string;
  /** Path in the form of the validation layer, in the tree before the change. */
  readonly path: string;
  /** The text that now stands for the variable. */
  readonly text: string;
}

export interface TemplateSubstitutionResult {
  readonly root: XmlElement;
  readonly substitutions: readonly TemplateSubstitution[];
  readonly messages: readonly ModelMessage[];
}

const isTrue = (s: string | undefined): boolean => parseXsBoolean(s) === true;

/** The text a template value becomes in a parameter value (info§7.29.2) and in `mn`/`cn`. */
export function templateValueText(value: Value): string | null {
  if (value === null || value.cardinality !== 'single') return null;
  return scalarText(value);
}

function scalarText(v: SingleValue): string | null {
  const s: Scalar = v.value;
  switch (v.baseType) {
    case 'integer':
      return formatPrintedVariable(single('integer', s), { format: '%i' }).text;
    case 'float':
    case 'duration':
      return formatPrintedVariable(single(v.baseType, s), { format: '%G' }).text;
    case 'boolean':
      return s === true ? 'true' : 'false';
    case 'point':
      return Array.isArray(s) ? `${String(s[0])} ${String(s[1])}` : null;
    case 'pair':
    case 'directedPair':
      return Array.isArray(s) ? `${String(s[0])} ${String(s[1])}` : null;
    case 'file':
      return null;
    default:
      return String(s);
  }
}

const textOf = (e: XmlElement): string =>
  e.children
    .map((c) => (c.kind === 'text' ? c.value : c.kind === 'element' ? textOf(c) : ''))
    .join('');

export function substituteTemplateValues(
  itemDocument: XmlElement,
  templateValues: Readonly<Record<string, Value>>,
  includes: IncludeOptions = {},
): TemplateSubstitutionResult {
  const item = structuredClone(resolveItemIncludes(itemDocument, includes));
  const paths = buildPaths(item);
  const substitutions: TemplateSubstitution[] = [];
  const messages: ModelMessage[] = [];

  const math = new Set<string>();
  const param = new Set<string>();
  const declarations = (e: XmlElement): void => {
    for (const c of e.children) {
      if (c.kind !== 'element') continue;
      if (c.ns === QTI_ASI_NAMESPACE && c.name === 'qti-template-declaration') {
        const id = c.attributes['identifier'];
        if (id !== undefined) {
          if (isTrue(c.attributes['math-variable'])) math.add(id);
          if (isTrue(c.attributes['param-variable'])) param.add(id);
        }
      } else declarations(c);
    }
  };
  declarations(item);
  if (math.size === 0 && param.size === 0) return { root: item, substitutions, messages };

  const pathOf = (e: XmlElement): string => {
    const steps = paths.get(e);
    return steps ? pathToString({ steps }) : `/${e.name}[1]`;
  };
  const skipped = (identifier: string, text: string | null, value: Value, what: string): void => {
    if (text !== null) return;
    const code =
      value === null
        ? 'rp.template-value-null'
        : what === 'math' && value.cardinality !== 'single'
          ? 'rp.template-math-not-single'
          : value.cardinality === 'single' && value.baseType === 'file'
            ? 'rp.template-param-file'
            : 'rp.template-value-unusable';
    messages.push({ code, params: { identifier, use: what } });
  };

  const visit = (e: XmlElement): void => {
    e.children = e.children.map((c): XmlNode => {
      if (c.kind !== 'element') return c;
      if (
        c.ns === MATHML_NAMESPACE &&
        (c.name === 'mi' || c.name === 'ci') &&
        !c.children.some((k) => k.kind === 'element')
      ) {
        const id = textOf(c).trim();
        if (math.has(id)) {
          const value = templateValues[id] ?? null;
          const text = templateValueText(value);
          if (text === null) {
            skipped(id, text, value, 'math');
            return c;
          }
          const became = c.name === 'mi' ? 'mn' : 'cn';
          substitutions.push({
            kind: 'math',
            identifier: id,
            element: c.name,
            became,
            path: pathOf(c),
            text,
          });
          return { ...c, name: became, children: [{ kind: 'text', value: text }] };
        }
      }
      if (c.ns === QTI_ASI_NAMESPACE && c.name === 'param') {
        const id = (c.attributes['value'] ?? '').trim();
        if (param.has(id)) {
          const value = templateValues[id] ?? null;
          const text = templateValueText(value);
          if (text === null) {
            skipped(id, text, value, 'param');
            return c;
          }
          substitutions.push({
            kind: 'param',
            identifier: id,
            element: 'param',
            became: 'param',
            path: pathOf(c),
            text,
          });
          c.attributes['value'] = text;
          return c;
        }
      }
      visit(c);
      return c;
    });
  };
  visit(item);
  return { root: item, substitutions, messages };
}
