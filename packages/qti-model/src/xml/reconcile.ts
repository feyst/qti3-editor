/**
 * Puts an edited tree onto the tree it was edited from (ADR 0059, Edit XML).
 *
 * The XML view shows `prettyXml(old)`; the author edits it, and the text is parsed and passed
 * through `unprettyXml`. `reconcile(old, next)` then returns a tree that means the same as `next`,
 * but in which every part that did not change is the *old* node, the same object: with its
 * original whitespace, prefixes, namespace declarations, comments, CDATA and, for content that
 * arrived invalid, exactly its original form (ADR 0013). When nothing changed it returns `old`
 * itself, so there is no undo step and Save writes the same bytes.
 *
 * Two nodes count as unchanged when they are equal apart from whitespace where `prettyXml` may
 * re-indent (`reindentable`). Old and new nodes must not be mutated afterwards: the result shares
 * them.
 */
import {
  XML_NAMESPACE,
  type XmlDocument,
  type XmlElement,
  type XmlNode,
  type XmlDoctype,
} from './nodes';
import { reindentable } from './serialize';

export interface ReconcileOptions {
  /** Extra elements with element-only content, as in `SerializeOptions.elementOnly`. */
  elementOnly?: (el: XmlElement) => boolean;
}

type Scope = ReadonlyMap<string, string>;
type Extra = ReconcileOptions['elementOnly'];

const BASE_SCOPE: Scope = new Map([['xml', XML_NAMESPACE]]);

/**
 * The declarations an element makes as the writer writes it: its own, plus its namespace when
 * that is not in scope.
 */
function declarations(el: XmlElement, scope: Scope): Record<string, string> {
  const decls = { ...el.namespaces };
  const prefix = el.prefix ?? '';
  if (el.prefix !== 'xml') {
    const have = prefix in decls ? decls[prefix] : scope.get(prefix);
    if ((have ?? '') !== (el.ns ?? '')) decls[prefix] = el.ns ?? '';
  }
  return decls;
}

function childScope(el: XmlElement, scope: Scope): Scope {
  const decls = declarations(el, scope);
  const keys = Object.keys(decls);
  if (keys.length === 0) return scope;
  const s = new Map(scope);
  for (const k of keys) s.set(k, decls[k] ?? '');
  return s;
}

/** Interned fingerprints: two nodes have the same number exactly when they count as equal. */
class Fingerprints {
  private readonly ids = new Map<string, number>();
  private readonly memo = new WeakMap<object, number>();

  constructor(private readonly extra: Extra) {}

  private intern(key: string): number {
    let id = this.ids.get(key);
    if (id === undefined) this.ids.set(key, (id = this.ids.size));
    return id;
  }

  of(node: XmlNode | XmlDoctype, scope: Scope): number {
    const known = this.memo.get(node);
    if (known !== undefined) return known;
    let key: string;
    switch (node.kind) {
      case 'text':
        key = `t${node.cdata ? 'c' : ''}\0${node.value}`;
        break;
      case 'comment':
        key = `c\0${node.value}`;
        break;
      case 'pi':
        key = `p\0${node.target}\0${node.data}`;
        break;
      case 'doctype':
        key = `d\0${node.value}`;
        break;
      case 'element': {
        const decls = declarations(node, scope);
        const inner = childScope(node, scope);
        const attrs = Object.keys(node.attributes)
          .filter((k) => node.attributes[k] !== undefined)
          .sort()
          .map((k) => {
            const colon = k.indexOf(':');
            const uri = colon > 0 ? (inner.get(k.slice(0, colon)) ?? '?') : '';
            return `${k}\u0001${uri}\u0001${node.attributes[k] ?? ''}`;
          });
        const ns = Object.keys(decls)
          .sort()
          .map((k) => `${k}\u0001${decls[k] ?? ''}`);
        const skipText = reindentable(node, this.extra);
        const kids = node.children
          .filter((c) => !(skipText && c.kind === 'text'))
          .map((c) => this.of(c, inner));
        key = `e\0${node.ns ?? ''}\0${node.name}\0${node.prefix ?? ''}\0${ns.join('\u0002')}\0${attrs.join('\u0002')}\0${kids.join(',')}`;
        break;
      }
    }
    const id = this.intern(key);
    this.memo.set(node, id);
    return id;
  }
}

/** Pairs of indices of a longest common subsequence of `a` and `b`. */
function lcs(a: readonly number[], b: readonly number[]): Array<[number, number]> {
  const n = a.length;
  const m = b.length;
  const table = new Uint32Array((n + 1) * (m + 1));
  const at = (i: number, j: number): number => table[i * (m + 1) + j] ?? 0;
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i * (m + 1) + j] =
        a[i] === b[j] ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1));
    }
  }
  const pairs: Array<[number, number]> = [];
  for (let i = 0, j = 0; i < n && j < m;) {
    if (a[i] === b[j]) {
      pairs.push([i, j]);
      i++;
      j++;
    } else if (at(i + 1, j) >= at(i, j + 1)) i++;
    else j++;
  }
  return pairs;
}

class Reconciler {
  readonly fp: Fingerprints;

  constructor(private readonly extra: Extra) {
    this.fp = new Fingerprints(extra);
  }

  element(old: XmlElement, next: XmlElement, oldScope: Scope, nextScope: Scope): XmlElement {
    if (this.fp.of(old, oldScope) === this.fp.of(next, nextScope)) return old;
    if (old.ns !== next.ns || old.name !== next.name) return next;
    const children = this.children(
      old,
      next.children,
      next,
      childScope(old, oldScope),
      childScope(next, nextScope),
    );
    return { ...next, children };
  }

  /**
   * The children of `next` (standing in `nextParent`) put onto those of `old`. Returns
   * `old.children` itself when the result is the same.
   */
  children(
    old: XmlElement,
    nextChildren: readonly XmlNode[],
    nextParent: XmlElement,
    oldScope: Scope,
    nextScope: Scope,
  ): XmlNode[] {
    const oldLoose = reindentable(old, this.extra);
    const nextLoose = reindentable({ ...nextParent, children: [...nextChildren] }, this.extra);
    const oi: number[] = [];
    old.children.forEach((c, i) => {
      if (!(oldLoose && c.kind === 'text')) oi.push(i);
    });
    const nn = nextChildren.filter((c) => !(nextLoose && c.kind === 'text'));
    const pairs = lcs(
      oi.map((i) => this.fp.of(old.children[i] as XmlNode, oldScope)),
      nn.map((c) => this.fp.of(c, nextScope)),
    );

    // Each node of the result, with the index in `old.children` of the node it came from.
    const result: Array<{ node: XmlNode; from: number | undefined }> = [];
    let po = 0;
    let pn = 0;
    const gap = (endO: number, endN: number): void => {
      let o = po;
      for (; pn < endN; pn++) {
        const c = nn[pn] as XmlNode;
        if (c.kind === 'element') {
          // The next old element of the same name in the gap: changed, not replaced.
          let k = o;
          while (k < endO) {
            const cand = old.children[oi[k] ?? -1];
            if (cand?.kind === 'element' && cand.ns === c.ns && cand.name === c.name) break;
            k++;
          }
          const cand = old.children[oi[k] ?? -1];
          if (k < endO && cand?.kind === 'element') {
            result.push({ node: this.element(cand, c, oldScope, nextScope), from: oi[k] });
            o = k + 1;
            continue;
          }
        }
        result.push({ node: c, from: undefined });
      }
      po = endO;
    };
    for (const [i, j] of pairs) {
      gap(i, j);
      result.push({ node: old.children[oi[i] ?? -1] as XmlNode, from: oi[i] });
      po = i + 1;
      pn = j + 1;
    }
    gap(oi.length, nn.length);

    let out: XmlNode[];
    if (oldLoose && nextLoose && old.children.some((c) => c.kind === 'text')) {
      // Keep the old layout: each node gets the whitespace that stood before it, a new node that
      // of its neighbour.
      const before = (i: number): XmlNode | undefined => {
        const p = old.children[i - 1];
        return p?.kind === 'text' ? p : undefined;
      };
      const lastSignificant = oi[oi.length - 1];
      const sep =
        (lastSignificant !== undefined ? before(lastSignificant) : undefined) ??
        old.children.find((c) => c.kind === 'text');
      const tail = old.children[old.children.length - 1];
      out = [];
      for (const r of result) {
        const ws = r.from !== undefined ? before(r.from) : sep;
        if (ws) out.push(ws);
        out.push(r.node);
      }
      if (tail?.kind === 'text') out.push(tail);
    } else out = result.map((r) => r.node);

    const same = out.length === old.children.length && out.every((c, i) => c === old.children[i]);
    return same ? old.children : out;
  }
}

/** See the module comment. Returns `old` itself when `next` means the same. */
export function reconcile<D extends XmlDocument>(
  old: D,
  next: D,
  options: ReconcileOptions = {},
): D {
  const r = new Reconciler(options.elementOnly);
  const root = r.element(old.root, next.root, BASE_SCOPE, BASE_SCOPE);
  const sameList = (a: readonly (XmlNode | XmlDoctype)[], b: readonly (XmlNode | XmlDoctype)[]) =>
    a.length === b.length &&
    a.every((n, i) => r.fp.of(n, BASE_SCOPE) === r.fp.of(b[i] as XmlNode, BASE_SCOPE));
  const prologue = sameList(old.prologue, next.prologue) ? old.prologue : next.prologue;
  const epilogue = sameList(old.epilogue, next.epilogue) ? old.epilogue : next.epilogue;
  // The writer always writes UTF-8, so only the version and `standalone` count.
  const o = old.declaration;
  const n = next.declaration;
  const declaration =
    (o?.version ?? '1.0') === (n?.version ?? '1.0') && o?.standalone === n?.standalone ? o : n;
  if (
    root === old.root &&
    prologue === old.prologue &&
    epilogue === old.epilogue &&
    declaration === o
  ) {
    return old;
  }
  return { ...old, declaration, prologue, root, epilogue };
}

/**
 * For Edit XML of selection: puts `next` (the parsed, unprettied text of the fragment) in place
 * of `old` (the nodes that were shown) inside `parent`, and returns the new children of
 * `parent`. `scope` is what {@link inScopeNamespaces} gave for the nodes. Returns
 * `parent.children` itself when nothing changed.
 */
export function reconcileNodes(
  parent: XmlElement,
  old: readonly XmlNode[],
  next: readonly XmlNode[],
  scope: Scope,
  options: ReconcileOptions = {},
): XmlNode[] {
  const start = parent.children.indexOf(old[0] as XmlNode);
  if (old.length === 0 || start === -1 || old.some((n, i) => parent.children[start + i] !== n)) {
    throw new Error('reconcileNodes: `old` is not a run of children of `parent`');
  }
  const r = new Reconciler(options.elementOnly);
  // The whitespace before the run belongs to it, so new nodes get the same layout.
  const prev = parent.children[start - 1];
  const from =
    prev?.kind === 'text' && reindentable(parent, options.elementOnly) ? start - 1 : start;
  const shown: XmlElement = {
    ...parent,
    children: parent.children.slice(from, start + old.length),
  };
  const merged = r.children(shown, next, parent, scope, scope);
  if (merged === shown.children) return parent.children;
  return [
    ...parent.children.slice(0, from),
    ...merged,
    ...parent.children.slice(start + old.length),
  ];
}
