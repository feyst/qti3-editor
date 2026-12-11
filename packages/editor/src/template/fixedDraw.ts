import { rp, type ItemDocument, type XmlElement } from '@qti3-editor/qti-model';
import { elementsOf, qel, textNode } from '../scoring/xmlUtil';
import { templateProcessingOf } from './variables';

type Value = rp.Value;

/** A value as an expression that gives exactly that value. */
function literal(value: Value): XmlElement {
  if (value === null) return qel('qti-null');
  if (value.cardinality === 'record')
    return qel(
      'qti-record',
      {},
      Object.entries(value.value).map(([field, v]) =>
        qel('qti-field-value', { 'field-identifier': field }, [
          qel('qti-base-value', { 'base-type': v.baseType }, [
            textNode(rp.formatScalar(v.baseType, v.value)),
          ]),
        ]),
      ),
    );
  const base = (v: rp.Scalar) =>
    qel('qti-base-value', { 'base-type': value.baseType }, [
      textNode(rp.formatScalar(value.baseType, v)),
    ]);
  if (value.cardinality === 'single') return base(value.value);
  return qel(
    value.cardinality === 'ordered' ? 'qti-ordered' : 'qti-multiple',
    {},
    value.value.map((v) => base(v)),
  );
}

/**
 * The item with the values of one draw written out (ADR 0045, Try it with a draw): the template
 * processing is replaced by one rule per variable and per correct answer that sets what the draw
 * had. A player then shows exactly this draw, whatever it would draw itself. Rules that set a
 * starting value (`qti-set-default-value` at the top level) stay; conditions and constraints go,
 * because their outcome is already in the values.
 *
 * Only `values` and `correct` are read, so the values of a running session can be given as well as
 * a draw of the table. For the preview only: this is never what the editor saves.
 */
export function withFixedDraw(
  item: ItemDocument,
  draw: Pick<rp.Draw, 'values' | 'correct'>,
): ItemDocument {
  const tp = templateProcessingOf(item.root);
  if (!tp) return item;
  const declared = new Set(
    elementsOf(item.root)
      .filter((c) => c.name === 'qti-template-declaration')
      .map((c) => c.attributes['identifier'] ?? ''),
  );
  const rules: XmlElement[] = [];
  for (const [id, value] of Object.entries(draw.values)) {
    // A record cannot be written as an expression in template processing; it keeps its default.
    if (!declared.has(id) || value?.cardinality === 'record') continue;
    rules.push(qel('qti-set-template-value', { identifier: id }, [literal(value)]));
  }
  for (const [id, value] of Object.entries(draw.correct))
    rules.push(qel('qti-set-correct-response', { identifier: id }, [literal(value)]));
  rules.push(...elementsOf(tp).filter((r) => r.name === 'qti-set-default-value'));
  const fixed = { ...tp, children: rules };
  const root = {
    ...item.root,
    children: item.root.children.map((c) => (c === tp ? fixed : c)),
  };
  return { ...item, root };
}
