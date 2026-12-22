import type { testOutline } from '@qti3-editor/editor';
import { filesSince, type FilesPatch, type UndoJournal } from '../undoJournal';
import { useTestStore } from './state';

type TestDocument = testOutline.TestDocument;

/**
 * The files an action in a test tab also wrote into the package (ADR 0062 §2c, G5): a section moved
 * to its own file, a new section file, a fragment imported for an include. They hang on the tree
 * the action made, by identity: Ctrl+Z that leaves this tree puts the files back, Ctrl+Y that
 * arrives at it brings them again. The tree is the step; no depth to go wrong.
 */
const patches = new WeakMap<TestDocument, FilesPatch>();

/**
 * Ties what changed in the package since `then` to the test's current tree, which the action made
 * (call it after the edit is committed, and only when it changed something).
 */
export function tieFilesToTestStep(
  docId: string,
  then: ReadonlyMap<string, Uint8Array>,
  now: ReadonlyMap<string, Uint8Array>,
): void {
  const doc = useTestStore.getState().docs[docId]?.doc;
  if (!doc) return;
  const patch = filesSince(then, now);
  if (patch.before.size > 0 || patch.after.size > 0) patches.set(doc, patch);
}

/** Ctrl+Z or Ctrl+Y in a test tab: the step of the tree, and the files tied to it. */
export function stepTest(journal: UndoJournal, docId: string, direction: 'undo' | 'redo'): boolean {
  const left = useTestStore.getState().docs[docId]?.doc;
  const done = useTestStore.getState().step(docId, direction);
  if (!done || !left) return done;
  const arrived = useTestStore.getState().docs[docId]?.doc;
  const patch = patches.get(direction === 'undo' ? left : (arrived ?? left));
  if (patch) journal.restore(docId, patch, direction);
  return done;
}
