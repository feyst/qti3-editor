import { createCustom } from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useState } from 'react';
import { useShell } from './context';
import { editorT } from './editorTexts';
import type { Doc } from './store';
import { afterDialogFrame } from './focus';

const NAME = /^[A-Za-z_][A-Za-z0-9_.-]*$/;

/**
 * Insert > More > Custom interaction (deprecated)... (ADR 0047 section 1, ADR 0049 section 3): the
 * answer variable, an optional class and the XML inside the element. The XML has to be
 * well-formed; when it is not, the dialog names the line and nothing is inserted.
 */
export function CustomInsertDialog({ doc }: { doc: Doc }) {
  const { env, controller } = useShell();
  const taken = (() => {
    const out = new Set<string>();
    controller.page.editor(doc.id)?.view.state.doc.descendants((n) => {
      const rid = (n.attrs['xml'] as { attributes?: Record<string, string> } | null | undefined)
        ?.attributes?.['response-identifier'];
      if (rid) out.add(rid);
      return true;
    });
    return out;
  })();
  const suggestion = (() => {
    if (!taken.has('RESPONSE')) return 'RESPONSE';
    let n = 2;
    while (taken.has(`RESPONSE_${String(n)}`)) n += 1;
    return `RESPONSE_${String(n)}`;
  })();
  const [name, setName] = useState(suggestion);
  const [className, setClassName] = useState('');
  const [source, setSource] = useState('');
  const [attempted, setAttempted] = useState(false);

  const nameError = !NAME.test(name.trim())
    ? editorT('page.props.custom.answerNameBad')
    : taken.has(name.trim())
      ? editorT('page.props.custom.answerNameTaken')
      : null;
  const made = createCustom(name.trim() || suggestion, { source, className });
  const sourceError = made.ok
    ? null
    : made.line === null
      ? editorT('page.props.custom.sourceBadNoLine')
      : editorT('page.props.custom.sourceBad', { line: made.line });

  const close = (inserted: boolean) => {
    controller.page.closeDialog(doc.id);
    afterDialogFrame(() => {
      if (inserted || document.activeElement === document.body || !document.activeElement)
        controller.focusDocument();
    });
  };
  const apply = () => {
    if (nameError || sourceError) {
      setAttempted(true);
      return;
    }
    const result = controller.page.run(doc.id, 'insert.interaction', {
      kind: 'custom',
      responseIdentifier: name.trim(),
      class: className.trim(),
      source,
    });
    if (result && !result.ok) return;
    close(true);
  };
  const buttons: DialogButton[] = [
    {
      id: 'insert',
      label: editorT('page.props.custom.insert'),
      role: 'default',
      onPress: apply,
      keepOpen: true,
    },
    { id: 'cancel', label: editorT('page.props.custom.cancel'), role: 'cancel' },
  ];
  const showName = attempted && nameError;
  const showSource = attempted && sourceError;
  return (
    <ShellDialog
      isOpen
      title={editorT('page.props.custom.dialogTitle')}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        close(false);
      }}
      dialogId="custom-insert"
    >
      <p className="qe-hint">{editorT('page.props.custom.readOnly')}</p>
      <label className="qe-field">
        <span className="qe-field-label">{editorT('page.props.custom.answerName')}</span>
        <input
          type="text"
          className="qe-input"
          data-control-id="custom.answerName"
          data-autofocus
          aria-invalid={showName ? true : undefined}
          aria-describedby={showName ? 'custom-name-error' : undefined}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
          }}
        />
        {showName ? (
          <span id="custom-name-error" role="alert" className="qe-error">
            {nameError}
          </span>
        ) : null}
      </label>
      <label className="qe-field">
        <span className="qe-field-label">{editorT('page.props.custom.class')}</span>
        <input
          type="text"
          className="qe-input"
          data-control-id="custom.class"
          value={className}
          onChange={(e) => {
            setClassName(e.target.value);
          }}
        />
      </label>
      <label className="qe-field">
        <span className="qe-field-label">{editorT('page.props.custom.source')}</span>
        <textarea
          className="qe-input qe-ix-source"
          rows={6}
          spellCheck={false}
          data-control-id="custom.source"
          aria-invalid={showSource ? true : undefined}
          aria-describedby={showSource ? 'custom-source-error' : 'custom-source-hint'}
          value={source}
          onChange={(e) => {
            setSource(e.target.value);
          }}
        />
        {showSource ? (
          <span id="custom-source-error" role="alert" className="qe-error">
            {sourceError}
          </span>
        ) : (
          <span id="custom-source-hint" className="qe-hint">
            {editorT('page.props.custom.sourceHint')}
          </span>
        )}
      </label>
    </ShellDialog>
  );
}
