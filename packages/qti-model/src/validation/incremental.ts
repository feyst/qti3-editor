import type { XmlDocument } from '../xml/nodes';
import { validate } from './engine';
import type { FoundProblem, PackageInfo, Problem, RuleTrace } from './types';

/**
 * Incremental package validation for background checking (ADR 0005).
 *
 * `update(pkg)` returns exactly what {@link validatePackage} returns, but re-validates only the
 * documents whose own content, or whose package context as the rules actually read it, changed.
 * The rules are not annotated by hand: each rule is run against a tracking view of the package
 * that records what that rule looks at (a file's existence, one document, the manifest, the whole
 * list of files or documents). A rule's result is reused while the document and everything that
 * rule read are unchanged, so an edit to one item re-runs only the rules of the test and the
 * manifest that read that item, not all of them. New rules are therefore covered without changes
 * here.
 *
 * Pure data and string hashing only: no DOM, no Node APIs, so it runs in a Web Worker. Documents
 * are hashed once per object identity; an editor that keeps untouched documents as the same
 * object (structural sharing) pays only for what it changed.
 */
export interface PackageValidator {
  /** Validates the package; identical to `validatePackage(pkg)`, reusing what did not change. */
  update(pkg: PackageInfo): Map<string, Problem[]>;
  /** Package paths of which at least one rule ran (was not reused) in the last `update`. */
  readonly lastValidated: readonly string[];
  /** The rules that ran in the last `update`, as `path#RULE-ID`; the others were reused. */
  readonly lastRuleRuns: readonly string[];
  /** Forgets everything. */
  reset(): void;
}

const MANIFEST_PATH = 'imsmanifest.xml';

/** cyrb53: a fast 53-bit string hash; collisions are as unlikely as for any 53-bit digest. */
function hashString(s: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

interface RuleEntry {
  /** What this rule read, as dependency key to the value it had. */
  readonly deps: ReadonlyMap<string, string>;
  readonly found: readonly FoundProblem[];
}

interface CacheEntry {
  readonly hash: string;
  /** What was read outside any rule (building the context): every rule depends on it. */
  readonly shared: ReadonlyMap<string, string>;
  readonly rules: ReadonlyMap<string, RuleEntry>;
  readonly problems: Problem[];
}

export function createPackageValidator(): PackageValidator {
  const docHashes = new WeakMap<XmlDocument, string>();
  let cache = new Map<string, CacheEntry>();
  let lastValidated: string[] = [];
  let lastRuleRuns: string[] = [];

  const hashOf = (doc: XmlDocument): string => {
    let h = docHashes.get(doc);
    if (h === undefined) {
      h = hashString(JSON.stringify(doc));
      docHashes.set(doc, h);
    }
    return h;
  };

  return {
    get lastValidated() {
      return lastValidated;
    },
    get lastRuleRuns() {
      return lastRuleRuns;
    },
    reset() {
      cache = new Map();
      lastValidated = [];
      lastRuleRuns = [];
    },
    update(pkg) {
      const documents = pkg.documents ?? new Map<string, XmlDocument>();
      let entriesHash: string | undefined;
      let documentsHash: string | undefined;
      const hashOfEntries = (): string => (entriesHash ??= hashString(pkg.entries.join('\n')));
      const hashOfDocuments = (): string =>
        (documentsHash ??= hashString(
          [...documents].map(([p, d]) => `${p}\0${hashOf(d)}`).join('\n'),
        ));
      const hashOfManifest = (): string => (pkg.manifest ? hashOf(pkg.manifest) : '');

      /** The current value of a dependency key. */
      const current = (key: string): string => {
        if (key === 'entries') return hashOfEntries();
        if (key === 'documents') return hashOfDocuments();
        if (key === 'manifest') return hashOfManifest();
        if (key === 'manifest?') return pkg.manifest ? '1' : '0';
        if (key === 'documents?') return pkg.documents ? '1' : '0';
        if (key === 'texts?') return pkg.texts ? '1' : '0';
        const path = key.slice(key.indexOf(':') + 1);
        if (key.startsWith('text:')) return pkg.texts?.get(path) ?? '\0none';
        if (key.startsWith('file:')) return pkg.entries.includes(path) ? '1' : '0';
        const doc = documents.get(path);
        return doc ? hashOf(doc) : '';
      };

      const run = (
        path: string,
        doc: XmlDocument,
        own: string,
        old: CacheEntry | undefined,
      ): CacheEntry => {
        const shared = new Map<string, string>();
        let sink: Map<string, string> = shared;
        const read = (key: string): void => {
          if (!sink.has(key)) sink.set(key, current(key));
        };
        const sameAs = (deps: ReadonlyMap<string, string>): boolean =>
          [...deps].every(([k, v]) => current(k) === v);
        // A document of the same content whose shared reads are unchanged keeps the rules it held.
        const keep = old && old.hash === own && sameAs(old.shared) ? old : undefined;
        // Nothing it read changed: the whole document keeps its held result without a run.
        if (keep && [...keep.rules.values()].every((r) => sameAs(r.deps))) return keep;
        const rules = new Map<string, RuleEntry>();
        const ran = { any: false };
        const trace: RuleTrace = {
          reuse: (id) => {
            const held = keep?.rules.get(id);
            if (!held || !sameAs(held.deps)) return undefined;
            rules.set(id, held);
            return held.found;
          },
          begin: (id) => {
            ran.any = true;
            ranRules.push(`${path}#${id}`);
            sink = new Map();
            rules.set(id, { deps: sink, found: [] });
          },
          end: (id, found) => {
            rules.set(id, { deps: sink, found });
            sink = shared;
          },
        };
        const entries = new Proxy(pkg.entries as string[], {
          get(target, prop, receiver) {
            if (prop === 'includes')
              return (value: string) => {
                read(`file:${value}`);
                return target.includes(value);
              };
            if (typeof prop === 'string' && /^\d+$/.test(prop)) read('entries');
            else if (prop !== 'constructor') read('entries');
            const v: unknown = Reflect.get(target, prop, receiver);
            return typeof v === 'function' ? (v as () => unknown).bind(target) : v;
          },
        });
        const view: ReadonlyMap<string, XmlDocument> = {
          get: (p) => {
            read(`doc:${p}`);
            return documents.get(p);
          },
          has: (p) => {
            read(`doc:${p}`);
            return documents.has(p);
          },
          get size() {
            read('documents');
            return documents.size;
          },
          keys: () => (read('documents'), documents.keys()),
          values: () => (read('documents'), documents.values()),
          entries: () => (read('documents'), documents.entries()),
          forEach: (fn, thisArg) => {
            read('documents');
            documents.forEach(fn, thisArg);
          },
          [Symbol.iterator]: () => (read('documents'), documents[Symbol.iterator]()),
        };
        const textView: ReadonlyMap<string, string> | undefined = pkg.texts && {
          get: (p) => {
            read(`text:${p}`);
            return pkg.texts?.get(p);
          },
          has: (p) => {
            read(`text:${p}`);
            return pkg.texts?.has(p) ?? false;
          },
          get size() {
            return pkg.texts?.size ?? 0;
          },
          keys: () => pkg.texts?.keys() ?? [].values(),
          values: () => pkg.texts?.values() ?? [].values(),
          entries: () => pkg.texts?.entries() ?? [].values(),
          forEach: (fn, thisArg) => pkg.texts?.forEach(fn, thisArg),
          [Symbol.iterator]: () => pkg.texts?.[Symbol.iterator]() ?? [].values(),
        };
        const tracked = {
          entries,
          get texts() {
            read('texts?');
            return textView;
          },
          get manifest() {
            read('manifest');
            return pkg.manifest;
          },
          get documents() {
            read('documents?');
            return pkg.documents ? view : undefined;
          },
        };
        const problems = validate(doc, {
          package: tracked as PackageInfo,
          documentPath: path,
          trace,
        });
        // Nothing ran: the problems are the held list itself, as before.
        return { hash: own, shared, rules, problems: !ran.any && keep ? keep.problems : problems };
      };

      const fresh = (path: string, doc: XmlDocument): Problem[] => {
        const own = hashOf(doc);
        const before = ranRules.length;
        const entry = run(path, doc, own, cache.get(path));
        next.set(path, entry);
        if (ranRules.length > before) validated.push(path);
        return entry.problems;
      };

      const next = new Map<string, CacheEntry>();
      const validated: string[] = [];
      const ranRules: string[] = [];
      const out = new Map<string, Problem[]>();
      if (pkg.manifest) out.set(MANIFEST_PATH, fresh(MANIFEST_PATH, pkg.manifest));
      for (const [path, doc] of documents) out.set(path, fresh(path, doc));
      cache = next;
      lastValidated = validated;
      lastRuleRuns = ranRules;
      return out;
    },
  };
}
