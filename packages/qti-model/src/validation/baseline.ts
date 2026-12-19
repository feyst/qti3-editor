import type { XmlDocument, XmlElement } from '../xml/nodes';
import { mergeProblems } from './batch';
import { validate } from './engine';
import { checkSerializable } from './serializable';
import type { Problem, ValidateOptions } from './types';

/**
 * Inherited invalid content (ADR 0013, addendum of 2026-12-05): content that was already invalid
 * when it arrived is kept as it was, but the author's own work must never make the file invalid.
 * To tell the two apart the editor keeps a baseline of what was wrong when the file was opened and
 * asks, after each change, which errors are new.
 *
 * The errors that count are the XSD errors (`checkSerializable`, spec: the output must be
 * XSD-valid) and the errors of the rule catalog, one report per cause ({@link mergeProblems}).
 *
 * A problem is recognised again by rule, message variant, attribute and the element it is on,
 * where the element is described by its names and identifiers from the root down (not by sibling
 * position, line number or object identity). So the same error is the same error after content
 * before it was inserted or removed, and after the document was written and read again. When one
 * place has several equal problems they are counted: only the surplus is new.
 */

/** What was wrong when the file was opened; plain data, safe to keep, clone or send to a worker. */
export interface InvalidQtiBaseline {
  /** Problem key to how many times it occurred. */
  readonly counts: Readonly<Record<string, number>>;
}

const ANCHOR_ATTRIBUTES = ['identifier', 'id', 'response-identifier', 'outcome-identifier', 'href'];

const qualified = (el: XmlElement): string => (el.prefix ? `${el.prefix}:${el.name}` : el.name);

/** The elements from the root down to the one a problem is on. */
function chainOf(doc: XmlDocument, problem: Problem): XmlElement[] {
  const [first, ...rest] = problem.location.steps;
  if (!first || qualified(doc.root) !== first.name) return [];
  const chain = [doc.root];
  let cur = doc.root;
  for (const step of rest) {
    let seen = 0;
    let next: XmlElement | undefined;
    for (const c of cur.children) {
      if (c.kind !== 'element' || qualified(c) !== step.name) continue;
      if (seen === step.index) {
        next = c;
        break;
      }
      seen++;
    }
    if (!next) break;
    chain.push(next);
    cur = next;
  }
  return chain;
}

function anchor(el: XmlElement): string {
  const key = ANCHOR_ATTRIBUTES.find((a) => el.attributes[a] !== undefined);
  return key === undefined ? qualified(el) : `${qualified(el)}[${key}=${el.attributes[key] ?? ''}]`;
}

function keyOf(doc: XmlDocument, problem: Problem): string {
  const chain = chainOf(doc, problem).map(anchor).join('/');
  return `${problem.ruleId}|${problem.messageKey}|${problem.location.attribute ?? ''}|${chain}`;
}

/** The errors of a document that would block export: XSD errors and rule errors, one per cause. */
export function invalidQti(doc: XmlDocument, options: ValidateOptions = {}): Problem[] {
  return mergeProblems(validate(doc, options), checkSerializable(doc)).filter(
    (p) => p.severity === 'error',
  );
}

/** Records what is wrong in a document that has just been opened. */
export function invalidQtiBaseline(
  doc: XmlDocument,
  options: ValidateOptions = {},
): InvalidQtiBaseline {
  const counts: Record<string, number> = {};
  for (const p of invalidQti(doc, options)) {
    const k = keyOf(doc, p);
    counts[k] = (counts[k] ?? 0) + 1;
  }
  return { counts };
}

/**
 * The errors in `after` that were not in `before`: the ones the author's change made. `before` is
 * the document as it was read, or the baseline made from it with {@link invalidQtiBaseline}
 * (cheaper to ask repeatedly). Empty means everything that is wrong came in that way.
 */
export function newInvalidQti(
  before: XmlDocument | InvalidQtiBaseline,
  after: XmlDocument,
  options: ValidateOptions = {},
): Problem[] {
  const baseline = 'counts' in before ? before : invalidQtiBaseline(before, options);
  return newAmong(baseline, after, invalidQti(after, options));
}

/**
 * {@link newInvalidQti} for errors already found on `after` (the errors of
 * `mergeProblems(validate(after), checkSerializable(after))`), so a caller that needs the whole
 * problem list does not validate twice.
 */
export function newAmong(
  baseline: InvalidQtiBaseline,
  after: XmlDocument,
  errors: readonly Problem[],
): Problem[] {
  const left = new Map(Object.entries(baseline.counts));
  const fresh: Problem[] = [];
  for (const p of errors) {
    if (p.severity !== 'error') continue;
    const k = keyOf(after, p);
    const n = left.get(k) ?? 0;
    if (n > 0) left.set(k, n - 1);
    else fresh.push(p);
  }
  return fresh;
}
