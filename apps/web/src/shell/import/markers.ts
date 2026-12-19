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
  /**
   * What stood there in the QTI 2.x file, as text: the converter keeps it in the marker as a block
   * of the class `import-original`. Null when it did not keep it.
   */
  readonly original: string | null;
}

/** The class of the block in a marker that holds the original 2.x text. */
export const IMPORT_ORIGINAL_CLASS = 'import-original';

/** The parts the converter could not convert: a div or span of the class `import-marker`. */
export function findImportMarkers(doc: PmNode): ImportMarker[] {
  const found: ImportMarker[] = [];
  doc.descendants((node, pos) => {
    const classes = node.attrs['classes'] as string[] | undefined;
    if (classes?.includes(IMPORT_MARKER_CLASS)) {
      let original: string | null = null;
      let label = '';
      node.forEach((child) => {
        if ((child.attrs['classes'] as string[] | undefined)?.includes(IMPORT_ORIGINAL_CLASS))
          original = child.textContent;
        else label += child.textContent;
      });
      found.push({ pos, text: label, original });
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
