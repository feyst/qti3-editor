import type { Node as PMNode } from '@tiptap/pm/model';
import { Step, StepResult } from '@tiptap/pm/transform';
import type { Transaction } from '@tiptap/pm/state';

/**
 * The name of an action in the history of the page: a step that changes nothing, so that Undo and
 * Redo of that action say what it was ("Undone: Replace all.") wherever they are pressed, not which
 * block it touched (walkthrough 2026-12-25b, L6). `key` is a text key with `{{head}}` in it.
 */
export class UndoNameStep extends Step {
  constructor(readonly key: string) {
    super();
  }

  apply(doc: PMNode): StepResult {
    return StepResult.ok(doc);
  }

  invert(): Step {
    return new UndoNameStep(this.key);
  }

  map(): Step {
    return this;
  }

  toJSON(): { stepType: string; key: string } {
    return { stepType: 'qtiUndoName', key: this.key };
  }

  static override fromJSON(_schema: unknown, json: { key: string }): Step {
    return new UndoNameStep(json.key);
  }
}

Step.jsonID('qtiUndoName', UndoNameStep);

/** The name of the action a transaction (an action, or its undo or redo) carries, if any. */
export const undoNameOf = (tr: Transaction): string | null =>
  tr.steps.find((s): s is UndoNameStep => s instanceof UndoNameStep)?.key ?? null;
