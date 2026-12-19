import { validation, type ItemDocument } from '@qti3-editor/qti-model';
import type { PageHost } from '../pageHost';
import { useXmlDrafts } from './draft';

export type DraftOutcome = 'none' | 'applied' | 'unchanged' | 'blocked';

/** True when the author has XML for this document that is not in the question yet. */
export function hasXmlDraft(docId: string): boolean {
  return docId in useXmlDrafts.getState().drafts;
}

/** Checks the draft of a document and, when it can be applied, puts it into the question. */
export function applyXmlDraft(page: PageHost, docId: string): DraftOutcome {
  const draft = useXmlDrafts.getState().drafts[docId];
  const item = page.currentItem(docId);
  if (!draft || !item) return 'none';
  const baseline = page.xmlBaseline(docId);
  const result = validation.checkXmlEdit(item, draft.text, baseline ? { baseline } : {});
  if (!result.canApply) return 'blocked';
  if (!result.unchanged && result.doc) {
    const next = result.doc as ItemDocument;
    page.replaceItem(docId, () => next, 'xml');
  }
  useXmlDrafts.getState().clear(docId);
  return result.unchanged ? 'unchanged' : 'applied';
}

export function discardXmlDraft(docId: string): void {
  useXmlDrafts.getState().clear(docId);
}
