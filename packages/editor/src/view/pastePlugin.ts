import { Fragment, Slice } from '@tiptap/pm/model';
import { closeHistory, undo } from '@tiptap/pm/history';
import { Plugin, PluginKey, TextSelection, type Transaction } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import {
  keepTextOnly,
  PASTE_KEYS,
  type PasteReport,
  type PasteSource,
  pasteReportSummary,
  parseClipboard,
} from '../page/paste';
import type { PageEditorCallbacks, Translate } from './types';

/**
 * Pasting (vlak.md section 7): never ask first, always go through the schema parser, report
 * afterwards. The plugin state remembers whether the last change was a paste, so *Undo paste*
 * can undo exactly that step.
 */

export interface PasteEnv {
  t: Translate;
  callbacks: PageEditorCallbacks;
  itemLanguage: string;
}

export interface PasteHandle {
  plugin: Plugin;
  undo(view: EditorView): void;
  dismiss(view: EditorView): void;
  keepTextOnly(view: EditorView): void;
}

interface PasteState {
  env: PasteEnv;
  canUndo: boolean;
}

export const pasteKey = new PluginKey<PasteState>('qtiPaste');
const PASTE_META = 'qtiPaste';

const SOURCE_KEY: Record<PasteSource, string> = {
  Word: PASTE_KEYS.sourceWord,
  'Google Docs': PASTE_KEYS.sourceGoogleDocs,
  'web page': PASTE_KEYS.sourceWebPage,
  'plain text': PASTE_KEYS.sourcePlainText,
};

/** Where a fragment of blocks goes: into the container around the cursor, after the current block. */
function placeFragment(tr: Transaction, content: Fragment): number {
  const { $from } = tr.selection;
  // An empty paragraph at the cursor is replaced.
  if ($from.parent.isTextblock && $from.parent.content.size === 0 && $from.depth >= 1) {
    const d = $from.depth;
    const parent = $from.node(d - 1);
    const index = $from.index(d - 1);
    if (parent.canReplace(index, index + 1, content)) {
      const from = $from.before(d);
      tr.replaceWith(from, $from.after(d), content);
      return from + content.size;
    }
  }
  for (let d = $from.depth; d >= 1; d -= 1) {
    const parent = $from.node(d - 1);
    const index = $from.indexAfter(d - 1);
    if (parent.canReplace(index, index, content)) {
      const at = $from.after(d);
      tr.insert(at, content);
      return at + content.size;
    }
  }
  // Nothing fits: keep the text of it in the paragraph around the cursor.
  const inline = Fragment.from(
    content.textBetween(0, content.size, ' ')
      ? tr.doc.type.schema.text(content.textBetween(0, content.size, ' '))
      : [],
  );
  tr.insert(tr.selection.to, inline);
  return tr.selection.to + inline.size;
}

function inlineOnly(content: Fragment): Fragment | null {
  if (content.childCount === 0) return null;
  const first = content.firstChild;
  if (content.childCount === 1 && first && first.type.name === 'paragraph') return first.content;
  for (let i = 0; i < content.childCount; i += 1) if (!content.child(i).isInline) return null;
  return content;
}

function applyPaste(
  view: EditorView,
  parsed: { slice: Slice; report: PasteReport },
  env: PasteEnv,
): void {
  const { state } = view;
  const tr = closeHistory(state.tr);
  const inline = inlineOnly(parsed.slice.content);
  if (inline) {
    tr.replaceSelection(new Slice(inline, 0, 0));
  } else {
    if (!tr.selection.empty) tr.deleteSelection();
    const end = placeFragment(tr, parsed.slice.content);
    try {
      tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(end, tr.doc.content.size)), -1));
    } catch {
      /* keep the mapped selection */
    }
  }
  tr.setMeta(PASTE_META, true).setMeta('paste', true).setMeta('uiEvent', 'paste').scrollIntoView();
  view.dispatch(tr);

  const { report } = parsed;
  env.callbacks.onPasteReport({
    summary: pasteReportSummary(report),
    canUndo: true,
    needDescription: report.needDescription,
  });
  const source = env.t(SOURCE_KEY[report.source]);
  env.callbacks.announce(
    report.needDescription > 0
      ? env.t('editor.page.cmd.pasted', { source, count: report.needDescription })
      : env.t('editor.page.cmd.pastedClean', { source }),
  );
}

/** Reads the plain text of the clipboard and pastes it as text only (Ctrl+Shift+V). */
export function pasteTextOnlyFromClipboard(view: EditorView): void {
  const env = pasteKey.getState(view.state)?.env;
  if (!env || typeof navigator === 'undefined' || !('clipboard' in navigator)) return;
  void navigator.clipboard.readText().then((text) => {
    applyPaste(view, keepTextOnly(text, { itemLang: env.itemLanguage }), env);
  });
}

export function undoPaste(view: EditorView): boolean {
  const state = pasteKey.getState(view.state);
  if (!state?.canUndo) return false;
  const ok = undo(view.state, view.dispatch);
  if (ok) {
    state.env.callbacks.onPasteReport(null);
    state.env.callbacks.announce(state.env.t('editor.page.cmd.pasteUndone'));
  }
  return ok;
}

export function createPastePlugin(env: PasteEnv): PasteHandle {
  let textOnlyUntil = 0;
  const plugin = new Plugin<PasteState>({
    key: pasteKey,
    state: {
      init: () => ({ env, canUndo: false }),
      apply(tr, value) {
        if (tr.getMeta(PASTE_META) === true) return { ...value, canUndo: true };
        if (tr.docChanged) return { ...value, canUndo: false };
        return value;
      },
    },
    props: {
      handleDOMEvents: {
        keydown(_view, event) {
          const e = event;
          if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'v')
            textOnlyUntil = Date.now() + 1000;
          return false;
        },
      },
      handlePaste(view, event) {
        const data = event.clipboardData;
        if (!data) return false;
        const html = data.getData('text/html');
        const text = data.getData('text/plain');
        if (!html && !text) return false;
        const plain = Date.now() < textOnlyUntil;
        textOnlyUntil = 0;
        const options = { itemLang: env.itemLanguage };
        const parsed =
          plain || !html ? keepTextOnly(text, options) : parseClipboard(html, text, options);
        if (parsed.slice.content.childCount === 0) return false;
        event.preventDefault();
        applyPaste(view, parsed, env);
        return true;
      },
    },
  });
  return {
    plugin,
    undo: (view) => {
      undoPaste(view);
    },
    dismiss: () => {
      env.callbacks.onPasteReport(null);
    },
    keepTextOnly: (view) => {
      pasteTextOnlyFromClipboard(view);
    },
  };
}
