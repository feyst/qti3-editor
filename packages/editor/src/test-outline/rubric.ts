import { getAttribute, isElement, rp, type XmlElement, type XmlNode } from '@qti3-editor/qti-model';
import { chainAt, elementAt, kindOf, type NodePath, type TestDocument } from './document';
import type { EditResult } from './edit';

/**
 * Instructions (rubric blocks) and test feedback in the outline (ADR 0046 aanvulling 2026-12-05
 * §3, §4), on the model's `rp.readRubricBlocks`/`addRubricBlock`/`setRubricBlock`/
 * `removeRubricBlock` and `rp.readTestFeedback`/`setTestFeedback`/`removeTestFeedback`.
 *
 * - A rubric block (TestRubricBlockDType, info§5.160) stands on the test, a part or a section; `view`
 *   is required (at least one), `use` is optional (instructions, scoring, navigation or `ext:…`).
 * - Test feedback (info§5.157) stands on the test or a part; `access` is atEnd or during. In a
 *   simultaneous part "feedback cannot be seen during the test" (info§5.159.5), so *After each
 *   answer* is not offered there; one that is read stays, with TEST-09 `during-feedback`.
 */

export const RUBRIC_VIEWS = [
  'candidate',
  'author',
  'proctor',
  'scorer',
  'testConstructor',
  'tutor',
] as const;
export const RUBRIC_USES = ['instructions', 'scoring', 'navigation'] as const;

export interface InstructionsInfo {
  /** Path of the `qti-rubric-block`. */
  readonly path: NodePath;
  /** Path of the test, part or section it stands on. */
  readonly owner: NodePath;
  /** Identifier of the owner for the model, null for the test. */
  readonly ownerId: string | null;
  /** Its number among the rubric blocks of the owner. */
  readonly index: number;
  readonly views: readonly string[];
  readonly use: string | null;
  /** The first line of its text, for the row title. */
  readonly firstLine: string;
  /** *Show a test value after the text* (`qti-printed-variable`, info§5.130). */
  readonly printedVariable: rp.PrintedVariableSettings | null;
}

const isRubric = (c: unknown): c is XmlElement =>
  isElement(c as XmlElement) && (c as XmlElement).name === 'qti-rubric-block';

function textOf(el: XmlElement): string {
  return el.children
    .map((c) => (c.kind === 'text' ? c.value : isElement(c) ? ` ${textOf(c)} ` : ''))
    .join('');
}

/** The first non-empty block of the text, in one line. */
function firstLine(rubric: XmlElement): string {
  const body = rubric.children.find(
    (c): c is XmlElement => isElement(c) && c.name === 'qti-content-body',
  );
  for (const b of body?.children ?? []) {
    if (!isElement(b)) continue;
    const t = textOf(b).replace(/\s+/g, ' ').trim();
    if (t) return t.length > 80 ? `${t.slice(0, 79)}…` : t;
  }
  return '';
}

const ownerIdOf = (doc: TestDocument, owner: NodePath): string | null => {
  if (owner.length === 0) return null;
  const el = elementAt(doc, owner);
  return el ? (getAttribute(el, 'identifier') ?? null) : null;
};

/** The instructions of a test, part or section, in order. */
export function instructionsOf(doc: TestDocument, owner: NodePath): InstructionsInfo[] {
  const el = elementAt(doc, owner);
  if (!el) return [];
  const ownerId = ownerIdOf(doc, owner);
  const model = rp.readRubricBlocks(doc.root).filter((r) => r.ownerId === ownerId);
  const out: InstructionsInfo[] = [];
  el.children.forEach((c, i) => {
    if (!isRubric(c)) return;
    const use = getAttribute(c, 'use');
    out.push({
      path: [...owner, i],
      owner,
      ownerId,
      index: out.length,
      views: (getAttribute(c, 'view') ?? '').split(/\s+/).filter(Boolean),
      use: use ?? null,
      firstLine: firstLine(c),
      printedVariable: model[out.length]?.printedVariable ?? null,
    });
  });
  return out;
}

/** The instructions at a path, or null when that is no rubric block. */
export function instructionsAt(doc: TestDocument, path: NodePath): InstructionsInfo | null {
  if (path.length === 0) return null;
  const owner = path.slice(0, -1);
  return instructionsOf(doc, owner).find((r) => r.path.join() === path.join()) ?? null;
}

/** Where *Instructions…* goes: the selected test, part or section; for a question its section. */
export function instructionsOwner(doc: TestDocument, at: NodePath): NodePath {
  const chain = chainAt(doc, at);
  for (let n = chain.length - 1; n >= 0; n -= 1) {
    const kind = chain[n] ? kindOf(chain[n] as XmlElement) : null;
    if (kind === 'test' || kind === 'part' || kind === 'section') return at.slice(0, n);
  }
  return [];
}

const unchanged = (doc: TestDocument, at: NodePath): EditResult => ({
  doc,
  selected: at,
  changed: false,
  message: 'changed',
});

/** Test › Insert › *Instructions…*: for the candidate, as instructions, behind the ones there. */
export function addInstructions(doc: TestDocument, at: NodePath): EditResult {
  const owner = instructionsOwner(doc, at);
  const before = instructionsOf(doc, owner).length;
  const root = rp.addRubricBlock(
    doc.root,
    ownerIdOf(doc, owner),
    ['candidate'],
    undefined,
    'instructions',
  );
  if (root === doc.root) return unchanged(doc, at);
  const next = { ...doc, root };
  const added = instructionsOf(next, owner)[before];
  return {
    doc: next,
    selected: added?.path ?? at,
    changed: true,
    message: 'instructionsAdded',
  };
}

/** Changes *For* (at least one view) or *Use* of the instructions at `path`. */
export function setInstructions(
  doc: TestDocument,
  path: NodePath,
  change: {
    views?: readonly string[];
    use?: string | null;
    printedVariable?: rp.PrintedVariableSettings | null;
  },
): EditResult {
  const info = instructionsAt(doc, path);
  if (!info) return unchanged(doc, path);
  if (change.views && change.views.length === 0)
    return { ...unchanged(doc, path), message: 'instructionsNeedView' };
  const root = rp.setRubricBlock(doc.root, info.ownerId, info.index, change);
  return { doc: { ...doc, root }, selected: path, changed: root !== doc.root, message: 'changed' };
}

/** Removes the instructions at `path`. */
export function removeInstructions(doc: TestDocument, path: NodePath): EditResult {
  const info = instructionsAt(doc, path);
  if (!info) return unchanged(doc, path);
  const root = rp.removeRubricBlock(doc.root, info.ownerId, info.index);
  return {
    doc: { ...doc, root },
    selected: info.owner,
    changed: true,
    message: 'instructionsRemoved',
  };
}

/** The text of the instructions at `path`: the children of its `qti-content-body` (info§5.160). */
export function instructionsText(doc: TestDocument, path: NodePath): readonly XmlNode[] {
  const info = instructionsAt(doc, path);
  return info ? rp.rubricBlockContent(doc.root, info.ownerId, info.index) : [];
}

/**
 * Replaces the text of the instructions at `path` (ADR 0046 aanvulling 2026-12-05: the text plane
 * in the test tab writes back here). The row stays selected.
 */
export function setInstructionsText(
  doc: TestDocument,
  path: NodePath,
  nodes: readonly XmlNode[],
): EditResult {
  const info = instructionsAt(doc, path);
  if (!info) return unchanged(doc, path);
  const root = rp.setRubricBlockContent(doc.root, info.ownerId, info.index, nodes);
  return { doc: { ...doc, root }, selected: path, changed: root !== doc.root, message: 'changed' };
}

// ---- test feedback -------------------------------------------------------------------------------

export type TestFeedback = rp.TestFeedbackEntry;

/** The test feedback on the test (`owner` = []) or on a part, in order. */
export function feedbackOf(doc: TestDocument, owner: NodePath): TestFeedback[] {
  const id = ownerIdOf(doc, owner);
  return rp.readTestFeedback(doc.root).filter((f) => f.partId === id);
}

/** Every test feedback of the test and its parts. */
export const allFeedback = (doc: TestDocument): TestFeedback[] => rp.readTestFeedback(doc.root);

/** Whether *After each answer* (`access="during"`) can be chosen for feedback on this part. */
export function duringAllowed(doc: TestDocument, partId: string | null): boolean {
  if (partId === null) return true;
  const part = doc.root.children.find(
    (c): c is XmlElement =>
      isElement(c) && c.name === 'qti-test-part' && getAttribute(c, 'identifier') === partId,
  );
  return getAttribute(part ?? doc.root, 'submission-mode') !== 'simultaneous';
}

/** Sets (adds or changes) a test feedback. */
export function setFeedback(doc: TestDocument, entry: TestFeedback): EditResult {
  const root = rp.setTestFeedback(doc.root, entry);
  return { doc: { ...doc, root }, selected: [], changed: root !== doc.root, message: 'changed' };
}

const feedbackElements = (root: XmlElement): XmlElement[] =>
  root.children.flatMap((c) =>
    !isElement(c)
      ? []
      : c.name === 'qti-test-feedback'
        ? [c]
        : c.name === 'qti-test-part'
          ? c.children.filter(
              (x): x is XmlElement => isElement(x) && x.name === 'qti-test-feedback',
            )
          : [],
  );

/** The `qti-test-feedback` element with `identifier`, as the file has it (attributes and content). */
export function feedbackElement(doc: TestDocument, identifier: string): XmlElement | undefined {
  return feedbackElements(doc.root).find((e) => getAttribute(e, 'identifier') === identifier);
}

/** The test with the element of the test feedback `identifier` replaced (its data attributes, for one). */
export function replaceFeedbackElement(
  doc: TestDocument,
  identifier: string,
  next: XmlElement,
): EditResult {
  const swap = (el: XmlElement): XmlElement => ({
    ...el,
    children: el.children.map((c) =>
      isElement(c) && c.name === 'qti-test-feedback' && getAttribute(c, 'identifier') === identifier
        ? next
        : c,
    ),
  });
  const root: XmlElement = {
    ...swap(doc.root),
    children: swap(doc.root).children.map((c) =>
      isElement(c) && c.name === 'qti-test-part' ? swap(c) : c,
    ),
  };
  return { doc: { ...doc, root }, selected: [], changed: true, message: 'changed' };
}

/** Removes a test feedback. */
export function removeFeedback(doc: TestDocument, identifier: string): EditResult {
  const root = rp.removeTestFeedback(doc.root, identifier);
  return {
    doc: { ...doc, root },
    selected: [],
    changed: root !== doc.root,
    message: 'feedbackRemoved',
  };
}

/**
 * Renames a test feedback (its identifier is the value that shows it); the text stays and the
 * rules that set that value follow (`rp.renameTestFeedback`). Refused when the name is not an
 * identifier or another feedback has it.
 */
export function renameFeedback(doc: TestDocument, from: string, to: string): EditResult {
  const root = rp.renameTestFeedback(doc.root, from, to.trim());
  return {
    doc: { ...doc, root },
    selected: [],
    changed: root !== doc.root,
    message: root !== doc.root || from === to.trim() ? 'changed' : 'feedbackRenameBad',
    params: { name: to.trim() },
  };
}

/** A feedback identifier not used yet in the test: FB_1, FB_2, … */
export function newTestFeedbackIdentifier(doc: TestDocument): string {
  const used = new Set(allFeedback(doc).map((f) => f.identifier));
  let n = 1;
  while (used.has(`FB_${String(n)}`)) n += 1;
  return `FB_${String(n)}`;
}

/** The text of a test feedback: the children of its `qti-content-body` (info§5.157). */
export function feedbackText(doc: TestDocument, identifier: string): readonly XmlNode[] {
  return rp.testFeedbackContent(doc.root, identifier);
}

/** Replaces the text of a test feedback; the body is made when it is missing. */
export function setFeedbackText(
  doc: TestDocument,
  identifier: string,
  nodes: readonly XmlNode[],
): EditResult {
  const root = rp.setTestFeedbackContent(doc.root, identifier, nodes);
  return { doc: { ...doc, root }, selected: [], changed: root !== doc.root, message: 'changed' };
}
