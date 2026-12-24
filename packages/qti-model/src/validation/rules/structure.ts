import { COMPLEX_TYPES, ELEMENTS } from '../../generated/schema';
import { XINCLUDE_NAMESPACE } from '../../namespaces';
import { findIncludes, resolveIncludes } from '../../xinclude';
import { typeChain } from '../../schema-info';
import type { XmlElement, XmlNode } from '../../xml/nodes';
import type { Problem, ValidateOptions } from '../types';
import { attr, isQ, kids, qDescendants, textOf } from '../context';
import { validate } from '../engine';
import { ALL_QTI_DOCS, CONTENT_DOCS, defineRule } from './define';
import { parseXsBoolean } from '../../model';

// ---- EXT-01 ------------------------------------------------------------------------------------

const elementTypes = ELEMENTS as Readonly<Record<string, { types: readonly string[] } | undefined>>;

interface AttrSet {
  readonly names: ReadonlySet<string>;
  readonly any: boolean;
}
const attrSetCache = new Map<string, AttrSet>();

function declaredAttributes(elementName: string): AttrSet {
  const hit = attrSetCache.get(elementName);
  if (hit) return hit;
  const names = new Set<string>();
  let any = false;
  for (const typeName of elementTypes[elementName]?.types ?? []) {
    for (const t of typeChain(typeName)) {
      for (const a of Object.keys(t.attributes)) names.add(a);
      if (COMPLEX_TYPES[typeName]?.anyAttribute || t.anyAttribute) any = true;
    }
  }
  const set = { names, any };
  attrSetCache.set(elementName, set);
  return set;
}

const XML_NAME = /^[\p{L}_:][\p{L}\p{N}_:.\-·]*$/u;

export const EXT_01 = defineRule({
  id: 'EXT-01',
  scopes: ALL_QTI_DOCS,
  messages: ['not-data-attribute', 'invalid-data-attribute'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el)) continue;
      const set = declaredAttributes(el.name);
      if (!set.any) continue;
      for (const [name, value] of Object.entries(el.attributes)) {
        if (value === undefined || name.includes(':') || set.names.has(name)) continue;
        if (!name.startsWith('data-')) {
          report(el, 'not-data-attribute', { attribute: name }, { attribute: name });
        } else if (!/^data-[^A-Z]+$/.test(name) || !XML_NAME.test(name)) {
          report(el, 'invalid-data-attribute', { attribute: name }, { attribute: name });
        }
      }
    }
  },
});

// ---- NEST-01, SCOPE-01, RUBRIC-01 ---------------------------------------------------------------

const isInteractionName = (el: XmlElement): boolean => isQ(el) && el.name.endsWith('-interaction');

export const NEST_01 = defineRule({
  id: 'NEST-01',
  scopes: CONTENT_DOCS,
  messages: ['nested'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isInteractionName(el)) continue;
      const outer = ctx.ancestors(el).find(isInteractionName);
      if (outer) report(el, 'nested', { interaction: el.name, outer: outer.name });
    }
  },
});

export const SCOPE_01 = defineRule({
  id: 'SCOPE-01',
  scopes: CONTENT_DOCS,
  messages: ['gap-outside-gap-match', 'hottext-outside-hottext', 'hottext-in-hottext'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (isQ(el, 'qti-gap') && !ctx.closest(el, 'qti-gap-match-interaction')) {
        report(el, 'gap-outside-gap-match');
      }
      if (isQ(el, 'qti-hottext')) {
        if (!ctx.closest(el, 'qti-hottext-interaction')) report(el, 'hottext-outside-hottext');
        if (ctx.closest(el, 'qti-hottext')) report(el, 'hottext-in-hottext');
      }
    }
  },
});

export const RUBRIC_01 = defineRule({
  id: 'RUBRIC-01',
  scopes: CONTENT_DOCS,
  messages: ['nested'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (isQ(el, 'qti-rubric-block') && ctx.closest(el, 'qti-rubric-block')) report(el, 'nested');
    }
  },
});

// ---- ARIA-01, ARIA-02, LABEL-01, LANG-01 ---------------------------------------------------------

export const ARIA_01 = defineRule({
  id: 'ARIA-01',
  scopes: CONTENT_DOCS,
  messages: ['role-on-source'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (isQ(el, 'source') && attr(el, 'role') !== undefined) {
        report(el, 'role-on-source', {}, { attribute: 'role' });
      }
    }
  },
});

export const ARIA_02 = defineRule({
  id: 'ARIA-02',
  scopes: CONTENT_DOCS,
  messages: ['role-on-h1'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      const role = attr(el, 'role');
      if (
        isQ(el, 'h1') &&
        role !== undefined &&
        !['heading', 'tab', 'presentation'].includes(role)
      ) {
        report(el, 'role-on-h1', { role }, { attribute: 'role' });
      }
    }
  },
});

export const LABEL_01 = defineRule({
  id: 'LABEL-01',
  scopes: ['item'],
  messages: ['missing-tool-name', 'missing-tool-version'],
  check(ctx, report) {
    // Only @label inside the item body counts (not on the item itself, a digital material or a
    // printed variable: those have their own definitions without a tool-name requirement).
    const labelled = ctx.elements.some(
      (el) =>
        attr(el, 'label') !== undefined &&
        !isQ(el, 'qti-printed-variable') &&
        // track: label is the visible caption-track name (impl §3.7.9.3, ADR 0024).
        el.name !== 'track' &&
        ctx.ancestors(el).some((a) => isQ(a, 'qti-item-body')),
    );
    if (!labelled) return;
    for (const a of ['tool-name', 'tool-version'] as const) {
      if (attr(ctx.root, a) === undefined) {
        report(
          ctx.root,
          a === 'tool-name' ? 'missing-tool-name' : 'missing-tool-version',
          {},
          { attribute: a },
        );
      }
    }
  },
});

export const LANG_01 = defineRule({
  id: 'LANG-01',
  scopes: ALL_QTI_DOCS,
  messages: ['conflict'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      const lang = attr(el, 'lang');
      const xmlLang = attr(el, 'xml:lang');
      if (
        lang !== undefined &&
        xmlLang !== undefined &&
        lang.toLowerCase() !== xmlLang.toLowerCase()
      ) {
        report(el, 'conflict', { lang, xmlLang }, { attribute: 'lang' });
      }
    }
  },
});

// ---- SSML-01 ------------------------------------------------------------------------------------

const RATE_WORDS = ['x-slow', 'slow', 'medium', 'fast', 'x-fast', 'default'];
const STRENGTH = ['medium', 'none', 'strong', 'weak', 'x-strong', 'x-weak'];
const INTERPRET_AS = ['cardinal', 'characters', 'date', 'ordinal', 'telephone', 'time'];

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Checks a parsed `data-ssml` value against the data-ssml JSON schema; returns the problems. */
export function ssmlProblems(
  value: unknown,
): Array<{ variant: string; params: Record<string, string> }> {
  const out: Array<{ variant: string; params: Record<string, string> }> = [];
  if (!isPlainObject(value)) return [{ variant: 'not-object', params: {} }];
  const models: Record<
    string,
    { fields: Record<string, (v: unknown) => boolean>; required: string[] }
  > = {
    break: {
      fields: {
        strength: (v) => typeof v === 'string' && STRENGTH.includes(v),
        time: (v) => typeof v === 'string',
      },
      required: [],
    },
    phoneme: {
      fields: {
        ph: (v) => typeof v === 'string',
        alphabet: (v) => v === 'ipa' || v === 'x-sampa',
        type: (v) => v === 'default' || v === 'ruby',
      },
      required: ['ph'],
    },
    prosody: {
      fields: {
        // A rate word or a (non-negative percentage) string; the schema accepts any string.
        rate: (v) => typeof v === 'string' && (RATE_WORDS.includes(v) || v.length > 0),
      },
      required: [],
    },
    'say-as': {
      fields: { 'interpret-as': (v) => typeof v === 'string' && INTERPRET_AS.includes(v) },
      required: ['interpret-as'],
    },
    sub: { fields: { alias: (v) => typeof v === 'string' }, required: ['alias'] },
  };
  for (const [key, v] of Object.entries(value)) {
    const model = models[key];
    if (!model) {
      out.push({ variant: 'unknown-key', params: { key } });
      continue;
    }
    if (!isPlainObject(v)) {
      out.push({ variant: 'not-object-member', params: { key } });
      continue;
    }
    for (const [field, fv] of Object.entries(v)) {
      const ok = model.fields[field];
      if (!ok) out.push({ variant: 'unknown-field', params: { key, field } });
      else if (!ok(fv)) out.push({ variant: 'bad-field-value', params: { key, field } });
    }
    for (const req of model.required) {
      if (!(req in v)) out.push({ variant: 'missing-field', params: { key, field: req } });
    }
  }
  return out;
}

export const SSML_01 = defineRule({
  id: 'SSML-01',
  scopes: CONTENT_DOCS,
  messages: [
    'not-json',
    'not-object',
    'not-object-member',
    'unknown-key',
    'unknown-field',
    'bad-field-value',
    'missing-field',
  ],
  check(ctx, report) {
    for (const el of ctx.elements) {
      const raw = attr(el, 'data-ssml');
      if (raw === undefined) continue;
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        report(el, 'not-json', {}, { attribute: 'data-ssml' });
        continue;
      }
      for (const p of ssmlProblems(parsed))
        report(el, p.variant, p.params, { attribute: 'data-ssml' });
    }
  },
});

// ---- IDREF-01, CAT-01, CAT-02 --------------------------------------------------------------------

// `data-catalog-idref` is CAT-01's: one cause, one report (a reference to a missing catalog).
const IDREF_ATTRS = ['aria-activedescendant', 'aria-errormessage', 'aria-details'];
const IDREFS_ATTRS = [
  'aria-describedby',
  'aria-labelledby',
  'aria-controls',
  'aria-owns',
  'aria-flowto',
];

export const IDREF_01 = defineRule({
  id: 'IDREF-01',
  scopes: ['item', 'stimulus', 'test', 'section'],
  messages: ['dangling', 'duplicate-id'],
  check(ctx, report) {
    const ids = new Map<string, XmlElement>();
    const addId = (value: string, el: XmlElement, attribute: string): void => {
      if (ids.has(value)) report(el, 'duplicate-id', { id: value }, { attribute });
      else ids.set(value, el);
    };
    for (const el of ctx.elements) {
      const id = attr(el, 'id');
      // The module id of a PCI interaction module is an xs:NCName, not an xs:ID.
      if (id !== undefined && isQ(el) && el.name !== 'qti-interaction-module') addId(id, el, 'id');
    }
    for (const d of ctx.variables.ofKind('response')) {
      if (d.identifier !== '') addId(d.identifier, d.el, 'identifier');
    }
    const check = (el: XmlElement, name: string, tokens: string[]): void => {
      for (const t of tokens)
        if (!ids.has(t)) report(el, 'dangling', { attribute: name, id: t }, { attribute: name });
    };
    for (const el of ctx.elements) {
      if (!isQ(el)) continue;
      for (const a of IDREF_ATTRS) {
        const v = attr(el, a);
        if (v !== undefined) check(el, a, [v.trim()]);
      }
      for (const a of IDREFS_ATTRS) {
        const v = attr(el, a);
        if (v !== undefined) check(el, a, v.split(/\s+/).filter(Boolean));
      }
      const idrefs: Array<[string, string]> = [];
      if (el.name === 'qti-text-entry-interaction') {
        idrefs.push(
          ['response-identifier', 'response-identifier'],
          ['string-identifier', 'string-identifier'],
        );
      }
      if (el.name === 'qti-outcome-declaration')
        idrefs.push(['variable-identifier-ref', 'variable-identifier-ref']);
      for (const [a] of idrefs) {
        const v = attr(el, a);
        if (v !== undefined) check(el, a, [v.trim()]);
      }
    }
  },
});

export const CAT_01 = defineRule({
  id: 'CAT-01',
  scopes: ['item', 'stimulus'],
  messages: ['no-catalog'],
  check(ctx, report) {
    const catalogs = new Set(
      qDescendants(ctx.root, 'qti-catalog')
        .map((c) => attr(c, 'id'))
        .filter((v): v is string => v !== undefined),
    );
    for (const el of ctx.elements) {
      const ref = attr(el, 'data-catalog-idref');
      if (ref !== undefined && !catalogs.has(ref.trim())) {
        report(el, 'no-catalog', { id: ref }, { attribute: 'data-catalog-idref' });
      }
    }
  },
});

export const CAT_02 = defineRule({
  id: 'CAT-02',
  scopes: ['item', 'stimulus'],
  messages: ['duplicate-support', 'multiple-defaults'],
  check(ctx, report) {
    for (const catalog of qDescendants(ctx.root, 'qti-catalog')) {
      const seen = new Set<string>();
      for (const card of kids(catalog, 'qti-card')) {
        const support = attr(card, 'support');
        if (support !== undefined) {
          if (seen.has(support))
            report(card, 'duplicate-support', { support }, { attribute: 'support' });
          seen.add(support);
        }
        const defaults = kids(card, 'qti-card-entry').filter(
          (e) => parseXsBoolean(attr(e, 'default')) === true,
        );
        defaults.slice(1).forEach((e) => {
          report(e, 'multiple-defaults', {}, { attribute: 'default' });
        });
      }
    }
  },
});

// ---- TTS-01 -------------------------------------------------------------------------------------

const TTS_READERS: Readonly<Record<string, readonly string[]>> = {
  all: ['computer-read-aloud', 'screen-reader'],
  'computer-read-aloud': ['computer-read-aloud'],
  'screen-reader': ['screen-reader'],
};

/**
 * TTS-01 (info§5.20.9, info§8.34, ADR 0048): suppression is inherited. An element contradicts its
 * ancestors when its value does not cover every reader that an ancestor already suppresses.
 * Suppressing more (`all` under one reader) is a refinement, not a contradiction.
 */
export const TTS_01 = defineRule({
  id: 'TTS-01',
  scopes: ['item', 'stimulus'],
  messages: ['conflict'],
  check(ctx, report) {
    const walk = (el: XmlElement, above: ReadonlySet<string>): void => {
      const v = attr(el, 'data-qti-suppress-tts');
      const readers = v === undefined ? undefined : TTS_READERS[v.trim()];
      let next = above;
      if (readers) {
        if (above.size > 0 && ![...above].every((r) => readers.includes(r))) {
          report(
            el,
            'conflict',
            {
              value: v?.trim() ?? '',
              'ancestor-value': above.size > 1 ? 'all' : ([...above][0] ?? ''),
            },
            { attribute: 'data-qti-suppress-tts' },
          );
        }
        next = new Set([...above, ...readers]);
      }
      for (const c of el.children) if (c.kind === 'element') walk(c, next);
    };
    walk(ctx.root, new Set());
  },
});

/** A card or entry has content: a non-empty qti-file-href, or a qti-html-content with an element or text. */
function hasCardContent(el: XmlElement): boolean {
  return el.children.some(
    (c) =>
      c.kind === 'element' &&
      ((isQ(c, 'qti-file-href') && textOf(c).trim() !== '') ||
        (isQ(c, 'qti-html-content') &&
          c.children.some(
            (x) => x.kind === 'element' || (x.kind === 'text' && x.value.trim() !== ''),
          ))),
  );
}

export const CAT_04 = defineRule({
  id: 'CAT-04',
  scopes: ['item', 'stimulus'],
  messages: ['empty-card', 'empty-entry'],
  check(ctx, report) {
    for (const catalog of qDescendants(ctx.root, 'qti-catalog')) {
      for (const card of kids(catalog, 'qti-card')) {
        const params = {
          'catalog-id': attr(catalog, 'id') ?? '',
          support: attr(card, 'support') ?? '',
        };
        const entries = kids(card, 'qti-card-entry');
        if (entries.length === 0 && !hasCardContent(card)) report(card, 'empty-card', params);
        for (const entry of entries) {
          if (hasCardContent(entry)) continue;
          const lang = attr(entry, 'xml:lang');
          report(
            entry,
            'empty-entry',
            lang === undefined ? params : { ...params, 'xml:lang': lang },
          );
        }
      }
    }
  },
});

// ---- ALT-01 -------------------------------------------------------------------------------------

/** Marker the editor writes on an image that still needs a description (ADR 0013, 0019). */
export const NEEDS_DESCRIPTION_ATTRIBUTE = 'data-qte-needs-description';

export const ALT_01 = defineRule({
  id: 'ALT-01',
  scopes: CONTENT_DOCS,
  messages: ['needs-description'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (isQ(el, 'img') && attr(el, NEEDS_DESCRIPTION_ATTRIBUTE) === 'true') {
        report(el, 'needs-description', {}, { attribute: NEEDS_DESCRIPTION_ATTRIBUTE });
      }
    }
  },
});

// ---- INC-01 ------------------------------------------------------------------------------------

/**
 * INC-01 (info§2.12#Main2p12): "the xpointer mechanism defined by the XInclude specification MUST
 * NOT be used. Also, all included fragments must be treated as parsed xml." The XInclude XSD
 * allows `xpointer` and `parse="text"`; the include is kept as read (ADR 0013). Same two cases
 * as `resolveIncludes` (xinclude.ts), which refuses to follow them.
 */
export const INC_01 = defineRule({
  id: 'INC-01',
  scopes: ALL_QTI_DOCS,
  messages: ['xpointer', 'parse-text'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (el.ns !== XINCLUDE_NAMESPACE || el.name !== 'include') continue;
      const href = el.attributes['href'] ?? '';
      if (el.attributes['xpointer'] !== undefined)
        report(el, 'xpointer', { href }, { attribute: 'xpointer' });
      if (el.attributes['parse'] === 'text')
        report(el, 'parse-text', { href }, { attribute: 'parse' });
    }
  },
});

// ---- INC-02 -----------------------------------------------------------------------------------

/** `root` with the include `target` replaced by `nodes` (copies the elements on the way down). */
function replaceInclude(root: XmlElement, target: XmlElement, nodes: XmlNode[]): XmlElement {
  const walk = (el: XmlElement): XmlElement => {
    let changed = false;
    const children: XmlNode[] = [];
    for (const c of el.children) {
      if (c === target) {
        children.push(...nodes);
        changed = true;
      } else if (c.kind === 'element') {
        const next = walk(c);
        if (next !== c) changed = true;
        children.push(next);
      } else children.push(c);
    }
    return changed ? { ...el, children } : el;
  };
  return walk(root);
}

/** The identity of a problem, to tell what a fragment adds. */
const problemKey = (p: Problem): string =>
  `${p.ruleId}|${p.messageKey}|${p.elementIdentifier ?? ''}|${JSON.stringify(p.params)}`;

/**
 * INC-02 (info§2.12): 'the content of the fragment must satisfy the requirements of the
 * specification in the context of the item in which it is being included' (ADR 0019, addition of
 * 2026-12-05, point 6). Follows each include (`resolveIncludes`), runs the other rules on the
 * followed document and reports what the fragment adds at the `xi:include`, with the rule id,
 * message and severity of the original problem and the `href` as parameter `fragment`. An include
 * that cannot be followed is left to the model and INC-01. Fragments are not checked on their own.
 */
export const INC_02 = defineRule({
  id: 'INC-02',
  scopes: ['item', 'stimulus', 'test', 'section'],
  messages: ['fragment-problem'],
  check(ctx, report) {
    const documents = ctx.options.package?.documents;
    if (!documents) return;
    const includes = findIncludes(ctx.root);
    if (includes.length === 0) return;
    const fragments: Record<string, XmlElement> = {};
    for (const [path, doc] of documents) fragments[path] = doc.root;
    const base = ctx.options.documentPath ?? '';
    // Every other rule runs on the followed document, whatever subset the caller asked for.
    const rest: ValidateOptions = { ...ctx.options };
    delete (rest as { only?: unknown }).only;
    delete (rest as { trace?: unknown }).trace;
    const options = { ...rest, except: [...(rest.except ?? []), 'INC-02'] };
    const baseline = new Map<string, number>();
    let seen: Set<string> | undefined;
    for (const include of includes) {
      const href = include.attributes['href'] ?? '';
      seen ??= new Set<string>();
      if (seen.has(href)) continue;
      seen.add(href);
      const { element } = resolveIncludes(
        { ...ctx.root, children: [include] },
        { fragments, base },
      );
      if (element.children.length === 1 && element.children[0] === include) continue;
      if (baseline.size === 0) {
        for (const p of validate(ctx.doc, options)) {
          baseline.set(problemKey(p), (baseline.get(problemKey(p)) ?? 0) + 1);
        }
      }
      const followed = { ...ctx.doc, root: replaceInclude(ctx.root, include, element.children) };
      const counts = new Map(baseline);
      for (const p of validate(followed, options)) {
        const key = problemKey(p);
        const left = counts.get(key) ?? 0;
        if (left > 0) {
          counts.set(key, left - 1);
          continue;
        }
        report(
          include,
          'fragment-problem',
          { fragment: href },
          {
            attribute: 'href',
            forward: { ...p, params: { ...p.params, fragment: href } },
          },
        );
      }
    }
  },
});

// ---- INC-03 ------------------------------------------------------------------------------------

/** The parts of a section (info§4.2.15, `sectionPart`). */
const SECTION_PARTS = new Set([
  'qti-assessment-item-ref',
  'qti-assessment-section',
  'qti-assessment-section-ref',
]);

/**
 * INC-03 (info§2.12, §4.2.15; ADR 0058): an include "is treated as if it was actually an instance of
 * the root element of the fragment", and in a section it stands where a `sectionPart` stands. So
 * the file an include in a section refers to has an item-ref, a section or a section-ref as root.
 * The XSD does not look into the file, and INC-02 runs the rules on the followed document, not the
 * XSD. Silent when the include cannot be followed (the model, PKG-01, INC-01), without a package,
 * and when the root is an include itself (QTI says nothing about that).
 */
export const INC_03 = defineRule({
  id: 'INC-03',
  scopes: ['test', 'section'],
  messages: ['wrong-root'],
  check(ctx, report) {
    const documents = ctx.options.package?.documents;
    if (!documents) return;
    const fragments: Record<string, XmlElement> = {};
    for (const [path, doc] of documents) fragments[path] = doc.root;
    const base = ctx.options.documentPath ?? '';
    for (const section of ctx.elements) {
      if (!isQ(section, 'qti-assessment-section')) continue;
      for (const include of section.children) {
        if (include.kind !== 'element') continue;
        if (include.ns !== XINCLUDE_NAMESPACE || include.name !== 'include') continue;
        // Only the include itself: its fallback is not the file.
        const alone: XmlElement = {
          ...include,
          children: include.children.filter(
            (c) => !(c.kind === 'element' && c.ns === XINCLUDE_NAMESPACE),
          ),
        };
        const { element, followed } = resolveIncludes(
          { ...section, children: [alone] },
          { fragments, base },
        );
        if (followed.length === 0) continue;
        const root = element.children.find((c): c is XmlElement => c.kind === 'element');
        if (!root) continue;
        if (root.ns === XINCLUDE_NAMESPACE && root.name === 'include') continue;
        if (isQ(root) && SECTION_PARTS.has(root.name)) continue;
        report(
          include,
          'wrong-root',
          { href: include.attributes['href'] ?? '', root: root.name },
          { attribute: 'href' },
        );
      }
    }
  },
});

// ---- STIM-02 -----------------------------------------------------------------------------------

/**
 * STIM-02 (impl§3.7.7, info§7.6): the place of a shared stimulus in the item body carries
 * `data-stimulus-idref`, "a reference to the identifier of the shared stimulus", that is the
 * identifier of a `qti-assessment-stimulus-ref` of the same item (not of the stimulus itself).
 * A free `data-*` attribute, so neither the XSD nor IDREF-01 sees it. A stimulus or a test has no
 * stimulus reference at all.
 */
export const STIM_02 = defineRule({
  id: 'STIM-02',
  scopes: ['item', 'stimulus', 'test'],
  messages: ['no-reference', 'not-in-item'],
  check(ctx, report) {
    const refs = new Set(
      ctx.elements
        .filter((el) => isQ(el, 'qti-assessment-stimulus-ref'))
        .map((el) => attr(el, 'identifier') ?? ''),
    );
    for (const el of ctx.elements) {
      const value = el.attributes['data-stimulus-idref'];
      if (value === undefined) continue;
      const identifier = value.trim();
      const options = { attribute: 'data-stimulus-idref' };
      if (ctx.kind !== 'item') report(el, 'not-in-item', { identifier }, options);
      else if (identifier === '' || !refs.has(identifier))
        report(el, 'no-reference', { identifier }, options);
    }
  },
});
