// Minimal XSD 1.0 reader for the 1EdTech QTI 3.0 schemas.
//
// Loads a schema plus everything it imports/includes (from spec/xsd via catalog.xml),
// indexes named components per namespace and resolves complex types into their
// effective attributes and content model (following extension/restriction chains).
// Only the XSD features used by the QTI 3.0, CP and LOM schemas are implemented; an
// unknown construct throws instead of being silently skipped.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DOMParser } from '@xmldom/xmldom';
import { readText } from './read-text.mjs';

export const XS = 'http://www.w3.org/2001/XMLSchema';

const children = (node, local) =>
  Array.from(node.childNodes ?? []).filter((n) => n.nodeType === 1 && n.namespaceURI === XS && (!local || n.localName === local));

const occurs = (n) => ({
  min: n.hasAttribute('minOccurs') ? Number(n.getAttribute('minOccurs')) : 1,
  max: n.hasAttribute('maxOccurs') ? (n.getAttribute('maxOccurs') === 'unbounded' ? Infinity : Number(n.getAttribute('maxOccurs'))) : 1,
});

export class SchemaSet {
  constructor(xsdDir) {
    this.xsdDir = xsdDir;
    this.catalog = new Map(
      [...readFileSync(join(xsdDir, 'catalog.xml'), 'utf8').matchAll(/<uri name="([^"]+)" uri="([^"]+)"/g)].map((m) => [m[1], m[2]]),
    );
    this.docs = new Map(); // local path -> { doc, tns, url }
    this.components = { complexType: new Map(), simpleType: new Map(), group: new Map(), attributeGroup: new Map(), element: new Map(), attribute: new Map() };
    this.componentSource = new Map(); // qname key -> schema local path
  }

  static key(ns, name) {
    return `{${ns ?? ''}}${name}`;
  }

  load(url) {
    const rel = this.catalog.get(url) ?? this.catalog.get(url.replace(/^http:/, 'https:'));
    if (!rel) throw new Error(`not in catalog: ${url}`);
    if (this.docs.has(rel)) return this.docs.get(rel);
    const doc = new DOMParser().parseFromString(readText(join(this.xsdDir, rel)), 'text/xml');
    const root = doc.documentElement;
    const tns = root.getAttribute('targetNamespace') || null;
    const entry = { doc, root, tns, url, rel };
    this.docs.set(rel, entry);
    for (const n of children(root)) {
      if (['import', 'include', 'redefine'].includes(n.localName) && n.getAttribute('schemaLocation')) {
        this.load(new URL(n.getAttribute('schemaLocation'), url).href);
      } else if (this.components[n.localName] && n.getAttribute('name')) {
        const k = SchemaSet.key(tns, n.getAttribute('name'));
        if (!this.components[n.localName].has(k)) {
          this.components[n.localName].set(k, n);
          this.componentSource.set(`${n.localName}:${k}`, rel);
        }
      }
    }
    return entry;
  }

  // Resolve a QName attribute value ("xs:string", "m3:math") in the context of `node`.
  qname(node, value) {
    const [prefix, local] = value.includes(':') ? value.split(':') : [null, value];
    let ns = null;
    for (let n = node; n && n.nodeType === 1; n = n.parentNode) {
      const attr = prefix ? `xmlns:${prefix}` : 'xmlns';
      if (n.hasAttribute(attr)) {
        ns = n.getAttribute(attr) || null;
        break;
      }
    }
    if (prefix === 'xml') ns = 'http://www.w3.org/XML/1998/namespace';
    else if (prefix && ns == null) throw new Error(`undeclared prefix ${prefix}`);
    return { ns, local, key: SchemaSet.key(ns, local) };
  }

  targetNs(node) {
    let n = node;
    while (n.parentNode && n.parentNode.nodeType === 1) n = n.parentNode;
    return n.getAttribute('targetNamespace') || null;
  }

  // ---- simple types ------------------------------------------------------------------
  // Returns { base, enum?, pattern?, list?, union?, facets } with built-ins as "xs:<name>".
  describeSimpleType(node, seen = new Set()) {
    if (!node) return { base: 'xs:anySimpleType' };
    const r = children(node, 'restriction')[0];
    const l = children(node, 'list')[0];
    const u = children(node, 'union')[0];
    if (r) {
      const out = r.getAttribute('base') ? this.describeTypeRef(r, r.getAttribute('base'), seen) : this.describeSimpleType(children(r, 'simpleType')[0], seen);
      const enums = children(r, 'enumeration').map((e) => e.getAttribute('value'));
      const pattern = children(r, 'pattern').map((e) => e.getAttribute('value'));
      const facets = {};
      for (const f of ['minInclusive', 'maxInclusive', 'minExclusive', 'maxExclusive', 'minLength', 'maxLength', 'length', 'totalDigits', 'fractionDigits']) {
        const e = children(r, f)[0];
        if (e) facets[f] = e.getAttribute('value');
      }
      return {
        ...out,
        ...(enums.length ? { enum: enums } : {}),
        ...(pattern.length ? { pattern } : {}),
        ...(Object.keys(facets).length ? { facets: { ...(out.facets ?? {}), ...facets } } : {}),
      };
    }
    if (l) {
      const item = l.getAttribute('itemType') ? this.describeTypeRef(l, l.getAttribute('itemType'), seen) : this.describeSimpleType(children(l, 'simpleType')[0], seen);
      return { base: 'list', list: item };
    }
    if (u) {
      const members = (u.getAttribute('memberTypes') || '').trim().split(/\s+/).filter(Boolean).map((t) => this.describeTypeRef(u, t, seen));
      for (const st of children(u, 'simpleType')) members.push(this.describeSimpleType(st, seen));
      return { base: 'union', union: members };
    }
    throw new Error('unsupported simpleType');
  }

  describeTypeRef(ctx, value, seen = new Set()) {
    const q = this.qname(ctx, value);
    if (q.ns === XS) return { base: `xs:${q.local}` };
    const st = this.components.simpleType.get(q.key);
    if (!st) {
      const ct = this.components.complexType.get(q.key);
      if (ct) return { base: 'complex', typeName: q.local };
      throw new Error(`unknown type ${value}`);
    }
    if (seen.has(q.key)) return { base: 'recursive', typeName: q.local };
    seen.add(q.key);
    return { typeName: q.local, ...this.describeSimpleType(st, seen) };
  }

  // ---- attributes ---------------------------------------------------------------------
  attributeDecl(a, declaredIn) {
    if (a.getAttribute('ref')) {
      const q = this.qname(a, a.getAttribute('ref'));
      const g = this.components.attribute.get(q.key);
      const base = g ? this.attributeDecl(g, declaredIn) : { name: q.local, type: { base: 'xs:anySimpleType' } };
      const prefix = q.ns === 'http://www.w3.org/XML/1998/namespace' ? 'xml:' : '';
      return {
        ...base,
        name: prefix + q.local,
        ns: q.ns,
        use: a.getAttribute('use') || base.use || 'optional',
        ...(a.hasAttribute('default') ? { default: a.getAttribute('default') } : {}),
        ...(a.hasAttribute('fixed') ? { fixed: a.getAttribute('fixed') } : {}),
        declaredIn,
      };
    }
    const type = a.getAttribute('type') ? this.describeTypeRef(a, a.getAttribute('type')) : this.describeSimpleType(children(a, 'simpleType')[0]);
    return {
      name: a.getAttribute('name'),
      ns: null,
      type,
      use: a.getAttribute('use') || 'optional',
      ...(a.hasAttribute('default') ? { default: a.getAttribute('default') } : {}),
      ...(a.hasAttribute('fixed') ? { fixed: a.getAttribute('fixed') } : {}),
      declaredIn,
    };
  }

  attributesOf(container, declaredIn) {
    const out = [];
    let wildcard = null;
    for (const n of children(container)) {
      if (n.localName === 'attribute') out.push(this.attributeDecl(n, declaredIn));
      else if (n.localName === 'attributeGroup') {
        const q = this.qname(n, n.getAttribute('ref'));
        const g = this.components.attributeGroup.get(q.key);
        if (!g) throw new Error(`unknown attributeGroup ${q.key}`);
        const sub = this.attributesOf(g, declaredIn);
        out.push(...sub.attributes);
        if (sub.wildcard) wildcard = { ...sub.wildcard, group: q.local };
      } else if (n.localName === 'anyAttribute') {
        wildcard = { namespace: n.getAttribute('namespace') || '##any', processContents: n.getAttribute('processContents') || 'strict', declaredIn };
      }
    }
    return { attributes: out, wildcard };
  }

  // ---- complex types ------------------------------------------------------------------
  // Particle tree: { kind: 'sequence'|'choice'|'all', min, max, items } |
  //                { kind: 'element', name, ns, typeKey, min, max, decl, ref } |
  //                { kind: 'any', namespace, processContents, min, max }
  particle(n) {
    switch (n.localName) {
      case 'sequence':
      case 'choice':
      case 'all':
        return { kind: n.localName, ...occurs(n), items: children(n).filter((c) => c.localName !== 'annotation').map((c) => this.particle(c)) };
      case 'group': {
        const q = this.qname(n, n.getAttribute('ref'));
        const g = this.components.group.get(q.key);
        if (!g) throw new Error(`unknown group ${q.key}`);
        const inner = children(g).find((c) => c.localName !== 'annotation');
        return { ...this.particle(inner), ...occurs(n), group: q.local };
      }
      case 'element': {
        if (n.getAttribute('ref')) {
          const q = this.qname(n, n.getAttribute('ref'));
          const g = this.components.element.get(q.key);
          return { kind: 'element', name: q.local, ns: q.ns, ref: true, decl: g ?? null, ...occurs(n) };
        }
        return { kind: 'element', name: n.getAttribute('name'), ns: this.targetNs(n), ref: false, decl: n, ...occurs(n) };
      }
      case 'any':
        return { kind: 'any', namespace: n.getAttribute('namespace') || '##any', processContents: n.getAttribute('processContents') || 'strict', ...occurs(n) };
      default:
        throw new Error(`unsupported particle ${n.localName}`);
    }
  }

  // Effective view of a complexType node (named or anonymous).
  resolveComplexType(ct, typeName = ct.getAttribute('name') || null, seen = new Set()) {
    const own = typeName ?? '(anonymous)';
    const mixed = ct.getAttribute('mixed') === 'true';
    const cc = children(ct, 'complexContent')[0];
    const sc = children(ct, 'simpleContent')[0];
    if (sc) {
      const d = children(sc).find((c) => c.localName === 'extension' || c.localName === 'restriction');
      const base = d.getAttribute('base');
      const q = this.qname(d, base);
      let text;
      let attrs = [];
      let wildcard = null;
      if (q.ns === XS || this.components.simpleType.has(q.key)) text = this.describeTypeRef(d, base);
      else {
        const b = this.resolveComplexType(this.components.complexType.get(q.key), q.local, seen);
        text = b.text;
        attrs = b.attributes;
        wildcard = b.wildcard;
      }
      if (d.localName === 'restriction' && children(d, 'enumeration').length) text = { ...text, enum: children(d, 'enumeration').map((e) => e.getAttribute('value')) };
      const own2 = this.attributesOf(d, own);
      return { name: typeName, base: q.local, mixed: false, text, content: null, attributes: mergeAttrs(attrs, own2.attributes), wildcard: own2.wildcard ?? wildcard };
    }
    if (cc) {
      const d = children(cc).find((c) => c.localName === 'extension' || c.localName === 'restriction');
      const q = this.qname(d, d.getAttribute('base'));
      let base = { content: null, attributes: [], wildcard: null, mixed: false };
      if (q.ns !== XS) {
        const bnode = this.components.complexType.get(q.key);
        if (!bnode) throw new Error(`unknown base ${q.key}`);
        if (seen.has(q.key)) throw new Error(`cyclic base ${q.key}`);
        base = this.resolveComplexType(bnode, q.local, new Set([...seen, q.key]));
      }
      const ownParticle = children(d).find((c) => ['sequence', 'choice', 'all', 'group'].includes(c.localName));
      const ownContent = ownParticle ? this.particle(ownParticle) : null;
      const ownAttrs = this.attributesOf(d, own);
      let content;
      if (d.localName === 'extension') {
        content = base.content && ownContent ? { kind: 'sequence', min: 1, max: 1, items: [base.content, ownContent] } : base.content ?? ownContent;
      } else content = ownContent;
      return {
        name: typeName,
        base: q.local,
        derivation: d.localName,
        mixed: mixed || cc.getAttribute('mixed') === 'true' || (d.localName === 'extension' && base.mixed),
        text: null,
        content,
        attributes: mergeAttrs(base.attributes, ownAttrs.attributes),
        wildcard: ownAttrs.wildcard ?? (d.localName === 'extension' ? base.wildcard : null),
      };
    }
    const p = children(ct).find((c) => ['sequence', 'choice', 'all', 'group'].includes(c.localName));
    const a = this.attributesOf(ct, own);
    return { name: typeName, base: null, mixed, text: null, content: p ? this.particle(p) : null, attributes: a.attributes, wildcard: a.wildcard };
  }

  // Type of an element declaration: { key, name, ns, node, anonymous, simple }
  elementType(decl) {
    const t = decl.getAttribute('type');
    if (t) {
      const q = this.qname(decl, t);
      if (q.ns === XS) return { key: q.key, name: `xs:${q.local}`, simple: true };
      if (this.components.simpleType.has(q.key)) return { key: q.key, name: q.local, simple: true, node: this.components.simpleType.get(q.key) };
      const node = this.components.complexType.get(q.key);
      if (!node) throw new Error(`unknown element type ${t}`);
      return { key: q.key, name: q.local, node };
    }
    const anonCt = children(decl, 'complexType')[0];
    if (anonCt) return { key: null, name: null, node: anonCt, anonymous: true };
    const anonSt = children(decl, 'simpleType')[0];
    if (anonSt) return { key: null, name: null, node: anonSt, anonymous: true, simple: true };
    return { key: `{${XS}}anyType`, name: 'xs:anyType', simple: false, anyType: true };
  }
}

function mergeAttrs(base, own) {
  const m = new Map(base.map((a) => [a.name, a]));
  for (const a of own) m.set(a.name, a);
  return [...m.values()];
}

export function documentation(node) {
  const a = Array.from(node.childNodes ?? []).find((n) => n.nodeType === 1 && n.localName === 'annotation');
  const d = a && Array.from(a.childNodes).find((n) => n.nodeType === 1 && n.localName === 'documentation');
  return d ? d.textContent.replace(/\s+/g, ' ').trim() : null;
}
