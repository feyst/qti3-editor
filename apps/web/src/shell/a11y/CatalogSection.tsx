import { Fragment } from 'react';
import {
  catalogBlockAt,
  catalogRowAt,
  type RowTarget,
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
import { inSentence } from '../plainNames';
import { DeleteButton, List, ListRow } from '../panel/lists';
import { dropCard } from './catalogActions';
import { useShellState } from '../context';
import { flowPlane } from '../flowPlane';
import type { Selected } from '../propsParts';
import { activeDoc, type Doc } from '../store';
import { languageName } from './LangPicker';
import { targetName } from './catalogTarget';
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

/** {@link cardSummary} on screen: the text of a card in its own language (WCAG 3.1.2). */
export function CardSummary({ card }: { card: CardData }) {
  if (card.entries.length > 0)
    return card.entries.map((e, i) => (
      <Fragment key={i}>
        {i > 0 ? ' · ' : ''}
        {languageName(e.lang) || e.lang}
        {e.text ? (
          <>
            {': '}
            <span lang={e.contentLang || e.lang || undefined}>{e.text}</span>
          </>
        ) : null}
      </Fragment>
    ));
  const text = cardSummary(card);
  if (card.files.length > 0) return text;
  return <span lang={card.contentLang || card.lang || undefined}>{text}</span>;
}

/** What the catalog sections of the tab need about the selection; `null` when there is nothing to show. */
function useParts(sel: Selected, doc: Doc) {
  const own = useCatalogHost(doc);
  const openItem = useOpenCatalogDialog(doc);
  // The text of a pop-up has its own editor; its catalog is that of the item.
  const plane = flowPlane.current();
  const popup = plane?.editor.view === sel.editor.view ? plane.popup : undefined;
  const host = popup ? popup.host() : own;
  const open = popup ? popup.openCatalog : openItem;
  if (!host) return null;
  const state = host.editor.view.state;
  const block = catalogBlockAt(state.doc, sel.pos);
  if (!block) return null;
  const item = host.item();
  const word = catalogWordTarget(state);
  const blockTarget: CatalogTarget = { kind: 'block', ...block };
  const wordIdref = word ? catalogIdrefOf(state, word) : null;
  return {
    host,
    open,
    popup,
    state,
    block,
    blockTarget,
    blockCatalog: catalogOf(item, block.idref),
    word,
    wordIdref,
    wordCatalog: catalogOf(item, wordIdref),
  };
}

type Parts = NonNullable<ReturnType<typeof useParts>>;

/** The cards of a catalog, one row each: Edit opens the dialog, Delete takes the card away (Ctrl+Z restores it). */
function CardList({
  parts,
  catalog,
  target,
  idref,
  glossaryOnly,
}: {
  parts: Parts;
  catalog: CatalogData | null;
  target: CatalogTarget;
  idref: string | null;
  /** Glossary rows say "Delete from the glossary". */
  glossaryOnly?: boolean;
}) {
  const { host, open, state, popup } = parts;
  if (!catalog || catalog.cards.length === 0) return null;
  return (
    <List label={editorT('a11y.catalog.section.title')} className="qe-a11y-list">
      {catalog.cards.map((card) => {
        const mode =
          target.kind === 'word' && card.support === 'glossary-on-screen'
            ? 'glossary'
            : target.kind === 'word' && card.support === 'keyword-translation'
              ? 'translate'
              : 'alternative';
        return (
          <ListRow as="div" key={card.support} className="qe-a11y-item">
            <span className="qe-a11y-grow">
              <strong>{kindName(card.support)}</strong>
              {cardSummary(card) ? (
                <>
                  {' · '}
                  <CardSummary card={card} />
                </>
              ) : null}
              {idref && catalogRefCount(state.doc, idref) > 1
                ? ` · ${editorT('a11y.catalog.section.shared', { count: catalogRefCount(state.doc, idref) })}`
                : ''}
            </span>
            <button
              type="button"
              className="qe-btn qe-a11y-btn"
              aria-label={editorT('a11y.catalog.alt.editKind', { kind: kindName(card.support) })}
              onClick={() => {
                open({ kind: 'catalog', mode, target, support: card.support });
              }}
            >
              {editorT('a11y.catalog.table.edit')}
            </button>
            <DeleteButton
              name={inSentence(kindName(card.support))}
              thing={kindName(card.support)}
              controlId={
                glossaryOnly ? 'catalog.section.removeFromGlossary' : 'catalog.section.deleteCard'
              }
              className="qe-btn qe-a11y-btn"
              {...(glossaryOnly
                ? {
                    label: editorT('a11y.tab.removeGlossaryNamed', {
                      kind: kindName(card.support),
                    }),
                  }
                : {})}
              onDelete={() => {
                dropCard(host, target, card.support);
                // The last row takes the list with it. In a pop-up the focus would fall to the
                // item, and the tab with it: it goes back to the text of the pop-up.
                if (popup && catalog.cards.length === 1)
                  requestAnimationFrame(() => {
                    popup.host().editor.focus();
                  });
              }}
            >
              {glossaryOnly ? editorT('a11y.catalog.section.removeGlossary') : undefined}
            </DeleteButton>
          </ListRow>
        );
      })}
    </List>
  );
}

const opener = (
  open: Parts['open'],
  mode: 'alternative' | 'glossary' | 'translate',
  target: CatalogTarget,
  id: string,
  label: string,
) => (
  <button
    type="button"
    className="qe-btn"
    data-control-id={id}
    data-list-add
    onClick={() => {
      open({ kind: 'catalog', mode, target });
    }}
  >
    {label}
  </button>
);

/** Tab Accessibility › Alternatives (T1): the alternatives of the block; Add opens the dialog. */
export function AlternativesBody({ sel, doc }: { sel: Selected; doc: Doc }) {
  const parts = useParts(sel, doc);
  const whole = <WholeText doc={doc} />;
  const host = useCatalogHost(doc);
  const openItem = useOpenCatalogDialog(doc);
  const label = host ? catalogRowAt(host.editor.view.state.doc, sel.pos, 'qti-label') : null;
  if (host && label) return <RowAlternatives host={host} open={openItem} target={label} />;
  if (!parts)
    return (
      <>
        <p className="qe-hint">{editorT('a11y.tab.alternativesNone')}</p>
        {whole}
      </>
    );
  const { open, block, blockTarget, blockCatalog } = parts;
  return (
    <div className="qe-a11y-stack" data-a11y-alternatives>
      <p className="qe-field-label">
        {editorT('a11y.catalog.section.listFor', { name: targetName(blockTarget) })}
      </p>
      {(blockCatalog?.cards.length ?? 0) === 0 ? (
        <p className="qe-a11y-hint">{editorT('a11y.catalog.section.none')}</p>
      ) : (
        <CardList parts={parts} catalog={blockCatalog} target={blockTarget} idref={block.idref} />
      )}
      <div>
        {opener(
          open,
          'alternative',
          blockTarget,
          'catalog.section.addAlternative',
          editorT('a11y.catalog.section.add'),
        )}
      </div>
      {whole}
    </div>
  );
}

/** The label of a dropdown (`qti-label`, info§5.82): a row of the question, with its own alternatives. */
function RowAlternatives({
  host,
  open,
  target,
}: {
  host: Parts['host'];
  open: Parts['open'];
  target: RowTarget;
}) {
  const catalog = catalogOf(host.item(), target.idref);
  const parts = { host, open, state: host.editor.view.state, popup: undefined } as Parts;
  return (
    <div className="qe-a11y-stack" data-a11y-label>
      <p className="qe-field-label">
        {editorT('a11y.catalog.section.listFor', { name: targetName(target) })}
      </p>
      <CardList parts={parts} catalog={catalog} target={target} idref={target.idref} />
      <div>
        {opener(
          open,
          'alternative',
          target,
          'catalog.section.addAlternative',
          editorT('a11y.catalog.section.add'),
        )}
      </div>
    </div>
  );
}

/** A shared text: the alternatives of the text as a whole (`qti-stimulus-body`, info§5.137). */
function WholeText({ doc }: { doc: Doc }) {
  const host = useCatalogHost(doc);
  const open = useOpenCatalogDialog(doc);
  if (doc.view !== 'sharedText' || !host) return null;
  const item = host.item();
  const body = item.root.children.find(
    (c) => c.kind === 'element' && c.name === 'qti-stimulus-body',
  );
  const idref = body?.kind === 'element' ? (body.attributes['data-catalog-idref'] ?? null) : null;
  const target: CatalogTarget = { kind: 'body', idBase: 'alt-text', excerpt: '', idref };
  const catalog = catalogOf(item, idref);
  const parts = { host, open, state: host.editor.view.state, popup: undefined } as Parts;
  return (
    <div className="qe-a11y-stack" data-a11y-whole-text>
      <p className="qe-field-label">
        {editorT('a11y.catalog.section.listFor', { name: targetName(target) })}
      </p>
      <CardList parts={parts} catalog={catalog} target={target} idref={idref} />
      <div>
        {opener(
          open,
          'alternative',
          target,
          'catalog.section.addTextAlternative',
          editorT('a11y.catalog.section.addText'),
        )}
      </div>
    </div>
  );
}

/** Tab Accessibility › Glossary (T1): the word under the cursor and its entries. */
export function GlossaryBody({ sel, doc }: { sel: Selected; doc: Doc }) {
  const parts = useParts(sel, doc);
  if (!parts?.word) return <p className="qe-hint">{editorT('a11y.tab.glossaryNone')}</p>;
  const { open, word, wordIdref, wordCatalog } = parts;
  return (
    <div className="qe-a11y-stack" data-a11y-glossary>
      <p className="qe-field-label">{editorT('a11y.tab.glossaryFor', { word: word.text })}</p>
      <CardList parts={parts} catalog={wordCatalog} target={word} idref={wordIdref} glossaryOnly />
      <div className="qe-a11y-line">
        {opener(
          open,
          'glossary',
          word,
          'catalog.section.addGlossary',
          editorT('a11y.catalog.section.glossary'),
        )}
        {opener(
          open,
          'translate',
          word,
          'catalog.section.translateWord',
          editorT('a11y.catalog.section.translate'),
        )}
        {opener(
          open,
          'alternative',
          word,
          'catalog.section.addWordAlternative',
          editorT('a11y.catalog.section.addForWord'),
        )}
      </div>
    </div>
  );
}

/**
 * The alternatives of the block and of the word under the cursor in one section (ADR 0043).
 * The tab Accessibility draws the two parts in their own sections; this is the old shape.
 */
export function CatalogSection({ sel }: { sel: Selected }) {
  const doc = useShellState((s) => activeDoc(s));
  if (!doc) return null;
  return <Together sel={sel} doc={doc} />;
}

function Together({ sel, doc }: { sel: Selected; doc: Doc }) {
  const parts = useParts(sel, doc);
  if (!parts) return null;
  const cards = (parts.blockCatalog?.cards.length ?? 0) + (parts.wordCatalog?.cards.length ?? 0);
  return (
    <PropertySection title={editorT('a11y.catalog.section.title')} count={cards}>
      <div data-a11y-catalog-section>
        <AlternativesBody sel={sel} doc={doc} />
        {parts.word ? <GlossaryBody sel={sel} doc={doc} /> : null}
      </div>
    </PropertySection>
  );
}
