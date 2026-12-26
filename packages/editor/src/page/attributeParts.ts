import { attributesOf as xsdAttributesOf, type XmlElement } from '@qti3-editor/qti-model';
import type { Mark, Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection, type EditorState, type Transaction } from '@tiptap/pm/state';

/**
 * The things in and around an object of the page that have attributes of their own but can not be
 * selected: the prompt and the answers of a question that keeps its XML, the parts of a ruby
 * annotation, and the text marks and line breaks at the caret. Properties › Attributes offers them in
 * "Set attributes of" (ADR 0008, addition 2026-12-26).
 */

/** An element inside the stored XML of an object, with the way to it (child indexes from the root). */
export interface AttributePart {
  readonly path: readonly number[];
  readonly element: XmlElement;
}

const RUBY_PARTS: ReadonlySet<string> = new Set(['rb', 'rp', 'rt', 'rtc']);

/** Parts that have an attribute section of their own in the panel of the question. */
const OWN_SECTION: ReadonlySet<string> = new Set([
  'qti-simple-match-set',
  'qti-position-object-interaction',
]);

/** The element takes the shared attributes (`id`, `role`, `aria-*`, ...), says the XSD. */
const takesShared = (name: string): boolean =>
  xsdAttributesOf(name)?.shared.some((a) => a.name === 'id') === true;

/**
 * The QTI and ruby elements inside `xml` that take the shared attributes, in document order. HTML in
 * an answer is not listed: that is the text of the answer, not a part of the question.
 */
export function attributePartsOf(xml: XmlElement): AttributePart[] {
  const out: AttributePart[] = [];
  const walk = (el: XmlElement, path: readonly number[]): void => {
    el.children.forEach((child, i) => {
      if (child.kind !== 'element') return;
      const at = [...path, i];
      if (
        (child.name.startsWith('qti-') || RUBY_PARTS.has(child.name)) &&
        !OWN_SECTION.has(child.name) &&
        takesShared(child.name)
      )
        out.push({ path: at, element: child });
      walk(child, at);
    });
  };
  walk(xml, []);
  return out;
}

/** `xml` with the element at `path` replaced; the same `xml` when there is no element there. */
export function withAttributePart(
  xml: XmlElement,
  path: readonly number[],
  next: XmlElement,
): XmlElement {
  const [index, ...rest] = path;
  if (index === undefined) return next;
  const child = xml.children[index];
  if (child?.kind !== 'element') return xml;
  const changed = withAttributePart(child, rest, next);
  return changed === child
    ? xml
    : { ...xml, children: xml.children.map((c, i) => (i === index ? changed : c)) };
}

/** The text marks at the caret, at the start of the selected text, or on the selected object. */
export function marksHere(state: EditorState): readonly Mark[] {
  const { selection } = state;
  if (selection instanceof NodeSelection) return selection.node.marks;
  const { $from, empty } = selection;
  return empty ? $from.marks() : ($from.nodeAfter?.marks ?? $from.marks());
}

/** The line break right before or after the caret, with its position. */
export function lineBreakHere(state: EditorState): { node: PMNode; pos: number } | undefined {
  const { selection } = state;
  if (selection instanceof NodeSelection || !selection.empty) return undefined;
  const { $from, from } = selection;
  const { nodeBefore, nodeAfter } = $from;
  if (nodeBefore?.type.name === 'hard_break') return { node: nodeBefore, pos: from - 1 };
  if (nodeAfter?.type.name === 'hard_break') return { node: nodeAfter, pos: from };
  return undefined;
}

/** The whole stretch around the selection start that has `mark`, also where other marks begin or end in it. */
export function markStretch(
  state: EditorState,
  mark: Mark,
): { from: number; to: number } | undefined {
  const { $from } = state.selection;
  const at = $from.pos;
  const forward = !state.selection.empty;
  let run: { from: number; to: number } | undefined;
  let found: { from: number; to: number } | undefined;
  $from.parent.forEach((child, offset) => {
    if (!mark.isInSet(child.marks)) {
      run = undefined;
      return;
    }
    const from = $from.start() + offset;
    const to = from + child.nodeSize;
    if (run) run.to = to;
    else run = { from, to };
    // At a border the caret has the mark of the text before it; a selection that of the text after it.
    if (from <= at && at <= to && (!found || forward)) found = run;
  });
  return found;
}

/** Gives the stretch of `mark` around the selection the attributes in `patch`, as one step. */
export function changeMarkHere(
  state: EditorState,
  mark: Mark,
  patch: Readonly<Record<string, unknown>>,
): Transaction | undefined {
  const stretch = markStretch(state, mark);
  if (!stretch) return undefined;
  return state.tr
    .removeMark(stretch.from, stretch.to, mark)
    .addMark(stretch.from, stretch.to, mark.type.create({ ...mark.attrs, ...patch }));
}
