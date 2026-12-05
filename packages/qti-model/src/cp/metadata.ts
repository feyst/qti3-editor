/**
 * Reading and setting the metadata of a package: the LOM record (`lom:lom`) and the curriculum
 * standards (`csm:curriculumStandardsMetadataSet`) of a resource or of the manifest.
 *
 * - CP 3.0.1 allows one `lom:lom` per resource and per manifest (XSD `ResourceMetadataDType`,
 *   `ManifestMetadataDType`; ADR 0041). A text with more than one language is therefore one element
 *   with a `string` per language, not a record per language. {@link Localised} is that shape.
 * - A text has the language it is given: this code never fills one in (ADR 0038). The key `''` means
 *   "no language": the `string` is written without `language`.
 * - Resource metadata that lives in a file of its own (`resourcemetadata/xml`, impl§6.3) is read per
 *   file ({@link readLomRecords}) and edited in that file ({@link setExternalLom}); it is never moved
 *   into the manifest.
 * - Everything this code does not know about stays in the tree as it was (lossless): fields that are
 *   not in {@link LomFields}, foreign elements, extra `string`s of other categories.
 *
 * Spec: Metadata `md` §2.7 (LOM profile; `md§2.7.3.4` for the multilingual remark that ADR 0041
 * departs from), `impl` §6.3 (external metadata), §6.4 (curriculum standards metadata), CP 3.0.1
 * XSD (`lom:lom` and `csmd:curriculumStandardsMetadataSet`, both `maxOccurs="1"`).
 */
import { QtiParseError } from '../errors';
import type { XmlElement, XmlNode } from '../xml/nodes';
import { parseXml } from '../xml/parse';
import { serializeXml } from '../xml/serialize';
import { checkNewFile } from './filenames';
import { addResource, canonicalResourceType, getResources, type PackageMessage } from './manifest';
import { CP_NAMESPACE, CSM_NAMESPACE, LOM_NAMESPACE, QTI_METADATA_NAMESPACE } from './namespaces';
import {
  baseOf,
  bytesToText,
  resolvePackagePath,
  resourceFilePaths,
  textToBytes,
  uniqueId,
  type QtiPackage,
} from './package';

/** A text per language. The key `''` is a text without a language. */
export type Localised = Readonly<Record<string, string>>;

/** The LOM elements the editor edits (the label of a package, spec brief stap 10). */
export interface LomFields {
  /** `general/identifier`. */
  identifiers: ReadonlyArray<{ catalog?: string; entry: string }>;
  /** `general/title`. */
  title: Localised;
  /** `general/language`: one value per language the resource uses (ADR 0041). */
  languages: readonly string[];
  /** `general/description`. */
  description: Localised;
  /** `general/keyword`: one element per keyword, a text per language. */
  keywords: Readonly<Record<string, readonly string[]>>;
  /** `lifeCycle/version`. */
  version: Localised;
  /** `lifeCycle/status/value` (`draft`, `final`, `revised`, `unavailable`). */
  status?: string;
  /** `lifeCycle/contribute` with role `author`: the formatted name (vCard `FN`). */
  authors: readonly string[];
  /** `technical/format`: the first one. */
  format?: string;
  /** `educational/learningResourceType/value` (QTI profile: `exercise` or `questionnaire`). */
  learningResourceType?: string;
  /** `rights/copyrightAndOtherRestrictions/value` as a boolean. */
  copyright?: boolean;
  /** `rights/description`. */
  rights: Localised;
  // ---- the rest of the profile a teacher meets (ADR 0051 §2; present only when the record has them) ----
  /** `educational/context/value` (`school`, `higher education`, `training`, `other`). */
  context?: readonly string[];
  /** `educational/difficulty/value` (`very easy` to `very difficult`). */
  difficulty?: string;
  /** `educational/intendedEndUserRole/value` (`teacher`, `author`, `learner`, `manager`). */
  endUserRoles?: readonly string[];
  /** `educational/typicalAgeRange`, the first string of each (e.g. `10-12`). */
  ageRanges?: readonly string[];
  /** `educational/typicalLearningTime/duration` (an ISO 8601 duration, e.g. `PT30M`). */
  learningTime?: string;
  /** `technical/size` (bytes, as text). */
  size?: string;
  /** `technical/location`. */
  locations?: readonly string[];
  /** `technical/duration/duration` (an ISO 8601 duration). */
  duration?: string;
  /** `rights/cost/value` as a boolean. */
  cost?: boolean;
  /** `lifeCycle/contribute` of every role except `author` (see `authors`). */
  contributors?: readonly LomContributor[];
  /** `metaMetadata/metadataschema`. */
  metadataSchemas?: readonly string[];
  /** `classification`, one entry per element. */
  classifications?: readonly LomClassification[];
  /** `annotation`, one entry per element. */
  annotations?: readonly LomAnnotation[];
  /** `relation`, one entry per element. */
  relations?: readonly LomRelation[];
}

export interface LomContributor {
  /** `role/value`, e.g. `publisher`, `editor`, `validator`. */
  role: string;
  /** `entity`, as the formatted name (vCard `FN`). */
  entities: readonly string[];
  /** `date/dateTime`. */
  date?: string;
}

export interface LomClassification {
  /** `purpose/value`, e.g. `discipline`, `educational level`. */
  purpose?: string;
  /** `taxonPath`: a source and a path of taxons (`id` and `entry`). */
  paths: ReadonlyArray<{
    source?: string;
    taxons: ReadonlyArray<{ id?: string; entry?: string }>;
  }>;
  description?: string;
  keywords?: readonly string[];
}

export interface LomAnnotation {
  /** `entity`, as the formatted name (vCard `FN`). */
  entity?: string;
  /** `date/dateTime`. */
  date?: string;
  description?: string;
}

export interface LomRelation {
  /** `kind/value`, e.g. `isbasedon`, `references`. */
  kind?: string;
  /** `resource/identifier`. */
  identifiers: ReadonlyArray<{ catalog?: string; entry: string }>;
  /** `resource/description`. */
  description?: string;
}

/** What {@link applyLom} changes: a member that is present replaces that field, an empty value removes it. */
export type LomPatch = { [K in keyof LomFields]?: LomFields[K] | undefined };

const LOM_VOCABULARY_SOURCE = 'LOMv1.0';

// ---- element helpers -----------------------------------------------------------------------------

const kids = (el: XmlElement, name?: string): XmlElement[] =>
  el.children.filter(
    (c): c is XmlElement => c.kind === 'element' && (name === undefined || c.name === name),
  );
const textOf = (el: XmlElement): string =>
  el.children
    .map((c) => (c.kind === 'text' ? c.value : ''))
    .join('')
    .trim();
const lomEl = (
  name: string,
  children: XmlNode[] = [],
  attributes: Record<string, string> = {},
): XmlElement => ({
  kind: 'element',
  name,
  prefix: 'lom',
  ns: LOM_NAMESPACE,
  namespaces: {},
  attributes,
  children,
});
const lomText = (name: string, value: string): XmlElement => lomEl(name, [{ kind: 'text', value }]);
const lomVocab = (name: string, value: string): XmlElement =>
  lomEl(name, [lomText('source', LOM_VOCABULARY_SOURCE), lomText('value', value)]);
const path = (el: XmlElement | undefined, ...names: string[]): XmlElement | undefined => {
  let at = el;
  for (const n of names) at = at ? kids(at, n)[0] : undefined;
  return at;
};

/** The `string` children of a LangString element, as a text per language. */
function readStrings(el: XmlElement, into: Record<string, string>): void {
  for (const s of kids(el, 'string')) {
    const lang = s.attributes['language'] ?? '';
    // Two strings with one language: the first wins on read, both stay in the tree until written.
    if (!(lang in into)) into[lang] = textOf(s);
  }
}

function stringElements(value: Localised): XmlElement[] {
  return Object.entries(value)
    .filter(([, v]) => v !== '')
    .map(([lang, v]) =>
      lomEl('string', [{ kind: 'text', value: v }], lang === '' ? {} : { language: lang }),
    );
}

/** The category element `name` of the record (created at the end when `create`). */
function category(lom: XmlElement, name: string, create: boolean): XmlElement | undefined {
  const found = kids(lom, name)[0];
  if (found || !create) return found;
  const made = lomEl(name);
  lom.children.push(made);
  return made;
}

/** Removes empty categories that this code emptied. */
function tidy(lom: XmlElement): void {
  lom.children = lom.children.filter(
    (c) => !(c.kind === 'element' && c.ns === LOM_NAMESPACE && c.children.length === 0),
  );
}

// ---- the extra fields: reading ---------------------------------------------------------------------

const firstString = (el: XmlElement | undefined): string | undefined => {
  const t = el ? kids(el, 'string')[0] : undefined;
  return t ? textOf(t) : undefined;
};
const vocabText = (el: XmlElement | undefined): string | undefined => {
  const v = el ? path(el, 'value') : undefined;
  return v ? textOf(v) : undefined;
};
const dateText = (el: XmlElement | undefined): string | undefined => {
  const d = el ? path(el, 'dateTime') : undefined;
  return d ? textOf(d) : undefined;
};
const some = <T>(list: Array<T | undefined>): T[] =>
  list.filter((x): x is T => x !== undefined && x !== '');

function readContributor(c: XmlElement): LomContributor {
  const date = dateText(path(c, 'date'));
  return {
    role: vocabText(path(c, 'role')) ?? '',
    entities: kids(c, 'entity').map((e) => vcardName(textOf(e))),
    ...(date === undefined ? {} : { date }),
  };
}

function readClassification(c: XmlElement): LomClassification {
  const purpose = vocabText(path(c, 'purpose'));
  const description = firstString(path(c, 'description'));
  const keywords = some(kids(c, 'keyword').map(firstString));
  return {
    ...(purpose === undefined ? {} : { purpose }),
    paths: kids(c, 'taxonPath').map((tp) => {
      const source = firstString(path(tp, 'source'));
      return {
        ...(source === undefined ? {} : { source }),
        taxons: kids(tp, 'taxon').map((t) => {
          const id = path(t, 'id');
          const entry = firstString(path(t, 'entry'));
          return {
            ...(id === undefined ? {} : { id: textOf(id) }),
            ...(entry === undefined ? {} : { entry }),
          };
        }),
      };
    }),
    ...(description === undefined ? {} : { description }),
    ...(keywords.length === 0 ? {} : { keywords }),
  };
}

function readAnnotation(a: XmlElement): LomAnnotation {
  const entity = path(a, 'entity');
  const date = dateText(path(a, 'date'));
  const description = firstString(path(a, 'description'));
  return {
    ...(entity === undefined ? {} : { entity: vcardName(textOf(entity)) }),
    ...(date === undefined ? {} : { date }),
    ...(description === undefined ? {} : { description }),
  };
}

function readRelation(r: XmlElement): LomRelation {
  const kind = vocabText(path(r, 'kind'));
  const resource = path(r, 'resource');
  const description = firstString(resource ? path(resource, 'description') : undefined);
  return {
    ...(kind === undefined ? {} : { kind }),
    identifiers: (resource ? kids(resource, 'identifier') : []).map((i) => {
      const catalog = path(i, 'catalog');
      return {
        ...(catalog ? { catalog: textOf(catalog) } : {}),
        entry: textOf(path(i, 'entry') ?? i),
      };
    }),
    ...(description === undefined ? {} : { description }),
  };
}

/** The extra fields of `lom`, only those the record has. */
function readExtra(lom: XmlElement): Partial<LomFields> {
  const out: { -readonly [K in keyof LomFields]?: LomFields[K] } = {};
  const edu = path(lom, 'educational');
  const list = (v: string[]): string[] | undefined => (v.length > 0 ? v : undefined);
  if (edu) {
    const context = list(some(kids(edu, 'context').map(vocabText)));
    if (context) out.context = context;
    const difficulty = vocabText(path(edu, 'difficulty'));
    if (difficulty) out.difficulty = difficulty;
    const roles = list(some(kids(edu, 'intendedEndUserRole').map(vocabText)));
    if (roles) out.endUserRoles = roles;
    const ages = list(some(kids(edu, 'typicalAgeRange').map(firstString)));
    if (ages) out.ageRanges = ages;
    const time = path(edu, 'typicalLearningTime', 'duration');
    if (time && textOf(time) !== '') out.learningTime = textOf(time);
  }
  const tech = path(lom, 'technical');
  if (tech) {
    const size = path(tech, 'size');
    if (size && textOf(size) !== '') out.size = textOf(size);
    const locations = list(some(kids(tech, 'location').map(textOf)));
    if (locations) out.locations = locations;
    const duration = path(tech, 'duration', 'duration');
    if (duration && textOf(duration) !== '') out.duration = textOf(duration);
  }
  const cost = vocabText(path(lom, 'rights', 'cost'));
  if (cost === 'yes' || cost === 'no') out.cost = cost === 'yes';
  const contributors = kids(path(lom, 'lifeCycle') ?? lomEl('x'), 'contribute')
    .map(readContributor)
    .filter((c) => c.role !== 'author');
  if (contributors.length > 0) out.contributors = contributors;
  const schemas = list(
    some(kids(path(lom, 'metaMetadata') ?? lomEl('x'), 'metadataschema').map(textOf)),
  );
  if (schemas) out.metadataSchemas = schemas;
  const classifications = kids(lom, 'classification').map(readClassification);
  if (classifications.length > 0) out.classifications = classifications;
  const annotations = kids(lom, 'annotation').map(readAnnotation);
  if (annotations.length > 0) out.annotations = annotations;
  const relations = kids(lom, 'relation').map(readRelation);
  if (relations.length > 0) out.relations = relations;
  return out;
}

// ---- reading ----------------------------------------------------------------------------------------

/** The editable fields of a `lom:lom` element. Missing fields are empty. */
export function readLom(lom: XmlElement): LomFields {
  const general = path(lom, 'general');
  const title: Record<string, string> = {};
  const description: Record<string, string> = {};
  const version: Record<string, string> = {};
  const rights: Record<string, string> = {};
  for (const t of general ? kids(general, 'title') : []) readStrings(t, title);
  for (const d of general ? kids(general, 'description') : []) readStrings(d, description);
  for (const v of kids(path(lom, 'lifeCycle') ?? lomEl('x'), 'version')) readStrings(v, version);
  for (const d of kids(path(lom, 'rights') ?? lomEl('x'), 'description')) readStrings(d, rights);
  const keywords: Record<string, string[]> = {};
  for (const k of general ? kids(general, 'keyword') : []) {
    const one: Record<string, string> = {};
    readStrings(k, one);
    for (const [lang, v] of Object.entries(one)) (keywords[lang] ??= []).push(v);
  }
  const authors: string[] = [];
  for (const c of kids(path(lom, 'lifeCycle') ?? lomEl('x'), 'contribute')) {
    if (textOf(path(c, 'role', 'value') ?? lomEl('x')) !== 'author') continue;
    for (const e of kids(c, 'entity')) authors.push(vcardName(textOf(e)));
  }
  const copyright = textOf(
    path(lom, 'rights', 'copyrightAndOtherRestrictions', 'value') ?? lomEl('x'),
  );
  const fields: LomFields = {
    identifiers: (general ? kids(general, 'identifier') : []).map((i) => {
      const catalog = path(i, 'catalog');
      return {
        ...(catalog ? { catalog: textOf(catalog) } : {}),
        entry: textOf(path(i, 'entry') ?? i),
      };
    }),
    title,
    languages: (general ? kids(general, 'language') : []).map(textOf),
    description,
    keywords,
    version,
    authors,
    rights,
  };
  const format = path(lom, 'technical', 'format');
  if (format) fields.format = textOf(format);
  const status = path(lom, 'lifeCycle', 'status', 'value');
  if (status) fields.status = textOf(status);
  const type = path(lom, 'educational', 'learningResourceType', 'value');
  if (type) fields.learningResourceType = textOf(type);
  if (copyright === 'yes' || copyright === 'no') fields.copyright = copyright === 'yes';
  return { ...fields, ...readExtra(lom) };
}

const vcard = (name: string): string => `BEGIN:VCARD\nVERSION:2.1\nFN:${name}\nEND:VCARD`;
function vcardName(text: string): string {
  const m = /^FN[^:\n]*:(.*)$/m.exec(text);
  return (m?.[1] ?? text).trim();
}

// ---- writing ----------------------------------------------------------------------------------------

/** Replaces the langstring field `cat/name` (the first element holds all strings; others are removed). */
function setLangString(lom: XmlElement, cat: string, name: string, value: Localised): void {
  const strings = stringElements(value);
  const parent = category(lom, cat, strings.length > 0);
  if (!parent) return;
  const existing = kids(parent, name);
  parent.children = parent.children.filter((c) => !existing.slice(1).includes(c as XmlElement));
  const first = existing[0];
  if (strings.length === 0) {
    if (first) parent.children = parent.children.filter((c) => c !== first);
  } else if (first) {
    first.children = strings;
  } else parent.children.push(lomEl(name, strings));
}

function setValues(parent: XmlElement, name: string, elements: XmlElement[]): void {
  const old = kids(parent, name);
  if (old.length === 0) {
    parent.children.push(...elements);
    return;
  }
  const at = parent.children.indexOf(old[0] as XmlElement);
  parent.children = parent.children.filter((c) => !old.includes(c as XmlElement));
  parent.children.splice(Math.min(at, parent.children.length), 0, ...elements);
}

// ---- the extra fields: writing -------------------------------------------------------------------

/** Stable text of a value (keys in order), to tell whether a field was changed. */
const canon = (v: unknown): string =>
  JSON.stringify(v, (_k, x: unknown) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b)))
      : x,
  );

/**
 * Makes the children `name` of `parent` (those that pass `only`) say `items`. An element whose
 * content already reads as an item is kept as it is, with whatever else it holds (a language, an
 * extension element); only new items are built and only items that are gone are removed.
 */
function reconcile<T>(
  parent: XmlElement,
  name: string,
  items: readonly T[],
  read: (el: XmlElement) => T,
  build: (item: T) => XmlElement,
  only: (el: XmlElement) => boolean = () => true,
): void {
  const existing = kids(parent, name).filter(only);
  const used = new Set<XmlElement>();
  const result = items.map((item) => {
    const key = canon(item);
    const hit = existing.find((e) => !used.has(e) && canon(read(e)) === key);
    if (hit) {
      used.add(hit);
      return hit;
    }
    return build(item);
  });
  const first = existing[0];
  const at = first ? parent.children.indexOf(first) : parent.children.length;
  parent.children = parent.children.filter((c) => !existing.includes(c as XmlElement));
  parent.children.splice(Math.min(at, parent.children.length), 0, ...result);
}

const texts = (v: readonly string[] | undefined): string[] => (v ?? []).filter((x) => x !== '');
const one = (v: string | undefined): string[] => (v === undefined || v === '' ? [] : [v]);
const langString = (name: string, text: string): XmlElement =>
  lomEl(name, [lomText('string', text)]);
const dateEl = (date: string): XmlElement => lomEl('date', [lomText('dateTime', date)]);

function applyExtra(lom: XmlElement, patch: LomPatch, has: (k: keyof LomFields) => boolean): void {
  const inCategory = (
    name: string,
    fields: ReadonlyArray<keyof LomFields>,
    fill: (cat: XmlElement) => void,
    willHave: boolean,
  ): void => {
    if (!fields.some(has)) return;
    const cat = category(lom, name, willHave);
    if (cat) fill(cat);
  };
  const edu = ['context', 'difficulty', 'endUserRoles', 'ageRanges', 'learningTime'] as const;
  inCategory(
    'educational',
    edu,
    (c) => {
      if (has('context'))
        reconcile(c, 'context', texts(patch.context), vocabOr, (v) => lomVocab('context', v));
      if (has('difficulty'))
        reconcile(c, 'difficulty', one(patch.difficulty), vocabOr, (v) =>
          lomVocab('difficulty', v),
        );
      if (has('endUserRoles'))
        reconcile(c, 'intendedEndUserRole', texts(patch.endUserRoles), vocabOr, (v) =>
          lomVocab('intendedEndUserRole', v),
        );
      if (has('ageRanges'))
        reconcile(
          c,
          'typicalAgeRange',
          texts(patch.ageRanges),
          (e) => firstString(e) ?? '',
          (v) => langString('typicalAgeRange', v),
        );
      if (has('learningTime'))
        reconcile(
          c,
          'typicalLearningTime',
          one(patch.learningTime),
          (e) => textOf(path(e, 'duration') ?? e),
          (v) => lomEl('typicalLearningTime', [lomText('duration', v)]),
        );
    },
    edu.some(
      (k) =>
        has(k) && (Array.isArray(patch[k]) ? texts(patch[k] as string[]).length > 0 : !!patch[k]),
    ),
  );
  inCategory(
    'technical',
    ['size', 'locations', 'duration'],
    (c) => {
      if (has('size')) reconcile(c, 'size', one(patch.size), textOf, (v) => lomText('size', v));
      if (has('locations'))
        reconcile(c, 'location', texts(patch.locations), textOf, (v) => lomText('location', v));
      if (has('duration'))
        reconcile(
          c,
          'duration',
          one(patch.duration),
          (e) => textOf(path(e, 'duration') ?? e),
          (v) => lomEl('duration', [lomText('duration', v)]),
        );
    },
    !!patch.size || texts(patch.locations).length > 0 || !!patch.duration,
  );
  inCategory(
    'rights',
    ['cost'],
    (c) => {
      reconcile(
        c,
        'cost',
        patch.cost === undefined ? [] : [patch.cost ? 'yes' : 'no'],
        vocabOr,
        (v) => lomVocab('cost', v),
      );
    },
    patch.cost !== undefined,
  );
  inCategory(
    'lifeCycle',
    ['contributors'],
    (c) => {
      reconcile(
        c,
        'contribute',
        (patch.contributors ?? []).filter((x) => x.role !== '' && x.role !== 'author'),
        readContributor,
        (x) =>
          lomEl('contribute', [
            lomVocab('role', x.role),
            ...texts(x.entities).map((e) => lomText('entity', vcard(e))),
            ...(x.date ? [dateEl(x.date)] : []),
          ]),
        (e) => vocabText(path(e, 'role')) !== 'author',
      );
    },
    (patch.contributors ?? []).length > 0,
  );
  inCategory(
    'metaMetadata',
    ['metadataSchemas'],
    (c) => {
      reconcile(c, 'metadataschema', texts(patch.metadataSchemas), textOf, (v) =>
        lomText('metadataschema', v),
      );
    },
    texts(patch.metadataSchemas).length > 0,
  );
  if (has('classifications'))
    reconcile(lom, 'classification', patch.classifications ?? [], readClassification, (x) =>
      lomEl('classification', [
        ...(x.purpose ? [lomVocab('purpose', x.purpose)] : []),
        ...x.paths.map((p) =>
          lomEl('taxonPath', [
            ...(p.source ? [langString('source', p.source)] : []),
            ...p.taxons.map((t) =>
              lomEl('taxon', [
                ...(t.id ? [lomText('id', t.id)] : []),
                ...(t.entry ? [langString('entry', t.entry)] : []),
              ]),
            ),
          ]),
        ),
        ...(x.description ? [langString('description', x.description)] : []),
        ...texts(x.keywords).map((k) => langString('keyword', k)),
      ]),
    );
  if (has('annotations'))
    reconcile(lom, 'annotation', patch.annotations ?? [], readAnnotation, (x) =>
      lomEl('annotation', [
        ...(x.entity ? [lomText('entity', vcard(x.entity))] : []),
        ...(x.date ? [dateEl(x.date)] : []),
        ...(x.description ? [langString('description', x.description)] : []),
      ]),
    );
  if (has('relations'))
    reconcile(lom, 'relation', patch.relations ?? [], readRelation, (x) =>
      lomEl('relation', [
        ...(x.kind ? [lomVocab('kind', x.kind)] : []),
        lomEl('resource', [
          ...x.identifiers
            .filter((i) => i.entry !== '')
            .map((i) =>
              lomEl('identifier', [
                ...(i.catalog ? [lomText('catalog', i.catalog)] : []),
                lomText('entry', i.entry),
              ]),
            ),
          ...(x.description ? [langString('description', x.description)] : []),
        ]),
      ]),
    );
}

const vocabOr = (e: XmlElement): string => vocabText(e) ?? '';

/**
 * Applies `patch` to the record in place. A member that is present replaces its field; an empty
 * value (`{}`, `[]`, `undefined`, `''`) removes it. Languages are never added or changed beyond what
 * the patch says (ADR 0038). Everything else in the record is kept.
 */
export function applyLom(lom: XmlElement, patch: LomPatch): void {
  const has = (k: keyof LomFields): boolean => Object.hasOwn(patch, k);
  if (has('title')) setLangString(lom, 'general', 'title', patch.title ?? {});
  if (has('description')) setLangString(lom, 'general', 'description', patch.description ?? {});
  if (has('version')) setLangString(lom, 'lifeCycle', 'version', patch.version ?? {});
  if (has('rights')) setLangString(lom, 'rights', 'description', patch.rights ?? {});
  if (has('identifiers')) {
    const els = (patch.identifiers ?? [])
      .filter((i) => i.entry !== '')
      .map((i) =>
        lomEl('identifier', [
          ...(i.catalog === undefined || i.catalog === '' ? [] : [lomText('catalog', i.catalog)]),
          lomText('entry', i.entry),
        ]),
      );
    const general = category(lom, 'general', els.length > 0);
    if (general) setValues(general, 'identifier', els);
  }
  if (has('languages')) {
    const els = (patch.languages ?? []).filter((l) => l !== '').map((l) => lomText('language', l));
    const general = category(lom, 'general', els.length > 0);
    if (general) setValues(general, 'language', els);
  }
  if (has('keywords')) {
    const els = Object.entries(patch.keywords ?? {}).flatMap(([lang, list]) =>
      list.filter((k) => k !== '').map((k) => lomEl('keyword', stringElements({ [lang]: k }))),
    );
    const general = category(lom, 'general', els.length > 0);
    if (general) setValues(general, 'keyword', els);
  }
  if (has('status')) {
    const life = category(lom, 'lifeCycle', !!patch.status);
    if (life) setValues(life, 'status', patch.status ? [lomVocab('status', patch.status)] : []);
  }
  if (has('authors')) {
    const life = category(lom, 'lifeCycle', (patch.authors ?? []).length > 0);
    if (life) {
      const isAuthor = (c: XmlElement): boolean =>
        textOf(path(c, 'role', 'value') ?? lomEl('x')) === 'author';
      const old = kids(life, 'contribute').filter(isAuthor);
      const els = (patch.authors ?? [])
        .filter((a) => a !== '')
        .map((a) => lomEl('contribute', [lomVocab('role', 'author'), lomText('entity', vcard(a))]));
      const at = old[0] ? life.children.indexOf(old[0]) : life.children.length;
      life.children = life.children.filter((c) => !old.includes(c as XmlElement));
      life.children.splice(Math.min(at, life.children.length), 0, ...els);
    }
  }
  if (has('format')) {
    const tech = category(lom, 'technical', !!patch.format);
    if (tech) {
      const old = kids(tech, 'format')[0];
      if (!patch.format) tech.children = tech.children.filter((c) => c !== old);
      else if (old) old.children = [{ kind: 'text', value: patch.format }];
      else tech.children.push(lomText('format', patch.format));
    }
  }
  if (has('learningResourceType')) {
    const edu = category(lom, 'educational', !!patch.learningResourceType);
    if (edu)
      setValues(
        edu,
        'learningResourceType',
        patch.learningResourceType
          ? [lomVocab('learningResourceType', patch.learningResourceType)]
          : [],
      );
  }
  if (has('copyright')) {
    const rights = category(lom, 'rights', patch.copyright !== undefined);
    if (rights)
      setValues(
        rights,
        'copyrightAndOtherRestrictions',
        patch.copyright === undefined
          ? []
          : [lomVocab('copyrightAndOtherRestrictions', patch.copyright ? 'yes' : 'no')],
      );
  }
  applyExtra(lom, patch, has);
  tidy(lom);
}

/** A new, empty `lom:lom` element. */
export const newLom = (): XmlElement => lomEl('lom');

// ---- the record of a resource or of the manifest ------------------------------------------------------

/**
 * Whose metadata: a resource (by identifier), one file of a resource (`file/metadata`, impl§6.3:
 * `file` is the package path of the file, as `resourceFilePaths` gives it) or the manifest.
 */
export type MetadataOwner = { resource: string; file?: string } | 'manifest';

const isFileOwner = (o: MetadataOwner): o is { resource: string; file: string } =>
  o !== 'manifest' && o.file !== undefined;

function ownerElement(pkg: QtiPackage, owner: MetadataOwner): XmlElement | undefined {
  const root = pkg.manifest.root;
  if (owner === 'manifest') return root;
  const res = getResources(root).find((r) => r.identifier === owner.resource);
  if (!res || !isFileOwner(owner)) return res?.element;
  const base = baseOf(root, res.element);
  return res.element.children.find(
    (c): c is XmlElement =>
      c.kind === 'element' &&
      c.name === 'file' &&
      c.attributes['href'] !== undefined &&
      resolvePackagePath(`${base}x`, c.attributes['href']) === owner.file,
  );
}

/** The error of an owner that does not exist: no manifest, no such resource, or no such file in it. */
function missingOwner(pkg: QtiPackage, owner: MetadataOwner): PackageMessage {
  if (owner === 'manifest') return { code: 'cp.no-manifest', params: {}, severity: 'error' };
  if (
    isFileOwner(owner) &&
    getResources(pkg.manifest.root).some((r) => r.identifier === owner.resource)
  )
    return {
      code: 'cp.file-missing',
      params: { resource: owner.resource, path: owner.file },
      severity: 'error',
    };
  return { code: 'cp.resource-unknown', params: { resource: owner.resource }, severity: 'error' };
}

/** The CP `metadata` element of the owner; created (in schema order) when `create`. */
function metadataOf(
  pkg: QtiPackage,
  owner: MetadataOwner,
  create: boolean,
): XmlElement | undefined {
  const el = ownerElement(pkg, owner);
  if (!el) return undefined;
  const found = el.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.ns === CP_NAMESPACE && c.name === 'metadata',
  );
  if (found || !create) return found;
  const made: XmlElement = {
    kind: 'element',
    name: 'metadata',
    prefix: el.prefix,
    ns: CP_NAMESPACE,
    namespaces: {},
    attributes: {},
    children: [],
  };
  // In a manifest `metadata` is the first child; in a resource, before the first `file`.
  const firstFile = el.children.findIndex((c) => c.kind === 'element' && c.name === 'file');
  el.children.splice(
    owner === 'manifest' || isFileOwner(owner) ? 0 : firstFile < 0 ? el.children.length : firstFile,
    0,
    made,
  );
  return made;
}

/**
 * Inserts `child` into a `metadata` element in schema order. Resource: `qtim:qtiMetadata`, `csm`,
 * `lom`. Manifest: `schema`, `schemaversion`, `csm`, `lom`. Anything else keeps its place.
 */
function insertOrdered(md: XmlElement, child: XmlElement): void {
  const rank = (e: XmlElement): number =>
    e.ns === QTI_METADATA_NAMESPACE
      ? 0
      : e.ns === CSM_NAMESPACE
        ? 2
        : e.ns === LOM_NAMESPACE
          ? 3
          : e.ns === CP_NAMESPACE
            ? 1
            : 4;
  const mine = rank(child);
  let at = 0;
  md.children.forEach((c, i) => {
    if (c.kind === 'element' && rank(c) <= mine && rank(c) < 4) at = i + 1;
  });
  md.children.splice(at, 0, child);
}

function declare(pkg: QtiPackage, prefix: string, ns: string): void {
  pkg.manifest.root.namespaces[prefix] ??= ns;
}

const embeddedLom = (md: XmlElement | undefined): XmlElement | undefined =>
  md?.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.ns === LOM_NAMESPACE && c.name === 'lom',
  );

export interface LomRecord {
  /** `'manifest'`: the `lom:lom` of the manifest or resource itself; else the package path of the external file. */
  source: string;
  /** `metaMetadata/language` of the record, when it states one (ADR 0041: external records name their language). */
  language?: string;
  fields: LomFields;
}

/**
 * Every LOM record of the owner (ADR 0041 §3): the one in the manifest, and for a resource each
 * file of the `resourcemetadata/xml` resources it depends on (impl§6.3), in that order. A file that
 * is missing or is not a `lom` document is skipped.
 */
export function readLomRecords(pkg: QtiPackage, owner: MetadataOwner): LomRecord[] {
  const out: LomRecord[] = [];
  const own = embeddedLom(metadataOf(pkg, owner, false));
  if (own) out.push({ source: 'manifest', fields: readLom(own) });
  if (owner !== 'manifest' && !isFileOwner(owner)) {
    const root = pkg.manifest.root;
    const resources = getResources(root);
    const me = resources.find((r) => r.identifier === owner.resource);
    for (const id of me?.dependencies ?? []) {
      const dep = resources.find((r) => r.identifier === id);
      if (!dep || canonicalResourceType(dep.type) !== 'resourcemetadata/xml') continue;
      for (const p of resourceFilePaths(root, dep)) {
        const lom = externalLom(pkg, p)?.root;
        if (!lom) continue;
        const language = path(lom, 'metaMetadata', 'language');
        out.push({
          source: p,
          ...(language ? { language: textOf(language) } : {}),
          fields: readLom(lom),
        });
      }
    }
  }
  return out;
}

function externalLom(pkg: QtiPackage, file: string): ReturnType<typeof parseXml> | undefined {
  const bytes = pkg.files.get(file);
  if (!bytes) return undefined;
  try {
    const doc = parseXml(bytesToText(bytes));
    return doc.root.ns === LOM_NAMESPACE && doc.root.name === 'lom' ? doc : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Sets fields of the `lom:lom` of the manifest or of a resource, creating `metadata` and the record
 * (in schema order) when they are not there. Nothing is changed, and an error is returned, when the
 * owner does not exist or, for a resource, when its LOM lives only in external files (ADR 0041 §3:
 * those stay in that form; use {@link setExternalLom}).
 */
export function setLom(pkg: QtiPackage, owner: MetadataOwner, patch: LomPatch): PackageMessage[] {
  const el = ownerElement(pkg, owner);
  if (!el) return [missingOwner(pkg, owner)];
  const existing = embeddedLom(metadataOf(pkg, owner, false));
  if (!existing && owner !== 'manifest' && !isFileOwner(owner)) {
    const external = readLomRecords(pkg, owner).filter((r) => r.source !== 'manifest');
    if (external.length > 0)
      return [
        {
          code: 'cp.lom-external',
          params: { resource: owner.resource, path: external[0]?.source ?? '' },
          severity: 'error',
        },
      ];
  }
  declare(pkg, 'lom', LOM_NAMESPACE);
  const lom = existing ?? newLom();
  applyLom(lom, patch);
  if (!existing && lom.children.length > 0) {
    const md = metadataOf(pkg, owner, true) as XmlElement;
    insertOrdered(md, lom);
  } else if (existing && lom.children.length === 0) {
    const md = metadataOf(pkg, owner, false) as XmlElement;
    md.children = md.children.filter((c) => c !== existing);
    dropEmptyMetadata(el, md, owner);
  }
  return [];
}

/** A resource `metadata` element with nothing in it is not written (the manifest one holds schema). */
function dropEmptyMetadata(el: XmlElement, md: XmlElement, owner: MetadataOwner): void {
  if (owner !== 'manifest' && md.children.every((c) => c.kind !== 'element'))
    el.children = el.children.filter((c) => c !== md);
}

/**
 * Sets fields in a LOM file of the package (`resourcemetadata/xml`), keeping the rest of the file.
 * @throws QtiParseError `cp.file-missing`, `cp.not-lom`.
 */
export function setExternalLom(pkg: QtiPackage, file: string, patch: LomPatch): void {
  const bytes = pkg.files.get(file);
  if (!bytes) throw new QtiParseError('cp.file-missing', { path: file });
  const doc = externalLom(pkg, file);
  if (!doc) throw new QtiParseError('cp.not-lom', { path: file });
  applyLom(doc.root, patch);
  pkg.files.set(file, textToBytes(serializeXml(doc)));
}

/**
 * Adds one more LOM record of a resource that already keeps its metadata in files (`resourcemetadata/xml`,
 * ADR 0041 §3: one record per language, each with `metaMetadata/language`): a new `lom` file, its
 * resource, and the `dependency` of the owner on it. It does not switch a resource over to this form:
 * the editor writes one embedded record (ADR 0041 §1) and does not mix both ways for one resource
 * (impl§6.3). Refusals (nothing changes): `cp.resource-unknown`, `cp.lom-not-external` (the resource
 * has no record in a file yet, or has an embedded one), `cp.lom-language-exists` (a record in that
 * language is there), and the checks of {@link checkNewFile} on `path`.
 */
export function addExternalLom(
  pkg: QtiPackage,
  resource: string,
  init: { path: string; language: string; fields?: LomPatch },
): { identifier: string | undefined; messages: PackageMessage[] } {
  const fail = (code: string, params: Record<string, string>) => ({
    identifier: undefined,
    messages: [{ code, params, severity: 'error' as const }],
  });
  const root = pkg.manifest.root;
  const owner = getResources(root).find((r) => r.identifier === resource);
  if (!owner) return fail('cp.resource-unknown', { resource });
  const records = readLomRecords(pkg, { resource });
  const external = records.filter((r) => r.source !== 'manifest');
  if (external.length === 0 || records.some((r) => r.source === 'manifest'))
    return fail('cp.lom-not-external', { resource });
  if (init.language === '' || external.some((r) => r.language === init.language))
    return fail('cp.lom-language-exists', { resource, language: init.language });
  const check = checkNewFile(pkg, init.path);
  if (!check.ok) return { identifier: undefined, messages: check.messages };
  const lom = newLom();
  lom.namespaces = { lom: LOM_NAMESPACE };
  applyLom(lom, { ...init.fields, languages: undefined });
  lom.children.push(lomEl('metaMetadata', [lomText('language', init.language)]));
  tidy(lom);
  pkg.files.set(
    check.to,
    textToBytes(
      serializeXml({
        declaration: { version: '1.0', encoding: 'UTF-8' },
        prologue: [],
        root: lom,
        epilogue: [],
      }),
    ),
  );
  const name = check.to.slice(check.to.lastIndexOf('/') + 1);
  const identifier = uniqueId(pkg, `RES-${name.replace(/\.[^.]*$/, '')}`);
  addResource(root, {
    identifier,
    type: 'resourcemetadata/xml',
    href: check.to,
    files: [check.to],
  });
  owner.element.children.push({
    kind: 'element',
    name: 'dependency',
    prefix: owner.element.prefix,
    ns: owner.element.ns,
    namespaces: {},
    attributes: { identifierref: identifier },
    children: [],
  });
  return { identifier, messages: check.messages };
}

// ---- curriculum standards (CSM) -----------------------------------------------------------------------

/** One learning goal of a `csm:curriculumStandardsMetadata` (impl§6.4). */
export interface CurriculumGoal {
  /** `curriculumStandardsMetadata/@providerId`. */
  provider?: string;
  /** `setOfGUIDs/@region`. */
  region?: string;
  /** `setOfGUIDs/@version`. */
  version?: string;
  label?: string;
  /** `caseItemURI`. */
  uri?: string;
  /** `GUID`. */
  guid: string;
}

export interface CurriculumStandards {
  /** `@resourceLabel`. */
  resourceLabel?: string;
  /** `@resourcePartId`. */
  resourcePartId?: string;
  goals: CurriculumGoal[];
}

const csmEl = (
  name: string,
  children: XmlNode[] = [],
  attributes: Record<string, string> = {},
): XmlElement => ({
  kind: 'element',
  name,
  prefix: 'csm',
  ns: CSM_NAMESPACE,
  namespaces: {},
  attributes,
  children,
});

/** The curriculum standards of the owner; `undefined` when it has none. */
export function readCurriculumStandards(
  pkg: QtiPackage,
  owner: MetadataOwner,
): CurriculumStandards | undefined {
  const set = metadataOf(pkg, owner, false)?.children.find(
    (c): c is XmlElement =>
      c.kind === 'element' && c.ns === CSM_NAMESPACE && c.name === 'curriculumStandardsMetadataSet',
  );
  if (!set) return undefined;
  const out: CurriculumStandards = { goals: [] };
  if (set.attributes['resourceLabel'] !== undefined)
    out.resourceLabel = set.attributes['resourceLabel'];
  if (set.attributes['resourcePartId'] !== undefined)
    out.resourcePartId = set.attributes['resourcePartId'];
  for (const p of kids(set, 'curriculumStandardsMetadata'))
    for (const s of kids(p, 'setOfGUIDs'))
      for (const g of kids(s, 'labelledGUID')) {
        const goal: CurriculumGoal = { guid: textOf(path(g, 'GUID') ?? g) };
        const set1 = (k: 'provider' | 'region' | 'version', v: string | undefined): void => {
          if (v !== undefined) goal[k] = v;
        };
        set1('provider', p.attributes['providerId']);
        set1('region', s.attributes['region']);
        set1('version', s.attributes['version']);
        const label = path(g, 'label');
        const uri = path(g, 'caseItemURI');
        if (label) goal.label = textOf(label);
        if (uri) goal.uri = textOf(uri);
        out.goals.push(goal);
      }
  return out;
}

/**
 * Replaces the curriculum standards of the owner. Goals of one provider, region and version share
 * a `setOfGUIDs` (schema: at least one `labelledGUID` in each); a goal without `guid` is skipped.
 * No goals removes the set.
 */
export function setCurriculumStandards(
  pkg: QtiPackage,
  owner: MetadataOwner,
  value: CurriculumStandards,
): PackageMessage[] {
  const el = ownerElement(pkg, owner);
  if (!el) return [missingOwner(pkg, owner)];
  const old = metadataOf(pkg, owner, false);
  const isSet = (c: XmlNode): boolean =>
    c.kind === 'element' && c.ns === CSM_NAMESPACE && c.name === 'curriculumStandardsMetadataSet';
  if (old) old.children = old.children.filter((c) => !isSet(c));
  const goals = value.goals.filter((g) => g.guid.trim() !== '');
  if (goals.length > 0) {
    const attrs: Record<string, string> = {};
    if (value.resourceLabel) attrs['resourceLabel'] = value.resourceLabel;
    if (value.resourcePartId) attrs['resourcePartId'] = value.resourcePartId;
    const set = csmEl('curriculumStandardsMetadataSet', [], attrs);
    const providers = new Map<string, XmlElement>();
    const sets = new Map<string, XmlElement>();
    for (const g of goals) {
      const pk = g.provider ?? '';
      let provider = providers.get(pk);
      if (!provider) {
        provider = csmEl('curriculumStandardsMetadata', [], pk === '' ? {} : { providerId: pk });
        providers.set(pk, provider);
        set.children.push(provider);
      }
      const sk = `${pk}\u0000${g.region ?? ''}\u0000${g.version ?? ''}`;
      let of = sets.get(sk);
      if (!of) {
        const a: Record<string, string> = {};
        if (g.region) a['region'] = g.region;
        if (g.version) a['version'] = g.version;
        of = csmEl('setOfGUIDs', [], a);
        sets.set(sk, of);
        provider.children.push(of);
      }
      const lg = csmEl('labelledGUID');
      if (g.label) lg.children.push(csmEl('label', [{ kind: 'text', value: g.label }]));
      if (g.uri) lg.children.push(csmEl('caseItemURI', [{ kind: 'text', value: g.uri }]));
      lg.children.push(csmEl('GUID', [{ kind: 'text', value: g.guid.trim() }]));
      of.children.push(lg);
    }
    declare(pkg, 'csm', CSM_NAMESPACE);
    insertOrdered(metadataOf(pkg, owner, true) as XmlElement, set);
  } else if (old) dropEmptyMetadata(el, old, owner);
  return [];
}
