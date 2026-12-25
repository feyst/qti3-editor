/**
 * "Would this model be XSD-valid QTI if it were serialized?" (ADR 0013). A structural check of the
 * tree against the tables generated from the ASI 3.0.1 XSD: required attributes, enumerations,
 * lexical types of attributes, unknown attributes and the content model of every element.
 *
 * The editor keeps its model XSD-valid at all times; this is the guard in front of the
 * serializer and the test that proves it. It does not replace the XSD validator in the
 * conformance suite (Xerces): it knows the same schema tables, but not every facet.
 */
import {
  CHILD_TYPES,
  COMPLEX_TYPES,
  ELEMENTS,
  GLOBAL_ELEMENTS,
  PARTICLES,
  type AttributeInfo,
  type ComplexTypeInfo,
  type MemberInfo,
} from '../generated/schema';
import { MATHML_NAMESPACE, QTI_ASI_NAMESPACE, XML_NAMESPACE, XSI_NAMESPACE } from '../namespaces';
import { typeChain } from '../schema-info';
import type { XmlDocument, XmlElement } from '../xml/nodes';
import { buildPaths } from './context';
import { checkMath } from './mathml';
import { pathToString } from './path';
import type { MessageParams, Problem } from './types';

const NCNAME = /^[\p{L}_][\p{L}\p{N}_.\-·]*$/u;
const elementInfo = ELEMENTS as Readonly<Record<string, { types: readonly string[] } | undefined>>;

function mergedAttributes(typeName: string): {
  attrs: Map<string, AttributeInfo>;
  any: boolean;
  /** The wildcard only admits prefixed attributes of another namespace (`##other`). */
  anyOther: boolean;
  mixed: boolean;
  text: boolean;
  content: string | undefined;
} {
  const attrs = new Map<string, AttributeInfo>();
  let any = false;
  let anyOther = false;
  let content: string | undefined;
  const chain = typeChain(typeName);
  for (const t of [...chain].reverse()) {
    for (const [name, info] of Object.entries(t.attributes)) attrs.set(name, info);
    if (t.anyAttribute) {
      any = true;
      // The most derived wildcard counts.
      anyOther = t.anyAttributeOther === true;
    }
  }
  for (const t of chain) {
    if (t.content !== undefined) {
      content = t.content;
      break;
    }
  }
  const own: ComplexTypeInfo | undefined = COMPLEX_TYPES[typeName];
  return {
    attrs,
    any,
    anyOther,
    mixed: own?.mixed ?? chain.some((t) => t.mixed),
    text: own?.text === true || chain.some((t) => t.text === true),
    content,
  };
}

function childTypeName(parentType: string | undefined, childName: string): string | undefined {
  if (parentType !== undefined) {
    for (let cur: string | undefined = parentType; cur; cur = COMPLEX_TYPES[cur]?.base) {
      const hit = CHILD_TYPES[cur]?.[childName];
      if (hit) return hit;
    }
  }
  return elementInfo[childName]?.types[0];
}

type Issue = { el: XmlElement; variant: string; params: MessageParams; attribute?: string };

/** The XSD classes JavaScript does not know, as they occur in the ASI schema. */
function jsPattern(pattern: string): string {
  return (
    pattern
      // An XML name without a colon: first character and the rest. libxml2 and Xerces read \i and
      // \c as the letters, digits and extenders of XML 1.0 Appendix B; the Unicode classes come
      // close (letter numbers such as 〇 count, ² does not). Letters added to Unicode after 2.0
      // (CJK Extension A) still pass here.
      .replaceAll('[\\i-[:]]', '[\\p{L}\\p{Nl}_]')
      .replaceAll('[\\c-[:]]', '[\\p{L}\\p{Nl}\\p{Nd}\\p{M}_.\\-·\\u0387]')
      // ASCII without some characters (the two halves of a media type).
      .replace(
        /\[\\p\{IsBasicLatin\}-\[((?:\\.|[^\]\\])*)\]\]/g,
        (_all, out: string) => `(?:(?![${out}])[\\x00-\\x7F])`,
      )
  );
}

/** The value against the XSD patterns, where they can be read as JavaScript; others pass. */
function matchesPattern(patterns: readonly string[], value: string): boolean {
  return patterns.some((p) => {
    try {
      return new RegExp(`^(?:${jsPattern(p)})$`, 'u').test(value);
    } catch {
      return true;
    }
  });
}

/**
 * The lexical space of `xs:anyURI` as libxml2 reads it: a URI reference of RFC 3986, where the
 * characters it would escape (spaces, letters outside ASCII, `{}|`) may stand as they are.
 */
function isAnyUri(v: string): boolean {
  // `%` starts a two-digit escape, and there is one fragment at most.
  if (/%(?![0-9A-Fa-f]{2})/.test(v) || v.indexOf('#') !== v.lastIndexOf('#')) return false;
  let rest = v.split('#')[0] ?? '';
  const scheme = /^[A-Za-z][A-Za-z0-9+.-]*:/.exec(rest);
  if (scheme) rest = rest.slice(scheme[0].length);
  // Without a scheme a colon in the first segment would make one.
  else if (/^[^/?]*:/.test(rest)) return false;
  if (rest.startsWith('//')) {
    const authority = /^\/\/([^/?]*)/.exec(rest)?.[1] ?? '';
    // The user part ends at the first `@`; libxml2 takes a port up to the largest int.
    const host = /^(\[[^\]]*\]|[^:@[\]]*)(?::(\d+))?$/.exec(
      authority.slice(authority.indexOf('@') + 1),
    );
    if (!host || Number(host[2] ?? 0) > 2147483647) return false;
    rest = rest.slice(2 + authority.length);
  }
  // Brackets are for an IP address and the fragment only.
  return !/[[\]]/.test(rest);
}

/**
 * Kinds whose values keep their spaces: in the ASI XSD they are on xs:string or
 * xs:normalizedString (whiteSpace preserve or replace), so ` ltr` is not `ltr`. The other kinds
 * collapse (XML Schema Part 2, §4.3.6).
 */
const KEEPS_SPACES: ReadonlySet<string> = new Set(['string', 'enum', 'union']);

/** Whether one member type of a union takes the value (each member normalizes it its own way). */
function memberTakes(member: MemberInfo, raw: string): boolean {
  const v = member.collapse || !KEEPS_SPACES.has(member.kind) ? raw.trim() : raw;
  if (member.values) return member.values.includes(v);
  if (member.pattern) return matchesPattern(member.pattern, v);
  return checkAttributeValue({ kind: member.kind }, v) === undefined;
}

function checkAttributeValue(info: AttributeInfo, value: string): string | undefined {
  const v = KEEPS_SPACES.has(info.kind) && info.integrity !== 'idrefs' ? value : value.trim();
  switch (info.kind) {
    case 'enum':
      return info.values && !info.values.includes(v) ? 'invalid-enum-value' : undefined;
    case 'boolean':
      return /^(true|false|1|0)$/.test(v) ? undefined : 'invalid-boolean';
    case 'integer':
      return /^[+-]?\d+$/.test(v) ? undefined : 'invalid-integer';
    case 'number':
      return /^([+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?|[+-]?INF|NaN)$/.test(v)
        ? undefined
        : 'invalid-number';
    case 'identifier':
      return NCNAME.test(v) ? undefined : 'invalid-identifier';
    case 'uri':
      return isAnyUri(v) ? undefined : 'invalid-uri';
    case 'union':
      return info.members && !info.members.some((m) => memberTakes(m, v))
        ? 'invalid-enum-value'
        : undefined;
    case 'list': {
      const allowed = info.itemValues;
      if (allowed && !v.split(/\s+/).every((t) => t === '' || allowed.includes(t)))
        return 'invalid-enum-value';
      if (info.integrity !== 'idrefs') return undefined;
      return v.split(/\s+/).every((t) => NCNAME.test(t)) ? undefined : 'invalid-identifier';
    }
    default:
      if (info.pattern && !matchesPattern(info.pattern, v)) return 'invalid-pattern';
      if (info.integrity === 'idrefs')
        return v.split(/\s+/).every((t) => NCNAME.test(t)) ? undefined : 'invalid-identifier';
      return undefined;
  }
}

/** Matches the element children of one element against its content model. */
function checkContent(el: XmlElement, contentId: string | undefined, issues: Issue[]): void {
  const children = el.children.filter((c): c is XmlElement => c.kind === 'element');
  const ids = contentId === undefined ? [] : [contentId];
  const furthest = { pos: 0 };
  const memo = new Map<string, Set<number>>();

  const matchOnce = (id: string, pos: number): Set<number> => {
    const p = PARTICLES[id];
    const out = new Set<number>();
    if (!p) return out;
    if (p[0] === 'el') {
      const c = children[pos];
      const ns = p[4] ?? QTI_ASI_NAMESPACE;
      if (c && c.name === p[1] && c.ns === ns) out.add(pos + 1);
    } else if (p[0] === 'any') {
      const c = children[pos];
      if (c && (p[1] === '##any' || c.ns !== QTI_ASI_NAMESPACE)) out.add(pos + 1);
    } else if (p[0] === 'seq') {
      let cur = new Set([pos]);
      for (const item of p[3]) {
        const next = new Set<number>();
        for (const s of cur) for (const e of reach(item, s)) next.add(e);
        cur = next;
        if (cur.size === 0) break;
      }
      for (const e of cur) out.add(e);
    } else {
      // choice and all (all is treated as a repeated choice: more lenient, never stricter)
      for (const item of p[3]) for (const e of reach(item, pos)) out.add(e);
    }
    for (const e of out) furthest.pos = Math.max(furthest.pos, e);
    return out;
  };

  const reach = (id: string, pos: number): Set<number> => {
    const key = `${id}@${String(pos)}`;
    const hit = memo.get(key);
    if (hit) return hit;
    const p = PARTICLES[id];
    const result = new Set<number>();
    memo.set(key, result);
    if (!p) return result;
    const [min, max] = p[0] === 'el' ? [p[2], p[3]] : p[0] === 'any' ? [p[3], p[4]] : [p[1], p[2]];
    let current = new Set([pos]);
    if (min === 0) result.add(pos);
    const seen = new Set<number>(current);
    const limit = max ?? children.length + 2;
    for (let k = 1; k <= limit; k++) {
      const next = new Set<number>();
      for (const s of current) for (const e of matchOnce(id, s)) next.add(e);
      if (next.size === 0) break;
      if (k >= min) for (const e of next) result.add(e);
      const fresh = new Set([...next].filter((e) => !seen.has(e)));
      for (const e of next) seen.add(e);
      if (fresh.size === 0 && k >= min) break;
      current = next;
    }
    return result;
  };

  let ok = false;
  if (ids.length === 0) ok = children.length === 0;
  else for (const e of reach(ids[0] as string, 0)) if (e === children.length) ok = true;
  if (ok) return;
  const at = Math.min(furthest.pos, children.length);
  const culprit = children[at];
  if (culprit) {
    issues.push({
      el: culprit,
      variant: 'unexpected-child',
      params: { child: culprit.name, parent: el.name },
    });
  } else {
    issues.push({ el, variant: 'incomplete-content', params: { parent: el.name } });
  }
}

/** Whether `el` is a simple-typed element: text only, no attributes of its own (a named simple type). */
function isSimpleElement(el: XmlElement, typeName: string | undefined): boolean {
  const info = elementInfo[el.name] as
    { simple?: true; simpleTypes?: readonly string[] } | undefined;
  if (typeName === undefined) return info?.simple === true;
  return COMPLEX_TYPES[typeName] === undefined && info?.simpleTypes?.includes(typeName) === true;
}

/** A simple type admits no attributes (apart from xml:* and xsi:*) and no child elements. */
function checkSimple(el: XmlElement, issues: Issue[]): void {
  for (const name of Object.keys(el.attributes)) {
    const colon = name.indexOf(':');
    const ns = colon > 0 ? el.namespaces[name.slice(0, colon)] : undefined;
    if (name.startsWith('xml:') || ns === XML_NAMESPACE || ns === XSI_NAMESPACE) continue;
    issues.push({
      el,
      variant: 'unknown-attribute',
      params: { attribute: name, element: el.name },
      attribute: name,
    });
  }
  const child = el.children.find((c): c is XmlElement => c.kind === 'element');
  if (child)
    issues.push({
      el: child,
      variant: 'unexpected-child',
      params: { child: child.name, parent: el.name },
    });
}

function walk(el: XmlElement, typeName: string | undefined, issues: Issue[]): void {
  if (el.ns !== QTI_ASI_NAMESPACE) return;
  if (isSimpleElement(el, typeName)) {
    checkSimple(el, issues);
    return;
  }
  // The generated tables miss a few local elements (e.g. qti-resource-icon); the parent's content
  // model has already accepted the name, so what is inside is not checked.
  // (Simple-content types of the tables have no complex type: nothing structural to check.)
  if (typeName === undefined || COMPLEX_TYPES[typeName] === undefined) return;
  const t = mergedAttributes(typeName);
  for (const [name, info] of t.attrs) {
    const v = el.attributes[name];
    if (v === undefined) {
      if (info.required && info.fixed === undefined) {
        issues.push({
          el,
          variant: 'missing-attribute',
          params: { attribute: name, element: el.name },
        });
      }
      continue;
    }
    const problem = checkAttributeValue(info, v);
    if (problem)
      issues.push({ el, variant: problem, params: { attribute: name, value: v }, attribute: name });
    if (info.fixed !== undefined && v.trim() !== info.fixed) {
      issues.push({
        el,
        variant: 'invalid-fixed-value',
        params: { attribute: name, expected: info.fixed },
        attribute: name,
      });
    }
  }
  for (const [name, v] of Object.entries(el.attributes)) {
    if (v === undefined || t.attrs.has(name)) continue;
    const colon = name.indexOf(':');
    if (colon > 0) {
      const ns = el.namespaces[name.slice(0, colon)];
      // xml:* and xsi:* are always allowed; other namespaces need an anyAttribute wildcard.
      if (name.startsWith('xml:') || ns === XML_NAMESPACE || ns === XSI_NAMESPACE) continue;
      if (t.any) continue;
    } else if (t.any && !t.anyOther) {
      continue; // EXT-01 judges unprefixed extension attributes (wildcard ##any)
    }
    issues.push({
      el,
      variant: 'unknown-attribute',
      params: { attribute: name, element: el.name },
      attribute: name,
    });
  }
  const elementOnly = !t.mixed && !t.text;
  if (elementOnly) {
    // An element with no content at all admits not even white space.
    const empty = t.content === undefined;
    const stray = el.children.find(
      (c) => c.kind === 'text' && (empty ? c.value !== '' : c.value.trim() !== ''),
    );
    if (stray) issues.push({ el, variant: 'unexpected-text', params: { element: el.name } });
  }
  if (t.text) {
    const child = el.children.find((c): c is XmlElement => c.kind === 'element');
    if (child)
      issues.push({
        el: child,
        variant: 'unexpected-child',
        params: { child: child.name, parent: el.name },
      });
  } else {
    checkContent(el, t.content, issues);
  }
  for (const c of el.children) {
    if (c.kind !== 'element') continue;
    if (c.ns === QTI_ASI_NAMESPACE) walk(c, childTypeName(typeName, c.name), issues);
    else if (c.ns === MATHML_NAMESPACE && c.name === 'math') checkMath(c, issues);
  }
}

/**
 * ID/IDREF integrity (xs:ID, xs:IDREF, xs:IDREFS in the ASI XSD): a validator that checks it
 * (Xerces; libxml2 here does not) rejects an xs:ID value used twice in the file and an IDREF that
 * is no ID in the file. Which attributes this concerns comes from the generated tables
 * (`integrity`): `id` and a response declaration's `identifier`, against `data-catalog-idref`,
 * the ARIA references, a text entry's `response-identifier` and others. CAT-01 reports a dangling
 * catalog reference as a rule for the teacher; this is the XSD view of it.
 */
function idIntegrity(root: XmlElement, rootType: string | undefined, issues: Issue[]): void {
  const ids = new Set<string>();
  const refs: Array<{ el: XmlElement; attribute: string; values: string[] }> = [];
  const visit = (el: XmlElement, typeName: string | undefined): void => {
    const known = typeName === undefined ? undefined : mergedAttributes(typeName).attrs;
    for (const [name, raw] of Object.entries(el.attributes)) {
      const kind = known?.get(name)?.integrity;
      const value = (raw ?? '').trim();
      // An `id` the tables do not declare as xs:ID (foreign elements, `qti-interaction-module`) is
      // no ID for a validator, but a reference to it is not a dangling one in our reading either.
      if (kind === undefined) {
        if (name === 'id') ids.add(value);
        continue;
      }
      if (kind === 'id') {
        if (ids.has(value))
          issues.push({
            el,
            variant: 'duplicate-id',
            params: { attribute: name, value },
            attribute: name,
          });
        ids.add(value);
      } else {
        refs.push({
          el,
          attribute: name,
          values: kind === 'idrefs' ? value.split(/\s+/) : [value],
        });
      }
    }
    for (const c of el.children) {
      if (c.kind !== 'element') continue;
      visit(c, c.ns === QTI_ASI_NAMESPACE ? childTypeName(typeName, c.name) : undefined);
    }
  };
  visit(root, rootType);
  for (const { el, attribute, values } of refs)
    for (const value of values)
      if (value !== '' && !ids.has(value))
        issues.push({ el, variant: 'dangling-idref', params: { attribute, value }, attribute });
}

/**
 * Structural XSD check of a QTI file: returns problems of kind `invalid-qti` (rule id `XSD`);
 * an empty list means the tree serializes to schema-valid QTI as far as the generated tables
 * can tell. Never throws.
 */
export function checkSerializable(doc: XmlDocument): Problem[] {
  const issues: Issue[] = [];
  const root = doc.root;
  if (
    root.ns !== QTI_ASI_NAMESPACE ||
    !(GLOBAL_ELEMENTS as readonly string[]).includes(root.name)
  ) {
    issues.push({ el: root, variant: 'unknown-root', params: { element: root.name } });
  } else {
    walk(root, elementInfo[root.name]?.types[0], issues);
    idIntegrity(root, elementInfo[root.name]?.types[0], issues);
  }
  const paths = buildPaths(root);
  return issues.map((i) => {
    const steps = paths.get(i.el) ?? [];
    const location = i.attribute === undefined ? { steps } : { steps, attribute: i.attribute };
    return {
      ruleId: 'XSD',
      category: 'spec' as const,
      severity: 'error' as const,
      kind: 'invalid-qti' as const,
      path: pathToString(location),
      location,
      messageKey: `validation.XSD.${i.variant}`,
      params: i.params,
      specRef: [],
    };
  });
}

/** Whether the model can be written as XSD-valid QTI (see {@link checkSerializable}). */
export function isSerializable(doc: XmlDocument): boolean {
  return checkSerializable(doc).length === 0;
}

/** The message variants of {@link checkSerializable}, for the message-catalog test. */
export const XSD_MESSAGE_VARIANTS = [
  'unknown-root',
  'missing-attribute',
  'invalid-enum-value',
  'invalid-boolean',
  'invalid-integer',
  'invalid-number',
  'invalid-identifier',
  'invalid-fixed-value',
  'invalid-pattern',
  'invalid-uri',
  'unknown-attribute',
  'unexpected-text',
  'unexpected-child',
  'incomplete-content',
  'dangling-idref',
  'duplicate-id',
] as const;
