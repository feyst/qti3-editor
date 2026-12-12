import { QTI_ASI_NAMESPACE, rp, textContent, type XmlElement } from '@qti3-editor/qti-model';
import type { Expr, ExtraSetting } from './expr';
import { cloneNode, definedAttributes, elementsOf, qel, qualifiedName, textNode } from './xmlUtil';

/**
 * Expression tree <-> XML (scoring.md section 6, ADR 0034). Reading keeps what the editor does
 * not understand (a custom operator, a foreign or unknown element) as `raw` and writes it back
 * untouched; everything else is rebuilt from `q`, `a`, `k` and `text`, so an `Expr` that was read
 * and is written again is structurally the same (attributes in their original order).
 */

const PREFIX = 'qti-';

const isKnownOperator = (el: XmlElement): boolean =>
  el.ns === QTI_ASI_NAMESPACE &&
  el.name !== 'qti-custom-operator' &&
  Object.hasOwn(rp.OPERATORS, el.name);

const isCustom = (el: XmlElement): boolean =>
  el.ns === QTI_ASI_NAMESPACE && el.name === 'qti-custom-operator';

/**
 * A custom operator (info§5.37): `class` and `definition`, its operands as expressions, and the
 * attributes from other namespaces as {@link ExtraSetting}s (ADR 0049 point 2). `xml:` attributes
 * stay ordinary attributes.
 */
function customFromXml(el: XmlElement): Expr {
  const a: Record<string, string> = {};
  const ext: ExtraSetting[] = [];
  for (const [key, value] of Object.entries(definedAttributes(el))) {
    const colon = key.indexOf(':');
    const prefix = colon < 0 ? '' : key.slice(0, colon);
    if (colon < 0 || prefix === 'xml') a[key] = value;
    else ext.push({ prefix, ns: el.namespaces[prefix] ?? '', name: key.slice(colon + 1), value });
  }
  const x: Expr = { q: 'custom-operator', a, k: elementsOf(el).map(exprFromXml) };
  if (ext.length) x.ext = ext;
  if (Object.keys(el.namespaces).length) x.xmlns = { ...el.namespaces };
  return x;
}

/** Writes a custom operator; a new extra setting gets a free prefix `ext`, `ext2`, … */
function customToXml(x: Expr): XmlElement {
  const el = qel('qti-custom-operator', x.a, x.k.map(exprToXml));
  const declared: Record<string, string> = { ...x.xmlns };
  const prefixOf = (e: ExtraSetting): string => {
    if (e.prefix && (!e.ns || declared[e.prefix] === e.ns)) return e.prefix;
    const known = Object.entries(declared).find(([p, uri]) => uri === e.ns && p !== '');
    if (known) return known[0];
    let n = 1;
    const free = (p: string) => !(p in declared);
    let p = e.prefix && free(e.prefix) ? e.prefix : 'ext';
    while (!free(p)) p = `ext${String((n += 1))}`;
    declared[p] = e.ns;
    return p;
  };
  for (const e of x.ext ?? []) el.attributes[`${prefixOf(e)}:${e.name}`] = e.value;
  el.namespaces = declared;
  return el;
}

export function exprFromXml(el: XmlElement): Expr {
  if (isCustom(el)) return customFromXml(el);
  const a = definedAttributes(el);
  if (!isKnownOperator(el)) {
    const q = el.ns === QTI_ASI_NAMESPACE ? el.name.replace(/^qti-/, '') : qualifiedName(el);
    return { q, a, k: [], raw: cloneNode(el) };
  }
  const q = el.name.slice(PREFIX.length);
  if (q === 'base-value') return { q, a, k: [], text: textContent(el) };
  return { q, a, k: elementsOf(el).map(exprFromXml) };
}

export function exprToXml(x: Expr): XmlElement {
  if (x.raw) return cloneNode(x.raw);
  if (x.q === 'custom-operator') return customToXml(x);
  if (x.q === 'base-value') {
    const t = x.text ?? '';
    return qel(`${PREFIX}${x.q}`, x.a, t === '' ? [] : [textNode(t)]);
  }
  return qel(`${PREFIX}${x.q}`, x.a, x.k.map(exprToXml));
}
