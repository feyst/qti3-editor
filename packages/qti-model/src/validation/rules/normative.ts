/**
 * Rules from the audit of the normative sentences in the specification: requirements that the XSD
 * does not enforce. Each rule cites its paragraph; see `spec/rules/catalog.json`.
 */
import type { XmlDocument, XmlElement } from '../../xml/nodes';
import { allowsChild } from '../../allows-child';
import { attr, isQ, kids, num } from '../context';
import type { XmlText } from '../../xml/nodes';
import { itemRefElements, resolvePackagePath, resourceBase } from '../refs';
import { defineRule } from './define';
import { parseXsBoolean } from '../../model';

// ---- MEDIA-02 -----------------------------------------------------------------------------------

const IMAGE_OBJECT_PARENTS = [
  'qti-drawing-interaction',
  'qti-select-point-interaction',
  'qti-graphic-associate-interaction',
  'qti-graphic-gap-match-interaction',
  'qti-graphic-order-interaction',
  'qti-hotspot-interaction',
];

/**
 * MEDIA-02: the object of a graphic interaction 'must be of an image type, as specified by the type
 * attribute' (info§5.44.1, §5.128.3, §6.18.1, §6.19.1, §6.20.1, §6.22.1).
 */
export const MEDIA_02 = defineRule({
  id: 'MEDIA-02',
  scopes: ['item'],
  messages: ['not-an-image'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el, ...IMAGE_OBJECT_PARENTS)) continue;
      for (const obj of kids(el, 'object')) {
        const type = attr(obj, 'type');
        if (type !== undefined && !type.trim().toLowerCase().startsWith('image/')) {
          report(obj, 'not-an-image', { type }, { attribute: 'type' });
        }
      }
    }
  },
});

// ---- MEDIA-03 -----------------------------------------------------------------------------------

/** Where QTI 3.0.1 deprecates `object` as the picture (info§5.68.5 and on; impl§3.2). */
const PICTURE_HOLDERS = [
  'qti-hotspot-interaction',
  'qti-graphic-gap-match-interaction',
  'qti-graphic-order-interaction',
  'qti-graphic-associate-interaction',
  'qti-select-point-interaction',
  'qti-position-object-interaction',
  'qti-position-object-stage',
  'qti-gap-img',
];

export const MEDIA_03 = defineRule({
  id: 'MEDIA-03',
  scopes: ['item'],
  messages: ['deprecated-object'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el, ...PICTURE_HOLDERS)) continue;
      for (const obj of kids(el, 'object')) {
        // An object of another type is MEDIA-02's error.
        const type = attr(obj, 'type')?.trim().toLowerCase();
        if (type === undefined || type.startsWith('image/')) report(obj, 'deprecated-object');
      }
    }
  },
});

// ---- TEST-10 ------------------------------------------------------------------------------------

/**
 * TEST-10 (info§4.1.1): the identifier of a qti-assessment-item-ref is that of the item. A warning
 * (ADR 0015 point 8). An item that appears twice cannot satisfy this and TEST-04 for both refs, so
 * nothing is reported while one ref of that item carries the item's identifier.
 */
export const TEST_10 = defineRule({
  id: 'TEST-10',
  scopes: ['test', 'section'],
  messages: ['ref-identifier-differs'],
  check(ctx, report) {
    const refs = itemRefElements(ctx.doc);
    const found = refIdentifierDifferences(
      refs,
      ctx.options.documentPath,
      ctx.options.package?.documents,
    );
    for (const { ref, id, item, path } of found) {
      const target = ctx.options.package?.documents?.get(path);
      const title = (target && attr(target.root, 'title')) || item;
      report(ref, 'ref-identifier-differs', { ref: id, item, title }, { attribute: 'identifier' });
    }
  },
});

/** A qti-assessment-item-ref whose identifier is not that of its item, and the item's. */
export interface RefDifference {
  readonly ref: XmlElement;
  readonly id: string;
  readonly item: string;
  /** Package path of the item. */
  readonly path: string;
}

/**
 * The refs of a test whose identifier differs from that of the item they point at (TEST-10),
 * without those of an item that one of its refs names correctly. Shared by the rule and its fix.
 */
export function refIdentifierDifferences(
  refs: readonly XmlElement[],
  documentPath: string | undefined,
  documents: ReadonlyMap<string, XmlDocument> | undefined,
): RefDifference[] {
  const targets = new Map<XmlElement, string | undefined>();
  for (const ref of refs) {
    const href = attr(ref, 'href');
    targets.set(ref, href === undefined ? undefined : resolvePackagePath(documentPath, href));
  }
  const itemId = (ref: XmlElement): string | undefined => {
    const path = targets.get(ref);
    const doc = path === undefined ? undefined : documents?.get(path);
    return doc && isQ(doc.root, 'qti-assessment-item') ? attr(doc.root, 'identifier') : undefined;
  };
  // Paths of items that one of their refs names correctly.
  const carried = new Set<string>();
  for (const ref of refs) {
    const path = targets.get(ref);
    if (path !== undefined && attr(ref, 'identifier') === itemId(ref)) carried.add(path);
  }
  const out: RefDifference[] = [];
  for (const ref of refs) {
    const id = attr(ref, 'identifier');
    const path = targets.get(ref);
    const own = itemId(ref);
    if (id === undefined || path === undefined || own === undefined || own === id) continue;
    if (carried.has(path)) continue;
    out.push({ ref, id, item: own, path });
  }
  return out;
}

// ---- PKG-08 -------------------------------------------------------------------------------------

/**
 * PKG-08 (info§2.2): items are distinct and 'must therefore have distinct identifiers'. The
 * specification does not say within what set, so a warning on the package. Reported on the manifest
 * (at the later resource), so that editing one item does not rerun every other item.
 */
export const PKG_08 = defineRule({
  id: 'PKG-08',
  scopes: ['manifest'],
  messages: ['duplicate-item-identifier'],
  check(ctx, report) {
    const documents = ctx.options.package?.documents;
    if (!documents) return;
    const resourceFor = new Map<string, XmlElement>();
    for (const rs of kids(ctx.root, 'resources')) {
      for (const r of kids(rs, 'resource')) {
        const href = attr(r, 'href');
        const path =
          href === undefined
            ? undefined
            : resolvePackagePath(`${resourceBase(ctx.root, r)}x`, href);
        if (path !== undefined && !resourceFor.has(path)) resourceFor.set(path, r);
      }
    }
    const first = new Map<string, string>();
    for (const [path, doc] of documents) {
      if (!isQ(doc.root, 'qti-assessment-item')) continue;
      const id = attr(doc.root, 'identifier');
      if (id === undefined || id === '') continue;
      const other = first.get(id);
      if (other === undefined) {
        first.set(id, path);
        continue;
      }
      report(
        resourceFor.get(path) ?? ctx.root,
        'duplicate-item-identifier',
        { identifier: id, other },
        { attribute: 'href' },
      );
    }
  },
});

// ---- TPL-05 -------------------------------------------------------------------------------------

/**
 * TPL-05 (info§7.29.2): a param whose value names a template variable with param-variable=true
 * takes that variable's value. With valuetype REF the variable must be of base-type uri, and a
 * file variable 'cannot be used in parameter expansion'.
 */
export const TPL_05 = defineRule({
  id: 'TPL-05',
  scopes: ['item'],
  messages: ['ref-not-uri', 'file-in-param'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el, 'param')) continue;
      const value = attr(el, 'value');
      if (value === undefined) continue;
      const decl = ctx.variables.find(value.trim(), 'template');
      if (!decl || parseXsBoolean(attr(decl.el, 'param-variable')) !== true) continue;
      if (decl.baseType === 'file') {
        report(el, 'file-in-param', { identifier: decl.identifier }, { attribute: 'value' });
      } else if (
        attr(el, 'valuetype') === 'REF' &&
        decl.baseType !== undefined &&
        decl.baseType !== 'uri'
      ) {
        report(
          el,
          'ref-not-uri',
          { identifier: decl.identifier, found: decl.baseType },
          { attribute: 'valuetype' },
        );
      }
    }
  },
});

// ---- BIND-05 ------------------------------------------------------------------------------------

/** The record fields of a text entry (info§2.4.2.2) and their base types. */
const TEXT_RECORD_FIELDS: Readonly<Record<string, string>> = {
  stringValue: 'string',
  floatValue: 'float',
  integerValue: 'integer',
  leftDigits: 'integer',
  rightDigits: 'integer',
  ndp: 'integer',
  nsf: 'integer',
  exponent: 'integer',
};

/**
 * BIND-05: a text-entry or extended-text interaction bound to a record response yields the fields
 * of info§2.4.2.2. Another field, or a wrong base type, is a warning: §5.48 and §5.162 say 'etc.'.
 */
export const BIND_05 = defineRule({
  id: 'BIND-05',
  scopes: ['item'],
  messages: ['unknown-field', 'field-type'],
  check(ctx, report) {
    const bound = new Set<string>();
    for (const el of ctx.elements) {
      if (!isQ(el, 'qti-text-entry-interaction', 'qti-extended-text-interaction')) continue;
      const id = attr(el, 'response-identifier');
      if (id !== undefined && ctx.variables.find(id, 'response')?.cardinality === 'record') {
        bound.add(id);
      }
    }
    if (bound.size === 0) return;
    const checkName = (el: XmlElement, field: string): boolean => {
      if (field in TEXT_RECORD_FIELDS) return true;
      report(
        el,
        'unknown-field',
        { field },
        { attribute: 'field-identifier', severity: 'warning' },
      );
      return false;
    };
    for (const decl of ctx.variables.ofKind('response')) {
      if (!bound.has(decl.identifier)) continue;
      for (const holder of kids(decl.el, 'qti-correct-response', 'qti-default-value')) {
        for (const value of kids(holder, 'qti-value')) {
          const field = attr(value, 'field-identifier');
          if (field === undefined || !checkName(value, field)) continue;
          const base = attr(value, 'base-type');
          const expected = TEXT_RECORD_FIELDS[field];
          if (base !== undefined && expected !== undefined && base !== expected) {
            report(
              value,
              'field-type',
              { field, expected, found: base },
              { attribute: 'base-type', severity: 'warning' },
            );
          }
        }
      }
    }
    for (const el of ctx.elements) {
      if (!isQ(el, 'qti-field-value')) continue;
      const field = attr(el, 'field-identifier');
      const source = kids(el, 'qti-variable')[0];
      if (field === undefined || !source || !bound.has(attr(source, 'identifier') ?? '')) continue;
      checkName(el, field);
    }
  },
});

// ---- PCI-05 -------------------------------------------------------------------------------------

/** The module names a resolution file lists under `paths`, or `undefined` when we cannot read it. */
export function resolutionModules(text: string): string[] | undefined {
  // The files of the examples are plain JSON. Evaluating JavaScript is out of the question, so a
  // file that is code (a call that wraps the object, a function) is read only when the object in
  // it is JSON as well.
  const tryParse = (t: string): unknown => {
    try {
      return JSON.parse(t) as unknown;
    } catch {
      return undefined;
    }
  };
  let parsed = tryParse(text);
  if (parsed === undefined) {
    const from = text.indexOf('{');
    const to = text.lastIndexOf('}');
    if (from >= 0 && to > from) parsed = tryParse(text.slice(from, to + 1));
  }
  if (typeof parsed !== 'object' || parsed === null) return undefined;
  const paths = (parsed as { paths?: unknown }).paths;
  return typeof paths === 'object' && paths !== null ? Object.keys(paths) : [];
}

/**
 * PCI-05 (impl§3.7.12.4): the module of a PCI 'MUST be the name of an AMD module defined in the
 * module resolution configuration': an id of a qti-interaction-module of the PCI, or a name under
 * `paths` in the resolution file (the PCI's primary or secondary configuration, by default
 * `modules/module_resolution.js` and `modules/fallback_module_resolution.js`). A configuration file in
 * the package that we cannot read (not given as text, not JSON) means no judgement.
 */
export const PCI_05 = defineRule({
  id: 'PCI-05',
  scopes: ['item'],
  messages: ['module-not-configured'],
  check(ctx, report) {
    const pkg = ctx.options.package;
    const entries = pkg?.entries ?? [];
    for (const el of ctx.elements) {
      if (!isQ(el, 'qti-portable-custom-interaction')) continue;
      const module = attr(el, 'module');
      if (module === undefined) continue;
      const config = kids(el, 'qti-interaction-modules')[0];
      const names = new Set(
        config ? kids(config, 'qti-interaction-module').map((m) => attr(m, 'id') ?? '') : [],
      );
      let judged = config !== undefined;
      let unreadable = false;
      const files = [
        (config && attr(config, 'primary-configuration')) ?? 'modules/module_resolution.js',
        (config && attr(config, 'secondary-configuration')) ??
          'modules/fallback_module_resolution.js',
      ];
      for (const f of files) {
        const path = resolvePackagePath(ctx.options.documentPath, f);
        if (path === undefined || !entries.includes(path)) continue;
        const text = pkg?.texts?.get(path);
        const listed = text === undefined ? undefined : resolutionModules(text);
        if (listed === undefined) {
          unreadable = true;
          continue;
        }
        judged = true;
        for (const n of listed) names.add(n);
      }
      if (judged && !unreadable && !names.has(module)) {
        report(el, 'module-not-configured', { module }, { attribute: 'module' });
      }
    }
  },
});

// ---- ARIA-03 ------------------------------------------------------------------------------------

/**
 * ARIA-03 (info§5.2.31, §5.2.32): 'Authors MUST ensure the value of aria-valuemax is greater than or
 * equal to the value of aria-valuemin'. The XSD types both as decimals and compares neither.
 */
export const ARIA_03 = defineRule({
  id: 'ARIA-03',
  scopes: ['item', 'stimulus', 'test', 'section'],
  messages: ['max-below-min'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      const min = num(attr(el, 'aria-valuemin'));
      const max = num(attr(el, 'aria-valuemax'));
      if (min !== undefined && max !== undefined && max < min) {
        report(el, 'max-below-min', { min, max }, { attribute: 'aria-valuemax' });
      }
    }
  },
});

// ---- ARIA-04 ------------------------------------------------------------------------------------

/**
 * ARIA-04 (info§5.2.16): 'mixed' is not supported on radio, menuitemradio and switch; a user agent
 * treats it as false there. A warning: the MUST rests on the user agent.
 */
export const ARIA_04 = defineRule({
  id: 'ARIA-04',
  scopes: ['item', 'stimulus', 'test', 'section'],
  messages: ['mixed-unsupported'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      const role = attr(el, 'role');
      if (
        attr(el, 'aria-checked') === 'mixed' &&
        role !== undefined &&
        ['radio', 'menuitemradio', 'switch'].includes(role.trim())
      ) {
        report(el, 'mixed-unsupported', { role: role.trim() }, { attribute: 'aria-checked' });
      }
    }
  },
});

// ---- Q-01 ---------------------------------------------------------------------------------------

export const QUOTE_MARKS = new Set(
  '"\u201C\u201D\u201E\u2018\u2019\u201A\u00AB\u00BB\u2039\u203A'.split(''),
);
/**
 * Q-01 (info§5.111): quotation punctuation 'must not appear immediately before, after, or inside q
 * tags'; the user agent adds it. A warning: the check works on characters, and an apostrophe that
 * does not quote cannot be told apart.
 */
export const Q_01 = defineRule({
  id: 'Q-01',
  scopes: ['item', 'stimulus', 'test', 'section'],
  messages: ['quote-outside', 'quote-inside'],
  check(ctx, report) {
    const text = (n: unknown): string | undefined =>
      (n as XmlText | undefined)?.kind === 'text' ? (n as XmlText).value : undefined;
    for (const el of ctx.elements) {
      if (!isQ(el, 'q')) continue;
      const parent = ctx.parent(el);
      if (parent) {
        const at = parent.children.indexOf(el);
        const before = text(parent.children[at - 1]);
        const after = text(parent.children[at + 1]);
        if (before !== undefined && QUOTE_MARKS.has(before.slice(-1))) {
          report(el, 'quote-outside', { position: 'before' });
        }
        if (after !== undefined && QUOTE_MARKS.has(after.slice(0, 1))) {
          report(el, 'quote-outside', { position: 'after' });
        }
      }
      const first = text(el.children[0]);
      const last = text(el.children[el.children.length - 1]);
      if (first !== undefined && QUOTE_MARKS.has(first.slice(0, 1))) {
        report(el, 'quote-inside', { position: 'start' });
      }
      if (last !== undefined && QUOTE_MARKS.has(last.slice(-1))) {
        report(el, 'quote-inside', { position: 'end' });
      }
    }
  },
});

// ---- DETAILS-01 ---------------------------------------------------------------------------------

/**
 * DETAILS-01 (info§5.42, §5.79, §5.137, §5.50): `details` belongs to the flow content model, so it
 * is allowed only in a parent whose XSD content model names it. The parent is looked up by its path
 * (a `qti-content-body` has another type in a feedback block than in modal feedback), by
 * `allowsChild`, not from a list in this rule. Directly in the item body, a stimulus body, the
 * content body of a feedback block, or a paragraph it is XSD-invalid.
 */
export const DETAILS_01 = defineRule({
  id: 'DETAILS-01',
  scopes: ['item', 'stimulus', 'test', 'section'],
  supersedes: ['unexpected-child'],
  messages: ['not-allowed'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el, 'details')) continue;
      const parent = ctx.parent(el);
      if (!parent || !isQ(parent)) continue;
      const path = [...ctx.ancestors(el)].reverse().map((a) => a.name);
      if (!allowsChild(path, 'details')) report(el, 'not-allowed', { parent: parent.name });
    }
  },
});
