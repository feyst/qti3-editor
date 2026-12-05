import { insertInOrder } from '../child-order';
import type { XmlElement } from '../xml/nodes';
import { allElements, clone, isQ, kids, mk } from './section-score';
import { isBaseType, type Field, type Value } from './value';

/**
 * Context variables (info§2.2.2.1, info§4.1.10 and §4.4.7 `qti-context-declaration`, info§5.34
 * ContextDeclaration, info§5.106.6 `qti-context-variable`): variables whose value the delivery or
 * scoring engine binds to an item or test, such as the identifier of the test an item is used in.
 *
 * `QTI_CONTEXT` is the one built-in context variable: a record with the string fields
 * `testIdentifier`, `candidateIdentifier` and `environmentIdentifier`. It must always resolve and
 * be set before any processing (info§2.2.2.1, §4.1.10), so every processing run in this package
 * starts with it, empty fields included. Editing functions are pure and put a new declaration at
 * its XSD place (first child, `child-order.ts`).
 */

export const QTI_CONTEXT = 'QTI_CONTEXT';
export const QTI_CONTEXT_FIELDS = [
  'testIdentifier',
  'candidateIdentifier',
  'environmentIdentifier',
] as const;

export interface QtiContextInfo {
  testIdentifier?: string;
  candidateIdentifier?: string;
  environmentIdentifier?: string;
}

/**
 * The value of `QTI_CONTEXT`: a record with all three fields. A field without a value is the
 * empty string (not NULL: the variable and its fields must resolve, info§2.2.2.1). `extra` is a
 * record someone else supplied; its fields win over `info` but missing built-in fields are filled.
 */
export function qtiContextValue(info: QtiContextInfo = {}, extra: Value = null): Value {
  const fields: Record<string, Field> = {};
  for (const name of QTI_CONTEXT_FIELDS) {
    fields[name] = { baseType: 'string', value: info[name] ?? '' };
  }
  if (extra?.cardinality === 'record') Object.assign(fields, extra.value);
  return { cardinality: 'record', value: fields };
}

// ---- declarations ----------------------------------------------------------------------------

export interface ContextDeclarationEntry {
  readonly identifier: string;
  readonly cardinality: 'single' | 'multiple' | 'ordered' | 'record';
  /** Required unless the cardinality is `record` (info§5.34.3). */
  readonly baseType?: string;
  readonly defaultValue?: readonly string[];
}

const attr = (e: XmlElement, n: string): string | undefined => e.attributes[n];
const textOf = (e: XmlElement): string =>
  e.children.map((c) => (c.kind === 'text' ? c.value : '')).join('');

/** The context declarations of an item or test, in document order. */
export function readContextDeclarations(root: XmlElement): ContextDeclarationEntry[] {
  return kids(root, 'context-declaration').map((d) => {
    const baseType = attr(d, 'base-type');
    const dv = kids(d, 'default-value')[0];
    return {
      identifier: attr(d, 'identifier') ?? '',
      cardinality: (attr(d, 'cardinality') ?? 'single') as ContextDeclarationEntry['cardinality'],
      ...(baseType === undefined ? {} : { baseType }),
      ...(dv ? { defaultValue: kids(dv, 'value').map(textOf) } : {}),
    };
  });
}

/**
 * Sets a context declaration of an item or test: replaces the one with the same identifier in
 * place, or adds it as the first child. Returns `root` unchanged for `QTI_CONTEXT` (built in,
 * cannot be declared), for an empty identifier, for a base type that is not one of the QTI base
 * types, and for a missing base type unless the cardinality is `record`.
 */
export function setContextDeclaration(
  root: XmlElement,
  entry: ContextDeclarationEntry,
): XmlElement {
  if (entry.identifier === '' || entry.identifier === QTI_CONTEXT) return root;
  if (entry.baseType === undefined ? entry.cardinality !== 'record' : !isBaseType(entry.baseType))
    return root;
  const next = clone(root);
  let el = kids(next, 'context-declaration').find(
    (d) => attr(d, 'identifier') === entry.identifier,
  );
  const fresh = el === undefined;
  el ??= mk('context-declaration', { identifier: entry.identifier, cardinality: 'single' });
  el.attributes['cardinality'] = entry.cardinality;
  if (entry.baseType === undefined) Reflect.deleteProperty(el.attributes, 'base-type');
  else el.attributes['base-type'] = entry.baseType;
  el.children = el.children.filter((c) => !isQ(c, 'default-value'));
  if (entry.defaultValue && entry.defaultValue.length > 0) {
    insertInOrder(
      el,
      mk(
        'default-value',
        {},
        entry.defaultValue.map((v) => mk('value', {}, [{ kind: 'text', value: v }])),
      ),
    );
  }
  if (fresh) insertInOrder(next, el);
  return next;
}

/** Removes a context declaration; the caller checks {@link contextUsers} first. */
export function removeContextDeclaration(root: XmlElement, identifier: string): XmlElement {
  const next = clone(root);
  next.children = next.children.filter(
    (c) => !(isQ(c, 'context-declaration') && attr(c, 'identifier') === identifier),
  );
  return next;
}

/**
 * The elements that mention a context variable: reads (`qti-variable`), assignments
 * (`qti-set-outcome-value`, `qti-set-template-value`) and the `qti-context-variable` elements of
 * portable custom interactions (info§5.106.6).
 */
export function contextUsers(root: XmlElement, identifier: string): XmlElement[] {
  return allElements(root).filter(
    (e) =>
      (isQ(e, 'context-variable') ||
        isQ(e, 'variable') ||
        isQ(e, 'set-outcome-value') ||
        isQ(e, 'set-template-value')) &&
      attr(e, 'identifier') === identifier,
  );
}

/**
 * The context variables a portable custom interaction asks for (info§5.106.6): the identifiers of
 * its `qti-context-variable` children, in document order. The interaction itself is not run here;
 * the identifiers are what the player has to pass on.
 */
export function pciContextVariables(interaction: XmlElement): string[] {
  return kids(interaction, 'context-variable').flatMap((v) => attr(v, 'identifier') ?? []);
}

/**
 * Context variables a PCI refers to that no `qti-context-declaration` of `root` declares (a
 * `QTI_CONTEXT` reference always resolves).
 */
export function undeclaredContextVariables(root: XmlElement): string[] {
  const declared = new Set(readContextDeclarations(root).map((d) => d.identifier));
  const out: string[] = [];
  for (const e of allElements(root)) {
    if (!isQ(e, 'context-variable')) continue;
    const id = attr(e, 'identifier') ?? '';
    if (id !== QTI_CONTEXT && !declared.has(id) && !out.includes(id)) out.push(id);
  }
  return out;
}
