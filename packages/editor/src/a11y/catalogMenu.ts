import { NodeSelection } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import type { XmlElement } from '@qti3-editor/qti-model';
import type { CommandEnv } from '../view/commands';
import type { MenuEntry } from '../view/interactions/kind';
import { cardOf, catalogOf } from './catalog';
import {
  catalogAroundTargets,
  catalogBlockAt,
  textblockDepth,
  catalogRowAt,
  type RowTarget,
  canLinkCatalogWord,
  catalogIdrefOf,
  catalogWordTarget,
  type BlockTarget,
  type CatalogTarget,
} from './catalogBody';

/**
 * Shift+F10 entries of the catalog (ADR 0043): *Add to the glossary…*, *Translate…* for the
 * selected words (or the word under the cursor), and *Alternatives for paragraph n…* for the
 * block around them. They open the catalog dialog of the app (`DialogRequest` kind `catalog`).
 */

const entry = (
  id: string,
  labelKey: string,
  run: () => void,
  more: Partial<Omit<MenuEntry, 'id' | 'labelKey' | 'run'>> = {},
): MenuEntry => ({ id, labelKey, run, ...more });

/** The block the menu is about: the textblock around the cursor, or a selected block. */
function blockOf(view: EditorView, pos: number): BlockTarget | null {
  const { selection, doc } = view.state;
  if (selection instanceof NodeSelection) return catalogBlockAt(doc, selection.from);
  const { $from, $to } = selection;
  // A selection over several blocks: the block the menu was opened on, when it is a text block.
  const depth = textblockDepth($from);
  if (depth === 0 || textblockDepth($to) !== depth || $from.start(depth) !== $to.start(depth))
    return catalogBlockAt(doc, pos);
  return catalogBlockAt(doc, $from.before(depth));
}

const BLOCK_WORDS: Record<string, string> = {
  heading: 'heading',
  code_block: 'code',
  section_block: 'section',
  horizontal_rule: 'line',
  feedback_inline: 'feedback',
  template_inline: 'template',
};

/** The name of a block in texts: `paragraph 2`. */
export function catalogBlockName(t: CommandEnv['t'], block: BlockTarget): string {
  if (block.type === 'paragraph') return t('editor.catalog.block.paragraph', { n: block.n });
  const key = BLOCK_WORDS[block.type];
  if (key) return t(`editor.catalog.block.${key}`, { n: block.n });
  return t('editor.catalog.block.other');
}

const short = (word: string): string => (word.length > 30 ? `${word.slice(0, 29)}…` : word);

export function catalogEntries(view: EditorView, env: CommandEnv, pos: number): MenuEntry[] {
  const word = catalogWordTarget(view.state);
  const block = word ? word.block : blockOf(view, pos);
  if (!block) return [];
  const open = (mode: 'alternative' | 'glossary' | 'translate', target: CatalogTarget) => () => {
    env.callbacks.requestDialog({ kind: 'catalog', mode, target });
  };
  const out: MenuEntry[] = [];
  if (word) {
    const idref = catalogIdrefOf(view.state, word);
    const source = env.catalogItem ?? env.item;
    const catalog = idref && source ? catalogOf(source(), idref) : null;
    const noMarks = canLinkCatalogWord(view.state, word.from)
      ? {}
      : { disabled: true, reasonKey: 'editor.catalog.menu.reason.noMarks' };
    const label = short(word.text);
    out.push(
      entry(
        'a11y.glossary',
        cardOf(catalog, 'glossary-on-screen')
          ? 'editor.catalog.menu.glossaryEdit'
          : 'editor.catalog.menu.glossary',
        open('glossary', word),
        { params: { word: label }, ...noMarks },
      ),
      entry(
        'a11y.translate',
        cardOf(catalog, 'keyword-translation')
          ? 'editor.catalog.menu.translateEdit'
          : 'editor.catalog.menu.translate',
        open('translate', word),
        { params: { word: label }, ...noMarks },
      ),
    );
  }
  out.push(
    entry(
      'a11y.alternatives',
      'editor.catalog.menu.alternatives',
      open('alternative', { kind: 'block', ...block }),
      { params: { name: catalogBlockName(env.t, block) } },
    ),
    // The elements the cursor is in: inline feedback, a section around the paragraph.
    ...catalogAroundTargets(view.state).map((around, i) =>
      entry(
        `a11y.alternatives.around${String(i)}`,
        'editor.catalog.menu.alternatives',
        open('alternative', { kind: 'block', ...around }),
        { params: { name: catalogBlockName(env.t, around) } },
      ),
    ),
  );
  return out;
}

/** The word for a row in texts, when it is not an answer. */
const ROW_WORDS: Record<string, string> = {
  'qti-gap-text': 'choice',
  'qti-gap-img': 'choice',
  'qti-hottext': 'word',
  'qti-gap': 'gap',
  'qti-hotspot-choice': 'area',
  'qti-associable-hotspot': 'area',
};

/** The name of a row in texts: `the question`, `answer 2`, `area 1`. */
export function catalogRowName(t: CommandEnv['t'], row: RowTarget): string {
  if (row.rowId === 'prompt') return t('editor.catalog.row.prompt');
  if (row.rowId === 'qti-label') return t('editor.catalog.row.label');
  return t(`editor.catalog.row.${ROW_WORDS[row.element] ?? 'answer'}`, { n: row.n });
}

const rowEntry = (env: CommandEnv, row: RowTarget, id = 'a11y.alternatives'): MenuEntry =>
  entry(
    id,
    'editor.catalog.menu.alternatives',
    () => {
      env.callbacks.requestDialog({ kind: 'catalog', mode: 'alternative', target: row });
    },
    { params: { name: catalogRowName(env.t, row) } },
  );

/**
 * Shift+F10 on the prompt or a choice of a question: *Alternatives for answer n…*. The anchor is
 * the row's input or line; the object menu of the kind calls this for its rows (ADR 0043). A gap
 * word or selectable word of the page is its own node and needs no anchor.
 */
export function catalogRowEntries(
  view: EditorView,
  env: CommandEnv,
  pos: number,
  anchor: Element | null,
): MenuEntry[] {
  const node = view.state.doc.nodeAt(pos);
  const own = (node?.attrs['xmlAttrs'] as Record<string, string> | undefined)?.['identifier'];
  const rowId =
    anchor?.closest<HTMLElement>('.qe-ix-row, .qe-gx-row, .qe-gg-piece')?.dataset['id'] ??
    (anchor?.matches('[data-ix="prompt"]') ? 'prompt' : own);
  if (!rowId) return [];
  const row = catalogRowAt(view.state.doc, pos, rowId);
  return row ? [rowEntry(env, row)] : [];
}

/**
 * The menu of a dropdown in the text: one entry per option, as the options themselves are only in
 * its popover.
 */
export function catalogOptionEntries(view: EditorView, env: CommandEnv, pos: number): MenuEntry[] {
  const xml = view.state.doc.nodeAt(pos)?.attrs['xml'] as XmlElement | undefined;
  if (xml?.name !== 'qti-inline-choice-interaction') return [];
  return xml.children.flatMap((c) => {
    if (c.kind !== 'element' || (c.name !== 'qti-inline-choice' && c.name !== 'qti-label'))
      return [];
    const id = c.name === 'qti-label' ? c.name : (c.attributes['identifier'] ?? '');
    const row = catalogRowAt(view.state.doc, pos, id);
    return row ? [rowEntry(env, row, `a11y.alternatives.${id}`)] : [];
  });
}
