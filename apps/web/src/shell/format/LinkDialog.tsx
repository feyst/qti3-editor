import type { DialogRequest } from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useState } from 'react';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import type { Doc } from '../store';
import { afterDialogFrame } from '../focus';

type LinkRequest = Extract<DialogRequest, { kind: 'link' }>;

/**
 * Insert › Link… (Ctrl+K; `a/@href`): the address of the selected words or of the link the cursor
 * is in. With nothing selected the words to show are asked too. An empty address takes a link away.
 */
export function LinkDialog({ doc, request }: { doc: Doc; request: LinkRequest }) {
  const { env, controller } = useShell();
  const [href, setHref] = useState(request.href);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const isNew = request.from === request.to;
  const close = () => {
    controller.page.closeDialog(doc.id);
    afterDialogFrame(() => {
      controller.focusDocument();
    });
  };

  const apply = (address: string) => {
    const editor = controller.page.editor(doc.id);
    if (!editor) {
      close();
      return;
    }
    if (isNew && address !== '' && text.trim() === '') {
      setError(editorT('editor.page.cmd.link.needsText'));
      return;
    }
    // The selection may have moved while the dialog was open; the range of the request is the one.
    const result = editor.run('link.edit', { href: address, text });
    if (!result.ok) {
      setError(editorT(result.reasonKey));
      return;
    }
    close();
  };

  const buttons: DialogButton[] = [
    {
      id: 'apply',
      label: editorT('page.link.dialog.apply'),
      role: 'default',
      onPress: () => {
        apply(href.trim());
      },
      keepOpen: true,
    },
    ...(request.exists
      ? [
          {
            id: 'remove',
            label: editorT('page.link.dialog.remove'),
            role: 'normal' as const,
            onPress: () => {
              apply('');
            },
            keepOpen: true,
          },
        ]
      : []),
    { id: 'cancel', label: editorT('page.link.dialog.cancel'), role: 'cancel' },
  ];
  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    apply(href.trim());
  };
  return (
    <ShellDialog
      isOpen
      title={editorT(request.exists ? 'page.link.dialog.titleEdit' : 'page.link.dialog.title')}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId="link"
    >
      {isNew ? (
        <label className="qe-field">
          <span className="qe-field-label">{editorT('page.link.dialog.text')}</span>
          <input
            type="text"
            className="qe-input"
            data-control-id="format.link.text"
            data-autofocus
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
            }}
            onKeyDown={onEnter}
          />
        </label>
      ) : (
        <p className="qe-hint">{editorT('page.link.dialog.words', { text: request.text })}</p>
      )}
      <label className="qe-field">
        <span className="qe-field-label">{editorT('page.link.dialog.href')}</span>
        <input
          type="text"
          className="qe-input"
          data-control-id="page.own.a.href"
          {...(isNew ? {} : { 'data-autofocus': true })}
          value={href}
          onChange={(e) => {
            setHref(e.target.value);
            setError(null);
          }}
          onKeyDown={onEnter}
          aria-describedby="qe-link-hint"
        />
      </label>
      <p id="qe-link-hint" className="qe-hint">
        {editorT('page.link.dialog.hint')}
      </p>
      {error ? (
        <p role="alert" className="qe-error">
          {error}
        </p>
      ) : null}
    </ShellDialog>
  );
}
