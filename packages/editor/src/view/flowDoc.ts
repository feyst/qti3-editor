import { Fragment, type Node as PMNode } from '@tiptap/pm/model';
import { nodeType } from '../page/schemaAccess';
import type { FlowUse } from '../page/flowUse';

/**
 * The document as it is written for a use. A shared text may not have `details` directly in its
 * body (StimulusBodyDType, not mixed, no `details`), so a `details` at the top level is written
 * inside a `div`, which is valid and loses nothing.
 */
export function flowDoc(doc: PMNode, use: FlowUse): PMNode {
  if (use !== 'stimulus') return doc;
  const children = Array.from({ length: doc.childCount }, (_, i) => doc.child(i));
  if (!children.some((c) => c.type.name === 'details')) return doc;
  return doc.copy(
    Fragment.from(
      children.map((c) =>
        c.type.name === 'details' ? nodeType('section_block').create({ tag: 'div' }, c) : c,
      ),
    ),
  );
}
