import type { ControlInfo } from '../controls';
import { attributeControlId, SHARED_ATTRIBUTE_NAMES } from './names';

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
};
