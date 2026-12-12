import type { ControlInfo } from '../controls';

/** Control ids of the Ruby dialog (ADR 0055 part 4); the XSD paths are the elements the fields write. */
export const FORMAT_CONTROLS = {
  'format.ruby.base': {
    xsdPath: 'ruby/#text',
    labelKey: 'page.more.dialog.ruby.base',
    where: 'page',
  },
  'format.ruby.reading': {
    xsdPath: 'ruby/rt',
    labelKey: 'page.more.dialog.ruby.reading',
    where: 'page',
  },
  'format.ruby.brackets': {
    xsdPath: 'ruby/rp',
    labelKey: 'page.more.dialog.ruby.brackets',
    where: 'page',
  },
  'format.ruby.second': {
    xsdPath: 'ruby/rtc',
    labelKey: 'page.more.dialog.ruby.second',
    where: 'page',
  },
  'format.ruby.edit': {
    xsdPath: 'ruby/rt',
    labelKey: 'page.more.dialog.ruby.edit',
    where: 'properties',
  },
} as const satisfies Record<string, ControlInfo>;
