import {
  feedbackPlace,
  feedbackQuestions,
  kindOf,
  type FeedbackQuestion,
} from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useMemo, useState } from 'react';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import type { Doc } from '../store';

type Kind = 'RIGHT' | 'WRONG' | 'EMPTY';
type Where = 'under' | 'here';

/** The `<R>_<KIND>` marks of ADR 0029 section 2b, in the order of the *When* list. */
const KINDS: readonly Kind[] = ['RIGHT', 'WRONG', 'EMPTY'];

/**
 * Add feedback (Ctrl+Shift+F, ADR 0042): *Where* the block goes and *When* it is shown. The
 * choice becomes one feedback block with the mark of ADR 0029 section 2b; the rule that sets it
 * is written when the item is saved.
 */
export function FeedbackDialog({ doc }: { doc: Doc }) {
  const { env, controller } = useShell();
  const editor = controller.page.editor(doc.id);
  const item = controller.page.currentItem(doc.id);
  const questions = useMemo<FeedbackQuestion[]>(
    () => (editor ? feedbackQuestions(editor.view.state.doc) : []),
    [editor],
  );
  /** Whether the question has a right answer: only then "right" and "wrong" mean anything. */
  const keyed = (q: FeedbackQuestion): boolean =>
    item?.root.children.some(
      (c) =>
        c.kind === 'element' &&
        c.name === 'qti-response-declaration' &&
        c.attributes['identifier'] === q.id &&
        c.children.some((k) => k.kind === 'element' && k.name === 'qti-correct-response'),
    ) ?? false;
  const options = questions.flatMap((q) =>
    KINDS.map((kind) => ({
      value: `${q.id}_${kind}`,
      q,
      kind,
      disabled: kind !== 'EMPTY' && !keyed(q),
    })),
  );
  const firstFree = options.find((o) => !o.disabled);
  const [when, setWhen] = useState(firstFree?.value ?? '');
  const [where, setWhere] = useState<Where>('under');
  const chosen = options.find((o) => o.value === when);

  const close = (inserted: boolean) => {
    controller.page.closeDialog(doc.id);
    window.requestAnimationFrame(() => {
      if (inserted || document.activeElement === document.body || !document.activeElement)
        controller.focusDocument();
    });
  };
  const apply = () => {
    if (!chosen || !editor) return;
    const at = where === 'under' ? feedbackPlace(editor.view.state.doc, chosen.q) : undefined;
    controller.page.closeDialog(doc.id);
    // The focus goes back to the page first, so the new block takes it and typing lands in it.
    window.requestAnimationFrame(() => {
      controller.focusDocument();
      controller.page.run(doc.id, 'insert.feedbackBlock', {
        outcomeIdentifier: 'FEEDBACK',
        identifier: chosen.value,
        ...(at === undefined ? {} : { at }),
      });
    });
  };

  const buttons: DialogButton[] = [
    {
      id: 'add',
      label: editorT('feedback.add.insert'),
      role: 'default',
      disabled: !chosen,
      onPress: apply,
      keepOpen: true,
    },
    { id: 'cancel', label: editorT('feedback.add.cancel'), role: 'cancel' },
  ];
  const label = (o: (typeof options)[number]): string => {
    const key = `feedback.add.when.${o.kind.toLowerCase()}`;
    const text = editorT(key, { n: String(o.q.number) });
    return o.disabled
      ? `${text} (${editorT('feedback.add.noKey', { n: String(o.q.number) })})`
      : text;
  };

  return (
    <ShellDialog
      isOpen
      title={editorT('feedback.add.title')}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        close(false);
      }}
      dialogId="feedback-add"
    >
      <p id="qe-feedback-add-intro" className="qe-hint">
        {questions.length === 0
          ? editorT('feedback.add.noQuestion')
          : editorT('feedback.add.intro')}
      </p>
      <fieldset className="qe-field">
        <legend className="qe-field-label">{editorT('feedback.add.where')}</legend>
        {(['under', 'here'] as const).map((w) => (
          <label key={w} className="qe-radio">
            <input
              type="radio"
              name="qe-feedback-where"
              checked={where === w}
              disabled={questions.length === 0}
              onChange={() => {
                setWhere(w);
              }}
            />{' '}
            {editorT(`feedback.add.where.${w}`)}
          </label>
        ))}
      </fieldset>
      <label className="qe-field">
        <span className="qe-field-label">{editorT('feedback.add.when')}</span>
        <select
          className="qe-input"
          data-control-id="feedback.add.when"
          data-autofocus
          aria-describedby="qe-feedback-add-intro"
          value={when}
          disabled={questions.length === 0}
          onChange={(e) => {
            setWhen(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              apply();
            }
          }}
        >
          {questions.map((q) => (
            <optgroup
              key={q.id}
              label={editorT('feedback.add.question', {
                n: String(q.number),
                kind: editorT(`editor.convert.kind.${kindOf(q.element)?.id ?? ''}`),
              })}
            >
              {options
                .filter((o) => o.q === q)
                .map((o) => (
                  <option key={o.value} value={o.value} disabled={o.disabled}>
                    {label(o)}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      <p className="qe-hint">{editorT('feedback.add.hint')}</p>
    </ShellDialog>
  );
}
