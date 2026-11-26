/**
 * The test around outcome processing (info§2.11.2, info§2.11.1.2, info§7.27-7.28, 7.39, 7.50):
 * item variables by item reference, weights, and the summative expressions `qti-number-*`,
 * `qti-outcome-minimum/-maximum` and `qti-test-variables` over a sub-set of the items.
 */
import { QTI_ASI_NAMESPACE } from '../namespaces';
import type { XmlElement, XmlNode } from '../xml/nodes';
import { report, type RpContext, type TestEnvironment } from './context';
import { readDeclarations, type Declaration } from './declarations';
import {
  container,
  int,
  isNull,
  isNumericType,
  valueEquals,
  type BaseType,
  type Scalar,
  type Value,
} from './value';

/** One item session as outcome processing sees it. */
export interface ItemSession {
  /** The `qti-assessment-item` element (its declarations are used). */
  readonly item: XmlElement;
  /** The candidate's last submitted responses. */
  readonly responses: Readonly<Record<string, Value>>;
  /** Final outcome values after the item's response processing. */
  readonly outcomes: Readonly<Record<string, Value>>;
  /** Attempted at least once (default true). */
  readonly attempted?: boolean;
  /** Selected for presentation (default true). */
  readonly selected?: boolean;
}

interface ItemRef {
  readonly identifier: string;
  readonly sections: readonly string[];
  readonly categories: readonly string[];
  readonly weights: ReadonlyMap<string, number>;
  /** `qti-variable-mapping`: target (name in outcome processing) -> source (name in the item). */
  readonly mappings: ReadonlyMap<string, string>;
}

const isQti = (c: XmlNode): c is XmlElement => c.kind === 'element' && c.ns === QTI_ASI_NAMESPACE;
const list = (v: string | undefined): string[] => (v ?? '').split(/\s+/).filter(Boolean);

/** Item references of the test with the sections that contain them. */
function collectItemRefs(test: XmlElement): ItemRef[] {
  const refs: ItemRef[] = [];
  const walk = (el: XmlElement, sections: readonly string[]): void => {
    for (const c of el.children) {
      if (!isQti(c)) continue;
      if (c.name === 'qti-assessment-item-ref') {
        const weights = new Map<string, number>();
        const mappings = new Map<string, string>();
        for (const w of c.children) {
          if (isQti(w) && w.name === 'qti-variable-mapping') {
            mappings.set(
              w.attributes['target-identifier'] ?? '',
              w.attributes['source-identifier'] ?? '',
            );
          }
          if (isQti(w) && w.name === 'qti-weight')
            weights.set(w.attributes['identifier'] ?? '', Number(w.attributes['value']));
        }
        refs.push({
          identifier: c.attributes['identifier'] ?? '',
          sections,
          categories: list(c.attributes['category']),
          weights,
          mappings,
        });
      } else if (c.name === 'qti-assessment-section') {
        walk(c, [...sections, c.attributes['identifier'] ?? '']);
      } else walk(c, sections);
    }
  };
  walk(test, []);
  return refs;
}

/**
 * Builds the {@link TestEnvironment} of a test from the item sessions (by item-reference
 * identifier). `test` is the `qti-assessment-test` element.
 */
export function createTestEnvironment(
  test: XmlElement,
  sessions: Readonly<Record<string, ItemSession>>,
): TestEnvironment {
  const refs = collectItemRefs(test);
  const refById = new Map(refs.map((r) => [r.identifier, r]));
  const declCache = new Map<string, Map<string, Declaration>>();
  const decls = (ref: string): Map<string, Declaration> => {
    let d = declCache.get(ref);
    if (!d) {
      const s = sessions[ref];
      d = s ? readDeclarations(s.item, []) : new Map();
      declCache.set(ref, d);
    }
    return d;
  };

  /** Item references of the sub-set an expression selects (section, categories), in test order. */
  const subset = (el: XmlElement): ItemRef[] => {
    const section = el.attributes['section-identifier'];
    const include = list(el.attributes['include-category']);
    const exclude = list(el.attributes['exclude-category']);
    return refs.filter(
      (r) =>
        sessions[r.identifier] !== undefined &&
        (section === undefined || r.sections.includes(section)) &&
        (include.length === 0 || r.categories.some((c) => include.includes(c))) &&
        !r.categories.some((c) => exclude.includes(c)),
    );
  };

  const weightOf = (ref: string, weightId: string | undefined): number =>
    weightId === undefined ? 1 : (refById.get(ref)?.weights.get(weightId) ?? 1);

  /** The name an item variable has in the item (info§7.48: variable mappings). */
  const sourceName = (ref: string, variable: string): string =>
    refById.get(ref)?.mappings.get(variable) ?? variable;

  const itemVariable = (ref: string, mapped: string): Value | undefined => {
    const variable = sourceName(ref, mapped);
    const s = sessions[ref];
    if (!s) return undefined;
    if (Object.hasOwn(s.outcomes, variable)) return s.outcomes[variable] ?? null;
    if (Object.hasOwn(s.responses, variable)) return s.responses[variable] ?? null;
    const d = decls(ref).get(variable);
    if (d) return d.kind === 'response' ? d.defaultValue : null;
    return undefined;
  };

  /** Responses of an item and whether each matches its correct response. */
  const responseState = (
    ref: string,
  ): { allCorrectDefined: boolean; allMatch: boolean; responded: boolean } => {
    const s = sessions[ref];
    const attempted = s?.attempted !== false;
    const rds = [...decls(ref).values()].filter((d) => d.kind === 'response');
    let allMatch = true;
    let responded = false;
    for (const d of rds) {
      // The default is the response from the start of the first attempt (info§2.2.2.2); an item
      // that was never attempted has NULL. Empty containers and strings are NULL.
      const submitted = Object.hasOwn(s?.responses ?? {}, d.identifier);
      const raw = submitted
        ? (s?.responses[d.identifier] ?? null)
        : attempted
          ? d.defaultValue
          : null;
      const given = isNull(raw) ? null : raw;
      const dflt = isNull(d.defaultValue) ? null : d.defaultValue;
      const correct = isNull(d.correctResponse) ? null : d.correctResponse;
      if (!valueEquals(given, correct)) allMatch = false;
      // Not given: NULL or equal to the default (ADR 0021 nr. 4).
      if (given !== null && !valueEquals(given, dflt)) responded = true;
    }
    return {
      allCorrectDefined: rds.length > 0 && rds.every((d) => !isNull(d.correctResponse)),
      allMatch,
      responded,
    };
  };

  const count = (el: XmlElement): Value => {
    const items = subset(el).filter((r) => sessions[r.identifier]?.selected !== false);
    const attempted = (r: ItemRef): boolean => sessions[r.identifier]?.attempted !== false;
    switch (el.name) {
      case 'qti-number-selected':
        return int(items.length);
      case 'qti-number-presented':
        return int(items.filter(attempted).length);
      case 'qti-number-responded':
        return int(
          items.filter((r) => attempted(r) && responseState(r.identifier).responded).length,
        );
      case 'qti-number-correct':
        return int(
          items.filter((r) => {
            const s = responseState(r.identifier);
            return s.allCorrectDefined && s.allMatch;
          }).length,
        );
      default: {
        // qti-number-incorrect
        return int(
          items.filter((r) => {
            const s = responseState(r.identifier);
            return attempted(r) && s.allCorrectDefined && !s.allMatch;
          }).length,
        );
      }
    }
  };

  const numbers = (
    values: Array<{ v: number; bt: BaseType }>,
    weighted: boolean,
    forced?: BaseType,
  ): Value => {
    if (values.length === 0) return null;
    const allInt = values.every((x) => x.bt === 'integer');
    const bt: BaseType = weighted ? 'float' : (forced ?? (allInt ? 'integer' : 'float'));
    return container(
      'multiple',
      bt,
      values.map((x) => x.v),
    );
  };

  const testVariables = (el: XmlElement, ctx: RpContext): Value => {
    const id = el.attributes['variable-identifier'] ?? '';
    const forced = el.attributes['base-type'] as BaseType | undefined;
    const weightId = el.attributes['weight-identifier'];
    const out: Array<{ v: number; bt: BaseType; raw: Scalar }> = [];
    for (const r of subset(el)) {
      if (sessions[r.identifier]?.selected === false) continue;
      const d = decls(r.identifier).get(sourceName(r.identifier, id));
      if (!d || d.cardinality !== 'single' || !d.baseType) continue;
      if (forced ? d.baseType !== forced : !isNumericType(d.baseType)) continue;
      const v = itemVariable(r.identifier, id);
      if (v === null || v === undefined || v.cardinality !== 'single') continue;
      const w = weightOf(r.identifier, weightId);
      out.push({
        v: typeof v.value === 'number' ? v.value * w : NaN,
        bt: d.baseType,
        raw: v.value,
      });
    }
    if (forced && forced !== 'integer' && forced !== 'float') {
      // Non-numeric variables are collected as they are (no weights).
      return container(
        'multiple',
        forced,
        out.map((x) => x.raw),
      );
    }
    if (weightId !== undefined && forced === 'integer') {
      report(ctx, 'rp.weight-with-integer', { element: el.name });
      return null;
    }
    return numbers(out, weightId !== undefined, forced);
  };

  const minMax = (el: XmlElement): Value => {
    const isMin = el.name === 'qti-outcome-minimum';
    const id = el.attributes['outcome-identifier'] ?? '';
    const weightId = el.attributes['weight-identifier'];
    const out: Array<{ v: number; bt: BaseType }> = [];
    for (const r of subset(el)) {
      if (sessions[r.identifier]?.selected === false) continue;
      const s = sessions[r.identifier];
      const decl = s ? findOutcomeElement(s.item, id) : undefined;
      const d = decls(r.identifier).get(id);
      // An item without the outcome (or with a non-single one) is ignored (ADR 0021 nr. 5).
      if (!decl || !d || d.cardinality !== 'single') continue;
      const raw = decl.attributes[isMin ? 'normal-minimum' : 'normal-maximum'];
      if (raw === undefined || Number.isNaN(Number(raw))) {
        if (!isMin) return null;
        continue;
      }
      out.push({ v: Number(raw) * weightOf(r.identifier, weightId), bt: 'float' });
    }
    return out.length === 0
      ? null
      : container(
          'multiple',
          'float',
          out.map((x) => x.v),
        );
  };

  return {
    itemVariable,
    weight: (ref, weightId) => (refById.has(ref) ? weightOf(ref, weightId) : undefined),
    evaluate(el, ctx) {
      switch (el.name) {
        case 'qti-test-variables':
          return testVariables(el, ctx);
        case 'qti-outcome-minimum':
        case 'qti-outcome-maximum':
          return minMax(el);
        default:
          return count(el);
      }
    },
  };
}

function findOutcomeElement(item: XmlElement, id: string): XmlElement | undefined {
  return item.children.find(
    (c): c is XmlElement =>
      isQti(c) && c.name === 'qti-outcome-declaration' && c.attributes['identifier'] === id,
  );
}
