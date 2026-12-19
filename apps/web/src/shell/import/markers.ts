import type { PageProblem } from '@qti3-editor/editor';
import type { validation } from '@qti3-editor/qti-model';
import { IMPORT_MARKER_CLASS } from '@qti3-editor/qti-import';
import type { Node as PmNode } from '@tiptap/pm/model';
import { ir } from './texts';

export interface ImportMarker {
  /** Document position of the marker. */
  readonly pos: number;
  /** What it says. */
  readonly text: string;
}

/** The parts the converter could not convert: a div or span of the class `import-marker`. */
export function findImportMarkers(doc: PmNode): ImportMarker[] {
  const found: ImportMarker[] = [];
  doc.descendants((node, pos) => {
    const classes = node.attrs['classes'] as string[] | undefined;
    if (classes?.includes(IMPORT_MARKER_CLASS)) {
      found.push({ pos, text: node.textContent });
      return false;
    }
    return true;
  });
  return found;
}

/**
 * A marker on the page is a problem until it is taken away: an error, so that Check says so and
 * Export for delivery waits (ADR 0063, decision 2).
 */
/** What a marker says without the label in front of it. */
export function markerReason(text: string): string {
  const prefix = ir('marker', { text: '' }).trim();
  return text.startsWith(prefix) ? text.slice(prefix.length).trim() : text;
}

export function importProblems(doc: PmNode): PageProblem[] {
  return findImportMarkers(doc).map(({ pos, text }) => {
    const problem: validation.Problem = {
      ruleId: 'IMPORT-01',
      category: 'authoring',
      severity: 'error',
      kind: 'incomplete',
      path: `/import-marker@${String(pos)}`,
      location: { steps: [] },
      messageKey: 'importReport.problem',
      params: { text: markerReason(text) },
      specRef: [],
    };
    return { problem, pos };
  });
}
