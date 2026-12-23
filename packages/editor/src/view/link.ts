import { closeHistory } from '@tiptap/pm/history';
import { TextSelection, type EditorState } from '@tiptap/pm/state';
import { markType } from '../page/schemaAccess';
import { registerCommand } from './interactions/registry';
import type { CommandResult } from './types';

/**
 * Insert › Link… (`a`, info§5.1.1; Ctrl+Shift+L): the address of the words that are selected, or of the
 * link the cursor is in, or a new link with the words to show. One dialog; one undo step. An empty
 * address takes the link away. `link.edit` { href, text } does it; without `href` it asks.
 */

const refused = (reasonKey: string): CommandResult => ({ ok: false, reasonKey });

export interface LinkContext {
  /** The range the address goes on (empty for a new link at the cursor). */
  from: number;
  to: number;
  /** The address now, or `''`. */
  href: string;
  /** The words of the range. */
  text: string;
  /** The cursor or selection is in a link. */
  exists: boolean;
}

/** What the dialog starts from: the selected words, the whole link around the cursor, or nothing. */
export function linkContext(state: EditorState): LinkContext {
  const type = markType('link');
  const { from, to, empty, $from } = state.selection;
  if (!empty) {
    let href = '';
    state.doc.nodesBetween(from, to, (node) => {
      const mark = node.marks.find((m) => m.type === type);
      if (mark && href === '') href = (mark.attrs['href'] as string | undefined) ?? '';
      return true;
    });
    return {
      from,
      to,
      href,
      text: state.doc.textBetween(from, to, ' '),
      exists: state.doc.rangeHasMark(from, to, type),
    };
  }
  const mark = $from.marks().find((m) => m.type === type);
  if (!mark) return { from, to, href: '', text: '', exists: false };
  // Grow the range to the whole run of this link in the paragraph.
  const parent = $from.parent;
  const start = $from.start();
  let a = from;
  let b = to;
  let offset = 0;
  const spans: { from: number; to: number; on: boolean }[] = [];
  parent.forEach((child) => {
    spans.push({
      from: start + offset,
      to: start + offset + child.nodeSize,
      on: child.marks.some((m) => m.eq(mark)),
    });
    offset += child.nodeSize;
  });
  for (const s of spans) if (s.on && s.from <= from && from <= s.to) [a, b] = [s.from, s.to];
  for (const s of spans) {
    if (s.on && s.from === b) b = s.to;
  }
  for (const s of [...spans].reverse()) {
    if (s.on && s.to === a) a = s.from;
  }
  return {
    from: a,
    to: b,
    href: (mark.attrs['href'] as string | undefined) ?? '',
    text: state.doc.textBetween(a, b, ' '),
    exists: true,
  };
}

/** Whether a link can go at the selection: inside text that takes marks. */
export function linkCheck(state: EditorState): CommandResult {
  const { $from, $to } = state.selection;
  if (!$from.parent.inlineContent || !$to.parent.inlineContent || $from.parent !== $to.parent)
    return refused('editor.page.cmd.link.notHere');
  return $from.parent.type.allowsMarkType(markType('link'))
    ? { ok: true }
    : refused('editor.page.cmd.link.notHere');
}

/** An address that runs a script or carries data in place of pointing somewhere. */
export const unsafeAddress = (href: string): boolean =>
  /^\s*(javascript|data|vbscript):/i.test(href);

registerCommand('link.edit', (view, env, args) => {
  const check = linkCheck(view.state);
  if (!check.ok) {
    env.callbacks.status(env.t(check.reasonKey));
    return check;
  }
  const context = linkContext(view.state);
  if (typeof args['href'] !== 'string') {
    env.callbacks.requestDialog({ kind: 'link', ...context });
    return { ok: true };
  }
  const href = args['href'].trim();
  const type = markType('link');
  const tr = view.state.tr;
  if (href === '') {
    if (!context.exists) return { ok: true };
    tr.removeMark(context.from, context.to, type);
    view.dispatch(closeHistory(tr));
    env.callbacks.announce(env.t('editor.page.cmd.mark.link.off'));
    return { ok: true };
  }
  if (unsafeAddress(href)) {
    env.callbacks.status(env.t('editor.page.cmd.link.unsafe'));
    return refused('editor.page.cmd.link.unsafe');
  }
  const text = typeof args['text'] === 'string' ? args['text'] : '';
  if (context.from === context.to) {
    // A new link: the words to show are typed in at the cursor.
    const words = text.trim();
    if (words === '') {
      env.callbacks.status(env.t('editor.page.cmd.link.needsText'));
      return refused('editor.page.cmd.link.needsText');
    }
    tr.insertText(words, context.from);
    tr.addMark(context.from, context.from + words.length, type.create({ href }));
    tr.setSelection(TextSelection.create(tr.doc, context.from + words.length));
    tr.setStoredMarks([]);
  } else {
    tr.addMark(context.from, context.to, type.create({ href }));
  }
  view.dispatch(closeHistory(tr).scrollIntoView());
  env.callbacks.announce(env.t('editor.page.cmd.mark.link.on'));
  return { ok: true };
});
