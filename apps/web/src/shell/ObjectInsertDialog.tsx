import { isLength, isMimeType, objectTypeFor } from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useState } from 'react';
import { useShell } from './context';
import { editorT } from './editorTexts';
import type { Doc } from './store';
import { afterDialogFrame } from './focus';

/**
 * Insert > More > Embedded object (old)... (ADR 0049 section 1): the file, its type (filled in from
 * the extension), the size and the text to show when the object cannot be shown. The settings
 * (`param`) are changed in Properties once the object is on the page.
 */
export function ObjectInsertDialog({ doc }: { doc: Doc }) {
  const { env, controller } = useShell();
  const [file, setFile] = useState('');
  const [type, setType] = useState('');
  const [typeTouched, setTypeTouched] = useState(false);
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [fallback, setFallback] = useState('');
  const [attempted, setAttempted] = useState(false);

  const fileOk = file.trim() !== '';
  const typeOk = isMimeType(type);
  const sizeOk = (v: string) => v.trim() === '' || isLength(v);
  const ready = fileOk && typeOk && sizeOk(width) && sizeOk(height);

  const close = (inserted: boolean) => {
    controller.page.closeDialog(doc.id);
    afterDialogFrame(() => {
      if (inserted || document.activeElement === document.body || !document.activeElement)
        controller.focusDocument();
    });
  };
  const apply = () => {
    if (!ready) {
      setAttempted(true);
      return;
    }
    const result = controller.page.run(doc.id, 'insert.object', {
      data: file.trim(),
      type: type.trim(),
      width: width.trim(),
      height: height.trim(),
      fallback: fallback.trim(),
    });
    if (result && !result.ok) return;
    close(true);
  };
  const buttons: DialogButton[] = [
    {
      id: 'insert',
      label: editorT('page.props.object.insert'),
      role: 'default',
      onPress: apply,
      keepOpen: true,
    },
    { id: 'cancel', label: editorT('page.props.object.cancel'), role: 'cancel' },
  ];
  const field = (
    id: 'object.file' | 'object.type' | 'object.width' | 'object.height' | 'object.fallback',
    label: string,
    value: string,
    set: (v: string) => void,
    error: string | null,
    extra: { autofocus?: boolean; hint?: string } = {},
  ) => {
    const errorId = `${id}-error`;
    return (
      <label className="qe-field">
        <span className="qe-field-label">{label}</span>
        <input
          type="text"
          className="qe-input"
          data-control-id={id}
          {...(extra.autofocus ? { 'data-autofocus': true } : {})}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          value={value}
          onChange={(e) => {
            set(e.target.value);
          }}
        />
        {error ? (
          <span id={errorId} role="alert" className="qe-error">
            {error}
          </span>
        ) : extra.hint ? (
          <span className="qe-hint">{extra.hint}</span>
        ) : null}
      </label>
    );
  };
  return (
    <ShellDialog
      isOpen
      title={editorT('page.props.object.dialogTitle')}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        close(false);
      }}
      dialogId="object-insert"
    >
      <p className="qe-hint">{editorT('page.props.object.hint')}</p>
      {field(
        'object.file',
        editorT('page.props.object.file'),
        file,
        (v) => {
          setFile(v);
          if (!typeTouched) setType(objectTypeFor(v));
        },
        attempted && !fileOk ? editorT('page.props.object.fileNeeded') : null,
        { autofocus: true },
      )}
      {field(
        'object.type',
        editorT('page.props.object.type'),
        type,
        (v) => {
          setTypeTouched(true);
          setType(v);
        },
        attempted && !typeOk ? editorT('page.props.object.typeNeeded') : null,
        { hint: editorT('page.props.object.typeHint') },
      )}
      {field(
        'object.width',
        editorT('page.props.object.width'),
        width,
        setWidth,
        attempted && !sizeOk(width) ? editorT('page.props.object.lengthBad') : null,
      )}
      {field(
        'object.height',
        editorT('page.props.object.height'),
        height,
        setHeight,
        attempted && !sizeOk(height) ? editorT('page.props.object.lengthBad') : null,
      )}
      {field('object.fallback', editorT('page.props.object.fallback'), fallback, setFallback, null)}
    </ShellDialog>
  );
}
