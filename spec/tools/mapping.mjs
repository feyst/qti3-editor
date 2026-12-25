#!/usr/bin/env node
// The mapping QTI 2.1/2.2 -> QTI 3.0.1 as generated data (ADR 0063), in spec/mapping/qti2-to-qti3.json.
//
// Inputs: the 2.x inventories (inventory-qti2.mjs), the QTI 3.0.1 ASI schema (spec/xsd, read the same
// way) and the 3.0 coverage matrix (spec/coverage, for the spec references). Every 2.x element,
// every attribute, every parent/child pair that 3.0 does not allow, the resource types of the
// manifest and the metadata elements get a row with a class:
//
//   A  mechanical: the same thing under the naming rule (qti- prefix and kebab-case), no information
//      lost, nothing to report.
//   B  converted, with a rule the converter must apply (a changed default written explicitly, a
//      wrapper element, a value check, a renamed attribute) and an info note in the report.
//   C  not convertible (no 3.0 counterpart, a value 3.0 does not allow, a place 3.0 does not allow):
//      the report says so and the item is marked (ADR 0063 decision 2).
//
// Rows with `review: true` carry a judgement that the XSDs alone do not settle; the second reader
// (spec-analist) checks those against the specification text.
//
// Usage: node mapping.mjs

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readInventory } from './xsd-inventory.mjs';

const SPEC = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(readFileSync(join(SPEC, p), 'utf8'));
const sources = read('sources.json');
const NS3 = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const e3 = readInventory(
  join(SPEC, 'xsd'),
  sources.xsd.find((s) => s.id === 'asi-3.0.1').url,
  NS3,
);
const inv = { '2.1': read('mapping/qti2-inventory-2.1.json').elements, '2.2': read('mapping/qti2-inventory-2.2.json').elements };
const VERSIONS = ['2.1', '2.2'];

// ---- spec references of the 3.0 side, from the coverage matrix ---------------------------------
const refEl = new Map();
const refAt = new Map();
for (const f of readdirSync(join(SPEC, 'coverage'))) {
  if (!f.endsWith('.json') || f === 'index.json') continue;
  for (const e of read(`coverage/${f}`).entries ?? []) {
    if (e.schema !== 'asi-3.0.1') continue;
    if (e.kind === 'element') refEl.set(e.xsdPath.split('[')[0], e.specRef);
    else if (e.kind === 'attribute') refAt.set(`${e.element}/@${e.attribute}`, e.specRef);
  }
}

const kebab = (n) => n.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
const ACRONYMS = { durationGTE: 'qti-duration-gte', durationLT: 'qti-duration-lt' };

/** The 3.0 element for a 2.x element name, and the rule that found it. */
function elementTarget(n) {
  if (ACRONYMS[n] && e3[ACRONYMS[n]]) return { to: ACRONYMS[n], rule: 'kebab-acronym' };
  // An element of the 2.2 HTML5 vocabulary that 3.0 also has keeps its name: 2.2 qh5:label (the
  // form caption, imsqtiv2p2_html5_v1p0.xsd) is 3.0 label (BaseHTML5FlowDType), not qti-label. The
  // QTI label of an inline choice interaction (imsqti_v2p2.xsd, Label.Type) shares the local name;
  // the converter tells them apart by namespace (convert.ts).
  if (VERSIONS.some((v) => inv[v][n]?.ns?.includes('html5')) && e3[n]) return { to: n, rule: 'same-name' };
  const q = `qti-${kebab(n)}`;
  if (e3[q]) return { to: q, rule: 'prefix-kebab' };
  if (e3[n]) return { to: n, rule: 'same-name' };
  return null;
}

// Elements that exist in 2.x and have no 3.0 counterpart.
const NO_ELEMENT = {
  infoControl: {
    reason:
      'Information control (a 2.2 element taken from APIP): the 3.0 schema has no element for it. It offers the candidate extra information (a hint) when the candidate triggers it.',
    suggestion: 'Convert to <details><summary>title</summary>content</details> (3.0 info §5.42), which also hides the content until the candidate opens it, and report the replacement (ADR 0063, decision of the lead after the second reading).',
    replacement: { element: 'details', summary: 'title attribute' },
    review: false,
  },
};

// Attributes that are renamed beyond the naming rule (spelling or an error in the 2.x schema).
const ATTR_RENAME = {
  'positionObjectInteraction/centrePoint': { to: 'center-point', reason: 'the 2.1 schema spells it centrePoint; 2.2 and 3.0 centerPoint/center-point' },
  'matchTableEntry/targetType': { to: 'target-value', reason: 'the 2.1 schema names the attribute targetType, which is an error: the 2.1 specification and 2.2 call it targetValue' },
};
// Attributes of 2.1 that 2.2 and 3.0 removed.
const ATTR_REMOVED = {
  fixed: 'Removed after 2.1 (2.2 and 3.0 have no fixed on this element); it kept a choice in place while the others were shuffled.',
};

const rows = { elements: [], attributes: [], structure: [], resourceTypes: [], metadata: [], constructs: [] };
const id = (...p) => p.join(':');
const versionsOf = (has) => VERSIONS.filter((v) => has[v]);

// ---- elements ------------------------------------------------------------------------------------
const names2 = [...new Set(VERSIONS.flatMap((v) => Object.keys(inv[v])))].sort();
const targets = new Map();
for (const n of names2) {
  const versions = versionsOf(Object.fromEntries(VERSIONS.map((v) => [v, n in inv[v]])));
  const t = elementTarget(n);
  if (t) {
    targets.set(n, t.to);
    const inHtml5 = VERSIONS.some((v) => inv[v][n]?.ns?.includes('html5'));
    rows.elements.push({ id: id('el', n), versions, from: n, to: t.to, class: 'A', rule: t.rule, ...(inHtml5 ? { fromNamespace: 'qti-html5-2.2' } : {}), specRef: refEl.get(t.to) ?? null });
  } else {
    const no = NO_ELEMENT[n] ?? { reason: 'No 3.0 counterpart.', review: true };
    if (no.replacement)
      rows.elements.push({ id: id('el', n), versions, from: n, to: no.replacement.element, class: 'B', rule: 'replaced', reason: no.reason, suggestion: no.suggestion, message: 'import.element-replaced', specRef: refEl.get(no.replacement.element) ?? null });
    else rows.elements.push({ id: id('el', n), versions, from: n, to: null, class: 'C', rule: 'no-counterpart', message: 'import.element-not-converted', ...no });
  }
}

// ---- attributes ----------------------------------------------------------------------------------
const attrs3 = (t) => Object.fromEntries(e3[t].attributes.map((a) => [a.name, a]));
const baseOf = (a) => a?.type?.typeName ?? a?.type?.base ?? '';
const INT_TIGHT = new Set(['xs:int']);
for (const n of names2) {
  const t = targets.get(n);
  if (!t) continue;
  const a3 = attrs3(t);
  const seen = new Map(); // attribute -> row
  for (const v of VERSIONS) {
    for (const a of inv[v][n]?.attributes ?? []) {
      const key = `${n}/${a.name}`;
      if (seen.has(key)) {
        const prev = seen.get(key);
        prev.versions.push(v);
        // A default can differ per version: QTI 2.2 has default 1 for max-choices, 2.1 has 0.
        const b = prev.to ? a3[prev.to.attribute] : null;
        const d2 = a.default ?? null;
        const d3 = b?.default ?? null;
        if (b && d2 !== null && d3 !== null && d2 !== d3 && !/^aria-/.test(a.name)) {
          if (prev.writeDefault) prev.writeDefault.versions.push(v);
          else {
            prev.writeDefault = { when: 'absent', value: d2, versions: [v] };
            prev.class = prev.class === 'C' ? 'C' : 'B';
          }
        }
        continue;
      }
      const row = { id: id('at', n, `@${a.name}`), versions: [v], from: { element: n, attribute: a.name }, to: null, class: 'A', rule: null };
      seen.set(key, row);
      rows.attributes.push(row);
      const renamed = ATTR_RENAME[key];
      const removed = !renamed && !a3[kebab(a.name)] && !a3[a.name];
      if (removed) {
        // fixed (2.1) only did something on gapText, where shuffle can move a choice; on the other
        // elements it had no effect and is dropped without a report (second reading, ADR 0063).
        const silent = a.name === 'fixed' && n !== 'gapText';
        row.class = silent ? 'A' : 'C';
        row.rule = silent ? 'dropped-no-effect' : 'removed';
        if (!silent) row.message = 'import.attribute-not-converted';
        row.reason = silent ? 'The attribute has no effect on this element (shuffle exists only on associate, choice, gap match, inline choice, match and order interactions).' : (ATTR_REMOVED[a.name] ?? 'No 3.0 counterpart.');
        row.review = false;
        continue;
      }
      const to = renamed?.to ?? (a3[kebab(a.name)] ? kebab(a.name) : a.name);
      const b = a3[to];
      row.to = { element: t, attribute: to };
      row.rule = renamed ? 'renamed' : to === a.name ? 'same-name' : 'kebab';
      row.specRef = refAt.get(`${t}/@${to}`) ?? null;
      if (renamed) {
        row.class = 'B';
        row.reason = renamed.reason;
        row.review = true;
      }
      // Enumeration: values of 2.x that 3.0 does not know cannot be converted.
      if (a.type?.enum && b.type?.enum) {
        const gone = a.type.enum.filter((x) => !b.type.enum.includes(x));
        if (gone.length && a.name === 'role' && gone.every((g) => g === 'directory')) {
          // ARIA 1.2 removed role=directory; the lead decided to write list and report it.
          row.class = 'B';
          row.valueMap = { directory: 'list' };
          row.reason = 'role=directory is not in the 3.0 enumeration (it was removed in ARIA 1.2); it becomes list.';
        } else if (gone.length) {
          row.class = 'C';
          row.valuesNotConvertible = gone;
          row.message = 'import.value-not-converted';
          row.reason = `Value(s) ${gone.join(', ')} are not allowed in 3.0 (the enumeration is smaller).`;
          row.review = true;
        }
      }
      // Type: 3.0 is stricter where an xs:int became a non-negative integer, or an NCName an ID.
      const checks = [];
      if (INT_TIGHT.has(a.type?.base) && b.type?.base === 'xs:nonNegativeInteger') {
        checks.push('value must be 0 or more');
        row.valueRule = 'non-negative-integer';
      }
      if (a.type?.base === 'xs:NCName' && b.type?.base === 'xs:ID') {
        checks.push('value must be unique in the document');
        row.valueRule = 'unique-id';
      }
      if (a.type?.base === 'xs:double' && b.type?.typeName === 'NonNegativeDoubleDType') {
        checks.push('value must be 0 or more');
        row.valueRule = 'non-negative-number';
      }
      if (checks.length && row.valueRule === 'non-negative-number' && b.use === 'required') {
        // A required attribute (the slider bounds): a value 3.0 does not allow cannot be left out or
        // moved without changing the answers, so the interaction is not converted (QTI 2.2 already
        // had this rule; only a 2.1 item can have such a value).
        row.class = 'C';
        row.rule = 'value-not-valid';
        row.message = 'import.value-not-valid';
        row.reason = `QTI 3.0 and 2.2 only allow ${a.name} of 0 or more; a negative value (possible in 2.1) is not converted and the interaction is replaced by a marker.`;
        row.review = false;
      } else if (checks.length) {
        row.checks = checks;
        if (row.class === 'A') row.class = 'B';
        row.reason ??= `3.0 is stricter: ${checks.join('; ')}. A value that fails is not converted.`;
      }
      // Default: a default that changed changes the meaning of an absent attribute.
      const d2 = a.default ?? null;
      const d3 = b.default ?? null;
      if (d2 !== d3 && !/^aria-/.test(a.name)) {
        if (d2 !== null && d3 !== null) {
          row.class = row.class === 'C' ? 'C' : 'B';
          row.writeDefault = { when: 'absent', value: d2, versions: [v] };
          row.reason ??= `The default changed from ${d2} (2.x) to ${d3} (3.0): an absent attribute must be written out with ${d2}.`;
        } else if (d3 !== null) {
          row.defaultChange = { from: null, to: d3 };
          row.review = true;
          if (row.class === 'A') row.class = 'B';
          row.reason ??= `3.0 gives this attribute the default ${d3}; the 2.x schema has none. The 2.x specification text decides whether an absent attribute meant the same; if not it is written out.`;
        }
      }
    }
  }
}

// ---- attributes that 3.0 requires and 2.x does not ------------------------------------------------
rows.required = [];
for (const n of names2) {
  const t = targets.get(n);
  if (!t) continue;
  const have = new Set();
  for (const v of VERSIONS)
    for (const a of (inv[v][n]?.attributes ?? []).filter((x) => x.use === 'required')) have.add(ATTR_RENAME[`${n}/${a.name}`]?.to ?? (e3[t].attributes.some((x) => x.name === kebab(a.name)) ? kebab(a.name) : a.name));
  const seenReq = new Set();
  for (const variant of [e3[t], ...(e3[t].variants ?? [])]) {
    for (const a of variant.attributes) {
      if (a.use !== 'required' || have.has(a.name) || seenReq.has(a.name)) continue;
      seenReq.add(a.name);
      const optionalInOther = [e3[t], ...(e3[t].variants ?? [])].some((x) => x.attributes.some((y) => y.name === a.name && y.use !== 'required'));
      rows.required.push({
        id: id('rq', n, `@${a.name}`),
        versions: versionsOf(Object.fromEntries(VERSIONS.map((v) => [v, n in inv[v]]))),
        from: { element: n },
        to: { element: t, attribute: a.name },
        class: 'B',
        rule: 'required-in-3.0',
        ...(optionalInOther ? { requiredIn: variant.parents } : {}),
        reason: `QTI 3.0 requires ${a.name} on ${t}${optionalInOther ? ` in ${variant.parents.join(', ')}` : ''}; in QTI 2.x it is optional or absent. An item without it gets a value derived from the rest of the element, or is reported.`,
        review: true,
      });
    }
  }
}

// ---- structure: parent/child pairs that 3.0 does not allow --------------------------------------
const WRAPPERS = new Set(['qti-feedback-block', 'qti-modal-feedback', 'qti-rubric-block', 'qti-template-block', 'qti-test-feedback']);
const pairs = new Map();
for (const v of VERSIONS) {
  for (const [p, e] of Object.entries(inv[v])) {
    const tp = targets.get(p);
    if (!tp) continue;
    for (const c of e.children) {
      if (c.startsWith('any(')) continue;
      if (c.startsWith('{')) continue; // other namespaces: see constructs
      const key = `${p}>${c}`;
      if (pairs.has(key)) {
        pairs.get(key).versions.push(v);
        continue;
      }
      // The label of an inline choice interaction is the QTI label (see elementTarget).
      const tc = p === 'inlineChoiceInteraction' && c === 'label' ? 'qti-label' : targets.get(c);
      const row = { id: id('st', p, c), versions: [v], from: { parent: p, child: c }, to: tp && tc ? { parent: tp, child: tc } : null };
      pairs.set(key, row);
      if (!tc) {
        const rep = NO_ELEMENT[c]?.replacement;
        row.class = rep ? 'B' : 'C';
        row.rule = rep ? 'replaced-by-details' : 'child-has-no-counterpart';
        row.message = rep ? 'import.element-replaced' : 'import.element-not-converted';
        continue;
      }
      if (e3[tp].children.includes(tc)) continue; // allowed by name: nothing to report
      if (WRAPPERS.has(tp) && e3['qti-content-body'].children.includes(tc)) {
        row.class = 'B';
        row.rule = 'wrap-in-content-body';
        row.reason = `In 3.0 ${tp} holds its content in a qti-content-body.`;
      } else {
        row.class = 'C';
        row.message = 'import.child-not-allowed';
        row.rule = 'not-allowed';
        row.reason = `3.0 does not allow ${tc} inside ${tp}.`;
        row.review = true;
      }
    }
  }
}
for (const r of pairs.values()) if (r.class) rows.structure.push(r);
rows.structure.sort((a, b) => a.id.localeCompare(b.id));

// ---- resource types of the manifest (from the three content-packaging schemas) ----------------------
const typesIn = (file) => [...new Set([...readFileSync(file, 'utf8').matchAll(/imsqti_([a-z]+)_xmlv\dp\d/g)].map((m) => m[0]))].sort();
const cp = {
  '2.1': typesIn(join(SPEC, 'xsd-qti2', 'www.imsglobal.org/xsd/qti/qtiv2p1/qtiv2p1_imscpv1p2_v1p0.xsd')),
  '2.2': typesIn(join(SPEC, 'xsd-qti2', 'www.imsglobal.org/xsd/qti/qtiv2p2/qtiv2p2_imscpv1p2_v1p0.xsd')),
  '3.0': typesIn(join(SPEC, 'xsd', 'purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqtiv3p0p1_imscpv1p2_v1p0.xsd')),
};
for (const v of VERSIONS) {
  for (const t of cp[v]) {
    const to = t.replace(/xmlv\dp\d/, 'xmlv3p0');
    const ok = cp['3.0'].includes(to);
    if (t.includes('usagedata')) {
      // The 3.0 CP schema lists qtiusagedata/xml (the implementation guide text says imsqti_usagedata_xmlv3p0 but the XSD binds).
      rows.resourceTypes.push({ id: id('rt', v, t), versions: [v], from: t, to: 'qtiusagedata/xml', class: 'B', rule: 'usagedata', reason: 'The file itself moves to the 3.0 usage data namespace (http://www.imsglobal.org/xsd/imsqti_usagedata_v3p0).' });
      continue;
    }
    rows.resourceTypes.push({ id: id('rt', v, t), versions: [v], from: t, to: ok ? to : null, class: ok ? 'A' : 'C', rule: ok ? 'version-suffix' : 'no-counterpart', ...(ok ? {} : { reason: 'The 3.0 content-packaging schema has no resource type for this.' }) });
  }
}

// ---- metadata (qtiMetadata) ----------------------------------------------------------------------
const md3 = Object.keys(JSON.parse(readFileSync(join(SPEC, 'coverage', 'packaging-metadata.json'), 'utf8')).entries.filter((e) => e.schema === 'md-3.0' && e.kind === 'element').reduce((o, e) => ({ ...o, [e.xsdPath.replace(/^qtim:/, '')]: 1 }), {}));
for (const v of VERSIONS) {
  const m = read(`mapping/qti2-metadata-inventory-${v}.json`).elements;
  for (const n of Object.keys(m)) {
    const ok = md3.includes(n);
    rows.metadata.push({ id: id('md', v, n), versions: [v], from: n, to: ok ? n : null, class: ok ? 'A' : 'C', rule: ok ? 'same-name-new-namespace' : 'no-counterpart' });
  }
}

// ---- constructs: namespaces, schema locations, templates ----------------------------------------------
rows.constructs.push(
  { id: 'ns:asi', versions: ['2.1'], from: 'http://www.imsglobal.org/xsd/imsqti_v2p1', to: NS3, class: 'A', rule: 'namespace', note: 'Item, test, section and stimulus root and every QTI and (X)HTML element of the content.' },
  { id: 'ns:asi', versions: ['2.2'], from: 'http://www.imsglobal.org/xsd/imsqti_v2p2', to: NS3, class: 'A', rule: 'namespace' },
  { id: 'ns:html5', versions: ['2.2'], from: 'http://www.imsglobal.org/xsd/imsqtiv2p2_html5_v1p0', to: NS3, class: 'A', rule: 'namespace', note: 'The HTML5 elements of 2.2 (article, aside, audio, ruby, section, video, ...) are plain elements of the ASI namespace in 3.0.' },
  { id: 'ns:mathml2', versions: ['2.1', '2.2'], from: 'http://www.w3.org/1998/Math/MathML', to: 'http://www.w3.org/1998/Math/MathML', class: 'B', rule: 'schema-version', reason: '2.x validates MathML 2, 3.0 validates MathML 3 under the same namespace; content that is valid MathML 2 but not MathML 3 is reported.', review: true },
  { id: 'ns:mathml3', versions: ['2.2'], from: 'http://www.w3.org/2010/Math/MathML', to: 'http://www.w3.org/1998/Math/MathML', class: 'A', rule: 'namespace', note: 'The 2.2 schema reaches MathML 3 under a 2010 namespace; 3.0 uses the W3C namespace.' },
  { id: 'ns:ssml', versions: ['2.2'], from: 'http://www.w3.org/2010/10/synthesis', to: 'http://www.w3.org/2001/10/synthesis', class: 'A', rule: 'namespace', review: true, note: 'The two namespaces are the ones in the two schemas; the element names of SSML 1.1 are the same.' },
  { id: 'ns:xinclude', versions: ['2.1', '2.2'], from: 'http://www.w3.org/2001/XInclude', to: 'http://www.w3.org/2001/XInclude', class: 'A', rule: 'same' },
  { id: 'ns:cp', versions: ['2.1', '2.2'], from: 'http://www.imsglobal.org/xsd/imscp_v1p1', to: 'http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1', class: 'A', rule: 'namespace', note: 'The manifest namespace of the QTI 3.0 content-packaging profile.' },
  { id: 'ns:metadata', versions: ['2.1'], from: 'http://www.imsglobal.org/xsd/imsqti_metadata_v2p1', to: 'http://www.imsglobal.org/xsd/imsqti_metadata_v3p0', class: 'A', rule: 'namespace' },
  { id: 'ns:metadata', versions: ['2.2'], from: 'http://www.imsglobal.org/xsd/imsqti_metadata_v2p2', to: 'http://www.imsglobal.org/xsd/imsqti_metadata_v3p0', class: 'A', rule: 'namespace' },
  { id: 'ns:apip', versions: ['2.1', '2.2'], from: 'http://www.imsglobal.org/xsd/apip/apipv1p0/imsapip_qtiv1p0', to: null, class: 'B', rule: 'apip-to-catalog', message: 'import.apip-converted', review: false, reason: 'APIP accessibility elements in a 2.x item or stimulus: converted to 3.0 catalogs (qti-catalog-info), emphasis classes and companion materials (spec/docs/migr.html, the 1EdTech APIP to QTI 3 migration guide); what has no place in 3.0 is reported per part (import.apip-dropped). The guide is informative (migr§1.1.7): advice, not a norm.' },
  { id: 'schema-location', versions: ['2.1', '2.2'], from: 'xsi:schemaLocation of 2.x', to: 'the ASI 3.0.1 schemaLocation', class: 'A', rule: 'rewrite' },
  { id: 'rp-template-uri', versions: ['2.1', '2.2'], from: 'http://www.imsglobal.org/question/qti_v2p1/rptemplates/<name> and qti_v2p2', to: 'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/<name>', class: 'A', rule: 'uri', note: 'All six standard templates (info§4.6.1, §2.5.1: match_correct, map_response, map_response_point and the Common Cartridge ones CC2_match, CC2_match_basic, CC2_map_response); the target is the .xml URL. A name outside these six is reported, not changed.', review: false },
  { id: 'rp-template-score-type', versions: ['2.1', '2.2'], from: 'outcomeDeclaration SCORE with baseType integer and a standard response processing template', to: 'the same declaration with baseType float', class: 'B', rule: 'score-float', note: 'The 3.0 standard templates set SCORE as a float (info§2.2.2.3, spec/rptemplates); an integer SCORE would reject the value and stay 0.', review: true },
  { id: 'picture-object', versions: ['2.1', '2.2'], from: 'object of an image type as the picture of a graphic interaction, a position object stage or a gapImg', to: 'img (data as src, the fallback text as alt)', class: 'B', rule: 'object-to-img', message: 'import.picture-object', specRef: 'info§5.68.5', note: 'QTI 3.0.1 deprecates object there (info§5.68.5, §5.60.7, §5.61.4, §5.128.3, §5.108.3, §5.107.4, §5.56.10, impl§3.2). An object of another type or with elements as fallback stays an object and is reported; an empty fallback gives alt="" and a warning. An object elsewhere is not changed.', review: false },
  { id: 'xml-lang', versions: ['2.1', '2.2'], from: 'xml:lang', to: 'xml:lang', class: 'A', rule: 'same' },
);

// ---- match tables (ADR 0065 decision 4) -------------------------------------------------------------
// The 3.0 schema only allows base-type names as target-value of a match table, so a 2.x matchTable is
// written as an interpolation table (same result) when it has a defaultValue; without one it is class C.
for (const r of [...rows.elements, ...rows.attributes]) {
  const names = [r.from?.element ?? r.from].flat();
  if (!names.some((n) => n === 'matchTable' || n === 'matchTableEntry')) continue;
  r.class = 'B';
  r.rule = 'match-to-interpolation';
  r.reason =
    'Without defaultValue an unmatched source must give NULL, which an interpolation table cannot express as a target: class C, not converted, the item is marked (ADR 0065).';
  r.specRef = 'info§5.78';
  r.message = 'import.match-table-converted';
  r.review = false;
  if (typeof r.to === 'string') r.to = r.from === 'matchTable' ? 'qti-interpolation-table' : 'qti-interpolation-table-entry';
  else if (r.to) r.to = { ...r.to, element: r.to.element.replace('match', 'interpolation') };
}

// ---- second reading (spec-analist, 2026-12-25) ------------------------------------------------------
// The judgements of rows with review:true, checked against the specification text and the schemas.
// A row named here gets review:false and the judgement appended to its reason (or note).
// A purpose of its own for a rubric block is an extension value in 3.0 (info§5.120).
for (const r of rows.attributes) {
  if (r.id !== 'at:rubricBlock:@use') continue;
  r.class = 'B';
  r.rule = 'use-extension';
  r.reason = 'instructions, scoring and navigation stay (also in another case); any other value is written as ext: followed by it.';
}

const SPEC_READING = {
  'at:choiceInteraction:@orientation':
    'Second reading: the 2.2 schema already has default vertical (imsqti_v2p2.xsd orientation.ChoiceInteraction.Attr), as 3.0 (info§5.30.4); 2.1 has no default in schema or text (info 2.1 choiceInteraction: [0..1], no default). orientation is only a rendering hint and deprecated in 3.0, so an absent attribute stays absent.',
  'at:itemSessionControl:@allowComment':
    'Second reading: 2.2 already has default false (imsqti_v2p2.xsd allowComment.ItemSessionControl.Attr), as 3.0 (info§7.19.5); 2.1 gives none in schema or text. An absent attribute stays absent and reads as false.',
  'at:itemSessionControl:@validateResponses':
    'Second reading: 2.2 already has default false (imsqti_v2p2.xsd validateResponses.ItemSessionControl.Attr), as 3.0 (info§7.19.7); 2.1 gives none in schema or text. An absent attribute stays absent and reads as false.',
  'at:mapEntry:@caseSensitive':
    'Second reading: 2.2 already has default false (imsqti_v2p2.xsd caseSensitive.MapEntry.Attr), as 3.0 (info§7.21.3 "The default value is false"). In 2.1 the text makes it required ([1]) while the 2.1 schema makes it optional; a 2.1 entry without it is read as false and reported (warning).',
  'at:outcomeDeclaration:@normalMinimum':
    'Second reading: no default in 2.1 or 2.2 (schema and 2.1 text: [0..1], none); 3.0 default 0.0 (info§4.5.8), which "has no effect on responseProcessing", only on a normalised score. An absent attribute stays absent.',
  'at:positionObjectInteraction:@centrePoint':
    'Second reading: the 2.1 schema spells centrePoint (imsqti_v2p1.xsd centrePoint.PositionObjectInteraction.Attr), the 2.2 schema centerPoint, 3.0 center-point (info§5.107.1).',
  'ns:mathml2':
    'Second reading: 2.1 and 2.2 import mathml2.xsd under http://www.w3.org/1998/Math/MathML; 3.0 imports mathml3.xsd under the same namespace (imsqti_asiv3p0p1_v1p0.xsd). The 2.2 MathML 3 namespace http://www.w3.org/2010/Math/MathML is the row ns:mathml3.',
  'ns:ssml':
    'Second reading: 2.2 imports ssmlv1p1-core.xsd under http://www.w3.org/2010/10/synthesis, 3.0 the same core under http://www.w3.org/2001/10/synthesis, the namespace of W3C SSML 1.1; only the namespace changes.',
  'rp-template-score-type':
    'Second reading: "SCORE MUST be a float" (info§2.2.2.3, again in info§4.5). The rule converts only with a standard template, where the template sets a float; with rules of its own the integer operators on SCORE could change, so there it is reported, not converted.',
  'rq:rubricBlock:@use':
    'Second reading: use is required on RubricBlockDType (a qti-rubric-block of an item, which 3.0 allows only directly in the item body; nested it is reported), values instructions, scoring, navigation; optional on TestRubricBlockDType (section, test part). How a value is derived is not in the specification: it is a rule of the converter.',
};
const STRUCTURE_READING = (r) =>
  r.to.parent === 'qti-stimulus-body'
    ? 'Second reading: checked against the 3.0 schema (no type of the parent allows the child). The Information Model allows interactions in a stimulus body, the schema does not (ADR 0015, open question 16).'
    : 'Second reading: checked against the 3.0 schema (no type of the parent allows the child; for blockquote also with libxml2).';
for (const list of Object.values(rows))
  for (const r of list) {
    const reading = SPEC_READING[r.id] ?? (r.id.startsWith('st:') && r.rule === 'not-allowed' && r.review ? STRUCTURE_READING(r) : undefined);
    // 2.2 has the 3.0 default itself for these: "no default" is only true for 2.1.
    if (SPEC_READING[r.id]?.startsWith('Second reading: 2.2 already has') || r.id === 'at:choiceInteraction:@orientation')
      r.reason = r.reason?.replace('the 2.x schema has none', 'the 2.1 schema has none (2.2 has the same default)');
    if (!reading || !r.review) continue;
    r.reason = r.reason ? `${r.reason} ${reading}` : reading;
    r.review = false;
  }

// ---- unique ids and the hand-kept fields ----------------------------------------------------------
// status, tests and note are kept by hand; they survive a new generation per id (as in
// spec/tools/generate-inventory.mjs). A new row starts as status "open".
const outFile = join(SPEC, 'mapping', 'qti2-to-qti3.json');
const previous = new Map();
if (existsSync(outFile)) {
  const old = JSON.parse(readFileSync(outFile, 'utf8'));
  for (const list of Object.values(old)) if (Array.isArray(list)) for (const r of list) previous.set(r.id, r);
}
for (const list of Object.values(rows)) {
  const seenIds = new Map();
  for (const r of list) {
    if (seenIds.has(r.id)) {
      const first = seenIds.get(r.id);
      if (!first.id.includes('@v')) first.id = `${first.id}@v${first.versions.join('+')}`;
      r.id = `${r.id}@v${r.versions.join('+')}`;
    }
    seenIds.set(r.id, r);
  }
  for (const r of list) {
    const p = previous.get(r.id);
    r.status = p?.status ?? 'open';
    r.tests = p?.tests ?? [];
    if (p?.note !== undefined) r.note = p.note;
  }
}

// ---- write -----------------------------------------------------------------------------------------
const count = (list) => list.reduce((o, r) => ({ ...o, [r.class]: (o[r.class] ?? 0) + 1 }), {});
const out = {
  $comment:
    'Generated by spec/tools/mapping.mjs from spec/mapping/qti2-*inventory-*.json and the QTI 3.0.1 schema. Regenerate instead of editing, except the hand-kept fields status (getest, niet-omzetbaar, open), tests (file::Describe > title) and note, which survive a regeneration per id; judgements the schemas do not settle carry review:true. Classes: A mechanical, B converted with a rule, C not convertible (see the header of mapping.mjs and ADR 0063).',
  versions: VERSIONS,
  summary: Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, { total: v.length, ...count(v), review: v.filter((r) => r.review).length }])),
  ...rows,
};
writeFileSync(join(SPEC, 'mapping', 'qti2-to-qti3.json'), JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify(out.summary, null, 1));
