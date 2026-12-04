import {
  catalogBlockAt,
  catalogOf,
  catalogRefCount,
  catalogWordTarget,
  catalogIdrefOf,
  supportLabelKey,
  type CardData,
  type CatalogData,
  type CatalogTarget,
} from '@qti3-editor/editor';
import { PropertySection } from '@qti3-editor/ui';
import { editorT } from '../editorTexts';
import { useShellState } from '../context';
import type { Selected } from '../propsParts';
import { activeDoc } from '../store';
import { languageName } from './LangPicker';
import { targetName } from './CatalogDialog';
import { useCatalogHost, useOpenCatalogDialog } from './useCatalogHost';
import './a11y.css';

const kindName = (support: string): string => {
  const { key, params } = supportLabelKey(support);
  return editorT(key, params);
};

/** One line about the content of a card: its text, its files or its languages. */
export function cardSummary(card: CardData): string {
  if (card.entries.length > 0)
    return card.entries
      .map((e) => `${languageName(e.lang) || e.lang}${e.text ? `: ${e.text}` : ''}`)
      .join(' · ');
  if (card.files.length > 0) return card.files.map((f) => f.href).join(', ');
  return card.text.length > 70 ? `${card.text.slice(0, 70)}…` : card.text;
}

/**
 * Properties › Accessibility › Alternatives (ADR 0043): the alternatives of the block, and of the
 * word under the cursor. Opens the same dialogs as Shift+F10; nothing is edited in place.
 */
export function CatalogSection({ sel }: { sel: Selected }) {
  const doc = useShellState((s) => activeDoc(s));
  if (!doc) return null;
  return <Section sel={sel} doc={doc} />;
}

function Section({ sel, doc }: { sel: Selected; doc: NonNullable<ReturnType<typeof activeDoc>> }) {
  const host = useCatalogHost(doc);
  const open = useOpenCatalogDialog(doc);
  if (!host || !sel.node.isTextblock) return null;
  const state = host.editor.view.state;
  const block = catalogBlockAt(state.doc, sel.pos);
  if (!block) return null;
  const item = host.item();
  const word = catalogWordTarget(state);
  const blockTarget: CatalogTarget = { kind: 'block', ...block };
  const blockCatalog = catalogOf(item, block.idref);
  const wordIdref = word ? catalogIdrefOf(state, word) : null;
  const wordCatalog = catalogOf(item, wordIdref);
  const cards = (blockCatalog?.cards.length ?? 0) + (wordCatalog?.cards.length ?? 0);

  const list = (catalog: CatalogData | null, target: CatalogTarget, idref: string | null) =>
    catalog && catalog.cards.length > 0 ? (
      <ul className="qe-a11y-list">
        {catalog.cards.map((card) => {
          const mode =
            target.kind === 'word' && card.support === 'glossary-on-screen'
              ? 'glossary'
              : target.kind === 'word' && card.support === 'keyword-translation'
                ? 'translate'
                : 'alternative';
          return (
            <li key={card.support} className="qe-a11y-item">
              <span className="qe-a11y-grow">
                <strong>{kindName(card.support)}</strong>
                {cardSummary(card) ? ` · ${cardSummary(card)}` : ''}
                {idref && catalogRefCount(state.doc, idref) > 1
                  ? ` · ${editorT('a11y.catalog.section.shared', { count: catalogRefCount(state.doc, idref) })}`
                  : ''}
              </span>
              <button
                type="button"
                className="qe-btn qe-a11y-btn"
                aria-label={editorT('a11y.catalog.alt.edit', { kind: kindName(card.support) })}
                onClick={() => {
                  open({ kind: 'catalog', mode, target, support: card.support });
                }}
              >
                {editorT('a11y.catalog.table.edit')}
              </button>
            </li>
          );
        })}
      </ul>
    ) : (
      <p className="qe-a11y-hint">{editorT('a11y.catalog.section.none')}</p>
    );

  return (
    <PropertySection title={editorT('a11y.catalog.section.title')} count={cards}>
      <div className="qe-a11y-stack" data-a11y-catalog-section>
        <p className="qe-field-label">
          {editorT('a11y.catalog.section.forBlock', { name: targetName(blockTarget) })}
        </p>
        {list(blockCatalog, blockTarget, block.idref)}
        <div>
          <button
            type="button"
            className="qe-btn"
            onClick={() => {
              open({ kind: 'catalog', mode: 'alternative', target: blockTarget });
            }}
          >
            {editorT('a11y.catalog.section.add')}
          </button>
        </div>
        {word ? (
          <>
            <p className="qe-field-label">
              {editorT('a11y.catalog.section.forWord', { word: word.text })}
            </p>
            {list(wordCatalog, word, wordIdref)}
            <div className="qe-a11y-line">
              <button
                type="button"
                className="qe-btn"
                onClick={() => {
                  open({ kind: 'catalog', mode: 'glossary', target: word });
                }}
              >
                {editorT('a11y.catalog.section.glossary')}
              </button>
              <button
                type="button"
                className="qe-btn"
                onClick={() => {
                  open({ kind: 'catalog', mode: 'translate', target: word });
                }}
              >
                {editorT('a11y.catalog.section.translate')}
              </button>
              <button
                type="button"
                className="qe-btn"
                onClick={() => {
                  open({ kind: 'catalog', mode: 'alternative', target: word });
                }}
              >
                {editorT('a11y.catalog.section.addForWord')}
              </button>
            </div>
          </>
        ) : null}
      </div>
    </PropertySection>
  );
}
