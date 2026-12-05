import {
  checkConditionText,
  choicesOf,
  clearVisibility,
  setVisibility,
  templateVariables,
  visibilityOf,
  withAttr,
  type Visibility,
} from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import { PropertySection } from '@qti3-editor/ui';
import { useState } from 'react';
import { useShell, useShellState } from '../context';
import { editorT } from '../editorTexts';
import type { InteractionPropsContext } from '../interactionProps';
import { Row } from '../propsParts';
import { activeDoc } from '../store';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** The interaction with one answer replaced. */
const withChoice = (xml: XmlElement, from: XmlElement, to: XmlElement): XmlElement => ({
  ...xml,
  children: xml.children.map((c) => (c === from ? to : c)),
});

function ConditionRow({
  letter,
  now,
  onCommit,
}: {
  letter: string;
  now: Visibility | null;
  /** Returns the error to show, or null when the condition was taken. */
  onCommit: (text: string) => string | null;
}) {
  const value = now?.formula ?? '';
  const [draft, setDraft] = useState(value);
  const [shown, setShown] = useState(value);
  const [error, setError] = useState<string | null>(null);
  // A new value from outside (undo, another view) replaces the draft.
  if (shown !== value) {
    setShown(value);
    setDraft(value);
    setError(null);
  }
  const own = now !== null && !now.managed;
  const commit = () => {
    if (draft.trim() === value.trim()) return;
    setError(onCommit(draft));
  };
  const hint = own
    ? editorT('template.show.own', { variable: now.variable })
    : now
      ? editorT('template.show.reads', { reads: now.reads })
      : undefined;
  return (
    <Row
      id="template.show.condition"
      label={editorT('template.show.field', { letter })}
      extra={{ ...(hint ? { hint } : {}), ...(error ? { error } : {}) }}
    >
      {(f) => (
        <input
          {...f}
          type="text"
          className="qe-input qe-tpl-formula"
          spellCheck={false}
          placeholder={editorT('template.show.always')}
          disabled={own}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setError(null);
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
          }}
        />
      )}
    </Row>
  );
}

/**
 * Properties of a multiple-choice question: "When is each answer shown?" (ADR 0045 point 2;
 * info 5.132.4). One condition per answer; the editor keeps the variable `SHOW_<id>` and its rule.
 */
export function AnswerVisibility({ ctx }: { ctx: InteractionPropsContext }) {
  const { controller } = useShell();
  const doc = useShellState((s) => activeDoc(s));
  const { xml, apply } = ctx;
  // The item as the page has it now (the body with its answers, the declarations and the rules).
  const root = doc ? controller.page.editor(doc.id)?.currentItem().root : undefined;
  if (!doc || !root) return null;
  const rows = choicesOf(xml);
  const conditional = rows.some((c) => c.attributes['template-identifier'] !== undefined);
  // Nothing to show for a question without variables: the section would only be in the way.
  if (!conditional && templateVariables(root).length === 0) return null;

  const commit = (choice: XmlElement, letter: string, text: string): string | null => {
    const id = choice.attributes['identifier'] ?? '';
    const variable = choice.attributes['template-identifier'];
    if (text.trim() === '') {
      if (variable === undefined) return null;
      controller.page.editItem(
        doc.id,
        (item) => clearVisibility(item, id, variable),
        `template-show-${id}`,
      );
      const plain = withAttr(withAttr(choice, 'template-identifier', null), 'show-hide', null);
      apply({
        xml: withChoice(xml, choice, plain),
        step: true,
        announce: editorT('template.show.cleared', { letter }),
      });
      return null;
    }
    const checked = checkConditionText(root, text);
    if (!checked.ok) return editorT('template.show.error', { message: checked.message });
    let named = '';
    const done = controller.page.editItem(
      doc.id,
      (item) => {
        const result = setVisibility(item, id, text);
        if (!result.ok) return null;
        named = result.variable;
        return result.item;
      },
      `template-show-${id}`,
    );
    if (!done) return editorT('template.show.error', { message: '' });
    apply({
      xml: withChoice(
        xml,
        choice,
        withAttr(withAttr(choice, 'template-identifier', named), 'show-hide', 'show'),
      ),
      step: true,
      announce: editorT('template.show.done', { letter, reads: checked.reads }),
    });
    return null;
  };

  return (
    <PropertySection title={editorT('template.show.title')} count={rows.length}>
      <p className="qe-hint">{editorT('template.show.help')}</p>
      {rows.map((c, i) => {
        const letter = LETTERS[i] ?? String(i + 1);
        return (
          <ConditionRow
            key={c.attributes['identifier'] ?? String(i)}
            letter={letter}
            now={visibilityOf(root, c)}
            onCommit={(text) => commit(c, letter, text)}
          />
        );
      })}
    </PropertySection>
  );
}
