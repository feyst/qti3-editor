#!/usr/bin/env node
// Generates the coverage matrix in spec/coverage/: index.json (metadata, summary, content
// sets, file list) plus one <category>.json per category with the rows. A complete inventory of every element and every
// attribute in the official QTI 3.0 XSDs (ASI 3.0.1 + Content Packaging 3.0.1 profile with
// QTI metadata, LOM, curriculum-standards metadata and CP extensions), with type,
// enumeration values, required/optional, default and content model.
//
// Hand-maintained fields (uiLocation, modelPath, tests, status) are preserved when the
// matrix is regenerated, keyed by `id`. Rows that disappear from the XSD are reported.
//
// Usage: node generate-inventory.mjs [--check]   (--check: fail if any file would change)
//        node generate-inventory.mjs --asi asi-3.0.0 --out <dir>   (inventory of another version)

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SchemaSet, documentation } from './xsd-model.mjs';
import { categorize, CATEGORIES } from './categories.mjs';
import { SpecRefs } from './spec-refs.mjs';
import { extractVocabulary, vocabCategory } from './vocab.mjs';

const SPEC = join(dirname(fileURLToPath(import.meta.url)), '..');
const XSD_DIR = join(SPEC, 'xsd');
const argOf = (flag) => {
  const i = process.argv.indexOf(flag);
  return i > 0 ? process.argv[i + 1] : null;
};
// --asi asi-3.0.0 --out <file>: inventory of another ASI version (used to diff 3.0.0 vs 3.0.1).
const ASI_ID = argOf('--asi') ?? 'asi-3.0.1';
const OUT_DIR = argOf('--out') ?? join(SPEC, 'coverage');
const sources = JSON.parse(readFileSync(join(SPEC, 'sources.json'), 'utf8'));
const lock = JSON.parse(readFileSync(join(SPEC, 'sources.lock.json'), 'utf8'));

const NS = {
  'http://www.imsglobal.org/xsd/imsqtiasi_v3p0': '',
  'http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1': 'imscp',
  'http://www.imsglobal.org/xsd/imsqti_metadata_v3p0': 'qtim',
  'http://ltsc.ieee.org/xsd/LOM': 'lom',
  'http://www.imsglobal.org/xsd/qti/qtiv3p0/imscsmd_v1p1': 'csm',
  'http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_extensionv1p2': 'cpext',
  'http://www.imsglobal.org/xsd/qti/qtiv3p0/imsafa3p0drd_v1p0': 'afa',
  'http://www.w3.org/1998/Math/MathML': 'm',
  'http://www.w3.org/2001/10/synthesis': 'ssml',
  'http://www.w3.org/2001/XInclude': 'xi',
  'http://www.w3.org/XML/1998/namespace': 'xml',
};
// Namespaces whose content is defined by a non-1EdTech spec: we list the entry points
// that QTI references, but do not expand their internal content model.
const EXTERNAL = new Set(['http://www.w3.org/1998/Math/MathML', 'http://www.w3.org/2001/10/synthesis', 'http://www.w3.org/2001/XInclude']);
const prefixed = (ns, name) => (NS[ns] ? `${NS[ns]}:${name}` : name);

const ROOT_SCHEMAS = [
  { id: ASI_ID, roots: ['qti-assessment-item', 'qti-assessment-test', 'qti-assessment-section', 'qti-assessment-stimulus', 'qti-outcome-declaration', 'qti-response-processing'] },
  { id: 'cp-3.0.1', roots: ['manifest'] },
  { id: 'md-3.0', roots: null }, // all global elements
];

const roots = JSON.parse(readFileSync(join(XSD_DIR, 'roots.json'), 'utf8'));
const rootUrl = (id) => sources.xsd.find((s) => s.id === id).url;
const set = new SchemaSet(XSD_DIR);
for (const r of ROOT_SCHEMAS) set.load(rootUrl(r.id));
const refs = new SpecRefs(join(SPEC, 'docs'));

// ---- walk the element graph from the roots ------------------------------------------------
const elements = new Map(); // id -> element record
const typeCache = new Map();
const contentSets = new Map(); // sorted names joined -> { id, members }
const pending = [];

function resolveType(t) {
  if (t.simple || t.anyType) return null;
  const k = t.key ?? t.node;
  if (!typeCache.has(k)) typeCache.set(k, set.resolveComplexType(t.node, t.name));
  return typeCache.get(k);
}

function schemaIdOf(ns) {
  if (ns === 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0') return ASI_ID;
  if (ns === 'http://www.imsglobal.org/xsd/imsqti_metadata_v3p0') return 'md-3.0';
  if (EXTERNAL.has(ns)) return 'external';
  return 'cp-3.0.1';
}

// Elements with the same qualified name but a different type get distinct ids.
const typesByName = new Map();
function elementId(ns, name, typeLabel) {
  const base = prefixed(ns, name);
  if (!typesByName.has(base)) typesByName.set(base, new Set());
  typesByName.get(base).add(typeLabel);
  return `${base}|${typeLabel}`;
}

function visitDecl(particle, parentId) {
  const { ns, name } = particle;
  if (EXTERNAL.has(ns)) {
    const id = elementId(ns, name, 'external');
    if (!elements.has(id)) elements.set(id, { id, ns, name, external: true, typeName: null, parents: new Set(), resolved: null });
    if (parentId) elements.get(id).parents.add(parentId);
    return id;
  }
  if (!particle.decl) throw new Error(`no declaration for ${prefixed(ns, name)}`);
  const t = set.elementType(particle.decl);
  const typeLabel = t.name ?? `anon:${parentId ? parentId.split('|')[0] : ''}/${name}`;
  const id = elementId(ns, name, typeLabel);
  if (!elements.has(id)) {
    const rec = { id, ns, name, typeName: t.name, anonymous: !!t.anonymous, parents: new Set(), decl: particle.decl, t, resolved: null };
    elements.set(id, rec);
    pending.push(rec);
  }
  if (parentId) elements.get(id).parents.add(parentId);
  return id;
}

for (const r of ROOT_SCHEMAS) {
  const entry = set.load(rootUrl(r.id));
  const globals = [...set.components.element].filter(([k]) => k.startsWith(`{${entry.tns}}`));
  const names = r.roots ?? globals.map(([k]) => k.replace(/^\{[^}]*\}/, ''));
  for (const n of names) {
    const decl = set.components.element.get(SchemaSet.key(entry.tns, n));
    if (!decl) throw new Error(`root ${n} not found in ${r.id}`);
    const id = visitDecl({ ns: entry.tns, name: n, decl }, null);
    elements.get(id).root = true;
  }
}

function renderOcc(p) {
  if (p.min === 1 && p.max === 1) return '';
  if (p.min === 0 && p.max === 1) return '?';
  if (p.min === 0 && p.max === Infinity) return '*';
  if (p.min === 1 && p.max === Infinity) return '+';
  return `{${p.min},${p.max === Infinity ? '' : p.max}}`;
}

// Walks a particle tree: registers child element declarations and renders the model.
function walk(p, parentId, childIds) {
  if (p.kind === 'element') {
    const cid = visitDecl(p, parentId);
    childIds.add(cid);
    return displayName(cid) + renderOcc(p);
  }
  if (p.kind === 'any') return `any(${p.namespace},${p.processContents})${renderOcc(p)}`;
  // Nested sequences that occur exactly once read better inline: (a, (b, c)) -> (a, b, c).
  const items = p.kind === 'sequence' ? p.items.flatMap((i) => (i.kind === 'sequence' && i.min === 1 && i.max === 1 ? i.items : [i])) : p.items;
  p = { ...p, items };
  const parts = items.map((i) => walk(i, parentId, childIds));
  if (p.kind === 'choice') {
    // Large choices (HTML flow/phrasing content etc.) become named content sets.
    const flat = flattenChoice(p);
    if (flat && flat.length >= 8) {
      const keyNames = flat.map((x) => x.label).sort();
      const k = keyNames.join(' ');
      if (!contentSets.has(k)) contentSets.set(k, { id: null, members: keyNames, usedBy: new Set() });
      contentSets.get(k).usedBy.add(parentId);
      return `%{${k}}${renderOcc(p)}`;
    }
  }
  const sep = p.kind === 'choice' ? ' | ' : p.kind === 'all' ? ' & ' : ', ';
  const body = parts.filter(Boolean).join(sep);
  if (!body) return '';
  return p.items.length === 1 && renderOcc(p) === '' ? body : `(${body})${renderOcc(p)}`;
}

// Flatten a choice of single elements (possibly nested choices); null if it has sequences.
function flattenChoice(p) {
  const out = [];
  for (const i of p.items) {
    if (i.kind === 'element') {
      if (i.min !== 1 || i.max !== 1) return null;
      out.push({ label: labelFor(i) });
    } else if (i.kind === 'choice' && i.min === 1 && i.max === 1) {
      const sub = flattenChoice(i);
      if (!sub) return null;
      out.push(...sub);
    } else return null;
  }
  return out;
}
const labelFor = (p) => prefixed(p.ns, p.name);
const displayName = (id) => id.split('|')[0];

while (pending.length) {
  const rec = pending.shift();
  const resolved = rec.t.simple ? null : resolveType(rec.t);
  rec.resolved = resolved;
  rec.children = new Set();
  rec.contentModel = rec.t.simple
    ? `#text(${rec.t.name ?? 'anonymous simple type'})`
    : rec.t.anyType
      ? 'any'
      : resolved.content
        ? walk(resolved.content, rec.id, rec.children)
        : resolved.text
          ? `#text(${resolved.text.typeName ?? resolved.text.base})`
          : 'EMPTY';
  if (resolved?.mixed && resolved.content) rec.contentModel = `mixed: ${rec.contentModel}`;
  // Type of the text content for simple-content elements (enumerations of e.g. qtim:scoringMode).
  if (rec.t.simple) {
    rec.textType = rec.t.node ? { ...(rec.t.name ? { typeName: rec.t.name } : {}), ...set.describeSimpleType(rec.t.node) } : { base: rec.t.name };
  } else if (resolved?.text) rec.textType = resolved.text;
}

// Content sets get stable ids by size and first member.
const setList = [...contentSets.values()].sort((a, b) => b.members.length - a.members.length || a.members[0].localeCompare(b.members[0]));
setList.forEach((s, i) => (s.id = `set-${String(i + 1).padStart(2, '0')}`));
for (const rec of elements.values()) {
  if (rec.contentModel) rec.contentModel = rec.contentModel.replace(/%\{([^}]*)\}/g, (_, k) => `%${contentSets.get(k).id}`);
}

// ---- rows ---------------------------------------------------------------------------------
const ambiguous = new Set([...typesByName].filter(([, s]) => s.size > 1).map(([n]) => n));
const xsdPathOf = (rec) => (ambiguous.has(displayName(rec.id)) ? `${displayName(rec.id)}[${rec.typeName ?? 'anonymous'}]` : displayName(rec.id));

function typeSummary(t) {
  if (!t) return null;
  const out = {};
  if (t.typeName) out.name = t.typeName;
  if (t.base === 'list') {
    out.base = 'list';
    out.itemType = typeSummary(t.list);
  } else if (t.base === 'union') {
    out.base = 'union';
    out.memberTypes = t.union.map(typeSummary);
  } else out.base = t.base;
  if (t.enum) out.enum = t.enum;
  if (t.pattern) out.pattern = t.pattern;
  if (t.facets) out.facets = t.facets;
  return out;
}

// Previous rows (hand-maintained fields) from the per-category files, or from the legacy
// single matrix.json if that still exists.
const prevEntries = [];
let prevShared = [];
let prevAnchorsWithoutRow = [];
if (existsSync(join(OUT_DIR, 'index.json'))) {
  const idx = JSON.parse(readFileSync(join(OUT_DIR, 'index.json'), 'utf8'));
  prevShared = idx.shared ?? [];
  prevAnchorsWithoutRow = idx.anchorsWithoutRow ?? [];
  for (const f of idx.files ?? []) if (existsSync(join(OUT_DIR, f.file))) prevEntries.push(...JSON.parse(readFileSync(join(OUT_DIR, f.file), 'utf8')).entries);
} else if (existsSync(join(OUT_DIR, 'matrix.json'))) {
  prevEntries.push(...JSON.parse(readFileSync(join(OUT_DIR, 'matrix.json'), 'utf8')).entries);
}
const prevById = new Map(prevEntries.map((e) => [e.id, e]));
const keep = (id) => {
  const p = prevById.get(id);
  // `exception` (hand-maintained): a deliberate, ADR-backed exclusion from "feature-complete",
  // e.g. { adr: '0014', reason: '…', scope: 'ui' }. The coverage test counts these separately.
  return {
    uiLocation: p?.uiLocation ?? null,
    modelPath: p?.modelPath ?? null,
    tests: p?.tests ?? [],
    status: p?.status ?? 'todo',
    ...(p?.exception ? { exception: p.exception } : {}),
    // `design` (hand-maintained): the decided design for this row, e.g. { adr: ['0032'], stap: '3c' }.
    ...(p?.design ? { design: p.design } : {}),
    ...(p?.note ? { note: p.note } : {}),
  };
};

// Expression elements = members of the largest content set that contains qti-base-value.
const expressions = new Set(setList.filter((s) => s.members.includes('qti-base-value')).sort((a, b) => b.members.length - a.members.length)[0]?.members ?? []);

const rows = [];
const recs = [...elements.values()].sort((a, b) => xsdPathOf(a).localeCompare(xsdPathOf(b)));
for (const rec of recs) {
  const xsdPath = xsdPathOf(rec);
  const category = categorize({ name: rec.name, ns: rec.ns, prefix: NS[rec.ns], typeName: rec.typeName, parents: [...rec.parents].map(displayName), expressions });
  const elemRef = refs.forElement(rec);
  rows.push({
    id: `${schemaIdOf(rec.ns)}:${xsdPath}`,
    kind: 'element',
    category,
    schema: schemaIdOf(rec.ns),
    xsdPath,
    namespace: rec.ns,
    xsdType: rec.typeName ?? (rec.external ? null : 'anonymous'),
    ...(rec.root ? { root: true } : {}),
    ...(rec.external ? { external: true, note: 'Content model defined by the external specification; not expanded here.' } : {}),
    contentModel: rec.external ? null : rec.contentModel,
    mixed: rec.resolved?.mixed ?? false,
    children: rec.children ? [...rec.children].map((c) => xsdPathOf(elements.get(c))).sort() : [],
    parents: [...rec.parents].map((p) => xsdPathOf(elements.get(p))).sort(),
    ...(rec.textType ? { textType: typeSummary(rec.textType) } : {}),
    attributeCount: rec.resolved?.attributes.length ?? 0,
    specRef: elemRef,
    ...keep(`${schemaIdOf(rec.ns)}:${xsdPath}`),
  });
  for (const a of rec.resolved?.attributes ?? []) {
    const id = `${schemaIdOf(rec.ns)}:${xsdPath}/@${a.name}`;
    rows.push({
      id,
      kind: 'attribute',
      category,
      schema: schemaIdOf(rec.ns),
      xsdPath: `${xsdPath}/@${a.name}`,
      element: xsdPath,
      attribute: a.name,
      type: typeSummary(a.type),
      required: a.use === 'required',
      ...(a.use === 'prohibited' ? { prohibited: true } : {}),
      default: a.default ?? null,
      ...(a.fixed !== undefined ? { fixed: a.fixed } : {}),
      declaredIn: a.declaredIn,
      specRef: refs.forAttribute(rec, a),
      ...keep(id),
    });
  }
  const w = rec.resolved?.wildcard;
  if (w) {
    // In ASI the lax wildcard is constrained by the embedded Schematron to data-* names.
    const name = w.group === 'extensionAnyTypeLax.Attr' ? 'data-*' : `{${w.namespace}}*`;
    const id = `${schemaIdOf(rec.ns)}:${xsdPath}/@${name}`;
    rows.push({
      id,
      kind: 'attribute',
      category,
      schema: schemaIdOf(rec.ns),
      xsdPath: `${xsdPath}/@${name}`,
      element: xsdPath,
      attribute: name,
      wildcard: { namespace: w.namespace, processContents: w.processContents, ...(w.group ? { attributeGroup: w.group } : {}) },
      type: null,
      required: false,
      default: null,
      declaredIn: w.declaredIn,
      specRef: refs.forWildcard(rec, name),
      ...keep(id),
    });
  }
}

// ---- schematron constraints embedded in the ASI XSD ------------------------------------
const asiText = readFileSync(join(XSD_DIR, roots[ASI_ID]), 'utf8');
const constraints = [];
for (const m of asiText.matchAll(/<sch:pattern[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/sch:pattern>/g)) {
  const body = m[2];
  const rules = [...body.matchAll(/<sch:rule[^>]*context\s*=\s*"([^"]+)"/g)].map((x) => x[1]);
  const asserts = [...body.matchAll(/<sch:assert[^>]*>([\s\S]*?)<\/sch:assert>/g)].map((x) =>
    x[1].replace(/<sch:value-of[^>]*\/>/g, '').replace(/\s+/g, ' ').replace(/^\[[^\]]*\]\s*/, '').trim(),
  );
  if (!rules.length) continue;
  const id = `${ASI_ID}:schematron/${m[1]}`;
  const dataExt = /DATAEXTENSIONRULES$/.test(m[1]);
  constraints.push({
    id,
    kind: 'constraint',
    category: dataExt ? 'inhoud' : categorize({ constraint: m[1], contexts: rules }),
    xsdPath: `schematron/${m[1]}`,
    title: (body.match(/<sch:title>([\s\S]*?)<\/sch:title>/)?.[1] ?? '').replace(/\s+/g, ' ').trim(),
    contexts: dataExt ? [`${rules.length} element contexts`] : rules,
    assertionCount: asserts.length,
    assertions: dataExt ? ['Only the attributes declared in the XSD or names starting with "data-" are allowed (one assertion per attribute position).'] : [...new Set(asserts)],
    specRef: 'bind-3.0.1#SchematronRules',
    ...keep(id),
  });
}

// ---- shared vocabulary (not in the XSD) -----------------------------------------------
const vocabulary = extractVocabulary(join(SPEC, 'docs', 'vocab.html'), {
  xsdElementNames: new Set(rows.filter((r) => r.kind === 'element').map((r) => r.xsdPath.replace(/\[.*$/, ''))),
  xsdAttributeNames: new Set(rows.filter((r) => r.kind === 'attribute').map((r) => r.attribute)),
}).map((v) => {
  const id = `vocab:${v.token}`;
  return {
    id,
    kind: v.kind === 'css-class' ? 'vocabulary-class' : 'vocabulary-attribute',
    category: vocabCategory(v),
    xsdPath: null,
    token: v.token,
    section: `${v.section} ${v.title.replace(/^[\d.]+\s*/, '')}`,
    ...(v.pattern ? { pattern: true } : {}),
    ...(v.doubt ? { doubt: v.doubt } : {}),
    specRef: `vocab§${v.section}#${v.anchor}`,
    ...keep(id),
  };
});

// ---- vocabulary in a second context ------------------------------------------------------
// A token gets one row, under the first section that names it (vocab.mjs). Some sections define
// the same classes again for another interaction, with their own meaning there; those get a row
// per context: `vocab:<token>[<element>]` (spec-analist 2026-12-19, on a request of model-dev).
const VOCAB_CONTEXTS = [
  { section: '1.2.9.1 Order Target Labels', anchor: 'order-target-labels', element: 'qti-order-interaction',
    tokens: ['qti-labels-none', 'qti-labels-decimal', 'qti-labels-lower-alpha', 'qti-labels-upper-alpha'] },
  { section: '1.2.9.2 Order Target Label Suffixes', anchor: 'h.mp0ujsdjkemk', element: 'qti-order-interaction',
    tokens: ['qti-labels-suffix-none', 'qti-labels-suffix-period', 'qti-labels-suffix-parenthesis'] },
  { section: '1.2.7.3 Vertical Text for Inline Choice', anchor: 'vertical-text-for-inline-choice', element: 'qti-inline-choice-interaction',
    tokens: ['qti-writing-orientation-vertical-rl'] },
  { section: '1.2.6.1 Hot Text Choices with No Input Controls', anchor: 'hot-text-choices-with-no-input-controls', element: 'qti-hottext-interaction',
    tokens: ['qti-input-control-hidden'] },
  { section: '1.2.6.3 Hot text with no visual indication of the unselected choices', anchor: 'hot-text-with-no-visual-indication-of-the-unselected-choices', element: 'qti-hottext-interaction',
    tokens: ['qti-unselected-hidden'] },
  { section: '1.2.10.3 Graphic Gap Match Hotspot Selections Theming', anchor: 'graphic-gap-match-hotspot-selections-theming', element: 'qti-graphic-gap-match-interaction',
    tokens: ['qti-selections-light', 'qti-selections-dark', 'qti-unselected-hidden'] },
];
for (const c of VOCAB_CONTEXTS) {
  for (const token of c.tokens) {
    const base = vocabulary.find((v) => v.token === token);
    if (!base) throw new Error(`VOCAB_CONTEXTS: ${token} is not in the vocabulary`);
    const id = `vocab:${token}[${c.element}]`;
    vocabulary.push({
      id,
      kind: base.kind,
      category: base.category,
      xsdPath: null,
      token,
      section: c.section,
      context: c.element,
      ...(base.doubt ? { doubt: base.doubt } : {}),
      specRef: `vocab§${c.section.split(' ')[0]}#${c.anchor}`,
      ...keep(id),
    });
  }
}

// ---- vocabulary that only the Implementation Guide names --------------------------------
// Data attributes and classes with a defined meaning in impl but not in vocab or the XSD (valid as
// free data-* attributes and classes). Kept by hand: impl has no machine-readable list.
const IMPL_VOCABULARY = [
  { token: 'data-reading-type', kind: 'vocabulary-attribute', category: 'catalog-toegankelijkheid',
    section: '5.2.7.6 Spoken Supplemental Content (on qti-card-entry: computer-read-aloud | screen-reader)', specRef: 'impl§5.2.7.6#spoken-supplemental-content' },
  { token: 'data-stimulus-idref', kind: 'vocabulary-attribute', category: 'stimulus',
    section: '3.7.7 Shared Stimulus (docking element in the item body; ADR 0015, 0040)', specRef: 'impl§3.7.7#shared-stimulus' },
  { token: 'qti-shared-stimulus', kind: 'vocabulary-class', category: 'stimulus',
    section: '3.7.7 Shared Stimulus (best practice class on the docking element; ADR 0015, 0040)', specRef: 'impl§3.7.7#shared-stimulus' },
].map((v) => {
  const id = `impl:${v.token}`;
  return { id, kind: v.kind, category: v.category, xsdPath: null, token: v.token, section: v.section, specRef: v.specRef, ...keep(id) };
});

// ---- output --------------------------------------------------------------------------------
const entries = [...rows, ...constraints, ...vocabulary, ...IMPL_VOCABULARY];
const count = (f) => entries.filter(f).length;
const byCategory = Object.fromEntries(
  CATEGORIES.map((c) => [
    c.id,
    {
      label: c.label,
      elements: count((e) => e.category === c.id && e.kind === 'element'),
      attributes: count((e) => e.category === c.id && e.kind === 'attribute'),
      constraints: count((e) => e.category === c.id && e.kind === 'constraint'),
      vocabulary: count((e) => e.category === c.id && e.kind.startsWith('vocabulary')),
    },
  ]),
);
const lockOf = (id) => {
  const rel = `xsd/${roots[id]}`;
  return { url: rootUrl(id), sha256: lock.files[rel]?.sha256 ?? null };
};

const header = {
  $comment:
    'Generated by spec/tools/generate-inventory.mjs from the official 1EdTech XSDs. Regenerate instead of editing generated fields; uiLocation, modelPath, tests, status, exception, design and note are hand-maintained and preserved by id; shared (ADR 0008) and anchorsWithoutRow are hand-maintained and preserved. specRef: "<doc>§<section>#<anchor>", doc ids resolve via specRefBase. Rows live in the per-category files listed under files.',
  generatedFrom: Object.fromEntries([ASI_ID, 'cp-3.0.1', 'md-3.0'].map((id) => [id, lockOf(id)])),
  specRefBase: Object.fromEntries(sources.docs.map((d) => [d.id, d.url])),
  categories: CATEGORIES,
  summary: {
    elements: count((e) => e.kind === 'element'),
    attributes: count((e) => e.kind === 'attribute'),
    constraints: count((e) => e.kind === 'constraint'),
    vocabulary: count((e) => e.kind.startsWith('vocabulary')),
    withoutSpecRef: count((e) => !e.specRef),
    byCategory,
  },
  files: CATEGORIES.map((c) => ({ category: c.id, file: `${c.id}.json`, rows: count((e) => e.category === c.id) })),
  contentSets: setList.map((s) => ({ id: s.id, size: s.members.length, members: s.members, usedBy: [...s.usedBy].map((u) => xsdPathOf(elements.get(u))).sort() })),
  ...(prevShared.length ? { shared: prevShared } : {}),
  ...(prevAnchorsWithoutRow.length ? { anchorsWithoutRow: prevAnchorsWithoutRow } : {}),
};

const outputs = new Map([['index.json', JSON.stringify(header, null, 2) + '\n']]);
for (const c of CATEGORIES) {
  const body = { category: c.id, label: c.label, entries: entries.filter((e) => e.category === c.id) };
  outputs.set(`${c.id}.json`, JSON.stringify(body, null, 2) + '\n');
}

const ids = new Set(entries.map((e) => e.id));
const dropped = [...prevById.keys()].filter((id) => !ids.has(id));
if (dropped.length) console.warn(`warning: ${dropped.length} rows no longer in the XSD (hand-maintained data dropped):\n  ${dropped.slice(0, 20).join('\n  ')}`);
if (process.argv.includes('--check')) {
  const stale = [...outputs].filter(([f, json]) => !existsSync(join(OUT_DIR, f)) || readFileSync(join(OUT_DIR, f), 'utf8') !== json).map(([f]) => f);
  if (stale.length) {
    console.error(`coverage files out of date (${stale.join(', ')}): run node spec/tools/generate-inventory.mjs`);
    process.exit(1);
  }
} else {
  mkdirSync(OUT_DIR, { recursive: true });
  for (const [f, json] of outputs) writeFileSync(join(OUT_DIR, f), json);
  if (existsSync(join(OUT_DIR, 'matrix.json'))) rmSync(join(OUT_DIR, 'matrix.json')); // legacy single file
}
console.log(JSON.stringify(header.summary, null, 2));
