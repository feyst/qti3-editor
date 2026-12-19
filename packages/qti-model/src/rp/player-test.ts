/**
 * The test as a player gets it in the preview of a test (ADR 0052, aanvulling toets-preview).
 *
 * The preview runs two engines side by side: our `createTestSession` (the route in the margin)
 * and the Citolab player `qti-test` (what the student sees). They must show the same items in the
 * same order. The same seed does not give that: each engine has its own random stream and its own
 * shuffle, and `qti-test` 9.6.2 ignores `qti-selection` (spike ontwerper-a, 2026-12-19). So the
 * player gets a copy in which the plan of *this* session is written out:
 *
 * - selection (info§5.129) and ordering (info§5.98) resolved: only the chosen children, in the
 *   planned order; `qti-selection` and `qti-ordering` are left out;
 * - invisible sections that the shuffle dissolved (`keep-together="false"`) are gone, their
 *   children stand where the plan put them;
 * - `qti-assessment-section-ref` inlined (the player cannot load them from the package) and
 *   `xi:include` followed, both as the session did;
 * - item references whose item is not in the package are left out, as the session does;
 * - a child chosen more than once (`with-replacement`) gets a new identifier for each further
 *   occurrence, listed in `items`. The same identifier twice would be XSD-valid (`IdentifierDType`
 *   is not `xs:ID`), but breaks TEST-04 (info§4.4.1, info§5.6: unique in the test), and a player
 *   keeps its state per identifier. Branch rules are pointed at the occurrence the session jumps
 *   to (the first one after the rule), so the route in the player stays the route in the margin.
 *
 * Everything else of the test (declarations, time limits, item session control, rules, rubric
 * blocks, test feedback, outcome processing) is kept as it is: those are what players can differ
 * in, and the margin says so.
 */
import type { ModelMessage } from '../messages';
import type { XmlDocument, XmlElement, XmlNode } from '../xml/nodes';
import { plannedTest, type PlannedNode, type TestSession } from './test-session';

const STRUCTURE = new Set([
  'qti-assessment-item-ref',
  'qti-assessment-section',
  'qti-assessment-section-ref',
]);
const RESOLVED = new Set(['qti-selection', 'qti-ordering']);

export interface PlayerItem {
  /** Identifier of the item reference in the copy. */
  readonly identifier: string;
  /** Identifier and occurrence in the plan (`TestSession.items()`). */
  readonly planIdentifier: string;
  readonly occurrence: number;
  readonly href: string;
}

export interface PlayerTest {
  /** The copy, ready for `serializeXml` and the player. */
  readonly doc: XmlDocument;
  /** Every item reference of the copy, in document order (the order of the plan). */
  readonly items: readonly PlayerItem[];
  /**
   * Where the copy cannot carry the plan exactly: `rp.player-section-dissolved` (a section that
   * the shuffle dissolved: rules that name it see nothing in the player) and
   * `rp.player-occurrence-renamed` (a further occurrence with a new identifier).
   */
  readonly messages: readonly ModelMessage[];
}

const isQti = (n: XmlNode): n is XmlElement => n.kind === 'element';

/**
 * The copy of the test for the player, from the plan of `session` (see the module comment). Use
 * the session itself, not a new one with the same seed: then the margin and the player follow
 * exactly the same plan.
 * @throws Error when `session` was not made by `createTestSession`.
 */
export function resolvedTestForPlayer(session: TestSession): PlayerTest {
  const plan = plannedTest(session);
  if (!plan) throw new Error('resolvedTestForPlayer: not a session of createTestSession');
  const messages: ModelMessage[] = plan.dissolved.map((section) => ({
    code: 'rp.player-section-dissolved',
    params: { section },
  }));
  const items: PlayerItem[] = [];

  // Identifiers in use, so a renamed occurrence never takes one that exists.
  const taken = new Set<string>();
  const collect = (el: XmlElement): void => {
    const id = el.attributes['identifier'];
    if (id !== undefined) taken.add(id);
    for (const c of el.children) if (isQti(c)) collect(c);
  };
  collect(plan.test);
  const visit = (n: PlannedNode): void => {
    collect(n.el);
    n.children.forEach(visit);
  };
  plan.parts.forEach(visit);

  const rename = (n: PlannedNode): string => {
    if (n.occurrence === 1) return n.id;
    let id = `${n.id}-${String(n.occurrence)}`;
    for (let k = 2; taken.has(id); k++) id = `${n.id}-${String(n.occurrence)}-${String(k)}`;
    taken.add(id);
    messages.push({
      code: 'rp.player-occurrence-renamed',
      params: { identifier: n.id, occurrence: n.occurrence, as: id },
    });
    return id;
  };

  // Every node in document order of the copy, with its identifier there and where its subtree ends.
  interface Entry {
    readonly node: PlannedNode;
    readonly id: string;
    readonly part: number;
    end: number;
  }
  const entries: Entry[] = [];
  const at = new Map<PlannedNode, number>();
  const number = (n: PlannedNode, part: number): void => {
    const e: Entry = { node: n, id: n.kind === 'part' ? n.id : rename(n), part, end: 0 };
    at.set(n, entries.length);
    entries.push(e);
    n.children.forEach((c) => {
      number(c, part);
    });
    e.end = entries.length;
  };
  plan.parts.forEach((p, i) => {
    number(p, i);
  });
  const entryOf = (n: PlannedNode): Entry => entries[at.get(n) ?? -1] as Entry;

  /**
   * The identifier in the copy of what a branch rule of `owner` jumps to: as the session looks
   * for it, the first node with that identifier after the owner (after an item, or after the whole
   * section or part), within the part unless the owner is a part.
   */
  const targetOf = (owner: PlannedNode, target: string): string => {
    if (target.startsWith('EXIT_')) return target;
    const own = entryOf(owner);
    const from = owner.kind === 'item' ? (at.get(owner) ?? 0) + 1 : own.end;
    for (let j = from; j < entries.length; j++) {
      const e = entries[j] as Entry;
      if (owner.kind !== 'part' && e.part !== own.part) break;
      if ((e.node.kind === 'part') !== (owner.kind === 'part')) continue;
      if (e.node.id === target) return e.id;
    }
    return target;
  };

  /** `el` with the targets of its branch rules pointing at the occurrences the session reaches. */
  const retarget = (n: PlannedNode, el: XmlElement): XmlElement => {
    const children = el.children.map((c) => {
      if (!isQti(c) || c.name !== 'qti-branch-rule') return c;
      const target = c.attributes['target'] ?? '';
      const to = targetOf(n, target);
      return to === target ? c : { ...c, attributes: { ...c.attributes, target: to } };
    });
    return children.some((c, i) => c !== el.children[i]) ? { ...el, children } : el;
  };

  /** `el` with its structural children replaced by `children`, where the first of them stood. */
  const withChildren = (el: XmlElement, children: XmlNode[], attrs = el.attributes): XmlElement => {
    const out: XmlNode[] = [];
    let placed = false;
    for (const c of el.children) {
      if (isQti(c) && RESOLVED.has(c.name)) continue;
      if (isQti(c) && STRUCTURE.has(c.name)) {
        if (!placed) out.push(...children);
        placed = true;
        continue;
      }
      out.push(c);
    }
    if (!placed) {
      // No structure left in the source (all of it was unavailable): before what must follow it.
      const at = out.findIndex((c) => isQti(c) && c.name === 'qti-test-feedback');
      out.splice(at === -1 ? out.length : at, 0, ...children);
    }
    return { ...el, attributes: attrs, children: out };
  };

  const copy = (n: PlannedNode): XmlElement => {
    const identifier = entryOf(n).id;
    if (n.kind === 'item') {
      items.push({
        identifier,
        planIdentifier: n.id,
        occurrence: n.occurrence,
        href: n.el.attributes['href'] ?? '',
      });
      const el = retarget(n, n.el);
      return identifier === n.id ? el : { ...el, attributes: { ...el.attributes, identifier } };
    }
    // Adaptive selection is not simulated: the player gets the section as written.
    if (n.el.children.some((c) => isQti(c) && c.name === 'qti-adaptive-selection')) return n.el;
    const attrs = { ...n.el.attributes, identifier };
    return withChildren(retarget(n, n.el), n.children.map(copy), attrs);
  };

  const parts = plan.parts.map(copy);
  const test: XmlElement = {
    ...plan.test,
    children: plan.test.children.flatMap((c) => {
      if (!isQti(c) || c.name !== 'qti-test-part') return [c];
      const i = plan.test.children.filter((x) => isQti(x) && x.name === 'qti-test-part').indexOf(c);
      const p = parts[i];
      return p ? [p] : [];
    }),
  };
  return {
    doc: {
      declaration: { version: '1.0', encoding: 'UTF-8' },
      prologue: [],
      root: test,
      epilogue: [],
    },
    items,
    messages,
  };
}
