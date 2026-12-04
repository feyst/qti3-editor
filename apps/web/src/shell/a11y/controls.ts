import { GENERAL_ARIA, type AriaName } from '@qti3-editor/editor';
import type { ControlInfo } from '../controls';

/**
 * Control ids of the accessibility check, alt text and ARIA (ADR 0043), spread into `CONTROLS`.
 * One control per `aria-*` attribute (ADR 0008): `page.ariaLive` and `page.ariaHidden` are the two
 * dedicated rows, `page.aria.<name>` the other 42 of the general list.
 */
type GeneralName = Exclude<AriaName, 'label' | 'describedby' | 'live' | 'hidden'>;

const general = Object.fromEntries(
  GENERAL_ARIA.map((a): [string, ControlInfo] => [
    `page.aria.${a.name}`,
    {
      xsdPath: `p/@aria-${a.name}`,
      labelKey: `page.aria.attr.${a.name}` as ControlInfo['labelKey'],
      where: 'accessibility',
    },
  ]),
) as Record<`page.aria.${GeneralName}`, ControlInfo>;

export const A11Y_CONTROLS = {
  ...general,
  'page.ariaLive': {
    xsdPath: 'p/@aria-live',
    labelKey: 'page.aria.live',
    where: 'accessibility',
  },
  'page.ariaHidden': {
    xsdPath: 'p/@aria-hidden',
    labelKey: 'page.aria.hidden',
    where: 'accessibility',
  },
  'page.contentRole': {
    xsdPath: 'p/@data-qti-a11y-content-role',
    labelKey: 'page.aria.contentRole',
    where: 'accessibility',
  },
  'page.image.longDescription': {
    xsdPath: 'qti-card/@support',
    labelKey: 'page.a11y.alt.longDescription',
    where: 'accessibility',
  },
  'page.image.longDescriptionOpen': {
    xsdPath: 'qti-card/@support',
    labelKey: 'page.a11y.alt.longDescription',
    where: 'accessibility',
  },
  'check.setLanguage': {
    xsdPath: 'qti-assessment-item/@xml:lang',
    labelKey: 'page.a11y.fix.languageLabel',
    where: 'accessibility',
  },
} as const satisfies Record<string, ControlInfo>;
