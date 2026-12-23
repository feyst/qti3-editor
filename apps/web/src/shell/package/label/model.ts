import { cp, parseItem, parseXml, serializeXml, type XmlElement } from '@qti3-editor/qti-model';
import type { LabelOwner } from '../editApi';
import { lineFor, type LineDef } from './catalog';

/**
 * What the label reads from the package and how it writes back (ADR 0051, variant C). Pure
 * functions on a `cp.QtiPackage`: the component calls the write functions inside `PackageEdit`,
 * on the copy that call hands out. Nothing here guesses a language (ADR 0038) and nothing drops
 * what it does not know: the LOM and CSM go through the model (`cp.setLom`, `cp.setExternalLom`,
 * `cp.setCurriculumStandards`); what this file touches in the tree itself is the document's own
 * `title`, `xml:lang`, the manifest's `identifier` and `schema`, the removal of *Kept as it
 * arrived*, and moving a label out of a file of its own.
 */

export type LabelKind = 'package' | 'item' | 'test' | 'stimulus' | 'file';

export interface DocRef {
  /** Package path of the document. */
  path: string;
  /** The parsed root: for reading only. */
  root: XmlElement;
}

export interface Subject {
  owner: LabelOwner;
  kind: LabelKind;
  resource?: cp.ResourceInfo;
  doc?: DocRef;
}

const kids = (el: XmlElement, name?: string): XmlElement[] =>
  el.children.filter(
    (c): c is XmlElement => c.kind === 'element' && (name === undefined || c.name === name),
  );
const textOf = (el: XmlElement): string =>
  el.children
    .map((c) => (c.kind === 'text' ? c.value : ''))
    .join('')
    .trim();

export const ownerId = (owner: LabelOwner): string => (owner === 'manifest' ? '' : owner.resource);

const DOC_KINDS: Record<string, LabelKind> = {
  'qti-assessment-item': 'item',
  'qti-assessment-test': 'test',
  'qti-assessment-stimulus': 'stimulus',
};

/** The QTI document of a resource: path and parsed root. */
function documentOf(pkg: QtiPackage, res: cp.ResourceInfo): DocRef | undefined {
  if (res.href === undefined) return undefined;
  const path = cp.resourceFilePaths(pkg.manifest.root, { ...res, files: [res.href] })[0];
  const bytes = path === undefined ? undefined : pkg.files.get(path);
  if (path === undefined || !bytes) return undefined;
  try {
    return { path, root: parseXml(cp.bytesToText(bytes)).root };
  } catch {
    return undefined;
  }
}

export type QtiPackage = cp.QtiPackage;

/** Who the label belongs to; `undefined` when the owner is not in the package. */
export function subjectOf(pkg: QtiPackage, owner: LabelOwner): Subject | undefined {
  if (owner === 'manifest') return { owner, kind: 'package' };
  const resource = cp.getResources(pkg.manifest.root).find((r) => r.identifier === owner.resource);
  if (!resource) return undefined;
  const doc = documentOf(pkg, resource);
  const kind = (doc && DOC_KINDS[doc.root.name]) || 'file';
  return { owner, kind, resource, ...(doc && kind !== 'file' ? { doc } : {}) };
}

export const isDocument = (s: Subject): boolean =>
  s.kind === 'item' || s.kind === 'test' || s.kind === 'stimulus';

// ---- the LOM record ------------------------------------------------------------------------------------

export const emptyFields = (): cp.LomFields => ({
  identifiers: [],
  title: {},
  languages: [],
  description: {},
  keywords: {},
  version: {},
  authors: [],
  rights: {},
});

export interface RecordInfo {
  /** The fields the label shows: the record in the manifest, else the first one in a file of its own. */
  fields: cp.LomFields;
  /** Where the fields live: `'manifest'`, a package path, or `undefined` (no record yet). */
  source: string | undefined;
  /** The records in files of their own (impl§6.3). */
  external: cp.LomRecord[];
}

/**
 * The record the label works on. Files of their own hold one language each (ADR 0041 §3): with
 * `language` given, the file for that language is the one shown and changed.
 */
export function recordOf(pkg: QtiPackage, owner: LabelOwner, language?: string): RecordInfo {
  const records = cp.readLomRecords(pkg, owner);
  const own = records.find((r) => r.source === 'manifest');
  const external = records.filter((r) => r.source !== 'manifest');
  const wanted =
    language === undefined
      ? undefined
      : external.find(
          (r) => r.language !== undefined && r.language.toLowerCase() === language.toLowerCase(),
        );
  const used = own ?? wanted ?? external[0];
  return { fields: used?.fields ?? emptyFields(), source: used?.source, external };
}

/** The language a label's texts have when none is chosen: the document's `xml:lang`, else the first language the record names. */
export function contentLanguage(subject: Subject, fields: cp.LomFields): string {
  if (subject.doc) return subject.doc.root.attributes['xml:lang']?.trim() ?? '';
  return fields.languages[0] ?? '';
}

/** The key of a `Localised` that holds the text in the label's own language. */
export function primaryKey(loc: Readonly<Record<string, unknown>>, content: string): string {
  if (content in loc) return content;
  if ('' in loc) return '';
  return content;
}

/** A `Localised` with `value` set for `key` (removed when empty); the first entry stays first. */
export function withText(loc: cp.Localised, key: string, value: string): Record<string, string> {
  // Entries keep their place: the first title text is the one PKG-04 compares.
  const entries = Object.entries(loc).flatMap(([k, v]): Array<[string, string]> =>
    k !== key ? [[k, v]] : value === '' ? [] : [[k, value]],
  );
  if (value !== '' && !(key in loc)) entries.push([key, value]);
  return Object.fromEntries(entries);
}

/** Every language a record names or has a text in, the content language first. */
export function languagesOfRecord(
  fields: cp.LomFields,
  content: string,
  external: readonly cp.LomRecord[] = [],
): string[] {
  const out: string[] = [];
  const add = (l: string): void => {
    if (!out.some((o) => o.toLowerCase() === l.toLowerCase())) out.push(l);
  };
  add(content);
  for (const l of fields.languages) add(l);
  for (const r of external) if (r.language) add(r.language);
  for (const loc of [fields.title, fields.description, fields.version, fields.rights])
    for (const l of Object.keys(loc)) if (l !== '') add(l);
  for (const l of Object.keys(fields.keywords)) if (l !== '') add(l);
  return out;
}

const FORMATS: Record<LabelKind, string> = {
  item: 'text/x-imsqti-item-xml',
  test: 'text/x-imsqti-test-xml',
  stimulus: 'text/x-imsqti-stimulus-xml',
  file: 'application/octet-stream',
  package: '',
};

/** What the editor writes itself when a label of a document is made (PKG-04): identifier, title, language, format. */
function seedPatch(subject: Subject): cp.LomPatch {
  const root = subject.doc?.root;
  if (!root) return {};
  const lang = root.attributes['xml:lang']?.trim() ?? '';
  const identifier = root.attributes['identifier'] ?? '';
  const title = root.attributes['title'] ?? '';
  return {
    ...(identifier === '' ? {} : { identifiers: [{ entry: identifier }] }),
    ...(title === '' ? {} : { title: { [lang]: title } }),
    ...(lang === '' ? {} : { languages: [lang] }),
    format: FORMATS[subject.kind],
  };
}

export interface WriteResult {
  messages: cp.PackageMessage[];
}

/**
 * Sets fields of the label's LOM record. A label that is not written yet is made, with what the
 * editor knows about the document; a label in a file of its own is changed in that file.
 */
export function writeLom(
  pkg: QtiPackage,
  owner: LabelOwner,
  patch: cp.LomPatch,
  language?: string,
): cp.PackageMessage[] {
  const subject = subjectOf(pkg, owner);
  if (!subject)
    return [
      { code: 'cp.resource-unknown', params: { resource: ownerId(owner) }, severity: 'error' },
    ];
  const info = recordOf(pkg, owner, language);
  if (info.source !== undefined && info.source !== 'manifest') {
    try {
      cp.setExternalLom(pkg, info.source, patch);
    } catch {
      return [{ code: 'cp.not-lom', params: { path: info.source }, severity: 'error' }];
    }
    return [];
  }
  const seed = info.source === undefined ? seedPatch(subject) : {};
  return cp.setLom(pkg, owner, { ...seed, ...patch });
}

// ---- documents -----------------------------------------------------------------------------------------

/** Sets attributes on the root of a document of the package (the title and the language are the document's own). */
export function setDocumentAttributes(
  pkg: QtiPackage,
  path: string,
  attributes: Record<string, string | undefined>,
): boolean {
  const bytes = pkg.files.get(path);
  if (!bytes) return false;
  const doc = parseXml(cp.bytesToText(bytes));
  let changed = false;
  for (const [name, value] of Object.entries(attributes)) {
    if (doc.root.attributes[name] === value) continue;
    doc.root.attributes[name] = value;
    changed = true;
  }
  if (changed) pkg.files.set(path, cp.textToBytes(serializeXml(doc)));
  return changed;
}

/** The title of the label: the document's `title`, else the first text of the record's title. */
export function titleOf(subject: Subject, fields: cp.LomFields, content: string): string {
  if (subject.doc) return subject.doc.root.attributes['title'] ?? '';
  return fields.title[primaryKey(fields.title, content)] ?? '';
}

/** Changes the title (PKG-04: the document and the first title text of the label say the same). */
export function setTitle(pkg: QtiPackage, owner: LabelOwner, value: string): cp.PackageMessage[] {
  const subject = subjectOf(pkg, owner);
  if (!subject) return [];
  const info = recordOf(pkg, owner);
  const content = contentLanguage(subject, info.fields);
  if (subject.doc) setDocumentAttributes(pkg, subject.doc.path, { title: value });
  const key = primaryKey(info.fields.title, content);
  // A label that is not written yet gets its title from the document when anything is filled in.
  if (info.source === undefined && subject.doc) return [];
  return writeLom(pkg, owner, { title: withText(info.fields.title, key, value) });
}

/**
 * Sets the language of the document or package (ADR 0051 §3): the content language goes first in
 * the record's list, then what it names, then the languages in use; nothing is left out. A title
 * text that carried the old language moves to the new one.
 */
export function setLanguage(
  pkg: QtiPackage,
  owner: LabelOwner,
  language: string,
): cp.PackageMessage[] {
  const subject = subjectOf(pkg, owner);
  if (!subject) return [];
  const info = recordOf(pkg, owner);
  const old = contentLanguage(subject, info.fields);
  if (subject.doc) setDocumentAttributes(pkg, subject.doc.path, { 'xml:lang': language });
  const used =
    owner === 'manifest'
      ? cp.packageLanguagesUsed(pkg)
      : subject.resource
        ? cp.resourceLanguagesUsed(pkg, subject.resource.identifier)
        : [];
  const patch: cp.LomPatch = {
    languages: cp.languageList({
      content: language,
      declared: info.fields.languages,
      used,
    }),
  };
  const titleKey = Object.keys(info.fields.title)[0];
  if (old !== '' && titleKey === old && language !== old) {
    const moved: Record<string, string> = {};
    for (const [k, v] of Object.entries(info.fields.title)) moved[k === old ? language : k] = v;
    patch.title = moved;
  }
  return writeLom(pkg, owner, patch);
}

/** Adds a language to the label (the *Texts of this label in* list): named after the ones it has. */
export function addLabelLanguage(
  pkg: QtiPackage,
  owner: LabelOwner,
  language: string,
): cp.PackageMessage[] {
  const subject = subjectOf(pkg, owner);
  if (!subject) return [];
  const info = recordOf(pkg, owner);
  const content = contentLanguage(subject, info.fields);
  const declared = info.fields.languages;
  return writeLom(pkg, owner, {
    languages: cp.languageList({
      content: declared[0] ?? content,
      declared,
      used: [language],
    }),
  });
}

/** The identifiers other than the one the editor writes itself (`general/identifier` equal to the document's). */
export function otherIdentifiers(
  identifiers: cp.LomFields['identifiers'],
  own: string,
): { catalog?: string; entry: string }[] {
  let skipped = false;
  return identifiers.filter((i) => {
    if (!skipped && own !== '' && i.entry === own && !i.catalog) {
      skipped = true;
      return false;
    }
    return true;
  });
}

// ---- the manifest ---------------------------------------------------------------------------------------

export const SCHEMAS = [
  ['QTI Package', 'package'],
  ['QTI Item Bank', 'itemBank'],
  ['QTI Test Bank', 'testBank'],
  ['QTI Object Bank', 'objectBank'],
  ['QTI Test', 'test'],
  ['QTI Section', 'section'],
  ['QTI Item', 'item'],
] as const;

function manifestMetadata(pkg: QtiPackage): XmlElement | undefined {
  return kids(pkg.manifest.root, 'metadata').find((m) => m.ns === cp.CP_NAMESPACE);
}

export function schemaOf(pkg: QtiPackage): string {
  const md = manifestMetadata(pkg);
  const el = md ? kids(md, 'schema')[0] : undefined;
  return el ? textOf(el) : '';
}

export function setSchema(pkg: QtiPackage, value: string): void {
  const md = manifestMetadata(pkg);
  const el = md ? kids(md, 'schema')[0] : undefined;
  if (el) el.children = [{ kind: 'text', value }];
}

/** Why an identifier for the package cannot be used; `undefined` when it can (xs:ID, and not a resource's). */
export function identifierProblem(pkg: QtiPackage, value: string): 'bad' | 'taken' | undefined {
  if (!/^[A-Za-z_][\w.-]*$/.test(value)) return 'bad';
  if (cp.getResources(pkg.manifest.root).some((r) => r.identifier === value)) return 'taken';
  return undefined;
}

// ---- QTI metadata (the two things a person gives) ------------------------------------------------------

export interface Manual {
  vendor: string;
  /** `portableCustomInteractionContext/interactionKind` (md§2.4.1.2), free text. */
  interactionKind: string;
  human: boolean;
  machine: boolean;
}

function qtiMetadataOf(res: cp.ResourceInfo): XmlElement | undefined {
  for (const md of kids(res.element, 'metadata'))
    for (const c of kids(md))
      if (c.ns === cp.QTI_METADATA_NAMESPACE && c.name === 'qtiMetadata') return c;
  return undefined;
}

export function manualOf(subject: Subject): Manual {
  const el = subject.resource ? qtiMetadataOf(subject.resource) : undefined;
  const md = el ? cp.readQtiMetadata(el) : undefined;
  return {
    vendor: md?.toolVendor ?? '',
    interactionKind: md?.portableCustomInteractionContext?.interactionKind ?? '',
    human: md?.scoringMode.includes('human') ?? false,
    machine: md?.scoringMode.includes('externalmachine') ?? false,
  };
}

/** The metadata of an item as it derives from the item, with what a person gave. */
export function derivedOf(pkg: QtiPackage, subject: Subject): cp.QtiMetadata | undefined {
  if (subject.kind !== 'item' || !subject.doc) return undefined;
  const bytes = pkg.files.get(subject.doc.path);
  if (!bytes) return undefined;
  try {
    const manual = manualOf(subject);
    return cp.deriveQtiMetadata(parseItem(cp.bytesToText(bytes)).root, {
      scoringMode: [
        ...(manual.human ? (['human'] as const) : []),
        ...(manual.machine ? (['externalmachine'] as const) : []),
      ],
      ...(manual.vendor === '' ? {} : { toolVendor: manual.vendor }),
      ...(manual.interactionKind === '' ? {} : { interactionKind: manual.interactionKind }),
    });
  } catch {
    return undefined;
  }
}

/** Sets what a person gives about an item: `toolVendor`, `interactionKind` and the scoring modes `human`, `externalmachine` (md§2.3). */
export function setManual(
  pkg: QtiPackage,
  resource: string,
  change: { vendor?: string; interactionKind?: string; human?: boolean; machine?: boolean },
): boolean {
  const subject = subjectOf(pkg, { resource });
  if (subject?.kind !== 'item' || !subject.doc) return false;
  let item;
  try {
    item = parseItem(cp.bytesToText(pkg.files.get(subject.doc.path) as Uint8Array));
  } catch {
    return false;
  }
  const have = manualOf(subject);
  const human = change.human ?? have.human;
  const machine = change.machine ?? have.machine;
  const modes: cp.ScoringMode[] = [
    ...(human ? (['human'] as const) : []),
    ...(machine ? (['externalmachine'] as const) : []),
  ];
  cp.refreshItemMetadata(pkg, resource, item.root, {
    ...(change.vendor === undefined ? {} : { toolVendor: change.vendor }),
    ...(change.interactionKind === undefined ? {} : { interactionKind: change.interactionKind }),
    ...(change.human === undefined && change.machine === undefined ? {} : { scoringMode: modes }),
  });
  return true;
}

// ---- learning goals ------------------------------------------------------------------------------------

export interface GoalDraft {
  id: string;
  label: string;
  uri: string;
  guid: string;
  provider: string;
  region: string;
  version: string;
}

/** The code of a goal when none is given: the last part of its address (impl§6.4). */
export const guidFromUri = (uri: string): string =>
  uri
    .trim()
    .replace(/[/#?]+$/, '')
    .split(/[/#=]/)
    .pop() ?? '';

/** A goal address as the author may give it: `https://` (or `http://`), no spaces. */
export const validGoalUri = (uri: string): boolean => uri === '' || /^https?:\/\/\S+$/.test(uri);

export const goalCode = (g: Pick<GoalDraft, 'guid' | 'uri'>): string =>
  g.guid.trim() || guidFromUri(g.uri);

export function goalsFromStandards(
  cs: cp.CurriculumStandards | undefined,
  nextId: () => string,
): GoalDraft[] {
  return (cs?.goals ?? []).map((g) => ({
    id: nextId(),
    label: g.label ?? '',
    uri: g.uri ?? '',
    guid: g.guid,
    provider: g.provider ?? '',
    region: g.region ?? '',
    version: g.version ?? '',
  }));
}

/** The standards to write for the goals of the buffer; a goal with neither address nor code is left out. */
export function toStandards(
  goals: readonly GoalDraft[],
  resourceLabel: string,
  part: string,
): cp.CurriculumStandards {
  return {
    ...(resourceLabel === '' ? {} : { resourceLabel }),
    ...(part === '' ? {} : { resourcePartId: part }),
    goals: goals
      .filter((g) => goalCode(g) !== '')
      .map((g) => ({
        guid: goalCode(g),
        ...(g.label.trim() === '' ? {} : { label: g.label.trim() }),
        ...(g.uri.trim() === '' ? {} : { uri: g.uri.trim() }),
        ...(g.provider.trim() === '' ? {} : { provider: g.provider.trim() }),
        ...(g.region.trim() === '' ? {} : { region: g.region.trim() }),
        ...(g.version.trim() === '' ? {} : { version: g.version.trim() }),
      })),
  };
}

/** Provider, region and version values that are already in the package, as suggestions. */
export function goalSuggestions(pkg: QtiPackage): {
  provider: string[];
  region: string[];
  version: string[];
} {
  const out = {
    provider: new Set<string>(),
    region: new Set<string>(),
    version: new Set<string>(),
  };
  const owners: LabelOwner[] = [
    'manifest',
    ...cp.getResources(pkg.manifest.root).map((r) => ({ resource: r.identifier })),
  ];
  for (const o of owners)
    for (const g of cp.readCurriculumStandards(pkg, o)?.goals ?? []) {
      if (g.provider) out.provider.add(g.provider);
      if (g.region) out.region.add(g.region);
      if (g.version) out.version.add(g.version);
    }
  return { provider: [...out.provider], region: [...out.region], version: [...out.version] };
}

/** The identifiers of the parts a goal can be about: item references and outcomes of a test, outcomes of an item, the items of a package. */
export function partChoices(pkg: QtiPackage, subject: Subject): string[] {
  const out: string[] = [];
  const add = (v: string | undefined): void => {
    if (v && !out.includes(v)) out.push(v);
  };
  const walk = (el: XmlElement, names: ReadonlySet<string>): void => {
    if (names.has(el.name)) add(el.attributes['identifier']);
    for (const c of kids(el)) walk(c, names);
  };
  if (subject.doc) {
    walk(subject.doc.root, new Set(['qti-assessment-item-ref', 'qti-outcome-declaration']));
  } else if (subject.kind === 'package') {
    for (const r of cp.getResources(pkg.manifest.root)) {
      const d = documentOf(pkg, r);
      if (d?.root.name === 'qti-assessment-item') add(d.root.attributes['identifier']);
    }
  }
  return out;
}

// ---- kept as it arrived ---------------------------------------------------------------------------------

export interface KeptItem {
  id: string;
  /** `prefix:name` of the element. */
  name: string;
  /** What it says, in one line. */
  text: string;
  /** The profile advises against it (a known LOM element); it is not foreign. */
  advised: boolean;
  /** For `file/metadata`: the file. */
  file?: string;
  holder: XmlElement;
  node: XmlElement;
  /** Words for a LOM element the table knows (`pkgLabel.line.*`). */
  line?: LineDef;
}

const COVERED: Record<string, readonly string[]> = {
  general: ['identifier', 'title', 'language', 'description', 'keyword'],
  lifeCycle: ['version', 'status', 'contribute'],
  technical: ['format'],
  educational: ['learningResourceType'],
  rights: ['copyrightAndOtherRestrictions', 'description'],
};
const CATEGORY_NAMES = new Set([
  'general',
  'lifeCycle',
  'metaMetadata',
  'technical',
  'educational',
  'rights',
  'relation',
  'annotation',
  'classification',
]);

const qname = (e: XmlElement): string => (e.prefix ? `${e.prefix}:${e.name}` : e.name);

function summary(e: XmlElement): string {
  const parts: string[] = [];
  const walk = (el: XmlElement): void => {
    if (el.name === 'source' && el.ns === cp.LOM_NAMESPACE) return;
    const own = textOf({ ...el, children: el.children.filter((c) => c.kind === 'text') });
    if (own !== '') parts.push(own.replace(/\s+/g, ' '));
    for (const c of kids(el)) walk(c);
  };
  walk(e);
  const text = parts.join(' · ');
  return text.length > 120 ? `${text.slice(0, 117)}…` : text;
}

const isAuthorContribution = (c: XmlElement): boolean =>
  kids(c, 'role').some((r) => kids(r, 'value').some((v) => textOf(v) === 'author'));

/** The elements of a `lom` that the label has no field for (and keeps as they are). */
export function uncoveredLom(
  lom: XmlElement,
): Array<{ holder: XmlElement; node: XmlElement; cat: string }> {
  const out: Array<{ holder: XmlElement; node: XmlElement; cat: string }> = [];
  for (const c of kids(lom)) {
    if (c.ns !== cp.LOM_NAMESPACE || !CATEGORY_NAMES.has(c.name)) {
      out.push({ holder: lom, node: c, cat: '' });
      continue;
    }
    if (c.name === 'relation' || c.name === 'annotation' || c.name === 'classification') {
      out.push({ holder: lom, node: c, cat: c.name });
      continue;
    }
    for (const e of kids(c)) {
      const covered =
        e.ns === cp.LOM_NAMESPACE &&
        (COVERED[c.name] ?? []).includes(e.name) &&
        (!(c.name === 'lifeCycle' && e.name === 'contribute') || isAuthorContribution(e));
      if (!covered) out.push({ holder: c, node: e, cat: c.name });
    }
  }
  return out;
}

function ownMetadata(pkg: QtiPackage, owner: LabelOwner): XmlElement | undefined {
  const el =
    owner === 'manifest'
      ? pkg.manifest.root
      : cp.getResources(pkg.manifest.root).find((r) => r.identifier === owner.resource)?.element;
  return el ? kids(el, 'metadata').find((m) => m.ns === cp.CP_NAMESPACE) : undefined;
}

/** Everything in the label's place that arrived and is not shown as a field. */
export function listKept(pkg: QtiPackage, owner: LabelOwner): KeptItem[] {
  const out: Omit<KeptItem, 'id'>[] = [];
  const md = ownMetadata(pkg, owner);
  if (md) {
    for (const c of kids(md)) {
      const known =
        c.ns === cp.CP_NAMESPACE ||
        c.ns === cp.QTI_METADATA_NAMESPACE ||
        c.ns === cp.CSM_NAMESPACE ||
        c.ns === cp.LOM_NAMESPACE;
      if (!known)
        out.push({ name: qname(c), text: summary(c), advised: false, holder: md, node: c });
    }
    const lom = kids(md).find((c) => c.ns === cp.LOM_NAMESPACE && c.name === 'lom');
    if (lom)
      for (const u of uncoveredLom(lom)) {
        const line = lineFor(u.cat === '' ? u.node.name : u.cat, u.node.name);
        out.push({
          name: qname(u.node),
          text: summary(u.node),
          advised: line?.na === true,
          holder: u.holder,
          node: u.node,
          ...(line ? { line } : {}),
        });
      }
  }
  if (owner !== 'manifest') {
    const res = cp.getResources(pkg.manifest.root).find((r) => r.identifier === owner.resource);
    for (const file of res ? kids(res.element, 'file') : [])
      for (const fm of kids(file, 'metadata'))
        for (const c of kids(fm))
          out.push({
            name: qname(c),
            text: summary(c),
            advised: false,
            file: file.attributes['href'] ?? '',
            holder: fm,
            node: c,
          });
  }
  return out.map((k, i) => ({ ...k, id: `${String(i)}:${k.name}` }));
}

/** Takes one kept element out (the author's *Remove*). */
export function removeKept(pkg: QtiPackage, owner: LabelOwner, id: string): boolean {
  const hit = listKept(pkg, owner).find((k) => k.id === id);
  if (!hit) return false;
  hit.holder.children = hit.holder.children.filter((c) => c !== hit.node);
  // a category that was emptied goes with its last element
  const md = ownMetadata(pkg, owner);
  const lom = md ? kids(md).find((c) => c.ns === cp.LOM_NAMESPACE && c.name === 'lom') : undefined;
  if (
    lom &&
    hit.holder !== lom &&
    hit.holder.ns === cp.LOM_NAMESPACE &&
    hit.holder.children.every((c) => c.kind !== 'element')
  )
    lom.children = lom.children.filter((c) => c !== hit.holder);
  return true;
}

// ---- a label in a file of its own ----------------------------------------------------------------------

/** Whether a file's label can move into the packing list without losing a line the editor does not know. */
export function canBringIn(pkg: QtiPackage, owner: LabelOwner, info: RecordInfo): boolean {
  if (owner === 'manifest' || info.source === undefined || info.source === 'manifest') return false;
  if (info.external.length !== 1) return false;
  const bytes = pkg.files.get(info.source);
  if (!bytes) return false;
  try {
    return uncoveredLom(parseXml(cp.bytesToText(bytes)).root).length === 0;
  } catch {
    return false;
  }
}

function adopt(e: XmlElement): void {
  if (e.ns === cp.LOM_NAMESPACE) e.prefix = 'lom';
  for (const c of kids(e)) adopt(c);
}

/**
 * *Bring it into this label*: the `lom` of the file moves into the resource's own `metadata`, the
 * file leaves the package with its resource and the dependency on it (impl§6.3: one of the two
 * ways for a resource). Returns `undefined` when done, else the reason.
 */
export function bringIn(pkg: QtiPackage, owner: LabelOwner): 'unknown' | 'cannot' | undefined {
  if (owner === 'manifest') return 'cannot';
  const subject = subjectOf(pkg, owner);
  const res = subject?.resource;
  if (!res) return 'unknown';
  const info = recordOf(pkg, owner);
  if (!canBringIn(pkg, owner, info) || info.source === undefined) return 'cannot';
  const file = info.source;
  const lom = parseXml(cp.bytesToText(pkg.files.get(file) as Uint8Array)).root;
  const moved: XmlElement = { ...lom, namespaces: { ...lom.namespaces } };
  adopt(moved);
  let md = kids(res.element, 'metadata').find((m) => m.ns === cp.CP_NAMESPACE);
  if (!md) {
    md = {
      kind: 'element',
      name: 'metadata',
      prefix: null,
      ns: res.element.ns,
      namespaces: {},
      attributes: {},
      children: [],
    };
    const firstFile = res.element.children.findIndex(
      (c) => c.kind === 'element' && c.name === 'file',
    );
    res.element.children.splice(firstFile < 0 ? res.element.children.length : firstFile, 0, md);
  }
  md.children.push(moved);
  pkg.manifest.root.namespaces['lom'] ??= cp.LOM_NAMESPACE;
  cp.removeFile(pkg, file);
  return undefined;
}
