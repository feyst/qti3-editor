import type { CommandResult, PageCommandId } from '@qti3-editor/editor';
import { editorT } from './editorTexts';
import type { ShellController } from './controller';
import { flowPlane } from './flowPlane';
import { pageEntryReason } from './menuOpens';
import type { Doc } from './store';

/**
 * Insert and Make commands that depend on the cursor: the page says whether they work here and,
 * when not, why (vlak.md section 2: disabled, with the reason). The menu shows the reason under
 * the item; Enter on the item says it through the status region.
 */
export interface GalleryEntry {
  readonly command: PageCommandId;
  readonly args?: Record<string, unknown>;
}

const insert = (kind: string): GalleryEntry => ({ command: 'insert.interaction', args: { kind } });

export const GALLERY: Readonly<Record<string, GalleryEntry>> = {
  'insert.order': insert('order'),
  'insert.match': insert('match'),
  'insert.associate': insert('associate'),
  'insert.gapMatch': insert('gap-match'),
  'insert.hottext': insert('hottext'),
  // ---- 3b graphic ----
  'insert.hotspot': insert('hotspot'),
  // ---- 3b point ----
  'insert.selectPoint': insert('select-point'),
  'insert.positionObject': insert('position-object'),
  // ---- 3b order ----
  'insert.graphicOrder': insert('graphic-order'),
  'insert.graphicAssociate': insert('graphic-associate'),
  'insert.graphicGapMatch': insert('graphic-gap-match'), // ---- 3b graphic-gap ----
  // ---- 3c pci ----
  'insert.pci': insert('pci'),
  'insert.shortAnswer': insert('text-entry'),
  'insert.dropdown': insert('inline-choice'),
  'insert.longAnswer': insert('extended-text'),
  'insert.slider': insert('slider'), // ---- 3c slider ----
  'insert.hintButton': insert('end-attempt'), // ---- 3c endattempt ----
  // ---- 3c more (ADR 0049 section 1, ADR 0047 section 1) ----
  'insert.object': { command: 'insert.object' },
  'insert.customInteraction': insert('custom'),
  // ---- 3c media ----
  'insert.media': insert('media'),
  'insert.drawing': insert('drawing'),
  'insert.upload': insert('upload'),
  'format.table.rowAbove': { command: 'table.insertRow', args: { where: 'above' } },
  'format.table.rowBelow': { command: 'table.insertRow', args: { where: 'below' } },
  'format.table.columnLeft': { command: 'table.insertColumn', args: { where: 'left' } },
  'format.table.columnRight': { command: 'table.insertColumn', args: { where: 'right' } },
  'format.table.deleteRow': { command: 'table.deleteRow' },
  'format.table.deleteColumn': { command: 'table.deleteColumn' },
  'format.table.selectCell': { command: 'table.selectCell' },
  'format.table.selectRow': { command: 'table.selectRow' },
  'format.table.selectColumn': { command: 'table.selectColumn' },
  'format.table.selectTable': { command: 'table.selectTable' },
  'format.table.merge': { command: 'table.merge' },
  'format.table.mergeRight': { command: 'table.mergeRight' },
  'format.table.mergeBelow': { command: 'table.mergeBelow' },
  'format.table.split': { command: 'table.split' },
  'format.table.headerColumn': { command: 'table.setHeaderColumn' },
  'format.table.footerRow': { command: 'table.setFooter' },
  'format.table.delete': { command: 'table.delete' },
  'format.makeGap': { command: 'make.gap' },
  'format.more.abbr': { command: 'mark.abbr' },
  'format.more.dfn': { command: 'mark.dfn' },
  'format.more.cite': { command: 'mark.cite' },
  'format.more.q': { command: 'mark.q' },
  'format.more.code': { command: 'mark.code' },
  'format.more.kbd': { command: 'mark.kbd' },
  'format.more.samp': { command: 'mark.samp' },
  'format.more.var': { command: 'mark.var' },
  'format.more.bdi': { command: 'mark.bdi' },
  'format.more.bdo': { command: 'mark.bdo' },
  'format.more.small': { command: 'mark.small' },
  'format.more.b': { command: 'mark.b' },
  'format.more.i': { command: 'mark.i' },
  'format.more.html_label': { command: 'mark.html_label' },
  'format.more.big': { command: 'mark.big' },
  'format.more.tt': { command: 'mark.tt' },
  'format.more.acronym': { command: 'mark.acronym' },
  'format.more.ruby': { command: 'insert.ruby' },
  'format.more.collapsible': { command: 'insert.collapsible' },
  'insert.horizontalLine': { command: 'insert.horizontalLine' },
  'format.makeDropdown': { command: 'make.dropdown' },
  'format.makeAnswerBox': { command: 'make.answerBox' },
  'format.makeSelectable': { command: 'make.hottext' },
};

/** Commands outside the gallery that a flow plane has to answer too (questions, feedback, instructions). */
const FLOW_EXTRA: Readonly<Record<string, GalleryEntry>> = {
  'insert.multipleChoice': { command: 'insert.choice' },
  'insert.feedback.block': { command: 'insert.feedbackBlock' },
  'insert.feedback.inline': { command: 'insert.feedbackInline' }, // ---- 5 feedback ----
  'insert.feedback.add': { command: 'insert.feedbackBlock' }, // ---- 5 feedback ----
  'insert.include': { command: 'insert.include' }, // ---- 5 include ----
  'insert.rubric': { command: 'insert.rubricBlock' },
  'insert.template.printed': { command: 'insert.printedVariable' },
};

/**
 * The page's answer for a gallery command at the cursor; `null` when the page is not shown. While
 * a flow plane is open the answer is the plane's (no questions, feedback or instructions in it).
 */
export function galleryCheck(
  controller: ShellController,
  doc: Doc | null,
  id: string,
): CommandResult | null {
  const plane = flowPlane.current();
  const flowEntry = GALLERY[id] ?? FLOW_EXTRA[id];
  if (plane && flowEntry) return plane.editor.can(flowEntry.command, flowEntry.args);
  const entry = GALLERY[id];
  if (!entry || !doc || doc.view !== 'page') return null;
  const editor = controller.page.editor(doc.id);
  if (!editor) return null;
  return editor.can(entry.command, entry.args);
}

/** The translated reason a gallery command is disabled now, or `null`. */
export function galleryReason(
  controller: ShellController,
  doc: Doc | null,
  id: string,
): string | null {
  const check = galleryCheck(controller, doc, id);
  if (check) return check.ok ? null : editorT(check.reasonKey);
  return pageEntryReason(controller, doc, id);
}
