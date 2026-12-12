/**
 * Variable declarations as processing needs them: cardinality, base type, default value,
 * correct response, mappings and lookup tables (info§5.115 response, info§4.5 outcome,
 * info§5.151 template, info§5.34 context declarations).
 */
import type { ModelMessage } from '../messages';
import { QTI_ASI_NAMESPACE } from '../namespaces';
import { textContent } from '../model';
import type { XmlElement } from '../xml/nodes';
import {
  container,
  isBaseType,
  parseScalar,
  record,
  type BaseType,
  type Cardinality,
  type Field,
  type Value,
  single,
} from './value';

export type VariableKind = 'response' | 'outcome' | 'template' | 'context' | 'builtin';

export interface MapEntry {
  /** Lexical `map-key`, compared with the response value through its base type. */
  readonly key: string;
  readonly mappedValue: number;
  readonly caseSensitive: boolean;
}
/** `qti-mapping` (info§5.88). */
export interface Mapping {
  readonly lowerBound: number | undefined;
  readonly upperBound: number | undefined;
  readonly defaultValue: number;
  readonly entries: readonly MapEntry[];
}

/** One value of a `coords` list: a number of pixels, or a percentage (`50%`, ADR 0030 §2). */
export interface Coord {
  readonly value: number;
  readonly percent: boolean;
}

export type Shape = 'circle' | 'default' | 'ellipse' | 'poly' | 'rect';
export interface AreaMapEntry {
  readonly shape: Shape;
  readonly coords: readonly Coord[];
  readonly mappedValue: number;
}
/** `qti-area-mapping` (info§5.5). */
export interface AreaMapping {
  readonly lowerBound: number | undefined;
  readonly upperBound: number | undefined;
  readonly defaultValue: number;
  readonly entries: readonly AreaMapEntry[];
}

/** `qti-match-table` (info§5.90) or `qti-interpolation-table` (info§5.78). */
export type LookupTable =
  | {
      readonly kind: 'match';
      readonly defaultValue: string | undefined;
      readonly entries: ReadonlyArray<{ readonly source: number; readonly target: string }>;
    }
  | {
      readonly kind: 'interpolation';
      readonly defaultValue: string | undefined;
      readonly entries: ReadonlyArray<{
        readonly source: number;
        readonly includeBoundary: boolean;
        readonly target: string;
      }>;
    };

export interface Declaration {
  readonly identifier: string;
  readonly kind: VariableKind;
  readonly cardinality: Cardinality;
  /** Absent for records. */
  readonly baseType: BaseType | undefined;
  readonly defaultValue: Value;
  readonly correctResponse: Value;
  readonly mapping: Mapping | undefined;
  readonly areaMapping: AreaMapping | undefined;
  readonly lookup: LookupTable | undefined;
}

const q = (el: XmlElement, name: string): XmlElement[] =>
  el.children.filter(
    (c): c is XmlElement => c.kind === 'element' && c.ns === QTI_ASI_NAMESPACE && c.name === name,
  );

const numAttr = (el: XmlElement, name: string): number | undefined => {
  const v = el.attributes[name];
  if (v === undefined || v.trim() === '') return undefined;
  const t = v.trim();
  if (t === 'INF') return Infinity;
  if (t === '-INF') return -Infinity;
  const n = Number(t);
  return Number.isNaN(n) ? undefined : n;
};

/** Reads the `qti-value` children of a default value or correct response. */
export function readValueList(
  holder: XmlElement | undefined,
  cardinality: Cardinality,
  baseType: BaseType | undefined,
): Value {
  if (!holder) return null;
  const values = q(holder, 'qti-value');
  if (cardinality === 'record') {
    const fields: Record<string, Field> = {};
    for (const v of values) {
      const id = v.attributes['field-identifier'];
      const bt = v.attributes['base-type'];
      if (id === undefined || !isBaseType(bt)) continue;
      fields[id] = { baseType: bt, value: parseScalar(bt, textContent(v)) };
    }
    return record(fields);
  }
  if (!baseType) return null;
  const list = values.map((v) => parseScalar(baseType, textContent(v)));
  if (cardinality === 'single') {
    const first = list[0];
    return first === undefined ? null : single(baseType, first);
  }
  return container(cardinality, baseType, list);
}

function readMapping(el: XmlElement | undefined): Mapping | undefined {
  if (!el) return undefined;
  return {
    lowerBound: numAttr(el, 'lower-bound'),
    upperBound: numAttr(el, 'upper-bound'),
    defaultValue: numAttr(el, 'default-value') ?? 0,
    entries: q(el, 'qti-map-entry').map((e) => ({
      key: e.attributes['map-key'] ?? '',
      mappedValue: numAttr(e, 'mapped-value') ?? 0,
      caseSensitive:
        e.attributes['case-sensitive']?.trim() === 'true' ||
        e.attributes['case-sensitive']?.trim() === '1',
    })),
  };
}

/**
 * Reads a coordinate list (`coords`): values separated by commas and/or spaces; a value with a
 * `%` sign is a percentage and is kept as one (see `resolveCoords` in geometry.ts).
 */
export function parseCoords(s: string): Coord[] {
  return s
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((t) => ({ value: Number(t.replace('%', '')), percent: t.includes('%') }));
}

function readAreaMapping(el: XmlElement | undefined): AreaMapping | undefined {
  if (!el) return undefined;
  return {
    lowerBound: numAttr(el, 'lower-bound'),
    upperBound: numAttr(el, 'upper-bound'),
    defaultValue: numAttr(el, 'default-value') ?? 0,
    entries: q(el, 'qti-area-map-entry').map((e) => ({
      shape: (e.attributes['shape'] ?? 'default') as Shape,
      coords: parseCoords(e.attributes['coords'] ?? ''),
      mappedValue: numAttr(e, 'mapped-value') ?? 0,
    })),
  };
}

function readLookup(decl: XmlElement): LookupTable | undefined {
  const match = q(decl, 'qti-match-table')[0];
  if (match) {
    return {
      kind: 'match',
      defaultValue: match.attributes['default-value'],
      entries: q(match, 'qti-match-table-entry').map((e) => ({
        source: numAttr(e, 'source-value') ?? NaN,
        target: e.attributes['target-value'] ?? '',
      })),
    };
  }
  const interp = q(decl, 'qti-interpolation-table')[0];
  if (interp) {
    return {
      kind: 'interpolation',
      defaultValue: interp.attributes['default-value'],
      entries: q(interp, 'qti-interpolation-table-entry').map((e) => ({
        source: numAttr(e, 'source-value') ?? NaN,
        includeBoundary: !['false', '0'].includes(e.attributes['include-boundary']?.trim() ?? ''),
        target: e.attributes['target-value'] ?? '',
      })),
    };
  }
  return undefined;
}

const DECLARATIONS: ReadonlyArray<readonly [string, VariableKind]> = [
  ['qti-response-declaration', 'response'],
  ['qti-outcome-declaration', 'outcome'],
  ['qti-template-declaration', 'template'],
  ['qti-context-declaration', 'context'],
];

/**
 * Reads the declarations that are children of `root` (an item, a test, ...). Declarations that
 * cannot be interpreted are skipped and reported; a value of a declaration that does not fit its
 * type is reported and read as no value.
 */
export function readDeclarations(
  root: XmlElement,
  messages: ModelMessage[],
): Map<string, Declaration> {
  const out = new Map<string, Declaration>();
  for (const [name, kind] of DECLARATIONS) {
    for (const el of q(root, name)) {
      const identifier = el.attributes['identifier'];
      const cardinality = el.attributes['cardinality'] as Cardinality | undefined;
      const bt = el.attributes['base-type'];
      if (!identifier || !cardinality) {
        messages.push({ code: 'rp.declaration-incomplete', params: { element: name } });
        continue;
      }
      if (cardinality !== 'record' && !isBaseType(bt)) {
        messages.push({ code: 'rp.declaration-without-base-type', params: { identifier } });
        continue;
      }
      const baseType = isBaseType(bt) ? bt : undefined;
      // A value that does not fit the type is reported and left out; the variable stays, so a
      // key that template processing sets, or a response the candidate gives, still counts.
      const tryRead = <T>(read: () => T, otherwise: T): T => {
        try {
          return read();
        } catch (e) {
          messages.push({
            code: 'rp.declaration-invalid-value',
            params: { identifier, detail: e instanceof Error ? e.message : String(e) },
          });
          return otherwise;
        }
      };
      out.set(identifier, {
        identifier,
        kind,
        cardinality,
        baseType,
        defaultValue: tryRead(
          () => readValueList(q(el, 'qti-default-value')[0], cardinality, baseType),
          null,
        ),
        correctResponse: tryRead(
          () => readValueList(q(el, 'qti-correct-response')[0], cardinality, baseType),
          null,
        ),
        mapping: tryRead(() => readMapping(q(el, 'qti-mapping')[0]), undefined),
        areaMapping: tryRead(() => readAreaMapping(q(el, 'qti-area-mapping')[0]), undefined),
        lookup: tryRead(() => readLookup(el), undefined),
      });
    }
  }
  return out;
}
