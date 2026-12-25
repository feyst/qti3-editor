import type { ControlInfo } from '../controls';

/** Control ids of the Ruby dialog (ADR 0055 part 4); the XSD paths are the elements the fields write. */
export const FORMAT_CONTROLS = {
  'format.link.text': {
    xsdPath: 'a/#text',
    labelKey: 'page.link.dialog.text',
    where: 'page',
  },
  'page.image.width': {
    xsdPath: 'img/@width',
    labelKey: 'page.pictureWidth',
    where: 'page',
  },
  'page.image.height': {
    xsdPath: 'img/@height',
    labelKey: 'page.pictureHeight',
    where: 'page',
  },
  'format.table.rows': {
    xsdPath: 'table/tbody/tr',
    labelKey: 'page.table.dialog.rows',
    where: 'page',
  },
  'format.table.columns': {
    xsdPath: 'tr/td',
    labelKey: 'page.table.dialog.columns',
    where: 'page',
  },
  'format.table.header': {
    xsdPath: 'table/thead/tr/th',
    labelKey: 'page.table.dialog.header',
    where: 'page',
  },
  'format.table.bordered': {
    xsdPath: 'table/@class',
    labelKey: 'page.table.dialog.bordered',
    where: 'page',
  },
  'format.table.caption': {
    xsdPath: 'table/caption',
    labelKey: 'page.table.dialog.caption',
    where: 'page',
  },
  'page.table.header': {
    xsdPath: 'table/thead',
    labelKey: 'page.props.table.header',
    where: 'properties',
  },
  'page.table.footer': {
    xsdPath: 'table/tfoot',
    labelKey: 'page.props.table.footer',
    where: 'properties',
  },
  'page.table.bordered': {
    xsdPath: 'table/@class',
    labelKey: 'page.props.table.bordered',
    where: 'properties',
  },
  'page.table.caption': {
    xsdPath: 'table/caption',
    labelKey: 'page.props.table.caption',
    where: 'properties',
  },
  'page.table.td.colspan': {
    xsdPath: 'td/@colspan',
    labelKey: 'page.props.table.colspan',
    where: 'properties',
  },
  'page.table.td.rowspan': {
    xsdPath: 'td/@rowspan',
    labelKey: 'page.props.table.rowspan',
    where: 'properties',
  },
  'page.table.th.colspan': {
    xsdPath: 'th/@colspan',
    labelKey: 'page.props.table.colspan',
    where: 'properties',
  },
  'page.table.th.rowspan': {
    xsdPath: 'th/@rowspan',
    labelKey: 'page.props.table.rowspan',
    where: 'properties',
  },
  'page.table.merge': {
    xsdPath: 'td/@colspan',
    labelKey: 'page.props.table.merge',
    where: 'properties',
  },
  'page.table.mergeRight': {
    xsdPath: 'td/@colspan',
    labelKey: 'page.props.table.mergeRight',
    where: 'properties',
  },
  'page.table.mergeBelow': {
    xsdPath: 'td/@rowspan',
    labelKey: 'page.props.table.mergeBelow',
    where: 'properties',
  },
  'page.table.split': {
    xsdPath: 'td/@colspan',
    labelKey: 'page.props.table.split',
    where: 'properties',
  },
  'page.table.headerColumn': {
    xsdPath: 'tbody/tr/th',
    labelKey: 'page.props.table.headerColumn',
    where: 'properties',
  },
  'page.table.colgroup.add': {
    xsdPath: 'table/colgroup',
    labelKey: 'page.props.table.colgroupAdd',
    where: 'properties',
  },
  'page.table.colgroup.remove': {
    xsdPath: 'table/colgroup',
    labelKey: 'page.props.table.colgroupRemove',
    where: 'properties',
  },
  'page.table.colgroup.span': {
    xsdPath: 'colgroup/@span',
    labelKey: 'page.props.table.colgroupSpan',
    where: 'properties',
  },
  'page.table.colgroup.width': {
    xsdPath: 'colgroup/@class',
    labelKey: 'page.props.table.width',
    where: 'properties',
  },
  'page.table.col.width': {
    xsdPath: 'col/@class',
    labelKey: 'page.props.table.colWidth',
    where: 'properties',
  },
  'page.table.col.add': {
    xsdPath: 'colgroup/col',
    labelKey: 'page.props.table.colAdd',
    where: 'properties',
  },
  'page.table.col.remove': {
    xsdPath: 'colgroup/col',
    labelKey: 'page.props.table.colRemove',
    where: 'properties',
  },
  'page.table.col.span': {
    xsdPath: 'col/@span',
    labelKey: 'page.props.table.colSpan',
    where: 'properties',
  },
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
