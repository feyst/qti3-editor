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
 * Ties `patch` to `tree`, a tree of the test `docId` that one action made. Rule (ADR 0062 §2c,
 * aanvulling 2): that action stays a step of its own in the history of the test. No later change
 * merges into it: the last key is cleared here, whatever key the action had. A merged change would
 * put another tree in its place, and the files would hang on a tree that is on no stack any more.
 */
export function tieToTestStep(docId: string, tree: TestDocument, patch: FilesPatch): void {
  const state = useTestStore.getState().docs[docId];
  if (state === undefined) return;
  if (patch.before.size === 0 && patch.after.size === 0) return;
  const had = patches.get(tree);
  if (!had) patches.set(tree, patch);
  else {
    // Two sets of files on one step: the earliest before, the latest after.
    const before = new Map(patch.before);
    for (const [path, bytes] of had.before) before.set(path, bytes);
    const after = new Map(had.after);
    for (const [path, bytes] of patch.after) after.set(path, bytes);
    patches.set(tree, { before, after });
  }
  // The next change never joins this step, whatever its key: the files hang on this tree
  // (ontwerper-b-test-step-files-no-merge).
  if (state.doc === tree) useTestStore.getState().patch(docId, { lastKey: null });
}

/**
 * Ties what changed in the package since `then` to the test's current tree, which the action made
 * (call it after the edit is committed, and only when it changed something). See `tieToTestStep`
 * for the rule that keeps this step apart.
 */
export function tieFilesToTestStep(
  docId: string,
  then: ReadonlyMap<string, Uint8Array>,
  now: ReadonlyMap<string, Uint8Array>,
): void {
  const doc = useTestStore.getState().docs[docId]?.doc;
  if (!doc) return;
  tieToTestStep(docId, doc, filesSince(then, now));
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
