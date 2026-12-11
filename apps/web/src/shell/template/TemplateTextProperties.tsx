import {
  clearVisibility,
  checkConditionText,
  freeElementIdentifier,
  setVisibility,
  visibilityOf,
} from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import { useShell, useShellState } from '../context';
import { editorT } from '../editorTexts';
import { Row, setAttrs, type Selected } from '../propsParts';
import { activeDoc } from '../store';
import { FormulaRow } from './FormulaRow';

const attrOf = (sel: Selected, name: string): string =>
  typeof sel.node.attrs[name] === 'string' ? sel.node.attrs[name] : '';

/**
 * Properties of a text that is shown only when a condition holds (ADR 0045 point 2;
 * `qti-template-block` and `qti-template-inline`, info 5.145 and 5.148): the condition, and "turn it
 * round" for `show-hide="hide"`. The editor keeps the variable `SHOW_<id>` and its rule.
 */
export function TemplateTextProperties({ sel }: { sel: Selected }) {
  const { controller } = useShell();
  const doc = useShellState((s) => activeDoc(s));
  const { editor, pos } = sel;
  if (!doc) return null;
  const root = editor.currentItem().root;
  const id = attrOf(sel, 'identifier');
  const variable = attrOf(sel, 'template-identifier');
  const hide = attrOf(sel, 'show-hide') === 'hide';
  const now =
    variable === ''
      ? null
      : visibilityOf(root, {
          attributes: { identifier: id, 'template-identifier': variable },
        } as unknown as XmlElement);

  const commit = (text: string): string | null => {
    if (text.trim() === '') return editorT('template.text.needsCondition');
    const checked = checkConditionText(root, text);
    if (!checked.ok) return editorT('template.show.error', { message: checked.message });
    const name = id === '' ? freeElementIdentifier(root, 'text') : id;
    let named = '';
    const done = controller.page.editItem(
      doc.id,
      (item) => {
        // A block that named another variable before lets go of the editor's rule for it.
        const base = now?.managed && variable !== '' ? clearVisibility(item, id, variable) : item;
        const result = setVisibility(base, name, text);
        if (!result.ok) return null;
        named = result.variable;
        return result.item;
      },
      `template-show-${name}`,
    );
    if (!done) return editorT('template.show.error', { message: '' });
    setAttrs(editor, pos, {
      identifier: name,
      'template-identifier': named,
      'show-hide': hide ? 'hide' : 'show',
    });
    controller.announce(editorT('template.text.done', { reads: checked.reads }));
    return null;
  };

  return (
    <>
      <FormulaRow
        id="template.text.condition"
        label={editorT(hide ? 'template.text.fieldHide' : 'template.text.field')}
        value={now?.formula ?? ''}
        hint={
          now === null
            ? editorT('template.text.help')
            : now.managed
              ? editorT('template.show.reads', { reads: now.reads })
              : editorT('template.show.own', { variable: now.variable })
        }
        disabled={now !== null && !now.managed}
        onCommit={commit}
      />
      <Row id="template.text.hide" label={editorT('template.text.turnRound')}>
        {(f) => (
          <input
            {...f}
            type="checkbox"
            className="qe-checkbox"
            checked={hide}
            onChange={(e) => {
              setAttrs(editor, pos, { 'show-hide': e.target.checked ? 'hide' : 'show' });
            }}
          />
        )}
      </Row>
    </>
  );
}
