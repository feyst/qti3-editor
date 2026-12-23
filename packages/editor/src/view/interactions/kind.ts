import type { ItemDocument, XmlElement } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import type { Transaction } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import type { CommandEnv } from '../commands';
import type { CommandResult, DialogRequest, Translate } from '../types';

/**
 * An interaction kind: everything the page knows about one `qti-*-interaction`. A kind is a
 * plain object in the registry; the node view of `interaction` / `interaction_inline` finds it by
 * element name and lets it render its own rows, key and footer (interacties.md section 1.1).
 *
 * The XML of the interaction stays the one source of truth (lossless, ADR 0002); the correct
 * response lives next to it as `key` (lexical `qti-value` list) so one undo step takes back both.
 */

export type Cardinality = 'single' | 'multiple' | 'ordered';

/** What the response declaration of an interaction has to look like (BIND-02/03, interacties §1.4). */
export interface Binding {
  baseType: string;
  cardinality: Cardinality;
}

/** A change a kind asks for. The node view makes it one transaction. */
export interface EditChange {
  xml?: XmlElement;
  key?: string[];
  /** Editor-only state (`maxSource`, `checkOrder`); merged. */
  state?: Record<string, unknown>;
  /** Said through the page's status region. */
  announce?: string;
  /** Start a new undo step (structural changes); typing merges. */
  step?: boolean;
  /** CSS selector inside the object to focus after the change was drawn. */
  focus?: string;
}

/** What `render` gets; it is the whole interface between a kind and the page. */
export interface RenderContext {
  t: Translate;
  xml: XmlElement;
  /** Correct response (lexical values); `[]` when none is set yet. */
  key: readonly string[];
  /** Editor-only state of the object (`maxSource`, `checkOrder`). */
  state: Readonly<Record<string, unknown>>;
  /** Applies a change as one transaction and draws it. */
  edit(change: EditChange): void;
  announce(text: string): void;
  /** Esc on a control: select the object and put the focus on it (R4). */
  selectObject(): void;
  /** Enter on the last empty row: put the cursor in the block after the object. */
  leaveAfter(): void;
  /** Shift+F10 on a control. */
  openMenu(anchor: HTMLElement): void;
  /** Opens the Picture dialog for the answer or option `id` (ux-jury P1-1). */
  pickPicture?(id: string): void;
  /** Unique per object, for ids of its controls. */
  uid: string;
  /** The item as Save would write it now (the score of Try it comes from it). */
  item?: () => ItemDocument;
  // ---- 3c endattempt ----
  /** The page document (inline kinds): for what lives outside the object, such as its hint block. */
  doc?: () => PMNode;
  /**
   * Changes the document around the object in one transaction (one undo step with `step`): `fn`
   * gets the transaction and the position of the object.
   */
  transact?: (fn: (tr: Transaction, pos: number) => void) => void;
  /** Puts the focus into the page (after a popover closed without taking it back). */
  focusPage?: () => void;
}

/**
 * One item of the object menu (Shift+F10 / Menu key). Texts are i18n keys of the page; `run`
 * makes the change (one transaction). The ids `properties` and `accessibility` are reserved: the
 * app fills in what they do (it owns the panel); the kind only names them.
 */
export interface MenuEntry {
  id: string;
  labelKey: string;
  params?: Record<string, string | number>;
  /** Stable id of the control when the item sets a QTI element or attribute. */
  controlId?: string;
  /** A menu item with a state (Keep in place when shuffling). */
  checked?: boolean;
  disabled?: boolean;
  /** Why it is disabled, shown under the item. */
  reasonKey?: string;
  run(): void;
}

/** What Try it (dit object, interacties.md 1.5) gets: the object as it is, never changed by it. */
export interface TryCtx {
  t: Translate;
  xml: XmlElement;
  key: readonly string[];
  state: Readonly<Record<string, unknown>>;
  /** Unique per object, for names of its controls. */
  uid: string;
  /** The item as Save would write it now. */
  item?: () => ItemDocument;
}

export interface TryHandle {
  /** What the student gave now, as lexical values (the same form as the key). */
  given(): string[];
  /** 3b point: a stage with several objects gives one response per object (by response identifier). */
  responses?(): Record<string, string[]>;
  /** Puts the correct answer into the student controls ("Fill in the correct answer"). */
  fill(): void;
}

/** The student view of a kind. Pure DOM and a pure `evaluate`; nothing here touches the document. */
export interface TryItSpec {
  build(host: HTMLElement, ctx: TryCtx): TryHandle;
  /** Scored by a person: no automatic score. Everything else is scored with `scoreItem`. */
  manual?: boolean;
}

export interface InteractionKind {
  /** Element name, e.g. `qti-choice-interaction`. */
  element: string;
  /** i18n key part: `editor.interaction.<id>.*`. */
  id: string;
  inline: boolean;
  /** A fresh interaction for insertion, with its (empty) key. */
  create(
    responseIdentifier: string,
    /** Arguments of the insert command (3c: the file of a media or drawing question). */
    args?: Record<string, unknown>,
  ): { xml: XmlElement; key: string[] };
  /** 3c: a dialog the insert command opens first when `args` lack what the object needs. */
  dialog?(args: Record<string, unknown>): DialogRequest | null;
  declare(
    xml: XmlElement,
    key: readonly string[],
    state?: Readonly<Record<string, unknown>>,
  ): Binding;
  /**
   * Editor state read from the item when it opens (for what lives in the declaration but not in
   * the key, e.g. the accepted answers of a text entry). `root` is `qti-assessment-item`.
   */
  readState?(root: XmlElement, xml: XmlElement): Record<string, unknown> | null;
  /**
   * 3b point: an object that holds more than one question (position object: a stage with an
   * interaction per object) lists them: each gets its own declaration, key and state.
   */
  expand?(
    xml: XmlElement,
    key: readonly string[],
    state: Readonly<Record<string, unknown>>,
  ): { xml: XmlElement; key: string[] | null; state: Record<string, unknown> }[];
  /**
   * Brings the response declaration in step with the object after the key was written: only
   * called for objects of this kind. Return `decl` itself when nothing has to change.
   */
  syncDeclaration?(
    decl: XmlElement,
    xml: XmlElement,
    key: readonly string[],
    state: Readonly<Record<string, unknown>>,
  ): XmlElement;
  /** One sentence for the frame label and the footer ("Multiple choice, 1 correct · pick one"). */
  summary(
    t: Translate,
    xml: XmlElement,
    key: readonly string[],
    /** Editor state of the object (scoring choice, 3c); not every caller has it. */
    state?: Readonly<Record<string, unknown>>,
  ): string;
  /** Draws the object inside `host`; called again after every change, so it must reuse elements. */
  render(host: HTMLElement, ctx: RenderContext): void;
  /**
   * Inline kinds only: what the chip in the text shows. `text` is the visible text (the accessible
   * name contains it, WCAG 2.5.3); `label` is the accessible name.
   */
  chip?(
    t: Translate,
    xml: XmlElement,
    key: readonly string[],
    state: Readonly<Record<string, unknown>>,
  ): { text: string; label: string };
  /** Inline kinds only: accessible name of the popover that `render` fills. */
  popoverLabel?(t: Translate): string;
  /**
   * The menu items of the object, or of the row, word or chip `anchor` the menu was opened on
   * (`null`: the object itself). The standard items (move, delete, Try it, ...) come from the
   * page; this is only what is particular to the kind. Attached from `menus.ts`.
   */
  menu?(ctx: RenderContext, anchor: Element | null): MenuEntry[];
  /** Try it: the student view and its score. Kinds without one use the default of `tryIt.ts`. */
  tryIt?: TryItSpec;
  /**
   * 3b: the frame holds a panel of its own controls (a picture with a pen, rows, a grid): the page
   * leaves every event inside the frame to it (R4).
   */
  ownEvents?: boolean;
  /** CSS selector of the control that gets the focus after insertion and after Enter on the selected object. */
  firstControl: string;
  /**
   * The control to go on in when the page already has text above the inserted object (the question
   * is typed): the first answer rather than the question field. Without it `firstControl` is used.
   */
  afterTextControl?: string;
  // ---- 3c endattempt ----
  /**
   * Inline kinds: more to do when the object is deleted, in the same transaction (the hint block
   * of a hint button). `tr` still holds the object; return what to announce, if different.
   */
  remove?(tr: Transaction, pos: number, node: PMNode, t: Translate): string | undefined;
  /**
   * Custom insertion (inline kinds, kinds made from selected text). Without it the page inserts
   * a block object made by `create`. `responseIdentifier` is free in the item.
   */
  insert?(
    view: EditorView,
    env: CommandEnv,
    responseIdentifier: string,
    args: Record<string, unknown>,
  ): CommandResult;
}
