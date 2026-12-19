// Reads every element of one namespace of a schema (and everything it imports) into plain data:
// type, attributes (type, enumeration, use, default), child element names and parents. Names, types
// and content models only, no documentation text. Shared by inventory-qti2.mjs (QTI 2.1/2.2) and
// mapping.mjs (the QTI 3.0 side of the mapping).

import { SchemaSet } from './xsd-model.mjs';

export const typeText = (t) => {
  if (!t) return null;
  if (t.enum) return { base: t.base, ...(t.typeName ? { typeName: t.typeName } : {}), enum: t.enum };
  if (t.list) return { base: 'list', of: typeText(t.list) };
  if (t.union) return { base: 'union', of: t.union.map(typeText) };
  return { base: t.base, ...(t.typeName ? { typeName: t.typeName } : {}) };
};

/**
 * `xsdDir` has the catalog; `url` is the root schema; `namespace` the one to inventory (or a list:
 * QTI 2.2 has its HTML5 elements in a namespace of their own, `ns` then tells which). An element
 * name that has more than one XSD type (the same element with other attributes in another parent,
 * for example `qti-rubric-block` in an item and in a test) lists the others under `variants`.
 */
export function readInventory(xsdDir, url, namespace) {
  const namespaces = Array.isArray(namespace) ? namespace : [namespace];
  const many = namespaces.length > 1;
  namespace = null;
  const set = new SchemaSet(xsdDir);
  const entry = set.load(url);
  const elements = new Map(); // by name; the first type of a name
  const variants = new Map(); // by name: the other types of that name
  const pending = [];
  const visit = (particle, parent) => {
    const { ns, name } = particle;
    if (!namespaces.includes(ns) || !particle.decl) return;
    const t = set.elementType(particle.decl);
    const typeName = t.name ?? '(anonymous)';
    let rec = elements.get(name);
    if (!rec) {
      rec = { name, ns, type: typeName, t, parents: new Set() };
      elements.set(name, rec);
      pending.push(rec);
    } else if (rec.type !== typeName || rec.t.node !== t.node) {
      const list = variants.get(name) ?? [];
      variants.set(name, list);
      rec = list.find((v) => v.type === typeName && v.t.node === t.node);
      if (!rec) {
        rec = { name, ns, type: typeName, t, parents: new Set() };
        list.push(rec);
        pending.push(rec);
      }
    }
    if (parent) rec.parents.add(parent);
  };
  for (const [k, decl] of set.components.element) {
    const m = /^\{([^}]*)\}(.*)$/.exec(k);
    if (m && namespaces.includes(m[1])) visit({ ns: m[1], name: m[2], decl }, null);
  }
  const cache = new Map();
  while (pending.length) {
    const rec = pending.shift();
    if (rec.t.simple) {
      rec.text = rec.t.node ? typeText(set.describeSimpleType(rec.t.node)) : { base: rec.t.name };
      rec.attributes = [];
      rec.children = [];
      rec.wildcard = null;
      continue;
    }
    if (rec.t.anyType) {
      rec.attributes = [];
      rec.children = ['any'];
      rec.wildcard = null;
      continue;
    }
    const key = rec.t.key ?? rec.t.node;
    if (!cache.has(key)) cache.set(key, set.resolveComplexType(rec.t.node, rec.t.name));
    const r = cache.get(key);
    const names = new Set();
    const walk = (p) => {
      if (!p) return;
      if (p.kind === 'element') {
        visit(p, rec.name);
        names.add(namespaces.includes(p.ns) ? p.name : `{${p.ns}}${p.name}`);
      } else if (p.kind === 'any') names.add(`any(${p.namespace})`);
      else p.items.forEach(walk);
    };
    walk(r.content);
    rec.children = [...names].sort();
    rec.mixed = !!r.mixed;
    rec.text = r.text ? typeText(r.text) : null;
    rec.wildcard = r.wildcard ? { namespace: r.wildcard.namespace, processContents: r.wildcard.processContents } : null;
    rec.attributes = r.attributes
      .filter((a) => a.ns === null || a.ns === 'http://www.w3.org/XML/1998/namespace')
      .map((a) => ({
        name: a.name,
        type: typeText(a.type),
        use: a.use,
        ...(a.default !== undefined ? { default: a.default } : {}),
        ...(a.fixed !== undefined ? { fixed: a.fixed } : {}),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }
  const shape = (e) => ({
    type: e.type,
    ...(many ? { ns: e.ns } : {}),
    ...(e.text ? { text: e.text } : {}),
    ...(e.mixed ? { mixed: true } : {}),
    attributes: e.attributes,
    ...(e.wildcard ? { attributeWildcard: e.wildcard } : {}),
    children: e.children,
    parents: [...e.parents].sort(),
  });
  return Object.fromEntries(
    [...elements.values()]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((e) => [e.name, { ...shape(e), ...(variants.has(e.name) ? { variants: variants.get(e.name).map(shape) } : {}) }]),
  );
}
