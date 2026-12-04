import { QTI_ASI_NAMESPACE, rp, textContent, type XmlElement } from '@qti3-editor/qti-model';
import type { Expr } from './expr';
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

export function exprFromXml(el: XmlElement): Expr {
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
  if (x.q === 'base-value') {
    const t = x.text ?? '';
    return qel(`${PREFIX}${x.q}`, x.a, t === '' ? [] : [textNode(t)]);
  }
  return qel(`${PREFIX}${x.q}`, x.a, x.k.map(exprToXml));
}
