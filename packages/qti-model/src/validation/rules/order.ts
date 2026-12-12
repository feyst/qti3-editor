/**
 * CHILD-01: the children of a QTI element stand in an order the content model of the XSD allows
 * (info§5.150 for the template in the interaction markup; the model comes from the XSD itself).
 */
import { acceptsOrder, allowsChild } from '../../allows-child';
import type { XmlElement } from '../../xml/nodes';
import { QTI_ASI_NAMESPACE } from '../../namespaces';
import { defineRule } from './define';

const ref = (e: XmlElement): { name: string; ns: string } => ({
  name: e.name,
  ns: e.ns ?? QTI_ASI_NAMESPACE,
});

/**
 * Reported at the first child with which the row no longer fits, like the XSD validator does.
 * Only when every child is allowed in the parent on its own: an element that does not belong there
 * at all is `XSD.unexpected-child`, and a child that is missing is not an order problem.
 */
export const CHILD_01 = defineRule({
  id: 'CHILD-01',
  scopes: ['item', 'stimulus', 'test', 'section'],
  supersedes: ['unexpected-child'],
  messages: ['unexpected-position'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if ((el.ns ?? QTI_ASI_NAMESPACE) !== QTI_ASI_NAMESPACE) continue;
      const children = el.children.filter((c): c is XmlElement => c.kind === 'element');
      if (children.length < 2) continue;
      const path = [...[...ctx.ancestors(el)].reverse().map((a) => a.name), el.name];
      const names = children.map(ref);
      if (!names.every((n) => allowsChild(path, n))) continue;
      if (acceptsOrder(path, names)) continue;
      for (let i = 1; i < names.length; i++) {
        if (acceptsOrder(path, names.slice(0, i + 1))) continue;
        const child = children[i];
        if (child) report(child, 'unexpected-position', { child: child.name, parent: el.name });
        break;
      }
    }
  },
});
