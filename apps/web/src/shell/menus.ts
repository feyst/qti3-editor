import { type I18nKey, type KeymapEntry } from '@qti3-editor/ui';
import type { ShellEnvironment } from './env';

/**
 * The kinds of question, in the order of Insert › Question; the same choice as New in this package
 * (toetsflow-walkthrough 13). Command `insert.<kind>`, label `menu.insert.question.<kind>`.
 */
export const QUESTION_GROUPS = [
  { id: 'choose', kinds: ['multipleChoice', 'dropdown', 'hottext', 'slider'] },
  { id: 'write', kinds: ['shortAnswer', 'longAnswer'] },
  { id: 'orderMatch', kinds: ['order', 'match', 'associate', 'gapMatch'] },
  {
    id: 'picture',
    kinds: [
      'hotspot',
      'selectPoint',
      'positionObject',
      'graphicOrder',
      'graphicAssociate',
      'graphicGapMatch',
      'drawing',
    ],
  },
  { id: 'other', kinds: ['upload', 'pci', 'hintButton'] },
] as const;
export type QuestionKind = (typeof QUESTION_GROUPS)[number]['kinds'][number];
export type QuestionGroupId = (typeof QUESTION_GROUPS)[number]['id'];
/** Every kind, group by group: the order of every menu that offers them. */
export const QUESTION_KINDS: readonly QuestionKind[] = QUESTION_GROUPS.flatMap((g) => [...g.kinds]);
/** The group a kind belongs to. */
export const groupOfQuestion = (kind: QuestionKind): QuestionGroupId =>
  QUESTION_GROUPS.find((g) => (g.kinds as readonly string[]).includes(kind))?.id ?? 'other';

/**
 * Where the author is, for the menu items that say something else there: `test` is a test tab (the
 * text of its instructions and feedback). A text key in `byContext` replaces the item's own label
 * while that context is active; the command and everything else about the item stay the same.
 */
export type MenuContext = 'test';
export type Spec =
  | {
      t: 'item';
      id: string;
      key: I18nKey;
      role?: 'checkbox' | 'radio';
      byContext?: Partial<Record<MenuContext, I18nKey>>;
    }
  | { t: 'sub'; id: string; key: I18nKey; items: Spec[] }
  | { t: 'sep'; id: string };

export interface MenuSpec {
  id: string;
  key: I18nKey;
  mnemonic: string;
  items: Spec[];
}

const item = (id: string, key: I18nKey, role?: 'checkbox' | 'radio'): Spec =>
  role ? { t: 'item', id, key, role } : { t: 'item', id, key };
/** An item whose label differs per context. */
const itemIn = (
  id: string,
  key: I18nKey,
  byContext: Partial<Record<MenuContext, I18nKey>>,
): Spec => ({ t: 'item', id, key, byContext });
const sub = (id: string, key: I18nKey, items: Spec[]): Spec => ({ t: 'sub', id, key, items });
let sepCount = 0;
const sep = (): Spec => ({ t: 'sep', id: `sep-${String((sepCount += 1))}` });

/**
 * Menu content (schil.md section 4) for an environment. `env = null` returns every item of
 * every platform, used to register all command ids.
 */
export function menuSpecs(env: ShellEnvironment | null): MenuSpec[] {
  sepCount = 0;
  const all = env === null;
  const desktop = all || env.runtime === 'tauri';
  const inPlace = all || env.canSaveInPlace;
  // The macOS desktop has Settings and About in the app menu (appMenu.ts); a browser has no such menu.
  const inAppMenu = !all && env.runtime === 'tauri' && env.os === 'mac';
  const winLinuxDesktop = all || (env.runtime === 'tauri' && env.os !== 'mac');

  const file: Spec[] = [
    sub('file.newMenu', 'menu.file.newMenu.title', [
      item('file.new', 'menu.file.newMenu.item'),
      item('file.new.multipleChoice', 'menu.file.newMenu.multipleChoice'),
      item('file.new.stimulus', 'menu.file.newMenu.stimulus'),
      item('file.new.test', 'menu.file.newMenu.test'),
      item('file.new.package', 'menu.file.newMenu.emptyPackage'),
    ]),
    item('file.open', inPlace ? 'menu.file.open' : 'menu.file.openAny'),
    ...(inPlace ? [item('file.openFolder', 'menu.file.openFolder')] : []),
    sub('file.openRecent', 'menu.file.openRecent', [
      item('file.openRecent.none', 'menu.file.noRecent'),
    ]),
    sep(),
    item('file.save', inPlace ? 'menu.file.save' : 'menu.file.download'),
    ...(inPlace ? [item('file.saveAs', 'menu.file.saveAs')] : []),
    // The system's Save window cannot offer these two forms.
    ...(desktop && inPlace
      ? [
          item('file.saveAsFolder', 'menu.file.saveAsFolder'),
          item('file.saveAsSingle', 'menu.file.saveAsSingle'),
        ]
      : []),
    item('file.addToPackage', 'menu.file.addToPackage'),
    item('file.exportDelivery', 'menu.file.exportDelivery'),
    sub('file.exportMenu', 'menu.file.exportMenu.title', [
      item('file.export.item', 'menu.file.exportMenu.item'),
    ]),
    sep(),
    item('file.packageProperties', 'menu.file.packageProperties'),
    item('file.checkPackage', 'menu.file.checkPackage'),
    sep(),
    item('file.close', 'menu.file.close'),
    item('file.closePackage', 'menu.file.closePackage'),
    ...(desktop ? [item('file.newWindow', 'menu.file.newWindow')] : []),
    ...(winLinuxDesktop ? [item('file.exit', 'menu.file.exit')] : []),
  ];

  const edit: Spec[] = [
    item('edit.undo', 'menu.edit.undo'),
    item('edit.redo', 'menu.edit.redo'),
    sep(),
    item('answer.moveUp', 'menu.edit.moveUp'),
    item('answer.moveDown', 'menu.edit.moveDown'),
    sep(),
    item('edit.cut', 'menu.edit.cut'),
    item('edit.copy', 'menu.edit.copy'),
    item('edit.paste', 'menu.edit.paste'),
    item('edit.pastePlain', 'menu.edit.pastePlain'),
    sep(),
    item('edit.xml', 'menu.edit.editXml'),
    sep(),
    item('edit.find', 'menu.edit.find'),
    item('edit.findNext', 'menu.edit.findNext'),
    item('edit.findPrevious', 'menu.edit.findPrevious'),
    item('edit.replace', 'menu.edit.replace'),
    item('edit.findInPackage', 'menu.edit.findInPackage'),
    sep(),
    item('context.menu', 'menu.contextMenu'),
    ...(inAppMenu ? [] : [sep(), item('edit.settings', 'menu.edit.settings')]),
  ];

  const view: Spec[] = [
    item('view.page', 'menu.view.page'),
    item('view.structure', 'menu.view.structure'),
    item('view.xml', 'menu.view.xml'),
    item('view.scoring', 'menu.view.scoring'),
    item('view.preview', 'menu.view.preview'),
    item('view.startAgain', 'preview.startAgain'),
    item('view.backToEditing', 'preview.backToEditing'),
    item('view.sharedSheet', 'menu.view.sharedSheet'), // ---- 9 shared ----
    item('view.packageList', 'menu.view.packageList'), // ---- 10 package ----
    item('view.readAloud', 'menu.view.readAloud'), // ---- a11y speech ----
    sep(),
    sub('view.panelsMenu', 'menu.view.panelsMenu.title', [
      item('view.panels.package', 'menu.view.panelsMenu.package', 'checkbox'),
      item('view.panels.properties', 'menu.view.panelsMenu.properties', 'checkbox'),
      item('view.panels.problems', 'menu.view.panelsMenu.problems', 'checkbox'),
    ]),
    sub('view.outlineMenu', 'menu.view.outlineMenu.title', [
      item('outline.showAll', 'menu.view.outlineMenu.showAll', 'radio'),
      item('outline.showHeadings', 'menu.view.outlineMenu.showHeadings', 'radio'),
      item('outline.showSettings', 'menu.view.outlineMenu.showSettings', 'checkbox'),
    ]),
    item('view.nextRegion', 'menu.view.nextRegion'),
    item('view.previousRegion', 'menu.view.previousRegion'),
    ...(desktop
      ? [
          item('view.interfaceLarger', 'menu.view.interfaceLarger'),
          item('view.interfaceSmaller', 'menu.view.interfaceSmaller'),
          item('view.interfaceReset', 'menu.view.interfaceReset'),
        ]
      : []),
    item('view.whoSees', 'menu.view.whoSees', 'checkbox'), // ---- 5 feedback (ADR 0042) ----
    item('view.showHidden', 'menu.view.showHidden', 'checkbox'),
    item('view.showQtiNames', 'menu.view.showQtiNames', 'checkbox'),
    sub('view.themeMenu', 'menu.view.themeMenu.title', [
      item('view.theme.system', 'menu.view.themeMenu.system', 'radio'),
      item('view.theme.light', 'menu.view.themeMenu.light', 'radio'),
      item('view.theme.dark', 'menu.view.themeMenu.dark', 'radio'),
    ]),
    item('view.darkPage', 'menu.view.darkPage', 'checkbox'),
  ];

  const insert: Spec[] = [
    item('insert.picture', 'menu.insert.picture'),
    item('insert.table', 'menu.insert.table'),
    item('insert.figure', 'menu.insert.figure'),
    item('insert.equation', 'menu.insert.equation'),
    item('insert.media', 'menu.insert.media'),
    item('insert.link', 'menu.insert.link'),
    item('insert.glossary', 'menu.insert.glossary'),
    item('insert.horizontalLine', 'menu.insert.horizontalLine'),
    item('insert.lineBreak', 'menu.insert.lineBreak'),
    item('insert.include', 'menu.insert.include'), // ---- 5 include (ADR 0019) ----
    sep(),
    sub('insert.questionMenu', 'menu.insert.question.title', [
      ...QUESTION_GROUPS.flatMap((group, i) => [
        ...(i > 0 ? [sep()] : []),
        ...group.kinds.map((kind) => item(`insert.${kind}`, `menu.insert.question.${kind}`)),
      ]),
      sep(),
    ]),
    sub('insert.feedbackMenu', 'menu.insert.feedbackMenu.title', [
      item('insert.feedback.add', 'menu.insert.feedbackMenu.add'),
      item('insert.feedback.inline', 'menu.insert.feedbackMenu.inline'),
      item('insert.feedback.block', 'menu.insert.feedbackMenu.block'),
      item('insert.feedback.modal', 'menu.insert.feedbackMenu.modal'),
    ]),
    item('insert.rubric', 'menu.insert.rubric'),
    sub('insert.templateMenu', 'menu.insert.templateMenu.title', [
      item('insert.template.block', 'menu.insert.templateMenu.block'),
      item('insert.template.inline', 'menu.insert.templateMenu.inline'),
      itemIn('insert.template.printed', 'menu.insert.templateMenu.printed', {
        test: 'menu.insert.templateMenu.printedInTest',
      }),
    ]),
    sep(),
    item('insert.stimulus', 'menu.insert.stimulus'),
    item('insert.stimulus.make', 'menu.insert.stimulusMake'),
    sub('insert.moreMenu', 'menu.insert.moreMenu.title', [
      item('insert.object', 'menu.insert.moreMenu.object'),
      item('insert.customInteraction', 'menu.insert.moreMenu.custom'),
    ]),
    sub('insert.toolsMenu', 'menu.insert.toolsMenu.title', [
      item('insert.tools.calculator', 'menu.insert.toolsMenu.calculator'),
      item('insert.tools.ruler', 'menu.insert.toolsMenu.ruler'),
      item('insert.tools.protractor', 'menu.insert.toolsMenu.protractor'),
      item('insert.tools.other', 'menu.insert.toolsMenu.other'),
    ]),
  ];

  const format: Spec[] = [
    item('format.bold', 'menu.format.bold'),
    item('format.italic', 'menu.format.italic'),
    item('format.underline', 'menu.format.underline'),
    item('format.subscript', 'menu.format.subscript'),
    item('format.superscript', 'menu.format.superscript'),
    sep(),
    sub('format.styleMenu', 'menu.format.styleMenu.title', [
      item('format.style.normal', 'menu.format.styleMenu.normal'),
      item('format.style.heading', 'menu.format.styleMenu.heading'),
      item('format.style.quote', 'menu.format.styleMenu.quote'),
      item('format.style.code', 'menu.format.styleMenu.code'),
      item('format.style.address', 'menu.format.styleMenu.address'),
      item('format.style.bulleted', 'menu.format.styleMenu.bulleted'),
      item('format.style.numbered', 'menu.format.styleMenu.numbered'),
      item('format.style.definitionList', 'menu.format.styleMenu.definitionList'),
      item('format.style.indent', 'menu.format.styleMenu.indent'),
      item('format.style.outdent', 'menu.format.styleMenu.outdent'),
    ]),
    sub('format.tableMenu', 'menu.format.tableMenu.title', [
      item('format.table.rowAbove', 'menu.format.tableMenu.rowAbove'),
      item('format.table.rowBelow', 'menu.format.tableMenu.rowBelow'),
      item('format.table.columnLeft', 'menu.format.tableMenu.columnLeft'),
      item('format.table.columnRight', 'menu.format.tableMenu.columnRight'),
      sep(),
      item('format.table.deleteRow', 'menu.format.tableMenu.deleteRow'),
      item('format.table.deleteColumn', 'menu.format.tableMenu.deleteColumn'),
      sep(),
      item('format.table.selectCell', 'menu.format.tableMenu.selectCell'),
      item('format.table.selectRow', 'menu.format.tableMenu.selectRow'),
      item('format.table.selectColumn', 'menu.format.tableMenu.selectColumn'),
      item('format.table.selectTable', 'menu.format.tableMenu.selectTable'),
      sep(),
      item('format.table.merge', 'menu.format.tableMenu.merge'),
      item('format.table.mergeRight', 'menu.format.tableMenu.mergeRight'),
      item('format.table.mergeBelow', 'menu.format.tableMenu.mergeBelow'),
      item('format.table.split', 'menu.format.tableMenu.split'),
      item('format.table.headerColumn', 'menu.format.tableMenu.headerColumn'),
      item('format.table.footerRow', 'menu.format.tableMenu.footerRow'),
      sep(),
      item('format.table.delete', 'menu.format.tableMenu.delete'),
    ]),
    item('format.language', 'menu.format.language'),
    sep(),
    item('format.classes', 'menu.format.classes'),
    sub('format.speechMenu', 'menu.format.speechMenu.title', [
      item('format.speech.pronounce', 'menu.format.speechMenu.pronounce'),
      item('format.speech.pause', 'menu.format.speechMenu.pause'),
      item('format.speech.emphasis', 'menu.format.speechMenu.emphasis'),
    ]),
    item('format.screenReaderLabel', 'menu.format.screenReaderLabel'),
    // ---- ADR 0055 ---- More formatting; Old HTML at the bottom, behind no separator
    sub('format.moreMenu', 'menu.format.moreMenu.title', [
      item('format.more.abbr', 'menu.format.moreMenu.abbr', 'checkbox'),
      item('format.more.dfn', 'menu.format.moreMenu.dfn', 'checkbox'),
      item('format.more.cite', 'menu.format.moreMenu.cite', 'checkbox'),
      item('format.more.q', 'menu.format.moreMenu.q', 'checkbox'),
      item('format.more.code', 'menu.format.moreMenu.code', 'checkbox'),
      item('format.more.kbd', 'menu.format.moreMenu.kbd', 'checkbox'),
      item('format.more.samp', 'menu.format.moreMenu.samp', 'checkbox'),
      item('format.more.var', 'menu.format.moreMenu.var', 'checkbox'),
      item('format.more.bdi', 'menu.format.moreMenu.bdi', 'checkbox'),
      item('format.more.bdo', 'menu.format.moreMenu.bdo', 'checkbox'),
      item('format.more.small', 'menu.format.moreMenu.small', 'checkbox'),
      item('format.more.b', 'menu.format.moreMenu.b', 'checkbox'),
      item('format.more.i', 'menu.format.moreMenu.i', 'checkbox'),
      item('format.more.html_label', 'menu.format.moreMenu.html_label', 'checkbox'),
      item('format.more.ruby', 'menu.format.moreMenu.ruby'),
      item('format.more.collapsible', 'menu.format.moreMenu.collapsible'),
      sub('format.oldMenu', 'menu.format.moreMenu.oldMenu.title', [
        item('format.more.big', 'menu.format.moreMenu.oldMenu.big', 'checkbox'),
        item('format.more.tt', 'menu.format.moreMenu.oldMenu.tt', 'checkbox'),
        item('format.more.acronym', 'menu.format.moreMenu.oldMenu.acronym', 'checkbox'),
      ]),
    ]),
    sep(),
    item('format.makeGap', 'menu.format.makeGap'),
    item('format.makeDropdown', 'menu.format.makeDropdown'),
    item('format.makeAnswerBox', 'menu.format.makeAnswerBox'),
    item('format.makeSelectable', 'menu.format.makeSelectable'),
    sep(),
    item('format.itemStylesheets', 'menu.format.itemStylesheets'),
  ];

  const itemMenu: Spec[] = [
    item('item.check', 'menu.item.check'),
    item('item.nextProblem', 'menu.item.nextProblem'),
    item('item.previousProblem', 'menu.item.previousProblem'),
    sep(),
    item('item.changeType', 'menu.item.changeType'),
    item('item.scoring', 'menu.item.scoring'),
    item('template.draws', 'menu.item.draws'), // ---- 6 template ----
    item('template.drawAgain', 'menu.item.drawAgain'),
    item('template.show', 'menu.item.showDraw'),
    item('scoring.calculate', 'menu.item.calculateScore'),
    item('scoring.wrapRule', 'menu.item.wrapRule'),
    item('scoring.readRule', 'menu.item.readRule'),
    item('scoring.insertFunction', 'menu.item.insertFunction'),
    item('interaction.tryIt', 'menu.item.tryIt'),
    item('item.feedback', 'menu.item.feedback'),
    item('item.accessibility', 'menu.item.accessibility'),
    sep(),
    item('item.settings', 'menu.item.settings'),
    item('item.metadata', 'menu.item.metadata'),
    item('item.markDraft', 'menu.item.markDraft'),
    sep(),
    sub('item.advancedMenu', 'menu.item.advancedMenu.title', [
      item('item.advanced.variables', 'menu.item.advancedMenu.variables'),
      item('item.advanced.responseProcessing', 'menu.item.advancedMenu.responseProcessing'),
      item('item.advanced.templateProcessing', 'menu.item.advancedMenu.templateProcessing'),
      item('item.advanced.catalog', 'menu.item.advancedMenu.catalog'),
      item('item.advanced.companion', 'menu.item.advancedMenu.companion'),
    ]),
  ];

  const help: Spec[] = [
    item('help.help', 'menu.help.help'),
    item('search.open', 'menu.help.search'),
    item('help.shortcuts', 'menu.help.shortcuts'),
    item('help.spec', 'menu.help.spec'),
    // Only a desktop build with the updater (docs/release.md, ADR 0004).
    ...(all || env.updates ? [sep(), item('help.checkUpdates', 'menu.help.checkUpdates')] : []),
    ...(inAppMenu ? [] : [sep(), item('help.about', 'menu.help.about')]),
  ];

  return [
    { id: 'file', key: 'menu.file.title', mnemonic: 'F', items: file },
    { id: 'edit', key: 'menu.edit.title', mnemonic: 'E', items: edit },
    { id: 'view', key: 'menu.view.title', mnemonic: 'V', items: view },
    { id: 'insert', key: 'menu.insert.title', mnemonic: 'I', items: insert },
    { id: 'format', key: 'menu.format.title', mnemonic: 'O', items: format },
    { id: 'item', key: 'menu.item.title', mnemonic: 'T', items: itemMenu },
    { id: 'help', key: 'menu.help.title', mnemonic: 'H', items: help },
  ];
}

/** QTI element names of commands, so Alt+Q finds them on the QTI name too. */
export const COMMAND_QTI_NAMES: Readonly<Record<string, readonly string[]>> = {
  'insert.multipleChoice': ['qti-choice-interaction'],
  'insert.order': ['qti-order-interaction'],
  'insert.match': ['qti-match-interaction'],
  'insert.associate': ['qti-associate-interaction'],
  'insert.gapMatch': ['qti-gap-match-interaction', 'qti-gap-text'],
  'insert.hottext': ['qti-hottext-interaction'],
  // ---- 3b graphic ----
  'insert.hotspot': ['qti-hotspot-interaction', 'qti-hotspot-choice'],
  // ---- 3b point ----
  'insert.selectPoint': ['qti-select-point-interaction', 'qti-area-map-entry'],
  'insert.positionObject': ['qti-position-object-stage', 'qti-position-object-interaction'],
  // ---- 3b order ----
  'insert.graphicOrder': ['qti-graphic-order-interaction'],
  'insert.graphicAssociate': ['qti-graphic-associate-interaction', 'qti-associable-hotspot'],
  'insert.graphicGapMatch': ['qti-graphic-gap-match-interaction', 'qti-gap-img'], // ---- 3b graphic-gap ----
  // ---- 3c pci ----
  'insert.pci': ['qti-portable-custom-interaction'],
  'insert.object': ['object'],
  'insert.customInteraction': ['qti-custom-interaction'],
  // ---- 3c media ----
  'insert.media': ['qti-media-interaction', 'audio', 'video'],
  'insert.drawing': ['qti-drawing-interaction'],
  'insert.upload': ['qti-upload-interaction'],
  'insert.shortAnswer': ['qti-text-entry-interaction'],
  'insert.longAnswer': ['qti-extended-text-interaction'],
  'insert.slider': ['qti-slider-interaction'], // ---- 3c slider ----
  'insert.hintButton': ['qti-end-attempt-interaction'], // ---- 3c endattempt ----
  'insert.dropdown': ['qti-inline-choice-interaction'],
  'format.makeGap': ['qti-gap'],
  'format.more.abbr': ['abbr'],
  'format.more.dfn': ['dfn'],
  'format.more.cite': ['cite'],
  'format.more.q': ['q'],
  'format.more.code': ['code'],
  'format.more.kbd': ['kbd'],
  'format.more.samp': ['samp'],
  'format.more.var': ['var'],
  'format.more.bdi': ['bdi'],
  'format.more.bdo': ['bdo'],
  'format.more.small': ['small'],
  'format.more.b': ['b'],
  'format.more.i': ['i'],
  'format.more.html_label': ['label'],
  'format.more.big': ['big'],
  'format.more.tt': ['tt'],
  'format.more.acronym': ['acronym'],
  'format.more.ruby': ['ruby', 'rt', 'rp', 'rtc'],
  'format.more.collapsible': ['details', 'summary'],
  'format.makeDropdown': ['qti-inline-choice-interaction'],
  'format.makeAnswerBox': ['qti-text-entry-interaction'],
  'format.makeSelectable': ['qti-hottext'],
};

/** Every command id with its label key: all menu items, plus keymap-only commands. */
export function allCommandDefs(
  keymap: readonly KeymapEntry[],
): { id: string; labelKey: I18nKey }[] {
  const defs = new Map<string, I18nKey>();
  const walk = (specs: Spec[]) => {
    for (const spec of specs) {
      if (spec.t === 'item') defs.set(spec.id, spec.key);
      else if (spec.t === 'sub') walk(spec.items);
    }
  };
  for (const menu of menuSpecs(null)) walk(menu.items);
  for (const entry of keymap) if (!defs.has(entry.id)) defs.set(entry.id, entry.i18n);
  const extras: [string, I18nKey][] = [
    ['context.markCorrect', 'context.markCorrect'],
    ['context.addAnswer', 'context.addAnswer'],
  ];
  for (const [id, key] of extras) if (!defs.has(id)) defs.set(id, key);
  return [...defs].map(([id, labelKey]) => ({ id, labelKey }));
}

/** The contexts the menus are in for the view of the active document. */
export const menuContextsOf = (view: string | undefined): readonly MenuContext[] =>
  view === 'test' ? ['test'] : [];

/** The label key of an item here: the one of the first active context that has its own, else its own. */
export function labelKeyOf(
  spec: { key: I18nKey; byContext?: Partial<Record<MenuContext, I18nKey>> },
  contexts: readonly MenuContext[],
): I18nKey {
  for (const context of contexts) {
    const own = spec.byContext?.[context];
    if (own) return own;
  }
  return spec.key;
}
