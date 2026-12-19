import type { Node as PMNode } from '@tiptap/pm/model';
import type { Transaction } from '@tiptap/pm/state';
import { Step, StepResult } from '@tiptap/pm/transform';

/**
 * A step that changes nothing on the page and carries an id (ADR 0062 §2c): the files an action
 * changed elsewhere (a copy of a shared text, a picture, a new file) are tied to the step of the page
 * that has this id. Undo and redo take the step back and bring it again with the same id, so the
 * journal finds the files of that step by the step itself. A depth in the history would not do:
 * prosemirror-history drops its oldest events once it has more than it keeps.
 */
export class JournalMarkStep extends Step {
  constructor(readonly id: string) {
    super();
  }

  apply(doc: PMNode): StepResult {
    return StepResult.ok(doc);
  }

  invert(): Step {
    return new JournalMarkStep(this.id);
  }

  map(): Step {
    return this;
  }

  toJSON(): { stepType: string; id: string } {
    return { stepType: 'qtiJournalMark', id: this.id };
  }

  static override fromJSON(_schema: unknown, json: { id: string }): Step {
    return new JournalMarkStep(json.id);
  }
}

Step.jsonID('qtiJournalMark', JournalMarkStep);

/** The ids of the journal marks in a transaction (an action, or its undo or redo). */
export const journalMarks = (tr: Transaction): string[] =>
  tr.steps.flatMap((s) => (s instanceof JournalMarkStep ? [s.id] : []));
