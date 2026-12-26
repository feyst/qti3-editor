import { feedbackQuestions, modalFeedback, writeItem } from '@qti3-editor/editor';
import type { ItemDocument, XmlElement } from '@qti3-editor/qti-model';
import { useMemo, useState, type MouseEvent } from 'react';
import { XmlAttributes } from '../attributes/SharedAttributes';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import { DeleteButton, List } from '../panel/lists';
import type { Doc } from '../store';
import { ModalText } from './ModalText';
import './modal.css';
import { afterDialogFrame } from '../focus';

type Kind = 'RIGHT' | 'WRONG' | 'EMPTY';
const KINDS: readonly Kind[] = ['RIGHT', 'WRONG', 'EMPTY'];

/**
 * The pop-ups after submitting (ADR 0042, addition of 2026-12-11): `qti-modal-feedback` is a child
 * of the item, so the page does not show it. This panel under the page lists them: when each is
 * shown, its title, its text, and where it goes away. Every change is one undo step; the item is
 * written again afterwards, so the rule that shows a pop-up is written with it (ADR 0029 2b).
 */
export function ModalFeedbackPanel({ doc }: { doc: Doc }) {
  const { controller } = useShell();
  // `doc` is a new object after every change of the document; the item follows it.
  const item = useMemo<ItemDocument | null>(
    () => controller.page.currentItem(doc.id),
    [controller, doc],
  );
  const modals = item ? modalFeedback.modalFeedbacks(item.root) : [];
  const editor = controller.page.editor(doc.id);
  const questions = editor ? feedbackQuestions(editor.view.state.doc) : [];
  if (!item || modals.length === 0) return null;

  /** One undo step: the change, then the item written again with the page as it is. */
  const commit = (key: string, change: (it: ItemDocument) => ItemDocument) => {
    const pm = controller.page.editor(doc.id)?.view.state.doc;
    if (!pm) return;
    controller.page.editItem(doc.id, (it) => writeItem(change(it), pm), key);
  };
  const keyed = (id: string): boolean =>
    item.root.children.some(
      (c) =>
        c.kind === 'element' &&
        c.name === 'qti-response-declaration' &&
        c.attributes['identifier'] === id &&
        c.children.some((k) => k.kind === 'element' && k.name === 'qti-correct-response'),
    );
  const whenOptions = questions.flatMap((q) =>
    KINDS.map((kind) => ({
      value: `${q.id}_${kind}`,
      text: editorT(`feedback.add.when.${kind.toLowerCase()}`, { n: String(q.number) }),
      off: kind !== 'EMPTY' && !keyed(q.id),
    })),
  );

  return (
    <section className="qe-modals" aria-labelledby="qe-modals-title" data-modal-feedback>
      <h2 id="qe-modals-title" className="qe-modals-title">
        {editorT('feedback.modal.title')}
      </h2>
      <p className="qe-hint">{editorT('feedback.modal.help')}</p>
      <List label={editorT('feedback.modal.title')}>
        {modals.map((m, i) => (
          <ModalRow
            key={`${String(i)}-${m.attributes['identifier'] ?? ''}`}
            doc={doc}
            modal={m}
            index={i}
            options={whenOptions}
            onChange={(field, change) => {
              commit(`modal-${String(i)}-${field}`, (it) =>
                modalFeedback.changeModal(it, i, change),
              );
            }}
            onRemove={() => {
              commit(`modal-remove-${String(i)}`, (it) => modalFeedback.removeModal(it, i));
              // The last pop-up takes the whole panel with it: the focus goes back to the page.
              if (modals.length === 1)
                afterDialogFrame(() => {
                  controller.focusDocument();
                });
            }}
          />
        ))}
      </List>
    </section>
  );
}

/**
 * A press on a button below the text of a pop-up keeps the focus where it is. Leaving the text writes
 * it, a note in the margin goes and the page moves; without scroll anchoring (WebKit) the button then
 * moves from under the pointer and the click is lost.
 */
const keepFocus = (e: MouseEvent) => {
  e.preventDefault();
};

function ModalRow({
  doc,
  modal,
  index,
  options,
  onChange,
  onRemove,
}: {
  doc: Doc;
  modal: XmlElement;
  index: number;
  options: readonly { value: string; text: string; off: boolean }[];
  onChange: (field: string, change: (m: XmlElement) => XmlElement) => void;
  onRemove: () => void;
}) {
  const identifier = modal.attributes['identifier'] ?? '';
  const known = options.some((o) => o.value === identifier);
  const [title, setTitle] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<string | null>(null);
  const n = String(index + 1);
  return (
    <fieldset className="qe-modal" data-modal={n} data-list-row>
      <legend className="qe-modal-legend">{editorT('feedback.modal.legend', { n })}</legend>
      <label className="qe-field">
        <span className="qe-field-label">{editorT('feedback.add.when')}</span>
        <select
          className="qe-input"
          data-control-id="feedback.modal.when"
          value={identifier}
          onChange={(e) => {
            onChange('when', (m) => modalFeedback.modalAttr(m, 'identifier', e.target.value));
          }}
        >
          {known ? null : (
            <option value={identifier}>
              {editorT('feedback.modal.own', { name: identifier })}
            </option>
          )}
          {options.map((o) => (
            <option key={o.value} value={o.value} disabled={o.off && o.value !== identifier}>
              {o.text}
            </option>
          ))}
        </select>
      </label>
      <label className="qe-field">
        <span className="qe-field-label">{editorT('feedback.modal.titleLabel')}</span>
        <input
          type="text"
          className="qe-input"
          data-control-id="feedback.modal.title"
          value={title ?? modal.attributes['title'] ?? ''}
          onChange={(e) => {
            setTitle(e.target.value);
          }}
          onBlur={() => {
            if (title !== null)
              onChange('title', (m) => modalFeedback.modalAttr(m, 'title', title));
            setTitle(null);
          }}
        />
      </label>
      <div className="qe-field">
        <span className="qe-field-label" aria-hidden="true">
          {editorT('feedback.modal.text')}
        </span>
        <ModalText
          doc={doc}
          modal={modal}
          index={index}
          label={`${editorT('feedback.modal.text')}, ${editorT('feedback.modal.legend', { n })}`}
        />
      </div>
      <label className="qe-field">
        <span className="qe-field-label">{editorT('feedback.modal.showHide')}</span>
        <select
          className="qe-input"
          data-control-id="feedback.modal.showHide"
          value={modal.attributes['show-hide'] ?? 'show'}
          onChange={(e) => {
            onChange('showHide', (m) => modalFeedback.modalAttr(m, 'show-hide', e.target.value));
          }}
        >
          <option value="show">{editorT('page.props.showHideShow')}</option>
          <option value="hide">{editorT('page.props.showHideHide')}</option>
        </select>
      </label>
      {/* Woordenlijst W1: the variable and the attributes are QTI words; they wait under More. */}
      <details className="qe-details" data-modal-more>
        <summary onMouseDown={keepFocus}>{editorT('props.sec.more')}</summary>
        <label className="qe-field">
          <span className="qe-field-label">{editorT('feedback.modal.outcome')}</span>
          <input
            type="text"
            className="qe-input"
            data-control-id="feedback.modal.outcome"
            value={outcome ?? modal.attributes['outcome-identifier'] ?? ''}
            onChange={(e) => {
              setOutcome(e.target.value);
            }}
            onBlur={() => {
              if (outcome !== null && outcome.trim() !== '')
                onChange('outcome', (m) =>
                  modalFeedback.modalAttr(m, 'outcome-identifier', outcome.trim()),
                );
              setOutcome(null);
            }}
          />
        </label>
        <XmlAttributes
          element={modal}
          only="data-*"
          apply={(next) => {
            onChange('data', () => next);
          }}
        />
      </details>
      {/* The click first, then the text is left and written: see keepFocus. */}
      <div
        onMouseDown={keepFocus}
        onClickCapture={() => {
          const focused = document.activeElement;
          if (focused instanceof HTMLElement && focused.closest('[data-modal-text]'))
            focused.blur();
        }}
      >
        <DeleteButton
          name={editorT('props.list.delete.popup', { n: n })}
          label={editorT('props.list.delete.popup', { n: n })}
          deleted={editorT('props.list.deleted.popup', { n: n })}
          controlId="feedback.modal.remove"
          onDelete={onRemove}
        />
      </div>
    </fieldset>
  );
}
