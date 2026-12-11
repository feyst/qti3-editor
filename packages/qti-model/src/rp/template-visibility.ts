import { QTI_ASI_NAMESPACE } from '../namespaces';
import { buildPaths, pathToString } from '../validation/path';
import type { XmlElement } from '../xml/nodes';
import { resolveItemIncludes, type IncludeOptions } from '../xinclude';
import type { Value } from './value';

/**
 * Whether the content of `qti-template-block` and `qti-template-inline` is visible (info§5.145,
 * §5.155; the same elements inside rubric blocks, §5.122, §5.124). A pure function over the values
 * template processing left behind, for the preview and for anything that explains template content.
 *
 * The rule is the one of the feedback elements (info§5.145.2: "in the same way as in the
 * qti-feedback-block"): `template-identifier` names a template variable of base-type identifier
 * and cardinality single or multiple; the content is shown when that variable holds `identifier`
 * (a multiple variable holds it when it contains it) and `show-hide="show"` (the default), or when
 * it does not hold it and `show-hide="hide"`. A NULL variable, a missing one or one of another
 * type holds nothing. Template content differs from feedback in one way: it does not depend on
 * attempts or on `show-feedback`, only on the values of the template variables.
 *
 * The same rule governs the choices, gaps and hotspots that carry `template-identifier` and
 * `show-hide` (info§5.65.2 hot text, §5.58.2 gap text, §5.55.2 gap, §5.73.3 inline choice,
 * §5.131.3 associable choice, §5.7.2 associable hotspot, and the other choices): "When a choice is
 * hidden it is not selectable and its content is not visible to the candidate"; `show` hides by
 * default and shows on a match, `hide` the other way round (§5.65.3).
 *
 * Nesting: a block inside a hidden one is not shown, whatever its own variable says (`shown`);
 * `visible` is the element's own decision.
 */
export type TemplateVisibilityReason =
  'shown-by-value' | 'value-null' | 'identifier-not-in-value' | 'hidden-by-hide';

export interface TemplateVisibilityEntry {
  /** Path in the form of the validation layer (`/qti-assessment-item[1]/...`). */
  readonly path: string;
  /** `qti-template-block`, `qti-template-inline`, or a choice, gap or hotspot (info§5.65.2 and kin). */
  readonly element: string;
  readonly templateIdentifier: string;
  readonly identifier: string;
  readonly showHide: 'show' | 'hide';
  /** This element's own decision. */
  readonly visible: boolean;
  /** `visible` and every template block / inline around it is visible too. */
  readonly shown: boolean;
  readonly reason: TemplateVisibilityReason;
}

/**
 * Elements with `template-identifier` that are not content to show or hide: the template default
 * of an item reference is a rule, not visible content (info§5.152).
 */
const NOT_CONTENT = new Set(['qti-template-default']);

function holds(value: Value | undefined, identifier: string): 'holds' | 'null' | 'not-in-value' {
  if (value === undefined || value === null || value.cardinality === 'record') return 'null';
  if (value.baseType !== 'identifier') return 'null';
  const values: readonly unknown[] = value.cardinality === 'single' ? [value.value] : value.value;
  if (values.length === 0) return 'null';
  return values.some((v) => String(v) === identifier) ? 'holds' : 'not-in-value';
}

/**
 * `qti-template-block` and `qti-template-inline` of an item in document order, with whether each
 * is visible for these template values.
 */
export function templateVisibility(
  itemDocument: XmlElement,
  templateValues: Readonly<Record<string, Value>>,
  includes: IncludeOptions = {},
): TemplateVisibilityEntry[] {
  const item = resolveItemIncludes(itemDocument, includes);
  const paths = buildPaths(item);
  const out: TemplateVisibilityEntry[] = [];
  const visit = (e: XmlElement, parentShown: boolean): void => {
    for (const c of e.children) {
      if (c.kind !== 'element') continue;
      let shown = parentShown;
      if (
        c.ns === QTI_ASI_NAMESPACE &&
        c.attributes['template-identifier'] !== undefined &&
        !NOT_CONTENT.has(c.name)
      ) {
        const templateIdentifier = c.attributes['template-identifier'] ?? '';
        const identifier = c.attributes['identifier'] ?? '';
        const showHide = c.attributes['show-hide'] === 'hide' ? 'hide' : 'show';
        const h = holds(templateValues[templateIdentifier], identifier);
        const visible = showHide === 'hide' ? h !== 'holds' : h === 'holds';
        const reason: TemplateVisibilityReason =
          h === 'holds'
            ? showHide === 'hide'
              ? 'hidden-by-hide'
              : 'shown-by-value'
            : showHide === 'hide'
              ? 'shown-by-value'
              : h === 'null'
                ? 'value-null'
                : 'identifier-not-in-value';
        shown = parentShown && visible;
        const steps = paths.get(c);
        out.push({
          path: steps ? pathToString({ steps }) : `/${c.name}[1]`,
          element: c.name,
          templateIdentifier,
          identifier,
          showHide,
          visible,
          shown,
          reason,
        });
      }
      visit(c, shown);
    }
  };
  visit(item, true);
  return out;
}
