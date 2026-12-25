import {
  createElement,
  type QtiChild,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import { closeHistory } from '@tiptap/pm/history';
import type { Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { interactionNodeXml } from '../../page/mapping';
import { schema } from '../../page/schema';
import { nodeType } from '../../page/schemaAccess';
import type { CommandEnv } from '../commands';
import type { CommandResult } from '../types';
import { displayRows, choicesOf } from './choice';
import { allItems, itemsOf, splitPair } from './grid';
import { elementsOf, freeIdentifier, textOf, withAttr } from './model';
import { CONVERT_ROWS } from './texts-convert';
import { kindById, kindOf, allKinds, registerCommand } from './registry';
// ---- 3b graphic ----
import { graphicConversion } from './graphic/convertGraphic';

/**
 * Change question type (interacties.md 1.6 and section 3, ADR 0023 point 4). `convert` is the pure
 * part: the new XML, key and editor state, and what the dialog tells the author. `convertObject`
 * puts the result in the document in one transaction, so Ctrl+Z takes back the object, its key and
 * (through the declaration sync) its response declaration together.
 */

export interface Source {
  xml: XmlElement;
  key: readonly string[];
  state: Readonly<Record<string, unknown>>;
}

export interface Converted {
  ok: true;
  xml: XmlElement;
  key: string[];
  state: Record<string, unknown>;
  /** Key into the `CONVERT_ROWS` table. */
  rule: string;
  /** Block interactions and inline atoms are different nodes. */
  shape: 'block' | 'inline';
  /** Block to inline: the text that goes before the new object (the old prompt). */
  sentence?: string;
  /** Inline to block: the object is replaced by "…" in its sentence. */
  ellipsis?: boolean;
  /** CSS selector of the key control inside the new object, or `self` for the object itself. */
  focus: string;
  /** What the key is now, as an i18n key. */
  keyNote: string;
  /** Pairs that could not keep their direction. */
  dropped: number;
}

export interface Refused {
  ok: false;
  reasonKey: string;
  params?: Record<string, string | number>;
}

export type Conversion = Converted | Refused;

const refuse = (reasonKey: string, params?: Record<string, string | number>): Refused => ({
  ok: false,
  reasonKey,
  ...(params ? { params } : {}),
});

const idOf = (c: XmlElement): string => c.attributes['identifier'] ?? '';
const el = (name: string, attributes: Record<string, string>, children: XmlNode[] = []) =>
  createElement(name as 'qti-prompt', attributes, children as QtiChild<'qti-prompt'>[]);

const promptOf = (xml: XmlElement): XmlElement =>
  elementsOf(xml, 'qti-prompt')[0] ?? el('qti-prompt', {});

const rid = (xml: XmlElement): string => xml.attributes['response-identifier'] ?? 'RESPONSE';

const allIds = (xml: XmlElement): Set<string> => {
  const out = new Set<string>();
  const walk = (e: XmlElement) => {
    const id = e.attributes['identifier'];
    if (id !== undefined) out.add(id);
    for (const c of e.children) if (c.kind === 'element') walk(c);
  };
  walk(xml);
  return out;
};

const BLOCKS = new Set([
  'p',
  'div',
  'ul',
  'ol',
  'li',
  'table',
  'blockquote',
  'pre',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'figure',
  'section',
  'dl',
  'hr',
]);
const hasBlocks = (e: XmlElement): boolean =>
  e.children.some((c) => c.kind === 'element' && (BLOCKS.has(c.name) || hasBlocks(c)));

const retag = (e: XmlElement, name: string): XmlElement => ({ ...e, name });

const shuffleOf = (xml: XmlElement, fallback: string): string =>
  xml.attributes['shuffle'] ?? fallback;

const base = (
  rule: string,
  xml: XmlElement,
  key: string[],
  extra: Partial<Converted>,
): Converted => ({
  ok: true,
  xml,
  key,
  state: {},
  rule,
  shape: 'block',
  focus: '.qe-ix-prompt',
  keyNote: 'editor.convert.keyNote.kept',
  dropped: 0,
  ...extra,
});

// ---- the rules ------------------------------------------------------------------------------------

function choiceToOrder(from: Source): Converted {
  const rows = displayRows(from.xml, from.key);
  const xml = el(
    'qti-order-interaction',
    { 'response-identifier': rid(from.xml), shuffle: 'true' },
    [promptOf(from.xml), ...rows],
  );
  return base('choice-order', xml, rows.map(idOf), {
    state: { checkOrder: true },
    focus: '.qe-ix-row input',
    keyNote: 'editor.convert.keyNote.currentOrder',
  });
}

function orderToChoice(from: Source): Converted {
  const rows = displayRows(from.xml, from.key);
  const xml = el(
    'qti-choice-interaction',
    {
      'response-identifier': rid(from.xml),
      shuffle: shuffleOf(from.xml, 'false'),
      'max-choices': '1',
    },
    [promptOf(from.xml), ...rows],
  );
  return base('order-choice', xml, [], {
    focus: 'button[data-ix="mark"]',
    keyNote: 'editor.convert.keyNote.none',
  });
}

function choiceToInline(from: Source): Conversion {
  if (from.key.length > 1)
    return refuse('editor.convert.no.choice-inline-choice', { count: from.key.length });
  const rows = choicesOf(from.xml);
  if (rows.some(hasBlocks)) return refuse('editor.convert.no.blocks');
  const xml = el(
    'qti-inline-choice-interaction',
    { 'response-identifier': rid(from.xml), shuffle: shuffleOf(from.xml, 'false') },
    rows.map((r) => retag(r, 'qti-inline-choice')),
  );
  return base('choice-inline-choice', xml, [...from.key], {
    shape: 'inline',
    sentence: textOf(promptOf(from.xml)).trim(),
    focus: 'self',
  });
}

function inlineToChoice(from: Source): Converted {
  const options = elementsOf(from.xml, 'qti-inline-choice');
  const xml = el(
    'qti-choice-interaction',
    {
      'response-identifier': rid(from.xml),
      shuffle: shuffleOf(from.xml, 'false'),
      'max-choices': '1',
    },
    [el('qti-prompt', {}), ...options.map((o) => retag(o, 'qti-simple-choice'))],
  );
  return base('inline-choice-choice', xml, [...from.key], {
    ellipsis: true,
    focus: 'button[data-ix="mark"]',
  });
}

/** The text of a hottext interaction: the paragraphs, with the selectable words in place. */
function hottextToChoice(from: Source): Converted {
  const words: XmlElement[] = [];
  const walk = (e: XmlElement) => {
    for (const c of e.children) {
      if (c.kind !== 'element') continue;
      if (c.name === 'qti-hottext') words.push(c);
      else walk(c);
    }
  };
  walk(from.xml);
  const paragraphs = from.xml.children
    .filter((c): c is XmlElement => c.kind === 'element' && c.name !== 'qti-prompt')
    .map((p) => textOf(p).replaceAll(/\s+/g, ' ').trim())
    .filter(Boolean);
  const own = textOf(promptOf(from.xml)).trim();
  const text = [own, ...paragraphs].filter(Boolean).join(' ');
  const attrs: Record<string, string> = {
    'response-identifier': rid(from.xml),
    shuffle: 'false',
    'max-choices': from.xml.attributes['max-choices'] ?? '1',
  };
  const min = from.xml.attributes['min-choices'];
  if (min !== undefined) attrs['min-choices'] = min;
  const xml = el('qti-choice-interaction', attrs, [
    el('qti-prompt', {}, text ? [{ kind: 'text', value: text }] : []),
    ...words.map((w) => el('qti-simple-choice', { identifier: idOf(w) }, w.children)),
  ]);
  return base('hottext-choice', xml, [...from.key], {
    focus: 'button[data-ix="mark"]',
  });
}

function choiceToMatch(from: Source): Converted {
  const rows = displayRows(from.xml, from.key);
  const taken = allIds(from.xml);
  const item = (id: string, max: number, children: XmlNode[] = []) =>
    el('qti-simple-associable-choice', { identifier: id, 'match-max': String(max) }, children);
  const left = rows.map((r) => item(idOf(r), 1, r.children));
  const right = ['A', 'B'].map((l) => {
    const id = freeIdentifier(`Right${l === 'A' ? '' : ''}`, taken);
    taken.add(id);
    return item(id, 0);
  });
  const set = (items: XmlElement[]) => el('qti-simple-match-set', {}, items);
  const xml = el(
    'qti-match-interaction',
    {
      'response-identifier': rid(from.xml),
      shuffle: shuffleOf(from.xml, 'false'),
      'max-associations': String(Math.max(1, left.length)),
    },
    [promptOf(from.xml), set(left), set(right)],
  );
  return base('choice-match', xml, [], {
    state: { maxSource: 'auto' },
    focus: 'table input[type="checkbox"]',
    keyNote: 'editor.convert.keyNote.none',
  });
}

function matchToAssociate(from: Source): Converted {
  const items = [...itemsOf(from.xml, 0), ...itemsOf(from.xml, 1)];
  const xml = el(
    'qti-associate-interaction',
    {
      'response-identifier': rid(from.xml),
      shuffle: shuffleOf(from.xml, 'false'),
      'max-associations':
        from.xml.attributes['max-associations'] ?? String(itemsOf(from.xml, 0).length),
    },
    [promptOf(from.xml), ...items],
  );
  // The pairs stay; they lose their direction (the grid shows each pair once, earlier item first).
  return base('match-associate', xml, [...from.key], {
    focus: 'table input[type="checkbox"]',
    keyNote: 'editor.convert.keyNote.pairsKept',
  });
}

function associateToMatch(from: Source): Converted {
  const items = allItems(from.xml);
  const side = new Map<string, 'left' | 'right'>();
  const pairs: [string, string][] = [];
  let dropped = 0;
  for (const value of from.key) {
    const p = splitPair(value);
    if (!p) continue;
    let [a, b] = p;
    if (side.get(a) === 'right' || side.get(b) === 'left') [a, b] = [b, a];
    if (side.get(a) === 'right' || side.get(b) === 'left') {
      dropped += 1;
      continue;
    }
    side.set(a, 'left');
    side.set(b, 'right');
    pairs.push([a, b]);
  }
  const place = (e: XmlElement) => side.get(idOf(e)) ?? 'left';
  let left = items.filter((e) => place(e) === 'left');
  let right = items.filter((e) => place(e) === 'right');
  if (right.length === 0 && left.length > 1) {
    // Match needs two lists with items: the last unpaired item goes right.
    const last = left[left.length - 1];
    if (last) {
      left = left.slice(0, -1);
      right = [last];
    }
  }
  const asLeft = (e: XmlElement) => e;
  const asRight = (e: XmlElement) => withAttr(e, 'match-max', '0');
  const set = (list: XmlElement[]) => el('qti-simple-match-set', {}, list);
  const xml = el(
    'qti-match-interaction',
    {
      'response-identifier': rid(from.xml),
      shuffle: shuffleOf(from.xml, 'false'),
      'max-associations':
        from.xml.attributes['max-associations'] ?? String(Math.max(1, left.length)),
    },
    [promptOf(from.xml), set(left.map(asLeft)), set(right.map(asRight))],
  );
  return base(
    'associate-match',
    xml,
    pairs.map(([a, b]) => `${a} ${b}`),
    {
      focus: 'table input[type="checkbox"]',
      keyNote: 'editor.convert.keyNote.pairs',
      dropped,
    },
  );
}

function textEntryToExtended(from: Source): Converted {
  const attrs: Record<string, string> = {
    'response-identifier': rid(from.xml),
    'expected-lines': '8',
  };
  for (const name of ['expected-length', 'pattern-mask']) {
    const v = from.xml.attributes[name];
    if (v !== undefined) attrs[name] = v;
  }
  const xml = el('qti-extended-text-interaction', attrs, [el('qti-prompt', {})]);
  return base('text-entry-extended-text', xml, [], {
    ellipsis: true,
    // The accepted answers (and their mapping) go with the answer box.
    state: { dropMapping: true },
    focus: 'self',
    keyNote: 'editor.convert.keyNote.none',
  });
}

function extendedToTextEntry(from: Source): Converted {
  const attrs: Record<string, string> = {
    'response-identifier': rid(from.xml),
    'expected-length': from.xml.attributes['expected-length'] ?? '10',
  };
  const mask = from.xml.attributes['pattern-mask'];
  if (mask !== undefined) attrs['pattern-mask'] = mask;
  const xml = el('qti-text-entry-interaction', attrs);
  return base('extended-text-text-entry', xml, [], {
    shape: 'inline',
    sentence: textOf(promptOf(from.xml)).trim(),
    focus: 'self',
    keyNote: 'editor.convert.keyNote.none',
  });
}

const RULES: Record<string, (from: Source) => Conversion> = {
  'choice>order': choiceToOrder,
  'order>choice': orderToChoice,
  'choice>inline-choice': choiceToInline,
  'inline-choice>choice': inlineToChoice,
  'hottext>choice': hottextToChoice,
  'choice>match': choiceToMatch,
  'match>associate': matchToAssociate,
  'associate>match': associateToMatch,
  'text-entry>extended-text': textEntryToExtended,
  'extended-text>text-entry': extendedToTextEntry,
};

const SPECIFIC_NO: Record<string, string> = {
  'choice>hottext': 'editor.convert.no.choice-hottext',
  'match>gap-match': 'editor.convert.no.match-gap-match',
  'gap-match>match': 'editor.convert.no.gap-match-match',
};

/** The conversion of an interaction into another kind, or why it is not possible. Pure. */
export function convert(from: Source, to: string): Conversion {
  const fromId = kindOf(from.xml.name)?.id;
  if (!fromId || !kindById(to)) return refuse('editor.convert.no.generic');
  if (fromId === to) return refuse('editor.convert.no.same');
  // ---- 3b graphic ----
  const graphic = graphicConversion(fromId, to, from);
  if (graphic) return graphic;
  const rule = RULES[`${fromId}>${to}`];
  if (rule) return rule(from);
  return refuse(SPECIFIC_NO[`${fromId}>${to}`] ?? 'editor.convert.no.generic');
}

export const canConvert = (from: Source, to: string): boolean => convert(from, to).ok;

/** The rows What / After the change / Why of a conversion, as i18n keys. */
export function conversionRows(rule: string): { what: string; after: string; why: string }[] {
  return (CONVERT_ROWS[rule] ?? []).map((_, i) => ({
    what: `editor.convert.rule.${rule}.${String(i)}.what`,
    after: `editor.convert.rule.${rule}.${String(i)}.after`,
    why: `editor.convert.rule.${rule}.${String(i)}.why`,
  }));
}

// ---- the object in the document ---------------------------------------------------------------

const OBJECT_TYPES = [
  'interaction',
  'interaction_inline',
  'hottext_interaction',
  'gap_match_interaction',
];

/** What an object in the document is, as a conversion source. */
export function sourceOf(node: PMNode): Source | null {
  if (!OBJECT_TYPES.includes(node.type.name)) return null;
  const xml = interactionNodeXml(node);
  if (!xml) return null;
  return {
    xml,
    key: (node.attrs['key'] as string[] | null) ?? [],
    state: (node.attrs['editor'] as Record<string, unknown> | undefined) ?? {},
  };
}

export interface ConversionOption {
  to: string;
  possible: boolean;
  reasonKey?: string;
  params?: Record<string, string | number>;
  rule?: string;
  dropped?: number;
}

/** Every other kind, with whether the object can become it (the list of the dialog). */
export function conversionOptions(node: PMNode): ConversionOption[] {
  const source = sourceOf(node);
  if (!source) return [];
  const own = kindOf(source.xml.name)?.id;
  return (
    allKinds()
      .filter((k) => k.id !== own)
      // ---- 3b graphic ---- (helper kinds of the position object stage are not question types)
      .filter((k) => k.id !== 'position-object-item' && k.id !== 'position-object-add')
      .map((k): ConversionOption => {
        const result = convert(source, k.id);
        return result.ok
          ? { to: k.id, possible: true, rule: result.rule, dropped: result.dropped }
          : {
              to: k.id,
              possible: false,
              reasonKey: result.reasonKey,
              ...(result.params ? { params: result.params } : {}),
            };
      })
  );
}

/** The position of the interaction object the selection is on or in. */
export function objectAt(view: EditorView): number | null {
  const { selection, doc } = view.state;
  if (selection instanceof NodeSelection && OBJECT_TYPES.includes(selection.node.type.name))
    return selection.from;
  const $from = doc.resolve(selection.from);
  for (let d = $from.depth; d >= 1; d -= 1) {
    if (OBJECT_TYPES.includes($from.node(d).type.name)) return $from.before(d);
  }
  return null;
}

/**
 * Changes the object at `pos` into kind `to` in one transaction. Block and inline objects are
 * different nodes: a block becomes a paragraph with the old prompt as its sentence, an inline
 * object is replaced by "…" in its sentence and the new block follows that paragraph.
 */
export function convertObject(
  view: EditorView,
  env: CommandEnv,
  pos: number,
  to: string,
): CommandResult {
  const { state } = view;
  const node = state.doc.nodeAt(pos);
  const source = node ? sourceOf(node) : null;
  const target = kindById(to);
  if (!node || !source || !target) return refused(env, 'editor.convert.no.noObject');
  const result = convert(source, to);
  if (!result.ok) return refused(env, result.reasonKey, result.params);

  const tr = state.tr;
  const attrs = { xml: result.xml, key: result.key, editor: result.state };
  const fromInline = node.type.name === 'interaction_inline';
  let newPos = pos;
  if (!fromInline && !target.inline) {
    tr.replaceWith(pos, pos + node.nodeSize, nodeType('interaction').create(attrs));
  } else if (!fromInline && target.inline) {
    const atom = nodeType('interaction_inline').create(attrs);
    const sentence = result.sentence ? `${result.sentence} ` : '';
    const paragraph = nodeType('paragraph').create(
      null,
      sentence ? [schema.text(sentence), atom] : [atom],
    );
    tr.replaceWith(pos, pos + node.nodeSize, paragraph);
    newPos = pos + 1 + sentence.length;
  } else if (fromInline && !target.inline) {
    const $pos = state.doc.resolve(pos);
    let at: number | null = null;
    for (let d = $pos.depth; d >= 1; d -= 1) {
      const parent = $pos.node(d - 1);
      const index = $pos.index(d - 1) + 1;
      if (parent.canReplaceWith(index, index, nodeType('interaction'))) {
        at = $pos.after(d);
        break;
      }
    }
    if (at === null) return refused(env, 'editor.convert.no.nowhere');
    // "…" has the size of the atom, so `at` stays right.
    tr.replaceWith(pos, pos + node.nodeSize, schema.text('…', $pos.marks()));
    tr.insert(at, nodeType('interaction').create(attrs));
    newPos = at;
  } else {
    tr.replaceWith(pos, pos + node.nodeSize, nodeType('interaction_inline').create(attrs));
  }
  tr.setSelection(NodeSelection.create(tr.doc, newPos));
  view.dispatch(closeHistory(tr).scrollIntoView());

  const dom = view.nodeDOM(newPos);
  if (dom instanceof HTMLElement) {
    const control = result.focus === 'self' ? dom : dom.querySelector<HTMLElement>(result.focus);
    (control ?? dom).focus();
  }
  const count = result.dropped;
  const t = env.t;
  const text = t('editor.convert.typeChanged', {
    from: t(`editor.convert.kind.${kindOf(source.xml.name)?.id ?? ''}`),
    to: t(`editor.convert.kind.${to}`),
    key: [t(result.keyNote), count > 0 ? t('editor.convert.dropped', { count }) : '']
      .filter(Boolean)
      .join(' '),
  });
  env.callbacks.announce(text);
  return { ok: true };
}

function refused(
  env: CommandEnv,
  reasonKey: string,
  params?: Record<string, string | number>,
): CommandResult {
  const text = env.t(reasonKey, params);
  env.callbacks.status(text);
  env.callbacks.announce(text);
  return { ok: false, reasonKey };
}

registerCommand('interaction.changeType', (view, env, args) => {
  const pos = typeof args['pos'] === 'number' ? args['pos'] : objectAt(view);
  if (pos === null) return refused(env, 'editor.convert.no.noObject');
  const to = args['to'];
  if (typeof to !== 'string') {
    env.callbacks.requestDialog({ kind: 'changeType', pos });
    return { ok: true };
  }
  return convertObject(view, env, pos, to);
});
