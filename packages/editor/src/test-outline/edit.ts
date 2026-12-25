import {
  createElement,
  insertInOrder,
  getAttribute,
  isElement,
  setAttribute,
  type XmlElement,
  parseXsBoolean,
} from '@qti3-editor/qti-model';
import {
  elementAt,
  isRefLike,
  kindOf,
  newSectionTitle,
  toIdentifier,
  uniqueIdentifier,
  type NodePath,
  type TestDocument,
} from './document';
import { outlineChildren, qtiChild, type SessionAttr, type TimeAttr } from './outline';

/**
 * What an edit did. `doc` is a new tree (the old one is not touched, so it can be an undo
 * step); `selected` is where the selection goes; `message` says what happened or why nothing did,
 * as a key for the UI texts (`testOutline.edit.<message>`).
 */
export interface EditResult {
  readonly doc: TestDocument;
  readonly selected: NodePath;
  readonly changed: boolean;
  readonly message: EditMessage;
  readonly params?: Readonly<Record<string, string>>;
}

export type EditMessage =
  | 'partAdded'
  | 'sectionAdded'
  | 'itemsAdded'
  | 'itemAddedAgain'
  | 'removed'
  | 'movedUp'
  | 'movedDown'
  | 'movedIn'
  | 'movedOut'
  | 'changed'
  | 'alreadyFirst'
  | 'alreadyLast'
  | 'noSectionAbove'
  | 'itemMustStayInSection'
  | 'alreadyOuter'
  | 'lastPart'
  | 'lastSection'
  | 'cannotRemoveTest'
  | 'noSection'
  | 'ruleSaved'
  | 'ruleRemoved'
  | 'variableAdded'
  | 'variableRemoved'
  | 'variableExists'
  | 'variableInUse'
  | 'variableByEditor'
  | 'stylesheetsChanged'
  | 'sectionRefAdded'
  | 'includeAdded'
  | 'movedToFile'
  | 'cannotMoveToFile'
  | 'sectionFileCreated'
  | 'sectionCopied'
  | 'sectionCopiedRenamed'
  | 'inSectionFile'
  | 'notASectionFile'
  | 'instructionsAdded'
  | 'instructionsNeedView'
  | 'instructionsRemoved'
  | 'feedbackRemoved'
  | 'feedbackRenameBad';

/**
 * Inserts `child` where the XSD wants it, after the last sibling of the same or an earlier kind
 * (`insertInOrder` of the model, which reads the order from the XSD: one source for every level).
 */
export const insertOrdered = (parent: XmlElement, child: XmlElement): number =>
  insertInOrder(parent, child);

const clone = (doc: TestDocument): TestDocument => structuredClone(doc);

const same = (doc: TestDocument, selected: NodePath, message: EditMessage): EditResult => ({
  doc,
  selected,
  changed: false,
  message,
});

const parentPath = (path: NodePath): NodePath => path.slice(0, -1);
const lastIndex = (path: NodePath): number => path[path.length - 1] ?? -1;

function partsOf(root: XmlElement): { el: XmlElement; index: number }[] {
  return outlineChildren(root).filter((c) => kindOf(c.el) === 'part');
}

/** Letters for new sections: Section A, B, … Z, then AA. */
function sectionLetter(n: number): string {
  let s = '';
  let k = n;
  do {
    s = String.fromCharCode(65 + (k % 26)) + s;
    k = Math.floor(k / 26) - 1;
  } while (k >= 0);
  return s;
}

function countSections(el: XmlElement): number {
  let n = 0;
  for (const c of outlineChildren(el)) {
    if (kindOf(c.el) === 'section') n += 1 + countSections(c.el);
    else if (kindOf(c.el) === 'part') n += countSections(c.el);
  }
  return n;
}

function newSection(doc: TestDocument): XmlElement {
  const letter = sectionLetter(countSections(doc.root));
  return createElement('qti-assessment-section', {
    identifier: uniqueIdentifier(doc, `section-${letter}`),
    title: newSectionTitle(letter),
    visible: 'true',
  });
}

/** Adds a test part after the last one, with one empty section; the new part is selected. */
export function addPart(doc: TestDocument): EditResult {
  const next = clone(doc);
  const n = partsOf(next.root).length + 1;
  const part = createElement('qti-test-part', {
    identifier: uniqueIdentifier(next, `part-${String(n)}`),
    'navigation-mode': 'linear',
    'submission-mode': 'individual',
  });
  part.children.push(newSection(next));
  const index = insertOrdered(next.root, part);
  return { doc: next, selected: [index], changed: true, message: 'partAdded' };
}

/**
 * Adds a section: after the selected section (or the section of a selected item), at the end of a
 * selected part, or at the end of the last part when the test is selected.
 */
export function addSection(doc: TestDocument, at: NodePath): EditResult {
  const next = clone(doc);
  const section = newSection(next);
  const index = placeSection(next, at, section);
  if (!index) return same(doc, at, 'noSection');
  return {
    doc: next,
    selected: index,
    changed: true,
    message: 'sectionAdded',
    params: { title: getAttribute(section, 'title') ?? '' },
  };
}

/**
 * Puts a new section (or section ref) where *Add section* goes: after the selected section, ref or
 * the section of the selected item, or at the end of the selected (or last) part. Changes `doc`;
 * returns the path of the new node, or null when there is no part.
 */
export function placeSection(doc: TestDocument, at: NodePath, node: XmlElement): NodePath | null {
  const el = elementAt(doc, at);
  const kind = el ? kindOf(el) : null;
  let parentAt: NodePath;
  let insertAt: number;
  if (!el || kind === 'test') {
    const last = partsOf(doc.root).pop();
    if (!last) return null;
    parentAt = [last.index];
    insertAt = -1;
  } else if (kind === 'part') {
    parentAt = at;
    insertAt = -1;
  } else {
    const sectionAt = kind === 'section' || kind === 'sectionRef' ? at : parentPath(at);
    parentAt = parentPath(sectionAt);
    insertAt = lastIndex(sectionAt) + 1;
  }
  const parent = elementAt(doc, parentAt);
  if (!parent) return null;
  let index: number;
  if (insertAt === -1) {
    // At the end of the outline children, before what follows them (test feedback).
    const kids = outlineChildren(parent);
    const lastKid = kids[kids.length - 1];
    index = lastKid ? lastKid.index + 1 : -1;
    if (index === -1) index = insertOrdered(parent, node);
    else parent.children.splice(index, 0, node);
  } else {
    index = insertAt;
    parent.children.splice(index, 0, node);
  }
  return [...parentAt, index];
}

export interface ItemToAdd {
  /** The item's own identifier (the ref gets it, or a numbered one when it is taken; ADR 0015). */
  readonly identifier: string;
  /** Path of the item relative to the test file. */
  readonly href: string;
  readonly category?: string;
}

/**
 * Adds item refs to a section: after the selected item, or at the end of the selected section.
 * With a part or the test selected they go to the last section of it.
 */
export function addItems(doc: TestDocument, at: NodePath, items: readonly ItemToAdd[]): EditResult {
  if (items.length === 0) return same(doc, at, 'itemsAdded');
  const next = clone(doc);
  const target = targetSection(next, at);
  if (!target) return same(doc, at, 'noSection');
  const section = elementAt(next, target.section);
  if (!section) return same(doc, at, 'noSection');
  let index = target.after;
  let again = false;
  const firstIndex = index;
  for (const item of items) {
    const base = toIdentifier(item.identifier);
    const identifier = uniqueIdentifier(next, base);
    if (identifier !== base) again = true;
    const ref = createElement('qti-assessment-item-ref', {
      identifier,
      href: item.href,
      ...(item.category ? { category: item.category } : {}),
    });
    section.children.splice(index, 0, ref);
    index += 1;
  }
  return {
    doc: next,
    selected: [...target.section, firstIndex + items.length - 1],
    changed: true,
    message: again ? 'itemAddedAgain' : 'itemsAdded',
    params: { count: String(items.length) },
  };
}

/** The section new items go to, and the child index to insert at. */
export function targetSection(
  doc: TestDocument,
  at: NodePath,
): { section: NodePath; after: number } | null {
  const el = elementAt(doc, at);
  const kind = el ? kindOf(el) : null;
  if (el && kind === 'section') {
    const kids = outlineChildren(el);
    const lastKid = kids[kids.length - 1];
    return { section: at, after: lastKid ? lastKid.index + 1 : el.children.length };
  }
  if (el && isRefLike(kind)) {
    return { section: parentPath(at), after: lastIndex(at) + 1 };
  }
  // The test or a part: its last section, at the end.
  const scope = el ?? doc.root;
  const lastSection = (e: XmlElement, p: NodePath): NodePath | null => {
    const kids = outlineChildren(e);
    for (let i = kids.length - 1; i >= 0; i -= 1) {
      const kid = kids[i];
      if (kid && kindOf(kid.el) === 'section') return [...p, kid.index];
      if (kid && kindOf(kid.el) === 'part') {
        const found = lastSection(kid.el, [...p, kid.index]);
        if (found) return found;
      }
    }
    return null;
  };
  const found = lastSection(scope, el ? at : []);
  if (!found) return null;
  return targetSection(doc, found);
}

/** Removes a part, section or item ref. A test keeps at least one part, a part one section. */
export function remove(doc: TestDocument, at: NodePath): EditResult {
  const el = elementAt(doc, at);
  const kind = el ? kindOf(el) : null;
  if (!el || kind === 'test' || at.length === 0) return same(doc, at, 'cannotRemoveTest');
  const parent = elementAt(doc, parentPath(at));
  if (!parent) return same(doc, at, 'cannotRemoveTest');
  if (kind === 'part' && partsOf(parent).length <= 1) return same(doc, at, 'lastPart');
  if (
    kind === 'section' &&
    kindOf(parent) === 'part' &&
    outlineChildren(parent).filter(
      (c) => kindOf(c.el) === 'section' || kindOf(c.el) === 'sectionRef',
    ).length <= 1
  ) {
    return same(doc, at, 'lastSection');
  }
  const next = clone(doc);
  const nextParent = elementAt(next, parentPath(at));
  if (!nextParent) return same(doc, at, 'cannotRemoveTest');
  const siblings = outlineChildren(nextParent);
  const position = siblings.findIndex((s) => s.index === lastIndex(at));
  nextParent.children.splice(lastIndex(at), 1);
  const after = outlineChildren(nextParent);
  const neighbour = after[Math.min(position, after.length - 1)];
  return {
    doc: next,
    selected: neighbour ? [...parentPath(at), neighbour.index] : parentPath(at),
    changed: true,
    message: 'removed',
    params: { title: getAttribute(el, 'title') ?? getAttribute(el, 'identifier') ?? '' },
  };
}

export type MoveDirection = 'up' | 'down' | 'in' | 'out';

/**
 * Moves a node (Alt+Shift+arrows, as in Word's outline). Up and down swap with the neighbouring
 * outline sibling of a compatible kind; in puts it at the end of the section just above; out
 * puts it right after its section. An item ref always stays in a section.
 */
export function move(doc: TestDocument, at: NodePath, direction: MoveDirection): EditResult {
  const el = elementAt(doc, at);
  const kind = el ? kindOf(el) : null;
  if (!el || !kind || kind === 'test') return same(doc, at, 'cannotRemoveTest');
  const next = clone(doc);
  const pAt = parentPath(at);
  const parent = elementAt(next, pAt);
  const node = elementAt(next, at);
  if (!parent || !node) return same(doc, at, 'cannotRemoveTest');
  const compatible = (other: XmlElement) => {
    const k = kindOf(other);
    return kind === 'part' ? k === 'part' : k !== null && k !== 'part' && k !== 'test';
  };
  const siblings = outlineChildren(parent).filter((s) => compatible(s.el));
  const position = siblings.findIndex((s) => s.index === lastIndex(at));

  if (direction === 'up' || direction === 'down') {
    const other = siblings[position + (direction === 'up' ? -1 : 1)];
    if (!other) return same(doc, at, direction === 'up' ? 'alreadyFirst' : 'alreadyLast');
    const i = lastIndex(at);
    parent.children[i] = other.el;
    parent.children[other.index] = node;
    return {
      doc: next,
      selected: [...pAt, other.index],
      changed: true,
      message: direction === 'up' ? 'movedUp' : 'movedDown',
    };
  }

  if (kind === 'part') return same(doc, at, 'alreadyOuter');

  if (direction === 'in') {
    const above = siblings[position - 1];
    if (!above || kindOf(above.el) !== 'section') return same(doc, at, 'noSectionAbove');
    parent.children.splice(lastIndex(at), 1);
    const target = above.el;
    const kids = outlineChildren(target);
    const lastKid = kids[kids.length - 1];
    const index = lastKid ? lastKid.index + 1 : insertOrdered(target, node);
    if (lastKid) target.children.splice(index, 0, node);
    return {
      doc: next,
      selected: [...pAt, above.index, index],
      changed: true,
      message: 'movedIn',
      params: { title: getAttribute(target, 'title') ?? '' },
    };
  }

  // out
  if (kindOf(parent) !== 'section') return same(doc, at, 'alreadyOuter');
  const gAt = parentPath(pAt);
  const grand = elementAt(next, gAt);
  if (!grand) return same(doc, at, 'alreadyOuter');
  if (isRefLike(kind) && kindOf(grand) !== 'section') {
    return same(doc, at, 'itemMustStayInSection');
  }
  parent.children.splice(lastIndex(at), 1);
  const index = lastIndex(pAt) + 1;
  grand.children.splice(index, 0, node);
  return {
    doc: next,
    selected: [...gAt, index],
    changed: true,
    message: 'movedOut',
    params: { title: getAttribute(parent, 'title') ?? '' },
  };
}

// ---- attributes and settings -----------------------------------------------------------------

/** Sets (or with `undefined` removes) an attribute of the node itself. */
export function setNodeAttribute(
  doc: TestDocument,
  at: NodePath,
  name: string,
  value: string | undefined,
): EditResult {
  const el = elementAt(doc, at);
  if (!el || getAttribute(el, name) === value) return same(doc, at, 'changed');
  const next = clone(doc);
  const target = elementAt(next, at);
  if (!target) return same(doc, at, 'changed');
  setAttribute(target, name, value);
  return { doc: next, selected: at, changed: true, message: 'changed' };
}

/**
 * Properties › Attributes of a test, part, section or ref (`class` and `data-*`, info§5.4, §5.152,
 * §5.6, §5.8, §5.5): the element with the attributes as `attributes` says, changing only the names
 * that differ. Every other attribute stays as it is.
 */
export function setNodeAttributes(
  doc: TestDocument,
  at: NodePath,
  attributes: Readonly<Record<string, string | undefined>>,
): EditResult {
  const el = elementAt(doc, at);
  if (!el) return same(doc, at, 'changed');
  const names = new Set([...Object.keys(el.attributes), ...Object.keys(attributes)]);
  let result: EditResult = same(doc, at, 'changed');
  for (const name of names) {
    const value = attributes[name];
    if (getAttribute(el, name) === value) continue;
    const step = setNodeAttribute(result.doc, at, name, value);
    result = { ...step, changed: result.changed || step.changed };
  }
  return result;
}

/** Sets an attribute on a child element that holds settings, creating or removing it as needed. */
function setOnChild(
  doc: TestDocument,
  at: NodePath,
  childName: 'qti-item-session-control' | 'qti-time-limits',
  attr: string,
  value: string | undefined,
): EditResult {
  const el = elementAt(doc, at);
  if (!el) return same(doc, at, 'changed');
  const existing = qtiChild(el, childName);
  if ((existing ? getAttribute(existing, attr) : undefined) === value) {
    return same(doc, at, 'changed');
  }
  const next = clone(doc);
  const target = elementAt(next, at);
  if (!target) return same(doc, at, 'changed');
  let child = qtiChild(target, childName);
  if (!child) {
    if (value === undefined) return same(doc, at, 'changed');
    child = createElement(childName, {});
    insertOrdered(target, child);
  }
  setAttribute(child, attr, value);
  if (Object.values(child.attributes).every((v) => v === undefined)) {
    target.children.splice(target.children.indexOf(child), 1);
  }
  // A child before the outline children shifts nothing above; the node keeps its path.
  return { doc: next, selected: at, changed: true, message: 'changed' };
}

/** A session setting on a part, section or item ref; `undefined` means "Same as above". */
export function setSessionSetting(
  doc: TestDocument,
  at: NodePath,
  attr: SessionAttr,
  value: string | undefined,
): EditResult {
  return setOnChild(doc, at, 'qti-item-session-control', attr, value);
}

/** A time limit (seconds, or `true`/`false` for late submission); `undefined` removes it. */
export function setTimeLimit(
  doc: TestDocument,
  at: NodePath,
  attr: TimeAttr,
  value: string | undefined,
): EditResult {
  return setOnChild(doc, at, 'qti-time-limits', attr, value);
}

/** "Choose n of m": `null` removes `qti-selection` (all children are taken). */
export function setSelection(
  doc: TestDocument,
  at: NodePath,
  select: number | null,
  withReplacement = false,
): EditResult {
  const el = elementAt(doc, at);
  if (!el || kindOf(el) !== 'section') return same(doc, at, 'changed');
  const next = clone(doc);
  const target = elementAt(next, at);
  if (!target) return same(doc, at, 'changed');
  const existing = qtiChild(target, 'qti-selection');
  if (select === null) {
    if (!existing) return same(doc, at, 'changed');
    target.children.splice(target.children.indexOf(existing), 1);
  } else if (existing) {
    setAttribute(existing, 'select', String(select));
    setAttribute(existing, 'with-replacement', withReplacement ? 'true' : undefined);
  } else {
    insertOrdered(
      target,
      createElement('qti-selection', {
        select: String(select),
        ...(withReplacement ? { 'with-replacement': 'true' } : {}),
      }),
    );
  }
  return { doc: next, selected: at, changed: true, message: 'changed' };
}

/** Shuffle the children of a section (`qti-ordering shuffle="true"`), or not (no ordering). */
export function setShuffle(doc: TestDocument, at: NodePath, shuffle: boolean): EditResult {
  const el = elementAt(doc, at);
  if (!el || kindOf(el) !== 'section') return same(doc, at, 'changed');
  const existing = qtiChild(el, 'qti-ordering');
  if ((existing ? parseXsBoolean(getAttribute(existing, 'shuffle')) === true : false) === shuffle) {
    return same(doc, at, 'changed');
  }
  const next = clone(doc);
  const target = elementAt(next, at);
  if (!target) return same(doc, at, 'changed');
  const ordering = qtiChild(target, 'qti-ordering');
  if (shuffle) {
    if (ordering) setAttribute(ordering, 'shuffle', 'true');
    else insertOrdered(target, createElement('qti-ordering', { shuffle: 'true' }));
  } else if (ordering) {
    // Keep an ordering that carries extensions from another tool; only drop an empty one.
    const keep = ordering.children.some(isElement);
    if (keep) setAttribute(ordering, 'shuffle', undefined);
    else target.children.splice(target.children.indexOf(ordering), 1);
  }
  return { doc: next, selected: at, changed: true, message: 'changed' };
}
