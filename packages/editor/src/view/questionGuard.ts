import type { XmlElement } from '@qti3-editor/qti-model';
import type { Fragment, Node as PMNode } from '@tiptap/pm/model';
import { Plugin, type Transaction } from '@tiptap/pm/state';
import { ReplaceAroundStep, ReplaceStep } from '@tiptap/pm/transform';

/**
 * Two rules for the questions of the page, kept under every change:
 * - A question is never split in two. When a block is put where a question cannot take it, ProseMirror
 *   fits it by closing the question before the block and opening a copy after it: the copy has the same
 *   attributes, so the same response-identifier, and the parts a question needs are filled with empty
 *   nodes (a `qti-gap-text` without identifier, info§5.58.1). info§2.2.2.2: "Each response variable
 *   declared may be bound to one and only one interaction"; the XSD does not check it (no xs:unique).
 * - No question is put inside another (impl§3.3: an interaction MUST NOT be nested or contained within
 *   any other interaction). The page allows inline content in a prompt or in the sentence of a gap match
 *   or hottext question, so its schema alone does not keep an inline question out.
 * Whatever the way in (an insertion, a paste, a drop, a command still to come), a change that makes a
 * response-identifier appear twice or puts a question in a question is not made. The commands choose a
 * place themselves (`tablePlace`, `collapsiblePlace`, `canInsert`); this is the rule under them.
 */

const isQuestion = (node: PMNode): boolean => node.type.name.includes('interaction');

function responseIdOf(node: PMNode): string | undefined {
  const xml = node.attrs['xml'] as XmlElement | null | undefined;
  const fromXml =
    xml && typeof xml === 'object' ? xml.attributes['response-identifier'] : undefined;
  const own = node.attrs['xmlAttrs'] as Record<string, string> | undefined;
  return fromXml ?? own?.['response-identifier'];
}

/**
 * How many questions of `doc` break a rule: a response-identifier that an earlier question has too, or
 * a question inside another question.
 */
export function questionFaults(doc: PMNode): number {
  const seen = new Set<string>();
  let faults = 0;
  const walk = (node: PMNode, inQuestion: boolean): void => {
    node.forEach((child) => {
      const question = isQuestion(child);
      if (question) {
        if (inQuestion) faults += 1;
        const id = responseIdOf(child);
        if (id !== undefined) {
          if (seen.has(id)) faults += 1;
          else seen.add(id);
        }
      }
      walk(child, inQuestion || question);
    });
  };
  walk(doc, false);
  return faults;
}

const holdsQuestion = (content: Fragment): boolean => {
  let found = false;
  content.descendants((node) => {
    if (isQuestion(node)) found = true;
    return !found;
  });
  return found;
};

/** Only a step with an open slice (a split, a fit) or one that brings a question in can make a copy. */
function mayCopyAQuestion(tr: Transaction): boolean {
  return tr.steps.some((step) => {
    if (!(step instanceof ReplaceStep || step instanceof ReplaceAroundStep)) return false;
    const { slice } = step;
    return slice.openStart > 0 || slice.openEnd > 0 || holdsQuestion(slice.content);
  });
}

export function createQuestionGuard(): Plugin {
  return new Plugin({
    filterTransaction: (tr, state) =>
      !tr.docChanged ||
      !mayCopyAQuestion(tr) ||
      questionFaults(tr.doc) <= questionFaults(state.doc),
  });
}
