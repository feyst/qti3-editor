import type { Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection, type EditorState, type Transaction } from '@tiptap/pm/state';
import { SSML_NAMESPACE, type XmlElement, type XmlNode } from '@qti3-editor/qti-model';
import type { EditorView } from '@tiptap/pm/view';
import { schema } from '../page/schema';
import type { CommandEnv } from '../view/commands';
import type { MenuEntry } from '../view/interactions/kind';
import { patchSpan } from './speechEdit';
import { speechStateOf } from './speechEdit';
import {
  hasSsmlFunction,
  SSML_ATTR,
  writeSsml,
  type SsmlFunction,
  type SsmlObject,
} from './speechSsml';

/**
 * SSML elements in the text of a page (`ssml:sub`, `ssml:phoneme`, ...; info§2.13.2). The editor
 * writes pronunciation as `data-ssml` (ADR 0014 nr. 7); an element that arrives from another tool
 * is read, kept, shown as a dotted word, and can be written as `data-ssml` when `data-ssml` can say
 * the same, or be removed with its words kept (ADR 0043). Nothing is changed until the person asks.
 */

export interface SsmlElementInfo {
  /** Local name: `sub`, `phoneme`... */
  name: string;
  attributes: Record<string, string>;
  /** All the words inside, also of nested elements. */
  text: string;
  from: number;
  to: number;
  node: PMNode;
}

const textOf = (nodes: readonly XmlNode[]): string =>
  nodes
    .map((n) => (n.kind === 'text' ? n.value : n.kind === 'element' ? textOf(n.children) : ''))
    .join('');

/** The SSML element an inline atom holds, or `null`. */
export function ssmlElementOfNode(node: PMNode): XmlElement | null {
  if (node.type.name !== 'opaque_inline') return null;
  const xml = node.attrs['xml'] as XmlNode | null;
  return xml?.kind === 'element' && xml.ns === SSML_NAMESPACE ? xml : null;
}

/** The selected SSML element (a selected atom), or `null`. */
export function ssmlElementAt(state: EditorState): SsmlElementInfo | null {
  const sel = state.selection;
  if (!(sel instanceof NodeSelection)) return null;
  const el = ssmlElementOfNode(sel.node);
  if (!el) return null;
  const attributes: Record<string, string> = {};
  for (const [k, v] of Object.entries(el.attributes)) if (v !== undefined) attributes[k] = v;
  return {
    name: el.name,
    attributes,
    text: textOf(el.children).replace(/\s+/g, ' ').trim(),
    from: sel.from,
    to: sel.to,
    node: sel.node,
  };
}

/** The attributes of each element that `data-ssml` has a field for (data-ssml 1.0 §2.3.1). */
const FIELDS: Record<string, { fn: SsmlFunction; attributes: readonly string[]; need: string }> = {
  sub: { fn: 'sub', attributes: ['alias'], need: 'alias' },
  phoneme: { fn: 'phoneme', attributes: ['ph', 'alphabet'], need: 'ph' },
  'say-as': { fn: 'say-as', attributes: ['interpret-as'], need: 'interpret-as' },
  prosody: { fn: 'prosody', attributes: ['rate'], need: 'rate' },
};

/**
 * `ssml:break` (empty; `time`, `strength`) as the `break` of data-ssml (§2.3.1.1, §2.4.1). It has no
 * words; data-ssml puts a pause after the text it belongs to (as `readAs` does), so it goes to the
 * word before it (`breakTarget`).
 */
function breakOf(el: XmlElement): SsmlObject | null {
  if (el.children.some((c) => c.kind !== 'text' || c.value.trim() !== '')) return null;
  const value: Record<string, string> = {};
  for (const [k, v] of Object.entries(el.attributes)) {
    if (v === undefined || k === 'xmlns' || k.startsWith('xmlns:')) continue;
    if (k !== 'time' && k !== 'strength') return null;
    value[k] = v;
  }
  return Object.keys(value).length === 0 ? null : { break: value };
}

const WORD_BEFORE = /[\p{L}\p{N}_'’-]+\s*$/u;

/** The last word before the position in its text block (the one a pause after it belongs to). */
function wordBefore(state: EditorState, pos: number): { from: number; to: number } | null {
  const $pos = state.doc.resolve(pos);
  if (!$pos.parent.isTextblock) return null;
  const before = $pos.parent.textBetween(0, $pos.parentOffset, '', '￼');
  const m = WORD_BEFORE.exec(before);
  if (!m) return null;
  const word = m[0].trimEnd();
  const to = $pos.start() + $pos.parentOffset - (m[0].length - word.length);
  return { from: to - word.length, to };
}

/** What `data-ssml` says for this element, or `null` when it cannot say all of it. */
export function dataSsmlOf(el: XmlElement): SsmlObject | null {
  if (el.name === 'break') return breakOf(el);
  const field = FIELDS[el.name];
  if (!field) return null;
  if (el.children.some((c) => c.kind !== 'text')) return null;
  if (textOf(el.children).trim() === '') return null;
  const value: Record<string, string> = {};
  for (const [k, v] of Object.entries(el.attributes)) {
    if (v === undefined || k === 'xmlns' || k.startsWith('xmlns:')) continue;
    if (!field.attributes.includes(k)) return null;
    value[k] = v;
  }
  if (!value[field.need]) return null;
  return { [field.fn]: value };
}

const entry = (
  id: string,
  labelKey: string,
  run: () => void,
  more: Partial<Omit<MenuEntry, 'id' | 'labelKey' | 'run'>> = {},
): MenuEntry => ({ id, labelKey, run, ...more });

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- the entries follow the selection, not `pos`
export function ssmlEntries(view: EditorView, env: CommandEnv, _pos: number): MenuEntry[] {
  const info = ssmlElementAt(view.state);
  if (!info) return [];
  const el = ssmlElementOfNode(info.node);
  if (!el) return [];
  const data = dataSsmlOf(el);
  // A pause goes to the word before it, and that word must not have a pause already.
  const isBreak = el.name === 'break';
  const target = isBreak ? wordBefore(view.state, info.from) : null;
  const carried = target ? speechStateOf(view.state.doc, target) : null;
  const breakProblem = !isBreak
    ? null
    : !target
      ? 'editor.ssml.reason.noWord'
      : carried && (!carried.ssmlValid || hasSsmlFunction(carried.ssml, 'break'))
        ? 'editor.ssml.reason.hasBreak'
        : null;
  /** The words in place of the element, with the marks of the atom, in `tr`. */
  const replaceWithWords = (tr: Transaction): { from: number; to: number } => {
    const words = info.text;
    if (words === '') {
      tr.delete(info.from, info.to);
      return { from: info.from, to: info.from };
    }
    tr.replaceWith(info.from, info.to, schema.text(words, info.node.marks));
    return { from: info.from, to: info.from + words.length };
  };
  return [
    entry(
      'a11y.ssml.toData',
      'editor.ssml.menu.toData',
      () => {
        if (!data) return;
        // one transaction: one undo step
        const tr = view.state.tr;
        if (isBreak) {
          if (!target || !carried || breakProblem) return;
          tr.delete(info.from, info.to);
          patchSpan(tr, target, {
            data: {
              [SSML_ATTR]: writeSsml({ ...carried.ssml, break: (data as { break: object }).break }),
            },
          });
          view.dispatch(tr);
          env.callbacks.announce(
            env.t('editor.ssml.done.toDataBreak', {
              words: view.state.doc.textBetween(target.from, target.to),
            }),
          );
          return;
        }
        const range = replaceWithWords(tr);
        patchSpan(tr, range, { data: { [SSML_ATTR]: writeSsml(data) } });
        view.dispatch(tr);
        env.callbacks.announce(env.t('editor.ssml.done.toData', { words: info.text }));
      },
      !data
        ? { disabled: true, reasonKey: 'editor.ssml.reason.cannot' }
        : breakProblem
          ? { disabled: true, reasonKey: breakProblem }
          : {},
    ),
    entry('a11y.ssml.unwrap', 'editor.ssml.menu.unwrap', () => {
      const tr = view.state.tr;
      replaceWithWords(tr);
      view.dispatch(tr);
      env.callbacks.announce(env.t('editor.ssml.done.unwrap', { words: info.text }));
    }),
  ];
}
