import type { XmlElement } from '../xml/nodes';
import {
  applyStrings,
  category,
  kids,
  lomEl,
  lomText,
  lomVocab,
  path,
  readStrings,
  stringElements,
  textOf,
  vcard,
  vcardName,
  type Localised,
} from './lom-xml';

/**
 * The part of the IEEE LOM profile that goes beyond the fields of `metadata.ts` (ADR 0051 §2,
 * md§2.7, the loose LOM binding `imsmd_loose_v1p3p2.xsd` that CP 3.0.1 imports). Reading gives a field only
 * when the record has it. Writing makes the elements say what the patch says and touches nothing
 * else (ADR 0013): an element that already reads as an item is left as it is; an element that
 * stands for a changed item is changed in place, so its other children, attributes and the
 * languages of its strings stay (ADR 0038); only new items get new elements.
 *
 * The XSD allows every element in any order and any number of times: how often an element may occur
 * is in the profile (md§2.7), not in the schema, and the model keeps to it. A field that may occur once is a
 * single value; a record that has more of it keeps the others untouched (the first is shown; a
 * write of that field changes the first and leaves the rest).
 */

export interface LomRequirement {
  /** `requirement/orComposite`: the alternatives of one requirement. */
  orComposites: ReadonlyArray<{
    /** `type/value`: `operating system` or `browser`. */
    type?: string;
    /** `name/value`, e.g. `ms-windows`, `macos`, `ms-internet explorer`. */
    name?: string;
    /** Not advised for QTI (md§2.7.4). */
    minimumVersion?: string;
    /** Not advised for QTI (md§2.7.4). */
    maximumVersion?: string;
  }>;
}

export interface LomContributor {
  /** `role/value`, e.g. `publisher`, `editor`, `validator`; for the metadata record `creator` or `validator`. */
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
    source?: Localised;
    taxons: ReadonlyArray<{ id?: string; entry?: Localised }>;
  }>;
  description?: Localised;
  /** `keyword`, one element each, a text per language. */
  keywords?: readonly Localised[];
}

export interface LomAnnotation {
  /** `entity`, as the formatted name (vCard `FN`). */
  entity?: string;
  /** `date/dateTime`. */
  date?: string;
  description?: Localised;
}

export interface LomRelation {
  /** `kind/value`, e.g. `isbasedon`, `references`. */
  kind?: string;
  /** `resource/identifier`. */
  identifiers: ReadonlyArray<{ catalog?: string; entry: string }>;
  /** `resource/description`. */
  description?: Localised;
}

/** The fields of this file; `LomFields` in `metadata.ts` extends it. */
export interface LomExtraFields {
  // general
  /** `general/coverage`, one element each. */
  coverage?: readonly Localised[];
  /** `general/structure/value`: `atomic`, `collection`, `networked`, `hierarchical`, `linear`. Not advised (md§2.7.1). */
  structure?: string;
  /** `general/aggregationLevel/value`: `1` to `4`. Not advised (md§2.7.1). */
  aggregationLevel?: string;
  // lifeCycle
  /** `lifeCycle/contribute` of every role except `author` (see `authors`). */
  contributors?: readonly LomContributor[];
  // metaMetadata
  /** `metaMetadata/identifier`. */
  metadataIdentifiers?: ReadonlyArray<{ catalog?: string; entry: string }>;
  /** `metaMetadata/contribute`, role `creator` or `validator`. */
  metadataContributors?: readonly LomContributor[];
  /** `metaMetadata/metadataschema`. */
  metadataSchemas?: readonly string[];
  /** `metaMetadata/language`. */
  metadataLanguage?: string;
  // technical
  /** `technical/size` (bytes, as text). */
  size?: string;
  /** `technical/location`. */
  locations?: readonly string[];
  /** `technical/requirement`. */
  requirements?: readonly LomRequirement[];
  /** `technical/installationRemarks`. */
  installationRemarks?: Localised;
  /** `technical/otherPlatformRequirements`. */
  otherPlatformRequirements?: Localised;
  /** `technical/duration/duration` (an ISO 8601 duration). */
  duration?: string;
  // educational (the first `educational` element)
  /** `educational/interactivityType/value`: `active`, `expositive`, `mixed`. Not advised (md§2.7.5). */
  interactivityType?: string;
  /** `educational/context/value` (`school`, `higher education`, `training`, `other`). */
  context?: readonly string[];
  /** `educational/difficulty/value` (`very easy` to `very difficult`). */
  difficulty?: string;
  /** `educational/intendedEndUserRole/value` (`teacher`, `author`, `learner`, `manager`). */
  endUserRoles?: readonly string[];
  /** `educational/typicalAgeRange`, one element each (e.g. `10-12`). */
  ageRanges?: readonly Localised[];
  /** `educational/typicalLearningTime/duration` (an ISO 8601 duration, e.g. `PT30M`). */
  learningTime?: string;
  /** `educational/interactivityLevel/value`: `very low` to `very high`. Not advised (md§2.7.5). */
  interactivityLevel?: string;
  /** `educational/semanticDensity/value`: `very low` to `very high`. Not advised (md§2.7.5). */
  semanticDensity?: string;
  /** `educational/description`. */
  educationalDescription?: Localised;
  /** `educational/language`. */
  educationalLanguages?: readonly string[];
  // rights
  /** `rights/cost/value` as a boolean. */
  cost?: boolean;
  // categories that occur more than once
  classifications?: readonly LomClassification[];
  annotations?: readonly LomAnnotation[];
  relations?: readonly LomRelation[];
}

/** Every key of {@link LomExtraFields}, so that a caller can tell what a patch holds. */
export const LOM_EXTRA_KEYS = [
  'coverage',
  'structure',
  'aggregationLevel',
  'contributors',
  'metadataIdentifiers',
  'metadataContributors',
  'metadataSchemas',
  'metadataLanguage',
  'size',
  'locations',
  'requirements',
  'installationRemarks',
  'otherPlatformRequirements',
  'duration',
  'interactivityType',
  'context',
  'difficulty',
  'endUserRoles',
  'ageRanges',
  'learningTime',
  'interactivityLevel',
  'semanticDensity',
  'educationalDescription',
  'educationalLanguages',
  'cost',
  'classifications',
  'annotations',
  'relations',
] as const satisfies ReadonlyArray<keyof LomExtraFields>;

// ---- vocabularies (the strict LOM binding, `imsmd_strict_v1p3p2.xsd`; `source` is `LOMv1.0`) -------------

/**
 * The values of the LOMv1.0 vocabularies, as the strict binding lists them. The loose binding that
 * CP 3.0.1 imports checks none of them; `test/lom-vocabularies.test.ts` compares this table with the
 * strict XSD. `precludes` (md§2.7.7.1) is not in the vocabulary of the strict binding; md adds it for
 * relation kinds, and it is written with source `LOMv1.0` like the others.
 */
export const LOM_VOCABULARIES = {
  status: ['draft', 'final', 'revised', 'unavailable'],
  roleLifeCycle: [
    'author',
    'publisher',
    'unknown',
    'initiator',
    'terminator',
    'validator',
    'editor',
    'graphical designer',
    'technical implementer',
    'content provider',
    'technical validator',
    'educational validator',
    'script writer',
    'instructional designer',
    'subject matter expert',
  ],
  roleMetaMetadata: ['creator', 'validator'],
  structure: ['atomic', 'collection', 'networked', 'hierarchical', 'linear'],
  aggregationLevel: ['1', '2', '3', '4'],
  requirementType: ['operating system', 'browser'],
  requirementName: [
    'pc-dos',
    'ms-windows',
    'macos',
    'unix',
    'multi-os',
    'none',
    'any',
    'netscape communicator',
    'ms-internet explorer',
    'opera',
    'amaya',
  ],
  interactivityType: ['active', 'expositive', 'mixed'],
  learningResourceType: [
    'exercise',
    'simulation',
    'questionnaire',
    'diagram',
    'figure',
    'graph',
    'index',
    'slide',
    'table',
    'narrative text',
    'exam',
    'experiment',
    'problem statement',
    'self assessment',
    'lecture',
  ],
  interactivityLevel: ['very low', 'low', 'medium', 'high', 'very high'],
  semanticDensity: ['very low', 'low', 'medium', 'high', 'very high'],
  intendedEndUserRole: ['teacher', 'author', 'learner', 'manager'],
  context: ['school', 'higher education', 'training', 'other'],
  difficulty: ['very easy', 'easy', 'medium', 'difficult', 'very difficult'],
  cost: ['yes', 'no'],
  copyrightAndOtherRestrictions: ['yes', 'no'],
  relationKind: [
    'ispartof',
    'haspart',
    'isversionof',
    'hasversion',
    'isformatof',
    'hasformat',
    'references',
    'isreferencedby',
    'isbasedon',
    'isbasisfor',
    'requires',
    'isrequiredby',
  ],
  purpose: [
    'discipline',
    'idea',
    'prerequisite',
    'educational objective',
    'accessibility restrictions',
    'educational level',
    'skill level',
    'security level',
    'competency',
  ],
} as const;

// ---- reading -----------------------------------------------------------------------------------

const localised = (el: XmlElement | undefined): Localised => {
  const out: Record<string, string> = {};
  if (el) readStrings(el, out);
  return out;
};
const nonEmpty = (l: Localised | undefined): l is Localised =>
  l !== undefined && Object.values(l).some((v) => v !== '');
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
const text = (el: XmlElement | undefined): string | undefined => (el ? textOf(el) : undefined);

function readContributor(c: XmlElement): LomContributor {
  const date = dateText(path(c, 'date'));
  return {
    role: vocabText(path(c, 'role')) ?? '',
    entities: kids(c, 'entity').map((e) => vcardName(textOf(e))),
    ...(date === undefined ? {} : { date }),
  };
}

function readIdentifier(i: XmlElement): { catalog?: string; entry: string } {
  const catalog = path(i, 'catalog');
  return {
    ...(catalog ? { catalog: textOf(catalog) } : {}),
    entry: textOf(path(i, 'entry') ?? i),
  };
}

function readClassification(c: XmlElement): LomClassification {
  const purpose = vocabText(path(c, 'purpose'));
  const description = localised(path(c, 'description'));
  const keywords = kids(c, 'keyword')
    .map(localised)
    .filter((k) => nonEmpty(k));
  return {
    ...(purpose === undefined ? {} : { purpose }),
    paths: kids(c, 'taxonPath').map((tp) => {
      const source = localised(path(tp, 'source'));
      return {
        ...(nonEmpty(source) ? { source } : {}),
        taxons: kids(tp, 'taxon').map((t) => {
          const id = text(path(t, 'id'));
          const entry = localised(path(t, 'entry'));
          return {
            ...(id === undefined ? {} : { id }),
            ...(nonEmpty(entry) ? { entry } : {}),
          };
        }),
      };
    }),
    ...(nonEmpty(description) ? { description } : {}),
    ...(keywords.length === 0 ? {} : { keywords }),
  };
}

function readAnnotation(a: XmlElement): LomAnnotation {
  const entity = path(a, 'entity');
  const date = dateText(path(a, 'date'));
  const description = localised(path(a, 'description'));
  return {
    ...(entity === undefined ? {} : { entity: vcardName(textOf(entity)) }),
    ...(date === undefined ? {} : { date }),
    ...(nonEmpty(description) ? { description } : {}),
  };
}

function readRelation(r: XmlElement): LomRelation {
  const kind = vocabText(path(r, 'kind'));
  const resource = path(r, 'resource');
  const description = localised(resource ? path(resource, 'description') : undefined);
  return {
    ...(kind === undefined ? {} : { kind }),
    identifiers: (resource ? kids(resource, 'identifier') : []).map(readIdentifier),
    ...(nonEmpty(description) ? { description } : {}),
  };
}

function readRequirement(r: XmlElement): LomRequirement {
  return {
    orComposites: kids(r, 'orComposite').map((o) => {
      const type = vocabText(path(o, 'type'));
      const name = vocabText(path(o, 'name'));
      const min = text(path(o, 'minimumVersion'));
      const max = text(path(o, 'maximumVersion'));
      return {
        ...(type === undefined ? {} : { type }),
        ...(name === undefined ? {} : { name }),
        ...(min === undefined ? {} : { minimumVersion: min }),
        ...(max === undefined ? {} : { maximumVersion: max }),
      };
    }),
  };
}

/** The fields of this file that `lom` has. */
export function readExtra(lom: XmlElement): LomExtraFields {
  const out: { -readonly [K in keyof LomExtraFields]?: LomExtraFields[K] } = {};
  const list = <T>(v: T[]): T[] | undefined => (v.length > 0 ? v : undefined);
  const set = <K extends keyof LomExtraFields>(k: K, v: LomExtraFields[K] | undefined): void => {
    if (v !== undefined && v !== '') out[k] = v;
  };

  const general = path(lom, 'general');
  if (general) {
    set('coverage', list(kids(general, 'coverage').map(localised).filter(nonEmpty)));
    set('structure', vocabText(path(general, 'structure')) || undefined);
    set('aggregationLevel', vocabText(path(general, 'aggregationLevel')) || undefined);
  }
  const life = path(lom, 'lifeCycle');
  if (life)
    set(
      'contributors',
      list(
        kids(life, 'contribute')
          .map(readContributor)
          .filter((c) => c.role !== 'author'),
      ),
    );
  const meta = path(lom, 'metaMetadata');
  if (meta) {
    set('metadataIdentifiers', list(kids(meta, 'identifier').map(readIdentifier)));
    set('metadataContributors', list(kids(meta, 'contribute').map(readContributor)));
    set('metadataSchemas', list(some(kids(meta, 'metadataschema').map(textOf))));
    set('metadataLanguage', text(path(meta, 'language')) || undefined);
  }
  const tech = path(lom, 'technical');
  if (tech) {
    set('size', text(path(tech, 'size')) || undefined);
    set('locations', list(some(kids(tech, 'location').map(textOf))));
    set('requirements', list(kids(tech, 'requirement').map(readRequirement)));
    const remarks = localised(path(tech, 'installationRemarks'));
    if (nonEmpty(remarks)) out.installationRemarks = remarks;
    const other = localised(path(tech, 'otherPlatformRequirements'));
    if (nonEmpty(other)) out.otherPlatformRequirements = other;
    set('duration', text(path(tech, 'duration', 'duration')) || undefined);
  }
  const edu = path(lom, 'educational');
  if (edu) {
    set('interactivityType', vocabText(path(edu, 'interactivityType')) || undefined);
    set('context', list(some(kids(edu, 'context').map(vocabText))));
    set('difficulty', vocabText(path(edu, 'difficulty')) || undefined);
    set('endUserRoles', list(some(kids(edu, 'intendedEndUserRole').map(vocabText))));
    set('ageRanges', list(kids(edu, 'typicalAgeRange').map(localised).filter(nonEmpty)));
    set('learningTime', text(path(edu, 'typicalLearningTime', 'duration')) || undefined);
    set('interactivityLevel', vocabText(path(edu, 'interactivityLevel')) || undefined);
    set('semanticDensity', vocabText(path(edu, 'semanticDensity')) || undefined);
    const description = localised(path(edu, 'description'));
    if (nonEmpty(description)) out.educationalDescription = description;
    set('educationalLanguages', list(some(kids(edu, 'language').map(textOf))));
  }
  const cost = vocabText(path(lom, 'rights', 'cost'));
  if (cost === 'yes' || cost === 'no') out.cost = cost === 'yes';
  set('classifications', list(kids(lom, 'classification').map(readClassification)));
  set('annotations', list(kids(lom, 'annotation').map(readAnnotation)));
  set('relations', list(kids(lom, 'relation').map(readRelation)));
  return out;
}

// ---- writing -----------------------------------------------------------------------------------

/** Stable text of a value (keys in order), to tell whether a field was changed. */
const canon = (v: unknown): string =>
  JSON.stringify(v, (_k, x: unknown) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b)))
      : x,
  );

/**
 * Makes the children `name` of `parent` (those that pass `only`) say `items`:
 * 1. an element that already reads as an item is kept as it is;
 * 2. the items left are paired in order with the elements left, and `update` changes such an
 *    element in place (its other children and attributes stay);
 * 3. items still left get `build`; elements still left are removed, except that a field that may
 *    occur once (`keepSurplus`) leaves the elements beyond the first alone while it has a value: a
 *    record that has more than the profile allows keeps them (md§2.7); an empty value removes all.
 */
function reconcile<T>(
  parent: XmlElement,
  name: string,
  items: readonly T[],
  read: (el: XmlElement) => T,
  build: (item: T) => XmlElement,
  update?: (el: XmlElement, item: T) => void,
  only: (el: XmlElement) => boolean = () => true,
  keepSurplus = false,
): void {
  const existing = kids(parent, name).filter(only);
  const used = new Set<XmlElement>();
  const slots: Array<XmlElement | undefined> = items.map((item) => {
    const key = canon(item);
    const hit = existing.find((e) => !used.has(e) && canon(read(e)) === key);
    if (hit) used.add(hit);
    return hit;
  });
  const free = existing.filter((e) => !used.has(e));
  const result = items.map((item, i) => {
    const kept = slots[i];
    if (kept) return kept;
    const take = update ? free.shift() : undefined;
    if (take && update) {
      update(take, item);
      used.add(take);
      return take;
    }
    return build(item);
  });
  const first = existing[0];
  const at = first ? parent.children.indexOf(first) : parent.children.length;
  const dropSurplus = !(keepSurplus && items.length > 0);
  parent.children = parent.children.filter(
    (c) => !(dropSurplus && existing.includes(c as XmlElement) && !used.has(c as XmlElement)),
  );
  // put the result where the first old element was, in item order
  parent.children = parent.children.filter((c) => !result.includes(c as XmlElement));
  parent.children.splice(Math.min(at, parent.children.length), 0, ...result);
}

const texts = (v: readonly string[] | undefined): string[] => (v ?? []).filter((x) => x !== '');
const one = (v: string | undefined): string[] => (v === undefined || v === '' ? [] : [v]);
const setText = (el: XmlElement, value: string): void => {
  el.children = [{ kind: 'text', value }];
};
const dateEl = (date: string): XmlElement => lomEl('date', [lomText('dateTime', date)]);

const setVocabValue = (el: XmlElement, value: string): void => {
  const v = kids(el, 'value')[0];
  if (v) setText(v, value);
  else el.children.push(lomText('value', value));
  if (!kids(el, 'source')[0]) el.children.unshift(lomText('source', 'LOMv1.0'));
};

/** A child `name` with one character string. */
const setChildText = (parent: XmlElement, name: string, value: string | undefined): void => {
  reconcile(parent, name, one(value), textOf, (v) => lomText(name, v), setText, undefined, true);
};
/** A child `name` that is a vocabulary value (`source`, `value`). */
export const setChildVocab = (
  parent: XmlElement,
  name: string,
  value: string | undefined,
): void => {
  reconcile(
    parent,
    name,
    one(value),
    (e) => vocabText(e) ?? '',
    (v) => lomVocab(name, v),
    setVocabValue,
    undefined,
    true,
  );
};
/** A child `name` that is a LangString. */
const setChildLang = (parent: XmlElement, name: string, value: Localised | undefined): void => {
  reconcile(
    parent,
    name,
    nonEmpty(value) ? [value] : [],
    localised,
    (v) => lomEl(name, stringElements(v)),
    applyStrings,
    undefined,
    true,
  );
};
/** A child `name` that is a date (`dateTime`). */
const setChildDate = (parent: XmlElement, name: string, value: string | undefined): void => {
  reconcile(
    parent,
    name,
    one(value),
    (e) => dateText(e) ?? '',
    (v) => lomEl(name, [lomText('dateTime', v)]),
    (e, v) => {
      setChildText(e, 'dateTime', v);
    },
    undefined,
    true,
  );
};
/** A child `name` with a duration inside (`duration/duration`). */
const setChildDuration = (parent: XmlElement, name: string, value: string | undefined): void => {
  reconcile(
    parent,
    name,
    one(value),
    (e) => textOf(path(e, 'duration') ?? e),
    (v) => lomEl(name, [lomText('duration', v)]),
    (e, v) => {
      setChildText(e, 'duration', v);
    },
    undefined,
    true,
  );
};
/** Several children `name`, each a vocabulary value. */
const setVocabList = (parent: XmlElement, name: string, values: readonly string[] | undefined) => {
  reconcile(
    parent,
    name,
    texts(values),
    (e) => vocabText(e) ?? '',
    (v) => lomVocab(name, v),
    setVocabValue,
  );
};
/** Several children `name`, each a LangString. */
const setLangList = (
  parent: XmlElement,
  name: string,
  values: readonly Localised[] | undefined,
) => {
  reconcile(
    parent,
    name,
    (values ?? []).filter(nonEmpty),
    localised,
    (v) => lomEl(name, stringElements(v)),
    applyStrings,
  );
};
const setIdentifiers = (
  parent: XmlElement,
  name: string,
  values: ReadonlyArray<{ catalog?: string; entry: string }> | undefined,
): void => {
  reconcile(
    parent,
    name,
    (values ?? []).filter((i) => i.entry !== ''),
    readIdentifier,
    (i) =>
      lomEl(name, [
        ...(i.catalog ? [lomText('catalog', i.catalog)] : []),
        lomText('entry', i.entry),
      ]),
    (e, i) => {
      setChildText(e, 'catalog', i.catalog);
      setChildText(e, 'entry', i.entry);
    },
  );
};

function setContributors(
  parent: XmlElement,
  values: readonly LomContributor[] | undefined,
  only: (e: XmlElement) => boolean,
  keep: (c: LomContributor) => boolean,
): void {
  reconcile(
    parent,
    'contribute',
    (values ?? []).filter((x) => x.role !== '' && keep(x)),
    readContributor,
    (x) =>
      lomEl('contribute', [
        lomVocab('role', x.role),
        ...texts(x.entities).map((e) => lomText('entity', vcard(e))),
        ...(x.date ? [dateEl(x.date)] : []),
      ]),
    (e, x) => {
      setChildVocab(e, 'role', x.role);
      reconcile(
        e,
        'entity',
        texts(x.entities),
        (en) => vcardName(textOf(en)),
        (v) => lomText('entity', vcard(v)),
        (en, v) => {
          setText(en, vcard(v));
        },
      );
      setChildDate(e, 'date', x.date);
    },
    only,
  );
}

function updateClassification(e: XmlElement, x: LomClassification): void {
  setChildVocab(e, 'purpose', x.purpose);
  reconcile(
    e,
    'taxonPath',
    x.paths,
    (tp) => readClassification(lomEl('classification', [tp])).paths[0] ?? { taxons: [] },
    (p) => {
      const tp = lomEl('taxonPath');
      updateTaxonPath(tp, p);
      return tp;
    },
    updateTaxonPath,
  );
  setChildLang(e, 'description', x.description);
  setLangList(e, 'keyword', x.keywords);
}

function updateTaxonPath(tp: XmlElement, p: LomClassification['paths'][number]): void {
  setChildLang(tp, 'source', p.source);
  reconcile(
    tp,
    'taxon',
    p.taxons,
    (t) => {
      const id = text(path(t, 'id'));
      const entry = localised(path(t, 'entry'));
      return { ...(id === undefined ? {} : { id }), ...(nonEmpty(entry) ? { entry } : {}) };
    },
    (t) => {
      const el = lomEl('taxon');
      updateTaxon(el, t);
      return el;
    },
    updateTaxon,
  );
}

function updateTaxon(t: XmlElement, x: { id?: string; entry?: Localised }): void {
  setChildText(t, 'id', x.id);
  setChildLang(t, 'entry', x.entry);
}

function updateAnnotation(e: XmlElement, x: LomAnnotation): void {
  reconcile(
    e,
    'entity',
    one(x.entity),
    (en) => vcardName(textOf(en)),
    (v) => lomText('entity', vcard(v)),
    (en, v) => {
      setText(en, vcard(v));
    },
  );
  setChildDate(e, 'date', x.date);
  setChildLang(e, 'description', x.description);
}

function updateRelation(e: XmlElement, x: LomRelation): void {
  setChildVocab(e, 'kind', x.kind);
  const hasResource = x.identifiers.some((i) => i.entry !== '') || nonEmpty(x.description);
  reconcile(
    e,
    'resource',
    hasResource ? [x] : [],
    (r) => ({
      identifiers: kids(r, 'identifier').map(readIdentifier),
      ...(nonEmpty(localised(path(r, 'description')))
        ? { description: localised(path(r, 'description')) }
        : {}),
    }),
    (v) => {
      const r = lomEl('resource');
      updateResource(r, v);
      return r;
    },
    updateResource,
  );
}

function updateResource(r: XmlElement, x: Pick<LomRelation, 'identifiers' | 'description'>): void {
  setIdentifiers(r, 'identifier', x.identifiers);
  setChildLang(r, 'description', x.description);
}

function updateRequirement(r: XmlElement, x: LomRequirement): void {
  reconcile(
    r,
    'orComposite',
    x.orComposites,
    (o) => readRequirement(lomEl('requirement', [o])).orComposites[0] ?? {},
    (v) => {
      const o = lomEl('orComposite');
      updateOr(o, v);
      return o;
    },
    updateOr,
  );
}

function updateOr(o: XmlElement, v: LomRequirement['orComposites'][number]): void {
  setChildVocab(o, 'type', v.type);
  setChildVocab(o, 'name', v.name);
  setChildText(o, 'minimumVersion', v.minimumVersion);
  setChildText(o, 'maximumVersion', v.maximumVersion);
}

/**
 * Applies the fields of this file that `patch` holds (`has` says which). A category is created
 * only when a field needs it; empty categories are removed by the caller (`tidy`).
 */
export function applyExtra(
  lom: XmlElement,
  patch: { [K in keyof LomExtraFields]?: LomExtraFields[K] | undefined },
  has: (k: keyof LomExtraFields) => boolean,
): void {
  const inCategory = (
    name: string,
    keys: ReadonlyArray<keyof LomExtraFields>,
    fill: (cat: XmlElement) => void,
  ): void => {
    if (!keys.some(has)) return;
    // created only when a field of the patch has a value
    const wanted = keys.some((k) => {
      const v = patch[k];
      return Array.isArray(v)
        ? v.length > 0
        : typeof v === 'object'
          ? nonEmpty(v as Localised)
          : !!v || v === false;
    });
    const cat = category(lom, name, wanted);
    if (cat) fill(cat);
  };

  inCategory('general', ['coverage', 'structure', 'aggregationLevel'], (c) => {
    if (has('coverage')) setLangList(c, 'coverage', patch.coverage);
    if (has('structure')) setChildVocab(c, 'structure', patch.structure);
    if (has('aggregationLevel')) setChildVocab(c, 'aggregationLevel', patch.aggregationLevel);
  });
  inCategory('lifeCycle', ['contributors'], (c) => {
    setContributors(
      c,
      patch.contributors,
      (e) => vocabText(path(e, 'role')) !== 'author',
      (x) => x.role !== 'author',
    );
  });
  inCategory(
    'metaMetadata',
    ['metadataIdentifiers', 'metadataContributors', 'metadataSchemas', 'metadataLanguage'],
    (c) => {
      if (has('metadataIdentifiers')) setIdentifiers(c, 'identifier', patch.metadataIdentifiers);
      if (has('metadataContributors'))
        setContributors(
          c,
          patch.metadataContributors,
          () => true,
          () => true,
        );
      if (has('metadataSchemas'))
        reconcile(
          c,
          'metadataschema',
          texts(patch.metadataSchemas),
          textOf,
          (v) => lomText('metadataschema', v),
          setText,
        );
      if (has('metadataLanguage')) setChildText(c, 'language', patch.metadataLanguage);
    },
  );
  inCategory(
    'technical',
    [
      'size',
      'locations',
      'requirements',
      'installationRemarks',
      'otherPlatformRequirements',
      'duration',
    ],
    (c) => {
      if (has('size')) setChildText(c, 'size', patch.size);
      if (has('locations'))
        reconcile(
          c,
          'location',
          texts(patch.locations),
          textOf,
          (v) => lomText('location', v),
          setText,
        );
      if (has('requirements'))
        reconcile(
          c,
          'requirement',
          (patch.requirements ?? []).filter((r) => r.orComposites.length > 0),
          readRequirement,
          (r) => {
            const el = lomEl('requirement');
            updateRequirement(el, r);
            return el;
          },
          updateRequirement,
        );
      if (has('installationRemarks'))
        setChildLang(c, 'installationRemarks', patch.installationRemarks);
      if (has('otherPlatformRequirements'))
        setChildLang(c, 'otherPlatformRequirements', patch.otherPlatformRequirements);
      if (has('duration')) setChildDuration(c, 'duration', patch.duration);
    },
  );
  inCategory(
    'educational',
    [
      'interactivityType',
      'context',
      'difficulty',
      'endUserRoles',
      'ageRanges',
      'learningTime',
      'interactivityLevel',
      'semanticDensity',
      'educationalDescription',
      'educationalLanguages',
    ],
    (c) => {
      if (has('interactivityType')) setChildVocab(c, 'interactivityType', patch.interactivityType);
      if (has('context')) setVocabList(c, 'context', patch.context);
      if (has('difficulty')) setChildVocab(c, 'difficulty', patch.difficulty);
      if (has('endUserRoles')) setVocabList(c, 'intendedEndUserRole', patch.endUserRoles);
      if (has('ageRanges')) setLangList(c, 'typicalAgeRange', patch.ageRanges);
      if (has('learningTime')) setChildDuration(c, 'typicalLearningTime', patch.learningTime);
      if (has('interactivityLevel'))
        setChildVocab(c, 'interactivityLevel', patch.interactivityLevel);
      if (has('semanticDensity')) setChildVocab(c, 'semanticDensity', patch.semanticDensity);
      if (has('educationalDescription'))
        setChildLang(c, 'description', patch.educationalDescription);
      if (has('educationalLanguages'))
        reconcile(
          c,
          'language',
          texts(patch.educationalLanguages),
          textOf,
          (v) => lomText('language', v),
          setText,
        );
    },
  );
  inCategory('rights', ['cost'], (c) => {
    setChildVocab(c, 'cost', patch.cost === undefined ? undefined : patch.cost ? 'yes' : 'no');
  });
  if (has('classifications'))
    reconcile(
      lom,
      'classification',
      patch.classifications ?? [],
      readClassification,
      (x) => {
        const el = lomEl('classification');
        updateClassification(el, x);
        return el;
      },
      updateClassification,
    );
  if (has('annotations'))
    reconcile(
      lom,
      'annotation',
      patch.annotations ?? [],
      readAnnotation,
      (x) => {
        const el = lomEl('annotation');
        updateAnnotation(el, x);
        return el;
      },
      updateAnnotation,
    );
  if (has('relations'))
    reconcile(
      lom,
      'relation',
      patch.relations ?? [],
      readRelation,
      (x) => {
        const el = lomEl('relation');
        updateRelation(el, x);
        return el;
      },
      updateRelation,
    );
}

// ---- how often an element may occur (md§2.7; the XSD does not say) -------------------------------

const AT_MOST_ONCE: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['general', ['title', 'structure', 'aggregationLevel']],
  ['lifeCycle', ['version', 'status']],
  ['metaMetadata', ['language']],
  ['technical', ['size', 'duration', 'installationRemarks', 'otherPlatformRequirements']],
  [
    'educational',
    [
      'interactivityType',
      'interactivityLevel',
      'semanticDensity',
      'difficulty',
      'typicalLearningTime',
      'description',
    ],
  ],
  ['rights', ['cost', 'copyrightAndOtherRestrictions', 'description']],
  ['relation', ['kind', 'resource']],
];

/**
 * The elements of a record that occur more often than the profile allows, as `category/element`
 * with their count. Nothing is changed: the record keeps them (ADR 0013), and the first is the one
 * the fields show. A relation has exactly one `kind` and one `resource`: none counts too.
 */
export function lomMultiplicity(lom: XmlElement): Array<{ path: string; count: number }> {
  const out: Array<{ path: string; count: number }> = [];
  for (const [cat, names] of AT_MOST_ONCE)
    for (const c of kids(lom, cat)) {
      for (const n of names) {
        const count = kids(c, n).length;
        if (count > 1) out.push({ path: `${cat}/${n}`, count });
      }
      if (cat === 'relation')
        for (const n of ['kind', 'resource'])
          if (kids(c, n).length === 0) out.push({ path: `${cat}/${n}`, count: 0 });
    }
  return out;
}
