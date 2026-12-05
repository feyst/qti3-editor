import {
  QTI_ASI_NAMESPACE,
  getAttribute,
  isElement,
  rp,
  type XmlElement,
} from '@qti3-editor/qti-model';
import type { TestDocument } from './document';

/**
 * The outcome processing of a test as rows for the Rules sheet (ADR 0046 §6, kaart.md §6): one
 * row per rule and branch, indented, read-only in this slice. `ruleIndex` is the position of the
 * top-level rule among the children of `qti-outcome-processing`, as `rp.outcomeRuleSets` counts.
 */

export type ProcessingRowKind =
  'if' | 'else-if' | 'else' | 'set' | 'lookup' | 'exit' | 'fragment' | 'include' | 'other';

export interface ProcessingRow {
  readonly kind: ProcessingRowKind;
  readonly depth: number;
  readonly ruleIndex: number;
  /** The outcome a set or look-up writes. */
  readonly identifier: string | null;
  /** The condition of a branch, or the value of a set or look-up. */
  readonly expr: XmlElement | null;
  /** Written by the editor itself: a section score of ADR 0037 §2. */
  readonly byEditor: boolean;
}

const local = (el: XmlElement): string =>
  el.ns === QTI_ASI_NAMESPACE ? el.name.replace(/^qti-/, '') : el.name;
const elements = (el: XmlElement): XmlElement[] => el.children.filter(isElement);

export function processingRows(doc: TestDocument): ProcessingRow[] {
  const op = elements(doc.root).find(
    (c) => c.ns === QTI_ASI_NAMESPACE && c.name === 'qti-outcome-processing',
  );
  if (!op) return [];
  const editorOutcomes = new Set(rp.findSectionScores(doc.root).map((s) => s.outcome));
  const rows: ProcessingRow[] = [];
  const visit = (el: XmlElement, depth: number, ruleIndex: number, byEditor: boolean): void => {
    const name = local(el);
    const push = (kind: ProcessingRowKind, identifier: string | null, expr: XmlElement | null) =>
      rows.push({ kind, depth, ruleIndex, identifier, expr, byEditor });
    switch (name) {
      case 'outcome-condition':
        for (const branch of elements(el)) {
          const b = local(branch);
          const kind: ProcessingRowKind =
            b === 'outcome-if' ? 'if' : b === 'outcome-else-if' ? 'else-if' : 'else';
          const parts = elements(branch);
          const cond = kind === 'else' ? null : (parts[0] ?? null);
          push(kind, null, cond);
          for (const r of kind === 'else' ? parts : parts.slice(1))
            visit(r, depth + 1, ruleIndex, byEditor);
        }
        return;
      case 'set-outcome-value':
      case 'lookup-outcome-value':
        push(
          name === 'set-outcome-value' ? 'set' : 'lookup',
          getAttribute(el, 'identifier') ?? null,
          elements(el)[0] ?? null,
        );
        return;
      case 'exit-test':
        push('exit', null, null);
        return;
      case 'outcome-processing-fragment':
        push('fragment', null, null);
        for (const r of elements(el)) visit(r, depth + 1, ruleIndex, byEditor);
        return;
      case 'include':
        push('include', getAttribute(el, 'href') ?? null, null);
        return;
      default:
        push('other', el.name, null);
    }
  };
  elements(op).forEach((rule, i) => {
    const sets = new Set<string>();
    const collect = (e: XmlElement) => {
      if (local(e) === 'set-outcome-value') sets.add(getAttribute(e, 'identifier') ?? '');
      elements(e).forEach(collect);
    };
    collect(rule);
    const byEditor = sets.size > 0 && [...sets].every((id) => editorOutcomes.has(id));
    visit(rule, 0, i, byEditor);
  });
  return rows;
}

export interface OutcomeVariable {
  readonly identifier: string;
  readonly baseType: string;
  readonly cardinality: string;
  readonly view: string | null;
  /** A section score the editor made (ADR 0037 §2). */
  readonly byEditor: boolean;
}

/** The outcome declarations of the test (Rules › Variables, read-only in this slice). */
export function outcomeVariables(doc: TestDocument): OutcomeVariable[] {
  const editorOutcomes = new Set(rp.findSectionScores(doc.root).map((s) => s.outcome));
  return elements(doc.root)
    .filter((c) => c.ns === QTI_ASI_NAMESPACE && c.name === 'qti-outcome-declaration')
    .map((c) => {
      const identifier = getAttribute(c, 'identifier') ?? '';
      return {
        identifier,
        baseType: getAttribute(c, 'base-type') ?? '',
        cardinality: getAttribute(c, 'cardinality') ?? '',
        view: getAttribute(c, 'view') ?? null,
        byEditor: editorOutcomes.has(identifier),
      };
    });
}
