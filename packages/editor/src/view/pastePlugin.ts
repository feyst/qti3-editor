import { Fragment, type Node as PMNode, Slice } from '@tiptap/pm/model';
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
import { flowRefusalFor, type FlowUse } from '../page/flowUse';
import { nodeType } from '../page/schemaAccess';
import { copyProps, freshFor, keptCopy } from './pageClipboard';
import { questionFaults } from './questionGuard';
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
  /** Flow content: what is not allowed in this use is left out of a paste, with the reason. */
  flow?: FlowUse | null;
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

/** Word and Google Docs are names and are filled in; the other sources have a sentence each. */
function pastedText(t: Translate, from: PasteSource, count: number): string {
  const key = count > 0 ? 'editor.page.cmd.pasted' : 'editor.page.cmd.pastedClean';
  const params = count > 0 ? { count } : {};
  if (from === 'web page') return t(`${key}.webPage`, params);
  if (from === 'plain text') return t(`${key}.plainText`, params);
  const source = t(from === 'Word' ? PASTE_KEYS.sourceWord : PASTE_KEYS.sourceGoogleDocs);
  return t(key, { source, ...params });
}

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

/**
 * A fragment without the nodes this use cannot hold (questions, feedback, instructions; for a
 * shared text also `details`). A parent that would no longer be valid goes too. `refused` has the
 * reason keys of what was left out.
 */
export function filterForFlow(
  content: Fragment,
  use: FlowUse,
  refused: Set<string> = new Set(),
): Fragment {
  const kept: PMNode[] = [];
  content.forEach((node) => {
    const xml = node.attrs['xml'] as { name?: string } | null | undefined;
    const why = flowRefusalFor(use, node.type.name, xml?.name);
    if (why) {
      refused.add(why);
      return;
    }
    // A shared text may not have `details` at the top level (StimulusBodyDType): inside a `div` it may.
    if (use === 'stimulus' && node.type.name === 'details') {
      kept.push(nodeType('section_block').create({ tag: 'div' }, node));
      return;
    }
    if (node.isLeaf) {
      kept.push(node);
      return;
    }
    const inner = filterForFlow(node.content, use, refused);
    if (inner.size === node.content.size) kept.push(node);
    else if (node.type.validContent(inner)) kept.push(node.copy(inner));
  });
  return Fragment.from(kept);
}

/**
 * What the page writes to the clipboard for an object carries the class of the node it was
 * (`qe-feedback`, `qe-gapmatch`, ...), so a paste of copied objects can be recognised in the HTML
 * even though the schema parser has no rule for them.
 */
const REFUSED_MARKERS: readonly (readonly [selector: string, node: string])[] = [
  ['.qe-interaction, .qe-interaction-inline, .qe-gapmatch, .qe-hottext', 'interaction'],
  ['.qe-feedback, .qe-feedback-inline', 'feedback_block'],
  ['.qe-template, .qe-template-inline', 'template_block'],
  ['.qe-rubric', 'rubric_block'],
  ['.qe-printed', 'printed_variable'],
];

/** The clipboard HTML without the objects this use cannot hold; `refused` gets the reason keys. */
export function stripRefusedHtml(html: string, use: FlowUse, refused: Set<string>): string {
  if (!html || typeof DOMParser === 'undefined') return html;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  let changed = false;
  for (const [selector, node] of REFUSED_MARKERS) {
    const why = flowRefusalFor(use, node);
    if (!why) continue;
    for (const el of Array.from(doc.body.querySelectorAll(selector))) {
      el.remove();
      refused.add(why);
      changed = true;
    }
  }
  return changed ? doc.body.innerHTML : html;
}

/** Says why something was left out of a paste (status bar and status region). */
function sayRefused(env: PasteEnv, refused: ReadonlySet<string>): void {
  for (const key of refused) {
    const text = env.t(key);
    env.callbacks.status(text);
    env.callbacks.announce(text);
  }
}

/** Applies {@link filterForFlow} to a parsed paste and says why something was left out. */
function filterPaste<T extends { slice: Slice }>(parsed: T, env: PasteEnv): T {
  if (!env.flow) return parsed;
  const refused = new Set<string>();
  const content = filterForFlow(parsed.slice.content, env.flow, refused);
  if (refused.size === 0) return parsed;
  sayRefused(env, refused);
  const { openStart, openEnd } = parsed.slice;
  return {
    ...parsed,
    slice: new Slice(
      content,
      Math.min(openStart, content.size ? 1 : 0),
      Math.min(openEnd, content.size ? 1 : 0),
    ),
  };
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
  env.callbacks.announce(pastedText(env.t, report.source, report.needDescription));
}

/**
 * Pastes what the page itself copied, as it was. There is no report: nothing was changed or left out.
 * Where it does not fit nothing happens, and it is said.
 */
function pasteKept(view: EditorView, kept: Slice, env: PasteEnv): void {
  const said = (key: string) => {
    env.callbacks.status(env.t(key));
    env.callbacks.announce(env.t(key));
  };
  const { slice } = filterPaste({ slice: kept }, env);
  if (slice.content.childCount === 0) return; // everything was refused, said so
  const tr = closeHistory(view.state.tr);
  if (!tr.selection.empty) tr.deleteSelection();
  const content = freshFor(tr.doc, slice.content);
  const inline = inlineOnly(content);
  const { $from } = tr.selection;
  if (inline && $from.parent.inlineContent) {
    if (!$from.parent.canReplace($from.index(), $from.index(), inline)) {
      said('editor.page.cmd.pasteNotHere');
      return;
    }
    tr.replaceSelection(new Slice(inline, 0, 0));
  } else {
    const end = placeFragment(tr, content);
    tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(end, tr.doc.content.size)), -1));
  }
  tr.setMeta(PASTE_META, true).setMeta('paste', true).setMeta('uiEvent', 'paste').scrollIntoView();
  // No question goes inside another question (questionGuard.ts).
  if (questionFaults(tr.doc) > questionFaults(view.state.doc)) {
    said('editor.page.cmd.pasteNotHere');
    return;
  }
  view.dispatch(tr);
  env.callbacks.onPasteReport(null);
  env.callbacks.announce(env.t('editor.page.cmd.pastedCopy'));
}

/** Reads the plain text of the clipboard and pastes it as text only (Ctrl+Shift+V). */
export function pasteTextOnlyFromClipboard(view: EditorView): void {
  const env = pasteKey.getState(view.state)?.env;
  if (!env || typeof navigator === 'undefined' || !('clipboard' in navigator)) return;
  void navigator.clipboard.readText().then((text) => {
    const parsed = filterPaste(keepTextOnly(text, { itemLang: env.itemLanguage }), env);
    if (parsed.slice.content.childCount > 0) applyPaste(view, parsed, env);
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
      ...copyProps,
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
        const kept = plain ? null : keptCopy(html);
        if (kept) {
          event.preventDefault();
          pasteKept(view, kept, env);
          return true;
        }
        const options = { itemLang: env.itemLanguage };
        const refusedHtml = new Set<string>();
        const clean = env.flow && !plain ? stripRefusedHtml(html, env.flow, refusedHtml) : html;
        const raw =
          plain || !clean ? keepTextOnly(text, options) : parseClipboard(clean, text, options);
        if (raw.slice.content.childCount === 0 && refusedHtml.size === 0) return false;
        event.preventDefault();
        sayRefused(env, refusedHtml);
        const parsed = filterPaste(raw, env);
        if (parsed.slice.content.childCount === 0) return true; // everything was refused, said so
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
