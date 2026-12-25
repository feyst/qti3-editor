/**
 * The XML text editor of View › XML (ADR 0059, question 5): CodeMirror 6 in a plain DOM host, so
 * the shell can use it from any component. The text is a draft; what is wrong with it comes in
 * through `setDiagnostics` (the checks live in qti-model, `checkXmlEdit`).
 *
 * Keyboard (WCAG 2.1.1, 2.1.2): no key trap. Tab leaves the editor (`indentWithTab` is not used);
 * Ctrl+] and Ctrl+[ indent. Ctrl/Cmd+Enter applies, F8 and Shift+F8 go to the next and previous
 * problem, Ctrl+G is "Go to line".
 */
import {
  defaultKeymap,
  history,
  historyKeymap,
  redo,
  redoDepth,
  undo,
  undoDepth,
} from '@codemirror/commands';
import { xml } from '@codemirror/lang-xml';
import {
  HighlightStyle,
  bracketMatching,
  indentOnInput,
  syntaxHighlighting,
} from '@codemirror/language';
import {
  type Diagnostic,
  lintGutter,
  nextDiagnostic,
  previousDiagnostic,
  setDiagnostics,
} from '@codemirror/lint';
import {
  gotoLine,
  highlightSelectionMatches,
  openSearchPanel,
  search,
  searchKeymap,
} from '@codemirror/search';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap, lineNumbers } from '@codemirror/view';
import { tags } from '@lezer/highlight';

export interface XmlEditorDiagnostic {
  /** Offsets in the text. */
  readonly from: number;
  readonly to: number;
  readonly severity: 'error' | 'warning' | 'info';
  /** Already carries "Line 12, column 5:" (the gutter is hidden from a screen reader). */
  readonly message: string;
}

export interface XmlEditorOptions {
  readonly host: HTMLElement;
  readonly text: string;
  /** The accessible name, "XML of <title>". */
  readonly label: string;
  readonly onChange: (text: string) => void;
  /** Ctrl/Cmd+Enter. */
  readonly onApply: () => void;
  /** The caret moved: 1-based line and column. */
  readonly onCursor?: (line: number, column: number) => void;
}

export interface XmlEditorHandle {
  text: () => string;
  /** Replaces the whole text. `keepHistory: false` empties the buffer's own history. */
  setText: (text: string, options?: { keepHistory?: boolean }) => void;
  setLabel: (label: string) => void;
  setDiagnostics: (diagnostics: readonly XmlEditorDiagnostic[]) => void;
  /** Puts the caret at an offset and scrolls it into view. */
  /** Puts the caret at `offset`; with `end` the text up to there is selected. */
  goTo: (offset: number, end?: number) => void;
  selection: () => { from: number; to: number };
  focus: () => void;
  hasFocus: () => boolean;
  /** The buffer has something to undo (the typing in it), or redo. */
  canUndo: () => boolean;
  canRedo: () => boolean;
  undo: () => boolean;
  redo: () => boolean;
  /** Replaces the selection with `text` (Paste from a menu). */
  insertText: (text: string) => void;
  /** The text of the selection, empty when there is none. */
  selectedText: () => string;
  /** Opens the search panel of the editor. */
  find: () => void;
  /** The editor's DOM element that holds the focus (the contenteditable). */
  contentDom: () => HTMLElement;
  destroy: () => void;
}

/** Colours that keep 4.5:1 on the light, dark and high contrast surfaces (CSS variables). */
const highlight = HighlightStyle.define([
  { tag: tags.angleBracket, color: 'var(--qe-xml-punct, inherit)' },
  { tag: tags.tagName, color: 'var(--qe-xml-tag, inherit)', fontWeight: '600' },
  { tag: tags.attributeName, color: 'var(--qe-xml-attr, inherit)' },
  { tag: tags.attributeValue, color: 'var(--qe-xml-value, inherit)' },
  { tag: tags.comment, color: 'var(--qe-xml-comment, inherit)', fontStyle: 'italic' },
  { tag: tags.processingInstruction, color: 'var(--qe-xml-comment, inherit)' },
]);

const theme = EditorView.theme({
  '&': { height: '100%', color: 'inherit', backgroundColor: 'transparent' },
  '.cm-scroller': { fontFamily: 'var(--qe-font-mono, ui-monospace, monospace)', lineHeight: '1.5' },
  '.cm-content': { caretColor: 'currentColor' },
  '.cm-gutters': { backgroundColor: 'transparent', color: 'inherit', border: 'none' },
  '&.cm-focused': { outline: 'var(--qe-focus-width, 2px) solid var(--qe-focus, Highlight)' },
  '.cm-diagnostic-error': { borderLeftColor: 'var(--qe-error, red)' },
});

const severityOf = (s: XmlEditorDiagnostic['severity']): Diagnostic['severity'] => s;

export function createXmlEditor(options: XmlEditorOptions): XmlEditorHandle {
  const { host } = options;
  const attributes = (label: string) =>
    EditorView.contentAttributes.of({
      'aria-label': label,
      'aria-multiline': 'true',
      lang: 'und',
      spellcheck: 'false',
    });
  let current = options.label;
  const labelCompartment = { attrs: attributes(current) };
  const extensions = [
    lineNumbers(),
    history(),
    indentOnInput(),
    bracketMatching(),
    xml(),
    syntaxHighlighting(highlight),
    lintGutter(),
    search({ top: true }),
    highlightSelectionMatches(),
    EditorView.lineWrapping,
    theme,
    labelCompartment.attrs,
    keymap.of([
      {
        key: 'Mod-Enter',
        run: () => {
          options.onApply();
          return true;
        },
      },
      { key: 'F8', run: nextDiagnostic, preventDefault: true },
      { key: 'Shift-F8', run: previousDiagnostic, preventDefault: true },
      { key: 'Mod-g', run: gotoLine, preventDefault: true },
      ...searchKeymap,
      ...historyKeymap,
      ...defaultKeymap,
    ]),
    EditorView.updateListener.of((update) => {
      if (update.docChanged) options.onChange(update.state.doc.toString());
      if (update.selectionSet || update.docChanged) {
        const head = update.state.selection.main.head;
        const line = update.state.doc.lineAt(head);
        options.onCursor?.(line.number, head - line.from + 1);
      }
    }),
  ];
  const state = EditorState.create({ doc: options.text, extensions });
  const view = new EditorView({ state, parent: host });
  // The gutter is only a picture: the numbers are in the messages ("Line 12, column 5:").
  for (const g of view.dom.querySelectorAll('.cm-gutters')) g.setAttribute('aria-hidden', 'true');

  const clamp = (n: number) => Math.max(0, Math.min(n, view.state.doc.length));
  return {
    text: () => view.state.doc.toString(),
    setText(text, { keepHistory = true } = {}) {
      if (keepHistory) {
        view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
      } else {
        view.setState(EditorState.create({ doc: text, extensions }));
      }
    },
    setLabel(label) {
      current = label;
      view.contentDOM.setAttribute('aria-label', current);
    },
    setDiagnostics(diagnostics) {
      view.dispatch(
        setDiagnostics(
          view.state,
          diagnostics.map((d) => ({
            from: clamp(d.from),
            to: clamp(Math.max(d.to, d.from)),
            severity: severityOf(d.severity),
            message: d.message,
          })),
        ),
      );
    },
    goTo(offset, end) {
      view.dispatch({
        selection: { anchor: clamp(offset), head: clamp(end ?? offset) },
        scrollIntoView: true,
      });
    },
    selection: () => {
      const { from, to } = view.state.selection.main;
      return { from, to };
    },
    focus: () => {
      view.focus();
    },
    hasFocus: () => view.hasFocus,
    canUndo: () => undoDepth(view.state) > 0,
    canRedo: () => redoDepth(view.state) > 0,
    undo: () => undo(view),
    redo: () => redo(view),
    insertText(text) {
      view.dispatch(view.state.replaceSelection(text), {
        userEvent: 'input.paste',
        scrollIntoView: true,
      });
    },
    selectedText: () => {
      const { from, to } = view.state.selection.main;
      return view.state.sliceDoc(from, to);
    },
    find() {
      view.focus();
      openSearchPanel(view);
    },
    contentDom: () => view.contentDOM,
    destroy: () => {
      view.destroy();
    },
  };
}
