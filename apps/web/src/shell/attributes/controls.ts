import type { ControlInfo } from '../controls';
import { attributeControlId, SHARED_ATTRIBUTE_NAMES } from './names';
import { OWN_ATTRIBUTES, ownControlId, ownLabelKey } from './own';

/**
 * Control ids of the shared attributes section of Properties, spread into `CONTROLS`: one per
 * shared attribute name of the XSD (`id`, `class`, `lang`, `dir`, `role`, `aria-*`, `data-ssml`, ...),
 * and the two fields of the free `data-*` attributes. The element in `xsdPath` is `*`: the same
 * control sets the attribute on every element that takes it (`attributesOf` of the model decides).
 */
export const SHARED_ATTRIBUTE_CONTROLS: Record<`page.attr.${string}`, ControlInfo> = {
  ...Object.fromEntries(
    SHARED_ATTRIBUTE_NAMES.map((name): [string, ControlInfo] => [
      attributeControlId(name),
      {
        xsdPath: `*/@${name}`,
        labelKey: `page.attr.label.${name}` as ControlInfo['labelKey'],
        where: 'accessibility',
      },
    ]),
  ),
  'page.attr.scope': {
    xsdPath: '*/@*',
    labelKey: 'page.attr.scope',
    where: 'accessibility',
  },
  'page.attr.data-name': {
    xsdPath: '*/@data-*',
    labelKey: 'page.attr.dataName',
    where: 'accessibility',
  },
  'page.attr.data-value': {
    xsdPath: '*/@data-*',
    labelKey: 'page.attr.dataValue',
    where: 'accessibility',
  },
  'page.attr.data-add': {
    xsdPath: '*/@data-*',
    labelKey: 'props.list.addAny',
    where: 'accessibility',
  },
  'page.attr.data-remove': {
    xsdPath: '*/@data-*',
    labelKey: 'props.list.deleteNamed',
    where: 'accessibility',
  },
};

/**
 * Control ids of the "Specific to this element" rows (ADR 0055): one per own attribute of an HTML
 * element of the content, except where another control already sets that attribute (its `xsdPath` is
 * the same). So no attribute has two controls, and an attribute that gets a row of its own later
 * disappears from here without a change to this file.
 */
export function ownAttributeControls(
  base: Readonly<Record<string, ControlInfo>>,
): Record<`page.own.${string}`, ControlInfo> {
  const taken = new Set(Object.values(base).map((c) => c.xsdPath));
  return Object.fromEntries(
    OWN_ATTRIBUTES.filter(({ element, name }) => !taken.has(`${element}/@${name}`)).map(
      ({ element, name }): [string, ControlInfo] => [
        ownControlId(element, name),
        {
          xsdPath: `${element}/@${name}`,
          labelKey: ownLabelKey(element, name) as ControlInfo['labelKey'],
          where: 'properties',
        },
      ],
    ),
  );
}
