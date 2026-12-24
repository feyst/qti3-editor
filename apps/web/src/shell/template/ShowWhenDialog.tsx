import {
  VisibilityStep,
  checkConditionText,
  freeElementIdentifier,
  showVariableFor,
  templateBlockPosition,
  templateVariables,
  type DialogRequest,
} from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { closeHistory } from '@tiptap/pm/history';
import { TextSelection } from '@tiptap/pm/state';
import { useMemo, useState } from 'react';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import type { Doc } from '../store';
import './template.css';
import { afterDialogFrame } from '../focus';

type Request = Extract<DialogRequest, { kind: 'templateText' }>;

/**
 * Insert › Text shown only when… and Words shown only when… (ADR 0045 point 2): the condition
 * first, because a `qti-template-block` without a variable is not valid QTI. The text, the variable
 * `SHOW_<id>` and its rule are one transaction, so one undo step.
 */
export function ShowWhenDialog({ doc, request }: { doc: Doc; request: Request }) {
  const { env, controller } = useShell();
  const editor = controller.page.editor(doc.id);
  const root = useMemo(() => controller.page.currentItem(doc.id)?.root, [controller, doc.id]);
  const [condition, setCondition] = useState('');
  const inline = request.mode === 'inline';
  const noVariables = root ? templateVariables(root).length === 0 : true;
  const [error, setError] = useState<string | null>(
    noVariables ? editorT('template.text.noVariables') : null,
  );

  const close = (inserted: boolean) => {
    controller.page.closeDialog(doc.id);
    afterDialogFrame(() => {
      // The editor of now: the page may have been mounted again since the dialog opened.
      if (inserted) controller.page.editor(doc.id)?.focus();
      else controller.focusDocument();
    });
  };

  const insert = () => {
    if (!editor || !root) return;
    const checked = checkConditionText(root, condition);
    if (condition.trim() === '' || !checked.ok) {
      setError(
        editorT('template.show.error', { message: checked.ok ? '' : checked.message }).trim(),
      );
      return;
    }
    const { view } = editor;
    const { state } = view;
    const { schema, doc: page } = state;
    const used: string[] = [];
    page.descendants((n) => {
      if (typeof n.attrs['identifier'] === 'string') used.push(n.attrs['identifier']);
      return true;
    });
    const id = freeElementIdentifier(root, 'text', used);
    const variable = showVariableFor(root, id);
    const attrs = { identifier: id, 'template-identifier': variable, 'show-hide': 'show' };
    const tr = state.tr.step(new VisibilityStep(true, id, condition, variable));
    const size = page.content.size;
    const from = Math.min(request.from, size);
    const to = Math.min(Math.max(request.to, from), size);
    if (inline) {
      const type = schema.nodes['template_inline'];
      const $from = page.resolve(from);
      const $to = page.resolve(to);
      if (!type || from === to || !$from.sameParent($to) || !$from.parent.inlineContent) {
        setError(editorT('template.text.selectWords'));
        return;
      }
      const node = type.create(attrs, page.slice(from, to).content);
      if (!$from.parent.canReplaceWith($from.index(), $to.indexAfter(), type)) {
        setError(editorT('template.text.selectWords'));
        return;
      }
      tr.replaceRangeWith(from, to, node);
      tr.setSelection(TextSelection.near(tr.doc.resolve(tr.mapping.map(to, 1)), 1));
    } else {
      const type = schema.nodes['template_block'];
      const paragraph = schema.nodes['paragraph'];
      const $from = page.resolve(from);
      // After the block the cursor is in; inside a rubric block, inside that rubric (info§5.120).
      const at = templateBlockPosition($from) ?? from;
      const $at = page.resolve(at);
      if (!type || !paragraph || !$at.parent.canReplaceWith($at.index(), $at.index(), type)) {
        setError(editorT('template.text.place'));
        return;
      }
      tr.insert(at, type.create(attrs, paragraph.create()));
      tr.setSelection(TextSelection.near(tr.doc.resolve(at + 2), 1));
    }
    view.dispatch(closeHistory(tr).scrollIntoView());
    // The block is a step of its own in every engine: what is typed next starts a new one.
    view.dispatch(closeHistory(view.state.tr));
    editor.announce(editorT('template.text.inserted', { reads: checked.reads }));
    close(true);
  };

  const buttons: DialogButton[] = [
    {
      id: 'insert',
      label: editorT('template.text.insert'),
      role: 'default',
      onPress: insert,
      keepOpen: true,
      disabled: noVariables,
    },
    { id: 'cancel', label: editorT('template.value.cancel'), role: 'cancel' },
  ];

  return (
    <ShellDialog
      isOpen
      title={editorT(inline ? 'template.text.dialogInline' : 'template.text.dialogBlock')}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        close(false);
      }}
      dialogId="template-text"
    >
      <p className="qe-hint" id="qe-template-text-intro">
        {inline
          ? editorT('template.text.dialogIntroInline', { text: request.text.trim() })
          : editorT('template.text.dialogIntro')}
      </p>
      <label className="qe-field">
        <span className="qe-field-label">{editorT('template.text.condition')}</span>
        <input
          type="text"
          className="qe-input qe-tpl-formula"
          data-control-id="template.text.dialogCondition"
          data-autofocus
          aria-describedby="qe-template-text-intro qe-template-text-hint"
          spellCheck={false}
          disabled={noVariables}
          value={condition}
          onChange={(e) => {
            setCondition(e.target.value);
            setError(null);
          }}
        />
        <span className="qe-hint" id="qe-template-text-hint">
          {editorT('template.text.conditionHint')}
        </span>
      </label>
      {error ? (
        <p className="qe-error" role="alert">
          {error}
        </p>
      ) : null}
    </ShellDialog>
  );
}
