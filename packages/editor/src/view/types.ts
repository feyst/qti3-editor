import type { FindOptions, ItemDocument, XmlNode } from '@qti3-editor/qti-model';
import type { FindMarks, PageFindResult } from './find';
import type { FlowUse } from '../page/flowUse';
import type { Node as PMNode } from '@tiptap/pm/model';
import type { EditorState, Transaction } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import type { PageFlag } from './decorations';
import type { InsertCheck } from '../page/insertRules';
import type { PasteSummary } from '../page/paste';
import type { PageProblem } from '../page/problems';
import type { Situation } from '../page/show';
import type { MenuEntry } from './interactions/kind';
import type { CatalogTarget } from '../a11y/catalogBody';
import type { MoreMark } from '../format/more';

/**
 * Contract between the page engine (`createPageEditor`), the plugin/command modules and the app
 * (apps/web). The engine knows no React and no i18n instance: texts go through `Translate`
 * (i18n keys `editor.page.*`, `editor.paste.*`), everything the app has to show or open goes
 * through callbacks.
 */

export type Translate = (key: string, params?: Record<string, string | number>) => string;

/** What the cursor is on, for Properties, the breadcrumb and the context toolbar. */
export interface PageSelectionInfo {
  /** `text`: caret or range; `block`: a node selection on a top-level block; `atom`: a node selection on an inline atom. */
  kind: 'text' | 'block' | 'atom';
  /** Node type name of the selected node, or of the textblock around the caret. */
  nodeType: string;
  /** Position of that node in the document. */
  pos: number;
  /** Node type names from the top-level block down to `nodeType`. */
  path: readonly string[];
  /** Top-level block index and the block count. */
  blockIndex: number;
  blockCount: number;
  /** Names of the marks on the selection (`strong`, `abbr`, ...), for the checkmarks of Format. */
  marks?: readonly string[];
}

export type DialogRequest =
  /** 3b: the picture (and its description, never "decorative") a graphic object needs first. */
  | {
      kind: 'graphicImage';
      /** Kind id of the question to insert (`hotspot`, ...), or `change` for an object that has one. */
      interaction: string;
      mode: 'insert' | 'change';
      pos: number | null;
      src: string;
      alt: string;
      width: number;
      height: number;
    }
  | { kind: 'changeType'; pos: number }
  /** ADR 0055: the value a quotation (its source) or a direction override asks for. */
  | { kind: 'markDetail'; mark: 'q' | 'bdo' }
  /** ADR 0055: the ruby annotation; `pos` is the one to change, `null` a new one at the cursor. */
  | { kind: 'ruby'; pos: number | null; base: string }
  /** Insert › Link… (Ctrl+K): the address of the range; an empty range is a new link with its words. */
  /** Insert › Table…: rows, columns, a header row and a caption. */
  | { kind: 'table' }
  | { kind: 'link'; from: number; to: number; href: string; text: string; exists: boolean }
  /** ADR 0042: the *Where* / *When* dialog of Ctrl+Shift+F. */
  | { kind: 'feedback'; where?: 'popup' }
  | { kind: 'include' }
  /** ADR 0043: alternatives, glossary or translations of the selected words or block. */
  | {
      kind: 'catalog';
      mode: 'alternative' | 'glossary' | 'translate';
      target: CatalogTarget;
      /** Alternative mode: the support to edit; without it a new alternative is made. */
      support?: string;
    }
  // ---- a11y speech (ADR 0043) ----
  /** Shift+F10 on words: *How … sounds…* or *Language of …* for the range `from`–`to`. */
  | { kind: 'speech'; mode: 'sounds' | 'language'; from: number; to: number; text: string }
  // ---- a11y check (ADR 0043) ----
  /** Shift+F10 on a picture: its card `long-description` (a thin adapter, one place to replace). */
  | { kind: 'longDescription'; pos: number }
  // ---- 6 template (ADR 0045) ----
  /** Ctrl+F9: a `qti-printed-variable` at `from`; with `text`, the selected words become the variable. */
  | { kind: 'templateValue'; from: number; to: number; text: string }
  /** A text shown only when a condition holds: a block after the cursor, or the selected words. */
  | { kind: 'templateText'; mode: 'block' | 'inline'; from: number; to: number; text: string }
  // ---- 3c pci ----
  /** Flow content of a test: choose the outcome a printed variable shows, then run `insert.printedVariable`. */
  | { kind: 'flowPrinted'; outcomes: readonly string[] }
  | { kind: 'pciInsert' }
  /** ADR 0049 section 1: Insert > More > Embedded object (old)... */
  | { kind: 'objectInsert' }
  /** ADR 0047 section 1: Insert > More > Custom interaction (deprecated)... */
  | { kind: 'customInsert' }
  // ---- 3c media ----
  | { kind: 'interactionFile'; which: 'media' | 'drawing' }
  | { kind: 'formula'; mode: 'insert' | 'edit'; pos: number | null; mathml: string; spoken: string }
  | {
      kind: 'image';
      mode: 'insert' | 'edit';
      pos: number | null;
      src: string;
      alt: string;
      decorative: boolean;
      /** The size in pixels the picture has now (`''`: its own size). */
      width?: string;
      height?: string;
      /** The picture goes into the answer or option `id` of the interaction at `pos` (ux-jury P1-1). */
      into?: { pos: number; id: string };
    };

/** State of the paste report bar (vlak.md section 7.4). `null` hides it. */
export interface PasteReportState {
  summary: PasteSummary;
  /** `true` after a paste that can still be undone with {@link PageEditor.undoPaste}. */
  canUndo: boolean;
  /** Number of pictures still without a description. */
  needDescription: number;
}

export interface PageEditorCallbacks {
  /** Text for the polite `role=status` region of the page (already translated). */
  announce(text: string): void;
  /** A short message for the status bar, e.g. the reason an insertion is refused. */
  status(text: string): void;
  /** The document changed; `tr.docChanged` is `true`, selection-only changes do not call this. */
  onChange(doc: PMNode, tr: Transaction): void;
  /** The selection moved (also after a document change). */
  onSelection(info: PageSelectionInfo): void;
  onPasteReport(report: PasteReportState | null): void;
  /** The engine wants a dialog (Alt+= for formula, Enter on a formula or picture). */
  requestDialog(request: DialogRequest): void;
  /** `Shift+F10` / Menu key / *Properties* in the block menu: the app opens its menu or panel. */
  requestBlockMenu(info: PageSelectionInfo, anchor: HTMLElement | null): void;
  /** `Tab` past the last object, or `Shift+Tab` before the first: move to the next F6 stop. */
  requestLeave(direction: 1 | -1): void;
  /** The "Show everything" button line switched the sheet back to Author; update the Show as list. */
  requestSituation?(situation: Situation): void;
}

export interface PageEditorOptions {
  item: ItemDocument;
  /** Flow content only: what holds the `qti-catalog-info` of the text (the stimulus, the item). */
  catalogItem?: () => ItemDocument;
  t: Translate;
  /** Language of the item (`xml:lang`); a pasted `lang` equal to it is dropped. */
  itemLanguage: string;
  callbacks: PageEditorCallbacks;
  /** Accessible name of the sheet (`aria-label`). */
  label: string;
  /** Id of the element that holds the keyboard help (`aria-describedby`). */
  describedBy: string;
  margin?: boolean;
  /**
   * Flow content without questions: `item` is a pseudo item whose body holds the flow nodes (see
   * `flowItem`). Insert and paste refuse questions, feedback and instructions with one sentence,
   * and `currentFlow()` returns the nodes. Without it the page edits an item.
   */
  use?: FlowUse;
  /**
   * Flow content of a test (rubric, test feedback): the identifiers of the test's outcomes, the
   * choices of *Insert › Printed variable* (`insert.printedVariable`, impl§4.8.4). A stimulus has no
   * variables and never offers it.
   */
  outcomes?: readonly string[];
  situation?: Situation;
  /** Restore an earlier state, e.g. after switching tabs; defaults to a state made from `item`. */
  state?: EditorState;
  // ---- 3c pci ----
  /** Result of the check on opening (overige.md 6.2); put in the state of every PCI. */
  pciCheck?: import('./pciCheck').PciOpenCheck;
}

/** Commands the app can run; each returns the check that explains a refusal. */
export type PageCommandId =
  | 'insert.choice'
  | 'insert.interaction'
  | 'interaction.changeType'
  | 'insert.formula'
  | 'insert.image'
  | 'insert.object'
  | 'insert.feedbackBlock'
  | 'insert.feedbackInline'
  | 'insert.include'
  | 'insert.rubricBlock'
  | 'insert.printedVariable'
  | 'insert.afterBlock'
  | 'heading.1'
  | 'heading.2'
  | 'heading.3'
  | 'paragraph'
  | 'link.edit'
  | 'insert.table'
  | 'table.insertRow'
  | 'table.insertColumn'
  | 'table.deleteRow'
  | 'table.deleteColumn'
  | 'table.delete'
  | 'table.setHeader'
  | 'table.setFooter'
  | 'table.setCaption'
  | 'table.setScope'
  | 'table.setBorders'
  | 'table.selectTable'
  | 'table.selectCell'
  | 'table.selectRow'
  | 'table.selectColumn'
  | 'table.merge'
  | 'table.clearCells'
  | 'table.setSpan'
  | 'table.mergeRight'
  | 'table.mergeBelow'
  | 'table.split'
  | 'table.setHeaderColumn'
  | 'table.setColgroups'
  | 'list.bulleted'
  | 'list.numbered'
  | 'list.indent'
  | 'list.outdent'
  | 'mark.strong'
  | 'mark.em'
  | 'mark.underline'
  | 'mark.sub'
  | 'mark.sup'
  | 'mark.link'
  | `mark.${MoreMark}`
  | 'insert.collapsible'
  | 'insert.horizontalLine'
  | 'insert.lineBreak'
  | 'insert.figure'
  | 'style.definitionList'
  | 'style.quote'
  | 'style.address'
  | 'style.code'
  | 'insert.ruby'
  | 'block.moveUp'
  | 'block.moveDown'
  | 'block.delete'
  | 'block.select'
  | 'block.enter'
  | 'interaction.tryIt'
  | 'graphic.setPicture'
  | 'answer.setPicture'
  | 'make.gap'
  | 'make.hottext'
  | 'make.dropdown'
  | 'make.answerBox'
  | 'make.plainText'
  | 'paste.keepTextOnly'
  | 'paste.undo';

/** An insert refusal, or a command-specific refusal (for example MathML that is not well-formed). */
export type CommandResult = InsertCheck | { ok: false; ruleId?: undefined; reasonKey: string };

export interface PageEditor {
  readonly view: EditorView;
  /** The item with its body written back from the current document (the Save path). */
  currentItem(): ItemDocument;
  /** The use this page was made for (flow content), or `null` for an item page. */
  readonly use: FlowUse | null;
  /** The choices of the printed-variable list (see `PageEditorOptions.outcomes`). */
  readonly outcomes: readonly string[];
  /** Flow content: the nodes written back from the current document (explicit `<p>` for a stimulus). */
  currentFlow(): XmlNode[];
  /** Replaces the item the body is written into (the scoring view edits what is outside the body). */
  setBaseItem(item: ItemDocument): void;
  /** The same, with the problems of the validation layer mapped to places in the page. */
  problems(): PageProblem[];
  /**
   * Runs a command; `{ ok: false }` has the rule and reason. Never throws for a refusal. With
   * `markId` its change carries a journal mark of that id (ADR 0062 §2c).
   */
  run(id: PageCommandId, args?: Record<string, unknown>, opts?: { markId?: string }): CommandResult;
  /** Whether the command would run here, without running it. */
  can(id: PageCommandId, args?: Record<string, unknown>): CommandResult;
  setSituation(situation: Situation): void;
  setMargin(on: boolean): void;
  /** Show hidden: blocks the situation hides stay on the page, marked as hidden (ADR 0052). */
  setShowHidden(on: boolean): void;
  /**
   * Find (ADR 0061): the matches of the model in the page as it is now, each with its place, in
   * the reading order of the page. No change of the document or the selection.
   */
  find(query: string, options?: FindOptions): PageFindResult;
  /** Marks the results of Find, or none (`null`). The marks follow the text through a change. */
  setFindMarks(marks: FindMarks | null): void;
  /** Brings a place of the page into view without moving the selection or the focus. */
  reveal(pos: number): void;
  /**
   * The problems of the objects on the page. Each object shows a flag for its first problem
   * (interacties.md 1.1). No document change; positions follow the document.
   */
  setProblems(list: readonly PageFlag[]): void;
  /** Sets attributes on the node at `pos` (Properties). One transaction. */
  setNodeAttrs(pos: number, attrs: Record<string, unknown>): boolean;
  /** Moves the DOM focus into the sheet (R3: `view.dom.focus()`), restoring the selection. */
  focus(): void;
  dismissPasteReport(): void;
  undoPaste(): void;
  describePicture(pos: number): void;
  /** Says something through the page's status region. */
  announce(text: string): void;
  /**
   * The items of the object menu for the node at `pos` (a block, an object, or a row, word, gap or
   * chip inside one: `anchor` is the control the menu was opened on, `null` for the object).
   */
  menuFor(pos: number, anchor: Element | null): MenuEntry[];
  destroy(): void;
}
