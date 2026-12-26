import type { DialogRequest } from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useRef, useState } from 'react';
import { useShell } from './context';
import { editorT } from './editorTexts';
import type { Doc } from './store';
import { afterDialogFrame } from './focus';
import { readablePath } from './media';
import { useMediaStep } from './useMediaStep';

type Request = Extract<DialogRequest, { kind: 'interactionFile' }>;

/**
 * Insert dialog of a media or drawing question (overige.md 2.2, 2.3): the file, and for a
 * drawing the picture's description, which is required (ALT-01; there is no "decorative" here).
 */
export function InteractionFileDialog({ doc, request }: { doc: Doc; request: Request }) {
  const { env, controller } = useShell();
  const drawing = request.which === 'drawing';
  const [src, setSrc] = useState('');
  const [alt, setAlt] = useState('');
  // "Choose file…", as for the other pictures: the file goes into the package, its name is said.
  const media = useMediaStep(doc);
  const filePicker = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<{ name: string; path: string } | null>(null);
  const choose = async (file: File | undefined) => {
    if (!file) return;
    const href = drawing ? await media.addMedia(file) : await media.addMedia(file, 'media');
    setSrc(href);
    setChosen({ name: file.name, path: readablePath(href) });
  };
  const [attempted, setAttempted] = useState(false);
  const noFile = attempted && src.trim() === '';
  const noAlt = attempted && drawing && alt.trim() === '';

  const close = (inserted: boolean) => {
    controller.page.closeDialog(doc.id);
    afterDialogFrame(() => {
      if (inserted || document.activeElement === document.body || !document.activeElement)
        controller.focusDocument();
    });
  };
  const apply = () => {
    if (src.trim() === '' || (drawing && alt.trim() === '')) {
      setAttempted(true);
      return;
    }
    const insertion = {
      kind: request.which,
      src: src.trim(),
      ...(drawing ? { alt: alt.trim() } : {}),
    };
    // After the dialog is gone, so the focus lands on the first control of the new object (not on the opener).
    controller.page.closeDialog(doc.id);
    window.requestAnimationFrame(() => {
      media.run('insert.interaction', insertion);
    });
  };
  const buttons: DialogButton[] = [
    {
      id: 'insert',
      label: editorT('editor.ix.dialog.insert'),
      role: 'default',
      onPress: apply,
      keepOpen: true,
    },
    { id: 'cancel', label: editorT('page.cancel'), role: 'cancel' },
  ];
  return (
    <ShellDialog
      isOpen
      title={editorT(drawing ? 'editor.ix.dialog.drawing.title' : 'editor.ix.dialog.media.title')}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        close(false);
      }}
      dialogId={drawing ? 'drawing' : 'media'}
    >
      <label className="qe-field">
        <span className="qe-field-label">
          {editorT(drawing ? 'editor.ix.dialog.drawing.src' : 'editor.ix.dialog.media.src')}
        </span>
        <input
          type="text"
          className="qe-input"
          data-control-id={drawing ? 'drawing.picture' : 'media.fileSrc'}
          data-autofocus
          aria-invalid={noFile || undefined}
          value={src}
          onChange={(e) => {
            setSrc(e.target.value);
            setChosen(null);
          }}
        />
      </label>
      <div className="qe-graphic-file">
        <button
          type="button"
          className="qe-btn"
          data-control-id="interactionFile.chooseFile"
          onClick={() => filePicker.current?.click()}
        >
          {editorT('editor.graphic.dialog.chooseFile')}
        </button>
        <input
          ref={filePicker}
          type="file"
          accept={drawing ? 'image/*' : 'audio/*,video/*'}
          hidden
          tabIndex={-1}
          aria-hidden="true"
          data-control-id="interactionFile.file"
          onChange={(e) => {
            void choose(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <span role="status">{chosen ? editorT('editor.graphic.dialog.chosen', chosen) : ''}</span>
      </div>
      {drawing ? null : <p className="qe-hint">{editorT('editor.ix.dialog.media.srcHint')}</p>}
      {drawing ? (
        <label className="qe-field">
          <span className="qe-field-label">{editorT('editor.ix.dialog.drawing.alt')}</span>
          <input
            type="text"
            className="qe-input"
            data-control-id="drawing.description"
            aria-invalid={noAlt || undefined}
            aria-describedby={noAlt ? 'qe-ix-needs' : undefined}
            value={alt}
            onChange={(e) => {
              setAlt(e.target.value);
            }}
          />
        </label>
      ) : null}
      {noFile || noAlt ? (
        <p id="qe-ix-needs" role="alert" className="qe-error">
          {editorT(
            noFile ? 'editor.ix.dialog.needsFile' : 'editor.ix.dialog.drawing.needsDescription',
          )}
        </p>
      ) : null}
    </ShellDialog>
  );
}
