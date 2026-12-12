import type { ItemDocument } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import { Step, StepResult } from '@tiptap/pm/transform';
import { ItemPartsStep, applyParts } from './itemPartsStep';
import { insertVariable, removeVariable, type NewVariable } from './variables';
import { clearVisibility, setVisibility } from './visibility';

/**
 * A change of the item outside its body that travels in a page transaction (ADR 0045): making a
 * variable writes a declaration and a rule, and puts a field in the text. With this step in the
 * same transaction, Ctrl+Z takes all three away at once and Ctrl+Y brings them back.
 *
 * The step leaves the document alone; the page host applies it to the item (`applyItemStep`). It is
 * a patch, not a snapshot: what other views changed in the item in the meantime stays.
 */
export class VariableStep extends Step {
  constructor(
    /** `true` adds the variable, `false` takes it away again. */
    readonly add: boolean,
    readonly variable: NewVariable,
  ) {
    super();
  }

  apply(doc: PMNode): StepResult {
    return StepResult.ok(doc);
  }

  invert(): Step {
    return new VariableStep(!this.add, this.variable);
  }

  map(): Step {
    return this;
  }

  toJSON(): { stepType: string; add: boolean; variable: NewVariable } {
    return { stepType: 'qtiTemplateVariable', add: this.add, variable: this.variable };
  }

  static override fromJSON(_schema: unknown, json: { add: boolean; variable: NewVariable }): Step {
    return new VariableStep(json.add, json.variable);
  }
}

Step.jsonID('qtiTemplateVariable', VariableStep);

/**
 * "Shown only when" for a text that is inserted in the same transaction: the variable `SHOW_<id>`
 * and its rule come and go with the text.
 */
export class VisibilityStep extends Step {
  constructor(
    readonly add: boolean,
    /** The identifier of the element. */
    readonly id: string,
    /** The condition as the author typed it. */
    readonly condition: string,
    /** The variable the element names. */
    readonly variable: string,
  ) {
    super();
  }

  apply(doc: PMNode): StepResult {
    return StepResult.ok(doc);
  }

  invert(): Step {
    return new VisibilityStep(!this.add, this.id, this.condition, this.variable);
  }

  map(): Step {
    return this;
  }

  toJSON(): { stepType: string; add: boolean; id: string; condition: string; variable: string } {
    return {
      stepType: 'qtiTemplateVisibility',
      add: this.add,
      id: this.id,
      condition: this.condition,
      variable: this.variable,
    };
  }

  static override fromJSON(
    _schema: unknown,
    json: { add: boolean; id: string; condition: string; variable: string },
  ): Step {
    return new VisibilityStep(json.add, json.id, json.condition, json.variable);
  }
}

Step.jsonID('qtiTemplateVisibility', VisibilityStep);

/** Whether a step of a page transaction changes the item outside its body. */
export const isItemStep = (step: Step): boolean =>
  step instanceof VariableStep || step instanceof VisibilityStep || step instanceof ItemPartsStep;

/**
 * The item after a step of a page transaction, or `null` when the step is not one of ours or does
 * not apply any more: the name was taken in the meantime, or a rule or the text still uses the
 * variable that would go.
 */
export function applyItemStep(item: ItemDocument, step: Step): ItemDocument | null {
  if (step instanceof ItemPartsStep) return applyParts(item, step.hunks);
  if (step instanceof VisibilityStep) {
    if (!step.add) return clearVisibility(item, step.id, step.variable);
    const result = setVisibility(item, step.id, step.condition);
    return result.ok && result.variable === step.variable ? result.item : null;
  }
  if (!(step instanceof VariableStep)) return null;
  return step.add ? insertVariable(item, step.variable) : removeVariable(item, step.variable.id);
}
