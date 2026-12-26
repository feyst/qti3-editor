import {
  createElement,
  type ItemDocument,
  type QtiChild,
  text,
  type validation,
  type XmlElement,
  type XmlNode,
  parseXsBoolean,
} from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import { Transform } from '@tiptap/pm/transform';
import { applyDocToItem, interactionNodeXml, itemToDoc } from '../page/mapping';
import { nodeType } from '../page/schemaAccess';
import { type PageProblem, pageProblems } from '../page/problems';
import { bodyOf, interactionIdentifiers } from './choice';
import { editorProblems, scoringProblems } from './interactions/problems';
import { kindOf } from './interactions/registry';
import { defaultScoring, type ScoringMode } from './interactions/scoringModel';
import { elementsOf, sameList, textOf } from './interactions/model';
import './interactions';
import { pciProblems } from './interactions/pciProblems';
import {
  objectIdsOf,
  objectScoringOf,
  withObjectScoring,
} from './interactions/graphic/positionObject';
import type { PciOpenCheck } from './pciCheck';
import {
  END_ATTEMPT,
  feedbackIdsOfBody,
  feedbackIdsOfDoc,
  hintAdaptive,
  hintSignature,
} from './interactions/endAttempt';
import { endBlockId, hasHintRules, hintBlockId } from './scoringHints';
import {
  isExternalInteraction,
  readAutoState,
  readScoringState,
  type ScoredInteraction,
  type ScoringInfo,
  feedbackNeedsRules,
  syncFeedbackRules,
  syncScoring,
} from './scoring';
import { insertInItemOrder } from './itemChildren';

/** The document of the item body, or one empty paragraph when the item has none. */
export function initialDoc(item: ItemDocument, extra: { pciCheck?: PciOpenCheck } = {}): PMNode {
  const doc = itemToDoc(item, { keyOf: (el) => declaredKey(item.root, el) });
  return doc
    ? withReadState(doc, item.root, extra)
    : nodeType('doc').create(null, nodeType('paragraph').create());
}

/** Gives interaction objects the editor state their kind reads from the declaration. */
function withReadState(
  doc: PMNode,
  root: XmlElement,
  extra: { pciCheck?: PciOpenCheck } = {},
): PMNode {
  const tr = new Transform(doc);
  let questions = 0;
  doc.descendants((n) => {
    if (n.type.name === 'interaction' || n.type.name === 'interaction_inline') questions += 1;
    return true;
  });
  doc.descendants((n, pos) => {
    if (n.type.name !== 'interaction' && n.type.name !== 'interaction_inline') return true;
    const xml = n.attrs['xml'] as XmlElement | null;
    let state = xml ? kindOf(xml.name)?.readState?.(root, xml) : null;
    // ---- 3c scoring ---- who scores this question, from `external-scored` of the opened item
    // ---- 3b point ---- a stage: each object is a question of its own, with its own scoring (K5)
    const stage = xml?.name === 'qti-position-object-stage' ? xml : null;
    const objects = stage ? objectIdsOf(stage) : [];
    for (const rid of objects) {
      const obj = stage ? interactionWith(stage, rid) : undefined;
      const own = obj ? readScoringState(root, obj, questions) : null;
      const auto = obj && !isExternalState(own) ? readAutoState(root, obj) : null;
      if (own || auto) state = withObjectScoring(state ?? {}, rid, { ...own, ...auto });
    }
    const read = xml && objects.length === 0 ? readScoringState(root, xml, questions) : null;
    if (read) state = { ...state, ...read };
    const auto =
      xml && objects.length === 0 && !isExternalState(read) ? readAutoState(root, xml) : null;
    if (auto) state = { ...state, ...auto };
    // ---- 3c pci ----
    if (state && xml?.name === 'qti-portable-custom-interaction' && extra.pciCheck)
      state = { ...state, openCheck: extra.pciCheck };
    if (state)
      tr.setNodeMarkup(pos, undefined, {
        ...n.attrs,
        editor: { ...(n.attrs['editor'] as object), ...state },
      });
    return true;
  });
  return tr.doc;
}

/** A person or another system scores the question: its points are not those of a rule. */
const isExternalState = (read: { scoring: ScoringMode } | null | undefined): boolean =>
  read?.scoring === 'human' || read?.scoring === 'externalMachine';

/** The object `rid` of a stage. */
function interactionWith(stage: XmlElement, rid: string): XmlElement | undefined {
  return stage.children.find(
    (c): c is XmlElement =>
      c.kind === 'element' &&
      c.name === 'qti-position-object-interaction' &&
      c.attributes['response-identifier'] === rid,
  );
}

/** The scoring choice, its points or a slider range differ from what the opened item says (3c). */
function scoringStateChanged(
  root: XmlElement,
  old: XmlElement,
  questions: number,
  state: Readonly<Record<string, unknown>>,
): boolean {
  if (state['fixKey'] === true) return true;
  // A stage: does the scoring of any of its objects differ from the item (K5)?
  if (old.name === 'qti-position-object-stage')
    return objectIdsOf(old).some((rid) => {
      const obj = interactionWith(old, rid);
      return obj ? scoringStateChanged(root, obj, questions, objectScoringOf(state, rid)) : false;
    });
  const read = readScoringState(root, old, questions);
  const chosen = state['scoring'];
  if (typeof chosen === 'string' && chosen !== (read?.scoring ?? defaultScoring(old.name)))
    return true;
  const auto = isExternalState(read) ? null : readAutoState(root, old);
  if (JSON.stringify(state['margin'] ?? null) !== JSON.stringify(auto?.margin ?? null)) return true;
  const points = state['points'];
  return typeof points === 'number' && points !== (read?.points ?? auto?.points);
}

const declarationOf = (root: XmlElement, id: string): XmlElement | undefined =>
  elementsOf(root, 'qti-response-declaration').find((d) => d.attributes['identifier'] === id);

/**
 * The correct response of an interaction as the lexical values of its declaration; `[]` when it
 * has none yet. `null` for an interaction no editor manages (its declaration is left alone).
 */
export function declaredKey(root: XmlElement, interaction: XmlElement): string[] | null {
  if (!kindOf(interaction.name)) return null;
  const id = interaction.attributes['response-identifier'];
  const decl = id === undefined ? undefined : declarationOf(root, id);
  if (!decl) return [];
  if (decl.attributes['cardinality'] === 'record') return null;
  const correct = elementsOf(decl, 'qti-correct-response')[0];
  if (!correct) return [];
  // Other attributes mean there is more to it than a list of values. `interpretation` is only a
  // text about the key (info§5.35.1, set in the scoring view): the key stays the editor's and the
  // text is kept when the key changes.
  if (Object.keys(correct.attributes).some((a) => a !== 'interpretation')) return null;
  return elementsOf(correct, 'qti-value').map((v) => textOf(v).trim());
}

const isEl = (n: XmlNode, name?: string): n is XmlElement =>
  n.kind === 'element' && (name === undefined || n.name === name);

interface Binding {
  cardinality: 'single' | 'multiple' | 'ordered';
  baseType: string;
}

/** The response declaration an interaction needs (BIND-01); `null` for kinds not covered yet. */
function bindingOf(el: XmlElement): Binding | null {
  switch (el.name) {
    case 'qti-choice-interaction': {
      const max = el.attributes['max-choices'];
      return {
        cardinality: max === undefined || max === '1' ? 'single' : 'multiple',
        baseType: 'identifier',
      };
    }
    case 'qti-inline-choice-interaction':
      return { cardinality: 'single', baseType: 'identifier' };
    case 'qti-text-entry-interaction':
    case 'qti-extended-text-interaction':
      return { cardinality: 'single', baseType: 'string' };
    case 'qti-order-interaction':
      return { cardinality: 'ordered', baseType: 'identifier' };
    default:
      return null;
  }
}

interface Placed {
  xml: XmlElement;
  /** The correct response the document holds; `null` when no editor manages it. */
  key: string[] | null;
  state: Record<string, unknown>;
}

function interactionsIn(doc: PMNode): Map<string, Placed> {
  const out = new Map<string, Placed>();
  doc.descendants((n) => {
    const xml = interactionNodeXml(n);
    // A question the page keeps as XML inside a node it does not edit (an opaque block, the parts
    // of a feedback, rubric or template block): it is still a question of the item, so its
    // declaration and scoring stay (the page does not change it, so there is no key).
    if (!xml)
      for (const hidden of hiddenInteractions(n))
        if (!out.has(hidden.id)) out.set(hidden.id, hidden.placed);
    // ---- 3b point ---- a stage holds one interaction per object
    const inner = xml
      ? kindOf(xml.name)?.expand?.(
          xml,
          (n.attrs['key'] as string[] | null) ?? [],
          (n.attrs['editor'] as Record<string, unknown> | undefined) ?? {},
        )
      : undefined;
    for (const part of inner ?? []) {
      const rid = part.xml.attributes['response-identifier'];
      if (rid !== undefined && !out.has(rid)) out.set(rid, part);
    }
    if (xml) {
      const id = xml.attributes['response-identifier'];
      if (id !== undefined && !out.has(id))
        out.set(id, {
          xml,
          key: (n.attrs['key'] as string[] | null) ?? null,
          state: (n.attrs['editor'] as Record<string, unknown> | undefined) ?? {},
        });
    }
    return true;
  });
  return out;
}

type Hidden = { id: string; placed: Placed }[];
/** Nodes are immutable and shared between states: each is looked through once. */
const hiddenByNode = new WeakMap<PMNode, Hidden>();

/** Interactions inside the XML a node keeps in its attributes (not found as page nodes). */
function hiddenInteractions(n: PMNode): Hidden {
  const known = hiddenByNode.get(n);
  if (known) return known;
  const found: { id: string; placed: Placed }[] = [];
  const walk = (x: unknown): void => {
    if (Array.isArray(x)) {
      for (const c of x) walk(c);
      return;
    }
    if (typeof x !== 'object' || x === null) return;
    const el = x as Partial<XmlElement>;
    if (el.kind !== 'element' || typeof el.name !== 'string') return;
    const id = el.attributes?.['response-identifier'];
    if (el.name.endsWith('-interaction') && id !== undefined)
      found.push({ id, placed: { xml: el as XmlElement, key: null, state: {} } });
    else for (const c of el.children ?? []) walk(c);
  };
  for (const v of Object.values(n.attrs)) walk(v);
  hiddenByNode.set(n, found);
  return found;
}

/** The interactions of the item body that was read, by response identifier. */
function interactionsOfBody(body: XmlElement | undefined): Map<string, XmlElement> {
  const out = new Map<string, XmlElement>();
  const walk = (el: XmlElement) => {
    const id = el.attributes['response-identifier'];
    if (el.name.endsWith('-interaction') && id !== undefined && !out.has(id)) out.set(id, el);
    for (const c of el.children) if (c.kind === 'element') walk(c);
  };
  if (body) walk(body);
  return out;
}

/**
 * What of an interaction decides how it is scored and declared: its elements and attributes, not
 * the text in it. Typing in a prompt or an answer does not change the scoring, so it must not
 * write the scoring or the declaration again (a declaration the item has stays as it is).
 */
function shapeOf(el: XmlElement): unknown {
  return [
    el.name,
    el.attributes,
    el.children.filter((c): c is XmlElement => c.kind === 'element').map(shapeOf),
  ];
}
const sameShape = (a: XmlElement, b: XmlElement): boolean =>
  JSON.stringify(shapeOf(a)) === JSON.stringify(shapeOf(b));

const valueElement = (v: string): XmlElement =>
  createElement('qti-value', {}, [text(v)] as QtiChild<'qti-value'>[]);

/**
 * `decl` with the declaration brought in step with its interaction: base-type and cardinality
 * when the interaction was changed in this session, and the correct response when the document's
 * key differs from it (interacties.md E4/E5). Anything else in the declaration stays.
 */
function syncDeclaration(
  decl: XmlElement,
  placed: Placed,
  original: XmlElement | undefined,
  root: XmlElement,
): XmlElement {
  const kind = kindOf(placed.xml.name);
  if (!kind) return decl;
  let next = decl;
  const key = placed.key;
  const changed = original === undefined || !sameShape(original, placed.xml);
  if (changed) {
    const binding = kind.declare(placed.xml, key ?? [], placed.state);
    const attributes = {
      ...next.attributes,
      cardinality: binding.cardinality,
      'base-type': binding.baseType,
    } as XmlElement['attributes'];
    next = { ...next, attributes };
  }
  if (key !== null && !sameList(key, declaredKey(root, placed.xml) ?? [])) {
    const previous = next.children.find((c) => isEl(c, 'qti-correct-response'));
    const meaning = previous && isEl(previous) ? previous.attributes['interpretation'] : undefined;
    const rest = next.children.filter((c) => !isEl(c, 'qti-correct-response'));
    const at = rest.findIndex((c) => !isEl(c, 'qti-default-value'));
    const correct = createElement(
      'qti-correct-response',
      meaning === undefined ? {} : { interpretation: meaning },
      key.map(valueElement) as QtiChild<'qti-correct-response'>[],
    );
    const withKey: XmlNode[] = [...rest];
    withKey.splice(
      at < 0 ? withKey.length : at,
      0,
      ...(key.length > 0 ? [correct as XmlNode] : []),
    );
    next = { ...next, children: withKey };
  }
  return kind.syncDeclaration
    ? kind.syncDeclaration(next, placed.xml, key ?? [], placed.state)
    : next;
}

/**
 * `string-identifier` (text entry, "Also keep raw text in"): the second declaration, a single
 * string, is made when an interaction names one that does not exist, and removed when the author
 * took the attribute away (or the interaction itself). A declaration the item already has is
 * never touched, so an imported item stays as it was.
 */
function syncStringDeclarations(
  children: XmlNode[],
  originals: ReadonlyMap<string, XmlElement>,
  inDoc: ReadonlyMap<string, Placed>,
): boolean {
  let changed = false;
  const wanted = new Set<string>();
  for (const { xml } of inDoc.values()) {
    const sid = xml.attributes['string-identifier'];
    if (sid !== undefined && sid !== '') wanted.add(sid);
  }
  for (const original of originals.values()) {
    const sid = original.attributes['string-identifier'];
    if (sid === undefined || wanted.has(sid)) continue;
    const at = children.findIndex(
      (c) => isEl(c, 'qti-response-declaration') && c.attributes['identifier'] === sid,
    );
    if (at >= 0) {
      children.splice(at, 1);
      changed = true;
    }
  }
  for (const sid of wanted) {
    const exists = children.some(
      (c) => isEl(c, 'qti-response-declaration') && c.attributes['identifier'] === sid,
    );
    if (exists) continue;
    insertInItemOrder(
      children,
      createElement('qti-response-declaration', {
        identifier: sid,
        cardinality: 'single',
        'base-type': 'string',
      }),
    );
    changed = true;
  }
  return changed;
}

/**
 * BIND-01 and scoring follow the interactions (vlak.md section 2): a declaration is created for an
 * interaction that has none, and removed when its interaction was in the item body that was read
 * and is gone from the document. Declarations nobody touched stay as they are. With one fresh
 * `RESPONSE` and no response processing yet, `SCORE` and the match-correct template are added
 * (see `scoring.ts`).
 */
function syncDeclarations(
  writtenInput: ItemDocument,
  original: ItemDocument,
  doc: PMNode,
): { item: ItemDocument; scoring: ScoringInfo } {
  let written = writtenInput;
  const inDoc = interactionsIn(doc);
  const originalBody = bodyOf(original);
  const before = new Set(originalBody ? interactionIdentifiers(originalBody) : []);
  const children = [...written.root.children];
  let changed = false;

  for (const id of before) {
    if (inDoc.has(id)) continue;
    const at = children.findIndex(
      (c) => isEl(c, 'qti-response-declaration') && c.attributes['identifier'] === id,
    );
    if (at >= 0) {
      children.splice(at, 1);
      changed = true;
    }
  }
  if (before.size > 0 && inDoc.size === 0) {
    const rp = children.findIndex(
      (c) =>
        isEl(c, 'qti-response-processing') &&
        c.attributes['template'] !== undefined &&
        c.children.length === 0,
    );
    if (rp >= 0) {
      children.splice(rp, 1);
      changed = true;
    }
  }

  const declared = new Set(
    children
      .filter((c): c is XmlElement => isEl(c, 'qti-response-declaration'))
      .map((c) => c.attributes['identifier'] ?? ''),
  );
  for (const [id, { xml, state }] of inDoc) {
    const binding = kindOf(xml.name)?.declare(xml, [], state) ?? bindingOf(xml);
    if (declared.has(id) || !binding) continue;
    insertInItemOrder(
      children,
      createElement('qti-response-declaration', {
        identifier: id,
        cardinality: binding.cardinality,
        'base-type': binding.baseType as 'identifier',
      }),
    );
    changed = true;
  }
  // Declarations follow their interactions: binding and correct response (E4, E5).
  const originals = interactionsOfBody(originalBody);
  const rootNow = { ...written.root, children };
  children.forEach((c, i) => {
    if (!isEl(c, 'qti-response-declaration')) return;
    const placed = inDoc.get(c.attributes['identifier'] ?? '');
    if (!placed) return;
    const synced = syncDeclaration(
      c,
      placed,
      originals.get(c.attributes['identifier'] ?? ''),
      rootNow,
    );
    if (synced !== c) {
      children[i] = synced;
      changed = true;
    }
  });
  if (syncStringDeclarations(children, originals, inDoc)) changed = true;
  // Scoring follows the interactions (ADR 0029); only when they or their declarations changed.
  // ---- 3c endattempt ---- hint buttons decide `adaptive`, and which of them have a hint block
  const feedbackNow = feedbackIdsOfDoc(doc);
  const ordered: ScoredInteraction[] = [...inDoc].map(([id, { xml, state }]) => ({
    id,
    xml,
    state,
    ...(xml.name === END_ATTEMPT
      ? { hint: feedbackNow.has(hintBlockId(id)), end: feedbackNow.has(endBlockId(id)) }
      : {}),
  }));
  const adaptiveBefore = parseXsBoolean(original.root.attributes['adaptive']) === true;
  const adaptive =
    hintAdaptive(doc) ?? parseXsBoolean(written.root.attributes['adaptive']) === true;
  const hintsBefore = feedbackIdsOfBody(originalBody);
  const hintsChanged =
    hintSignature(ordered.map((i) => [i.id, i.xml, i.hint === true, i.end === true])) !==
      hintSignature(
        [...originals].map(([id, xml]) => [
          id,
          xml,
          hintsBefore.has(hintBlockId(id)),
          hintsBefore.has(endBlockId(id)),
        ]),
      ) ||
    (adaptive !== adaptiveBefore &&
      (ordered.some((i) => i.xml.name === END_ATTEMPT) || hasHintRules(children)));
  if (
    adaptive !== (parseXsBoolean(written.root.attributes['adaptive']) === true) &&
    inDoc.size > 0
  ) {
    written = {
      ...written,
      root: {
        ...written.root,
        attributes: { ...written.root.attributes, adaptive: adaptive ? 'true' : 'false' },
      },
    };
    changed = true;
  }
  // Feedback marks that no rule sets yet need the standard form, not a template (ADR 0029 2b).
  const needsFeedbackRules =
    !adaptive &&
    feedbackNeedsRules(
      children,
      ordered.map((i) => i.id),
    );
  const scoring = syncScoring(children, {
    ...(needsFeedbackRules ? { noTemplate: true } : {}),
    adaptive,
    adaptiveBefore,
    hintsChanged,
    interactions: ordered,
    previousIds: [...originals.keys()],
    previousExternal: [...originals.values()].filter((x) => isExternalInteraction(x.name)).length,
    changed: needsFeedbackRules || interactionsChanged(original, children, ordered, originals),
  });
  if (!adaptive)
    syncFeedbackRules(
      children,
      ordered.map((i) => i.id),
    );
  if (JSON.stringify(children) !== JSON.stringify(written.root.children)) changed = true;
  if (!changed) return { item: written, scoring };
  return { item: { ...written, root: { ...written.root, children } }, scoring };
}

/**
 * The interactions or their response declarations differ from the item that was opened: ids in
 * order, the XML of an interaction, or its declaration (key, mapping, binding).
 */
function interactionsChanged(
  original: ItemDocument,
  children: readonly XmlNode[],
  now: readonly ScoredInteraction[],
  originals: ReadonlyMap<string, XmlElement>,
): boolean {
  if (
    !sameList(
      [...originals.keys()],
      now.map((i) => i.id),
    )
  )
    return true;
  for (const { id, xml, state } of now) {
    const old = originals.get(id);
    if (!old || !sameShape(old, xml)) return true;
    // ---- 3c scoring ---- who scores, the points and the slider range are editor state
    if (state && scoringStateChanged(original.root, old, originals.size, state)) return true;
    const before = declarationOf(original.root, id);
    const after = children.find(
      (c): c is XmlElement =>
        isEl(c, 'qti-response-declaration') && c.attributes['identifier'] === id,
    );
    if (JSON.stringify(before) !== JSON.stringify(after)) return true;
  }
  return false;
}

type Synced = ReturnType<typeof syncDeclarations>;
const syncedByDoc = new WeakMap<PMNode, { item: ItemDocument; result: Synced }>();

/**
 * The body of `doc` written into `item` and the declarations synchronised. The shell asks this
 * several times for every state of the page (menus, tab names, checks), so the last answer for a
 * page state is kept. The caller gets its own root and child list.
 */
function synced(item: ItemDocument, doc: PMNode): Synced {
  let known = syncedByDoc.get(doc);
  if (known?.item !== item) {
    known = { item, result: syncDeclarations(applyDocToItem(item, doc), item, doc) };
    syncedByDoc.set(doc, known);
  }
  const { item: written, scoring } = known.result;
  const { root } = written;
  return {
    item: {
      ...written,
      root: { ...root, attributes: { ...root.attributes }, children: [...root.children] },
    },
    scoring,
  };
}

/**
 * The item as it is saved: the body written from `doc` (the same path as Save) and the
 * declarations of the interactions kept in step. ADR 0013: this never refuses; open problems
 * are listed by {@link pageProblemsFor}.
 */
export function writeItem(item: ItemDocument, doc: PMNode): ItemDocument {
  return synced(item, doc).item;
}

/**
 * The item after a change outside the body (`next`, made from `before`: a mapping from the scoring
 * view), with the scoring written again as saving would after that change (ADR 0029): the
 * declarations are compared with `before`, so a new mapping gets its rule. The body is not
 * written: it stays as `next` has it.
 */
export function rescoreItem(next: ItemDocument, before: ItemDocument, doc: PMNode): ItemDocument {
  const written = syncDeclarations(applyDocToItem(next, doc), before, doc).item;
  // The body stays as `next` has it: the page writes its own body on save.
  const body = next.root.children.find((c) => isEl(c, 'qti-item-body'));
  if (!body) return written;
  const children = written.root.children.map((c) => (isEl(c, 'qti-item-body') ? body : c));
  return { ...written, root: { ...written.root, children } };
}

/** What the scoring of the item is and what changed in it compared with the opened item. */
export function scoringStatus(item: ItemDocument, doc: PMNode): ScoringInfo {
  return synced(item, doc).scoring;
}

/**
 * Problems of the item as it would be saved, mapped to places in the page. ALT-01 (a picture that
 * is not described yet, `data-qte-needs-description`) comes from the validation layer; the
 * `category` of each problem is kept.
 */
export function pageProblemsFor(
  item: ItemDocument,
  doc: PMNode,
  options: validation.ValidateOptions = {},
): PageProblem[] {
  const { item: written, scoring } = synced(item, doc);
  return [
    ...pageProblems(written, doc, options),
    ...editorProblems(doc, options),
    ...pciProblems(doc),
    ...scoringProblems(scoring, written.root),
  ];
}

/**
 * The item with the scoring the editor writes itself (ADR 0029): a response processing of the
 * author's own is dropped and written again from the questions, as for a new item ("Back to
 * standard", ADR 0034). Feedback rules and lookups of the author go with it; the declarations of
 * outcomes stay. Adaptive items keep their rules (ADR 0029 section 1).
 */
export function standardScoringOf(item: ItemDocument, doc: PMNode): ItemDocument {
  if (parseXsBoolean(item.root.attributes['adaptive']) === true) return item;
  const without = (c: XmlNode): XmlNode => (isEl(c, 'qti-item-body') ? { ...c, children: [] } : c);
  const stripped: ItemDocument = {
    ...item,
    root: {
      ...item.root,
      children: item.root.children.filter((c) => !isEl(c, 'qti-response-processing')),
    },
  };
  // The original has an empty body, so that every question of the page counts as new.
  const original: ItemDocument = {
    ...stripped,
    root: { ...stripped.root, children: stripped.root.children.map(without) },
  };
  return syncDeclarations(applyDocToItem(stripped, doc), original, doc).item;
}
