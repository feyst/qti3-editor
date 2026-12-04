import {
  idrefOfData,
  readLongDescription,
  writeLongDescription,
  type DialogRequest,
} from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useState } from 'react';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import { setAttrs } from '../propsParts';
import type { Doc } from '../store';

type LongRequest = Extract<DialogRequest, { kind: 'longDescription' }>;

const CATALOG_REF = 'data-catalog-idref';

/**
 * The long description of a picture: one text, written as the card `long-description` of a catalog
 * the picture points at (ADR 0043). A thin adapter over the catalog functions; the card dialog of the
 * catalog part works on words and blocks, so this is the one place to replace if it learns pictures.
 */
export function LongDescriptionDialog({ doc, request }: { doc: Doc; request: LongRequest }) {
  const { env, controller } = useShell();
  const editor = controller.page.editor(doc.id);
  const node = editor?.view.state.doc.nodeAt(request.pos);
  const data = (node?.attrs['data'] as Record<string, string> | undefined) ?? {};
  const idref = idrefOfData(data);
  const item = controller.page.currentItem(doc.id);
  const initial = item ? readLongDescription(item, idref) : '';
  const [text, setText] = useState(initial);

  const close = () => {
    controller.page.closeDialog(doc.id);
    window.requestAnimationFrame(() => {
      if (document.activeElement === document.body || !document.activeElement)
        controller.focusDocument();
    });
  };

  const write = (value: string) => {
    if (!editor || !node) return;
    let written: { idref: string | null } = { idref };
    controller.page.editItem(
      doc.id,
      (current) => {
        const result = writeLongDescription(current, idref, value);
        written = result;
        return result.item;
      },
      'a11y-long-description',
    );
    if (written.idref !== idref) {
      const next = Object.fromEntries(Object.entries(data).filter(([k]) => k !== CATALOG_REF));
      if (written.idref !== null) next[CATALOG_REF] = written.idref;
      setAttrs(editor, request.pos, { data: next });
    }
    controller.announce(
      editorT(value.trim() === '' ? 'page.a11y.long.removed' : 'page.a11y.long.saved'),
    );
  };

  const buttons: DialogButton[] = [
    {
      id: 'save',
      label: editorT('page.a11y.long.save'),
      role: 'default',
      onPress: () => {
        write(text);
      },
    },
    ...(initial !== ''
      ? [
          {
            id: 'remove',
            label: editorT('page.a11y.long.remove'),
            role: 'destructive',
            onPress: () => {
              write('');
            },
          } satisfies DialogButton,
        ]
      : []),
    { id: 'cancel', label: editorT('page.a11y.long.cancel'), role: 'cancel' },
  ];

  return (
    <ShellDialog
      isOpen
      title={editorT('page.a11y.long.title')}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId="long-description"
    >
      <label className="qe-field">
        <span className="qe-field-label">{editorT('page.a11y.long.label')}</span>
        <textarea
          className="qe-input"
          rows={6}
          data-control-id="page.image.longDescription"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
          }}
        />
      </label>
    </ShellDialog>
  );
}
