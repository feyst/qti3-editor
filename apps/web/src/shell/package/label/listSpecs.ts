import { cp } from '@qti3-editor/qti-model';
import { primaryKey, withText } from './model';

/**
 * The lines of *More lines* that are a list of structures (ADR 0051, md§2.7): who else worked on
 * it, who filled in the label, the number of the label, the software it needs, what it belongs
 * with, a remark, a subject or level in a list. Each is read from and written to the fields of the
 * model (`LomExtraFields`). A row shows the first value of each part; what the model keeps beyond
 * that (a second taxon, entities after the first) stays as
 * it is, because a write spreads the item it changes (ADR 0013).
 */

export type Vocabulary = keyof typeof cp.LOM_VOCABULARIES;

export interface ListField {
  /** The id part after `label.line.<key>.`, and the text key after `pkgLabel.line.<key>.`. */
  readonly name: string;
  readonly kind: 'text' | 'vocab' | 'loc';
  readonly vocab?: Vocabulary;
  readonly hint?: 'hint.age' | 'hint.address' | 'hint.language' | 'hint.duration' | 'hint.date';
}

export interface ListSpec {
  readonly key: string;
  readonly field: keyof cp.LomFields;
  readonly fields: readonly ListField[];
  /** The items of the record. */
  items(fields: cp.LomFields): readonly object[];
  blank(): object;
  /** An item without a value in any field is not written. */
  isEmpty(item: object): boolean;
  /** What of the item can be written now (an identifier without a number cannot), or `undefined`. */
  ready(item: object): object | undefined;
  get(item: object, field: string, key: string): string;
  /** The item with `field` set to `value` (`key`: the language of a localised text). */
  set(item: object, field: string, value: string, key: string): object;
  /** Rows within a row (the alternatives of a requirement); the fields then belong to each. */
  readonly parts?: {
    count(item: object): number;
    get(item: object, part: number, field: string): string;
    set(item: object, part: number, field: string, value: string): object;
    add(item: object): object;
    remove(item: object, part: number): object;
  };
  /** Language key under which the localised parts of an item are shown. */
  keyOf(item: object, content: string, view: string, other: boolean): string;
}

const loc = (v: unknown): cp.Localised => (v ?? {}) as cp.Localised;
const text = (v: unknown): string => (typeof v === 'string' ? v : '');

function define<T extends object>(spec: {
  key: string;
  field: keyof cp.LomFields;
  fields: readonly ListField[];
  blank: () => T;
  isEmpty: (t: T) => boolean;
  ready?: (t: T) => T | undefined;
  get: (t: T, field: string, key: string) => string;
  set: (t: T, field: string, value: string, key: string) => T;
  locOf?: (t: T) => cp.Localised;
  parts?: {
    count: (t: T) => number;
    get: (t: T, part: number, field: string) => string;
    set: (t: T, part: number, field: string, value: string) => T;
    add: (t: T) => T;
    remove: (t: T, part: number) => T;
  };
}): ListSpec {
  const p = spec.parts;
  return {
    ...(p
      ? {
          parts: {
            count: (i) => p.count(i as T),
            get: (i, n, f) => p.get(i as T, n, f),
            set: (i, n, f, v) => p.set(i as T, n, f, v),
            add: (i) => p.add(i as T),
            remove: (i, n) => p.remove(i as T, n),
          },
        }
      : {}),
    key: spec.key,
    field: spec.field,
    fields: spec.fields,
    items: (f) => (f[spec.field] ?? []) as unknown as readonly object[],
    blank: spec.blank,
    isEmpty: (i) => spec.isEmpty(i as T),
    ready: (i) => (spec.ready ? spec.ready(i as T) : spec.isEmpty(i as T) ? undefined : i),
    get: (i, f, k) => spec.get(i as T, f, k),
    set: (i, f, v, k) => spec.set(i as T, f, v, k),
    keyOf: (i, content, view, other) =>
      other ? view : primaryKey(spec.locOf ? spec.locOf(i as T) : {}, content),
  };
}

/** `o` without `key`. */
const omit = <T extends object>(o: T, key: string): T =>
  Object.fromEntries(Object.entries(o).filter(([k]) => k !== key)) as T;
/** `o` with `key` set to `v` (removed when `v` is empty). */
const put = <T extends object>(o: T, key: string, v: string): T =>
  v === '' ? omit(o, key) : { ...o, [key]: v };

const first = <T>(list: readonly T[] | undefined): T | undefined => list?.[0];

function contributor(key: string, field: keyof cp.LomFields, vocab: Vocabulary, base: string) {
  return define<cp.LomContributor>({
    key,
    field,
    fields: [
      { name: 'role', kind: 'vocab', vocab },
      { name: 'name', kind: 'text' },
      { name: 'date', kind: 'text', hint: 'hint.date' },
    ],
    blank: () => ({ role: '', entities: [] }),
    isEmpty: (c) => c.entities.length === 0 && c.date === undefined && c.role === '',
    get: (c, f) =>
      f === 'role' ? c.role : f === 'name' ? (first(c.entities) ?? '') : (c.date ?? ''),
    set: (c, f, v) => {
      const next: cp.LomContributor =
        f === 'role'
          ? { ...c, role: v }
          : f === 'name'
            ? { ...c, entities: v === '' ? c.entities.slice(1) : [v, ...c.entities.slice(1)] }
            : put(c, 'date', v);
      // A name or a date needs a role (`contribute` has one); the first of the vocabulary that says nothing.
      return next.role === '' && (next.entities.length > 0 || next.date !== undefined)
        ? { ...next, role: base }
        : next;
    },
  });
}

const identifiers = define<{ catalog?: string; entry: string }>({
  key: 'metaId',
  field: 'metadataIdentifiers',
  fields: [
    { name: 'catalog', kind: 'text' },
    { name: 'entry', kind: 'text' },
  ],
  blank: () => ({ entry: '' }),
  isEmpty: (i) => i.entry === '' && (i.catalog ?? '') === '',
  ready: (i) => (i.entry === '' ? undefined : i),
  get: (i, f) => (f === 'catalog' ? (i.catalog ?? '') : i.entry),
  set: (i, f, v) => {
    return f === 'catalog' ? put(i, 'catalog', v) : { ...i, entry: v };
  },
});

type Alternative = cp.LomRequirement['orComposites'][number];
const altKey = (field: string): keyof Alternative =>
  field === 'type' || field === 'minimumVersion' || field === 'maximumVersion' ? field : 'name';
const isBlankAlternative = (a: Alternative): boolean => Object.keys(a).length === 0;

// Every alternative of a requirement (`orComposite`) is shown, in order. A new alternative is a
// draft on the screen until it has a value: an empty `orComposite` is not written. What the model
// keeps of an alternative beyond type and name (minimum and maximum version) stays (ADR 0013).
const requirement = define<cp.LomRequirement>({
  key: 'requirement',
  field: 'requirements',
  fields: [
    { name: 'type', kind: 'vocab', vocab: 'requirementType' },
    { name: 'name', kind: 'vocab', vocab: 'requirementName' },
    { name: 'minimumVersion', kind: 'text' },
    { name: 'maximumVersion', kind: 'text' },
  ],
  blank: () => ({ orComposites: [{}] }),
  isEmpty: (r) => r.orComposites.every(isBlankAlternative),
  ready: (r) => {
    const written = r.orComposites.filter((a) => !isBlankAlternative(a));
    return written.length === 0 ? undefined : { ...r, orComposites: written };
  },
  get: (r, f) => text(first(r.orComposites)?.[altKey(f)]),
  set: (r, f, v) => ({
    ...r,
    orComposites: r.orComposites.map((a, i) => (i === 0 ? put(a, f, v) : a)),
  }),
  parts: {
    count: (r) => Math.max(1, r.orComposites.length),
    get: (r, n, f) => text(r.orComposites[n]?.[altKey(f)]),
    set: (r, n, f, v) => {
      const list = r.orComposites.length === 0 ? [{}] : r.orComposites;
      return { ...r, orComposites: list.map((a, i) => (i === n ? put(a, f, v) : a)) };
    },
    add: (r) => ({
      ...r,
      orComposites: [...(r.orComposites.length === 0 ? [{}] : r.orComposites), {}],
    }),
    remove: (r, n) => ({ ...r, orComposites: r.orComposites.filter((_, i) => i !== n) }),
  },
});

const withDescription = <T extends { description?: cp.Localised }>(
  t: T,
  key: string,
  v: string,
): T => {
  const next = withText(loc(t.description), key, v);
  const rest = omit(t, 'description');
  return Object.keys(next).length === 0 ? rest : { ...rest, description: next };
};

const annotation = define<cp.LomAnnotation>({
  key: 'annotation',
  field: 'annotations',
  fields: [
    { name: 'name', kind: 'text' },
    { name: 'date', kind: 'text', hint: 'hint.date' },
    { name: 'description', kind: 'loc' },
  ],
  blank: () => ({}),
  isEmpty: (a) => a.entity === undefined && a.date === undefined && a.description === undefined,
  get: (a, f, k) =>
    f === 'name' ? (a.entity ?? '') : f === 'date' ? (a.date ?? '') : (a.description?.[k] ?? ''),
  set: (a, f, v, k) => {
    if (f === 'description') return withDescription(a, k, v);
    return put(a, f === 'name' ? 'entity' : 'date', v);
  },
  locOf: (a) => loc(a.description),
});

const relation = define<cp.LomRelation>({
  key: 'relation',
  field: 'relations',
  fields: [
    { name: 'kind', kind: 'vocab', vocab: 'relationKind' },
    { name: 'catalog', kind: 'text' },
    { name: 'entry', kind: 'text' },
    { name: 'description', kind: 'loc' },
  ],
  blank: () => ({ identifiers: [] }),
  isEmpty: (r) => r.kind === undefined && r.identifiers.length === 0 && r.description === undefined,
  ready: (r) => {
    const identifiers = r.identifiers.filter((i) => i.entry !== '');
    const next = { ...r, identifiers };
    return next.kind === undefined && identifiers.length === 0 && next.description === undefined
      ? undefined
      : next;
  },
  get: (r, f, k) =>
    f === 'kind'
      ? (r.kind ?? '')
      : f === 'catalog'
        ? (first(r.identifiers)?.catalog ?? '')
        : f === 'entry'
          ? (first(r.identifiers)?.entry ?? '')
          : (r.description?.[k] ?? ''),
  set: (r, f, v, k) => {
    if (f === 'description') return withDescription(r, k, v);
    if (f === 'kind') return put(r, 'kind', v);
    const [head, ...others] = r.identifiers;
    const base = {
      entry: head?.entry ?? '',
      ...(head?.catalog === undefined ? {} : { catalog: head.catalog }),
    };
    const id: { catalog?: string; entry: string } =
      f === 'catalog' ? put(base, 'catalog', v) : { ...base, entry: v };
    const empty = id.entry === '' && (id.catalog ?? '') === '';
    return { ...r, identifiers: empty ? others : [id, ...others] };
  },
  locOf: (r) => loc(r.description),
});

type Path = cp.LomClassification['paths'][number];
const classification = define<cp.LomClassification>({
  key: 'classification',
  field: 'classifications',
  fields: [
    { name: 'purpose', kind: 'vocab', vocab: 'purpose' },
    { name: 'source', kind: 'loc' },
    { name: 'id', kind: 'text' },
    { name: 'entry', kind: 'loc' },
    { name: 'description', kind: 'loc' },
  ],
  blank: () => ({ paths: [] }),
  isEmpty: (c) =>
    c.purpose === undefined &&
    c.paths.length === 0 &&
    c.description === undefined &&
    (c.keywords?.length ?? 0) === 0,
  get: (c, f, k) => {
    const path = first(c.paths);
    const taxon = first(path?.taxons);
    return f === 'purpose'
      ? (c.purpose ?? '')
      : f === 'source'
        ? (path?.source?.[k] ?? '')
        : f === 'id'
          ? (taxon?.id ?? '')
          : f === 'entry'
            ? (taxon?.entry?.[k] ?? '')
            : (c.description?.[k] ?? '');
  },
  set: (c, f, v, k) => {
    if (f === 'description') return withDescription(c, k, v);
    if (f === 'purpose') return put(c, 'purpose', v);
    const [head, ...others] = c.paths;
    const path: Path = head ?? { taxons: [] };
    let next: Path;
    if (f === 'source') {
      const source = withText(loc(path.source), k, v);
      const rest = omit(path, 'source');
      next = Object.keys(source).length === 0 ? rest : { ...rest, source };
    } else {
      const [t, ...more] = path.taxons;
      let taxon: { id?: string; entry?: cp.Localised } = { ...t };
      if (f === 'id') taxon = put(taxon, 'id', v);
      else {
        const entry = withText(loc(taxon.entry), k, v);
        taxon = Object.keys(entry).length === 0 ? omit(taxon, 'entry') : { ...taxon, entry };
      }
      next = {
        ...path,
        taxons: Object.keys(taxon).length === 0 ? more : [taxon, ...more],
      };
    }
    const emptyPath = next.source === undefined && next.taxons.length === 0;
    return { ...c, paths: emptyPath ? others : [next, ...others] };
  },
  locOf: (c) =>
    loc(first(c.paths)?.source ?? first(first(c.paths)?.taxons)?.entry ?? c.description),
});

/** The list lines, by the key of `cp.LOM_LINES`. */
export const LIST: Readonly<Record<string, ListSpec>> = {
  contributor: contributor('contributor', 'contributors', 'roleLifeCycle', 'unknown'),
  metaBy: contributor('metaBy', 'metadataContributors', 'roleMetaMetadata', 'creator'),
  metaId: identifiers,
  requirement,
  relation,
  annotation,
  classification,
};
