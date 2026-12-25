import { NodeSelection } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import type { CommandEnv } from '../view/commands';
import type { MenuEntry } from '../view/interactions/kind';
import { cardOf, catalogOf } from './catalog';
import {
  catalogBlockAt,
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
  if (!$from.parent.isTextblock || !$from.sameParent($to)) return catalogBlockAt(doc, pos);
  return catalogBlockAt(doc, $from.before());
}

/** The name of a block in texts: `paragraph 2`. */
export function catalogBlockName(t: CommandEnv['t'], block: BlockTarget): string {
  if (block.type === 'paragraph') return t('editor.catalog.block.paragraph', { n: block.n });
  if (block.type === 'heading') return t('editor.catalog.block.heading', { n: block.n });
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
  );
  return out;
}

/** The name of a row in texts: `the question` or `answer 2`. */
export function catalogRowName(t: CommandEnv['t'], row: RowTarget): string {
  return row.rowId === 'prompt'
    ? t('editor.catalog.row.prompt')
    : t('editor.catalog.row.answer', { n: row.n });
}

/**
 * Shift+F10 on the prompt or an answer of a question: *Alternatives for answer n…*. The anchor is
 * the row's input; the object menu of the kind calls this for its rows (ADR 0043).
 */
export function catalogRowEntries(
  view: EditorView,
  env: CommandEnv,
  pos: number,
  anchor: Element | null,
): MenuEntry[] {
  const rowId =
    anchor?.closest<HTMLElement>('.qe-ix-row')?.dataset['id'] ??
    (anchor?.matches('[data-ix="prompt"]') ? 'prompt' : undefined);
  if (!rowId) return [];
  const row = catalogRowAt(view.state.doc, pos, rowId);
  if (!row) return [];
  return [
    entry(
      'a11y.alternatives',
      'editor.catalog.menu.alternatives',
      () => {
        env.callbacks.requestDialog({ kind: 'catalog', mode: 'alternative', target: row });
      },
      { params: { name: catalogRowName(env.t, row) } },
    ),
  ];
}
