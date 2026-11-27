import type { DialogRequest } from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useEffect, useState } from 'react';
import { useShell } from './context';
import { editorT } from './editorTexts';
import type { Doc } from './store';

type Request = Extract<DialogRequest, { kind: 'graphicImage' }>;

const positive = (value: string): number => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/**
 * The picture a graphic question needs first (grafisch.md sections 1 and 6): a file or address and
 * a description. There is no "decorative": students answer on the picture, so it is never only
 * decoration (ALT-01). The dialog does not close without both. When it changes the picture of an
 * existing object, it also asks whether the areas scale with it (2.8).
 */
export function GraphicImageDialog({ doc, request }: { doc: Doc; request: Request }) {
  const { env, controller } = useShell();
  const change = request.mode === 'change';
  const [src, setSrc] = useState(request.src);
  const [alt, setAlt] = useState(request.alt);
  const [width, setWidth] = useState(String(request.width));
  const [height, setHeight] = useState(String(request.height));
  const [scale, setScale] = useState(true);
  // ---- 3b graphic-gap ---- the pictures students drag, one address per line
  const [pieces, setPieces] = useState('');
  const [sized, setSized] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const missingAlt = attempted && alt.trim() === '';
  const missingSrc = attempted && src.trim() === '';

  // The size follows the picture when it can be loaded and the author has not typed one.
  useEffect(() => {
    if (sized || src.trim() === '') return undefined;
    const image = new Image();
    image.onload = () => {
      if (image.naturalWidth > 0 && image.naturalHeight > 0) {
        setWidth(String(image.naturalWidth));
        setHeight(String(image.naturalHeight));
      }
    };
    image.src = src;
    return () => {
      image.onload = null;
    };
  }, [src, sized]);

  const close = (done: boolean) => {
    controller.page.closeDialog(doc.id);
    window.requestAnimationFrame(() => {
      if (done || document.activeElement === document.body || !document.activeElement)
        controller.focusDocument();
    });
  };
  const apply = () => {
    if (src.trim() === '' || alt.trim() === '') {
      setAttempted(true);
      return;
    }
    const picture = {
      src: src.trim(),
      alt: alt.trim(),
      width: positive(width) || request.width,
      height: positive(height) || request.height,
    };
    controller.page.closeDialog(doc.id);
    // After the dialog is gone, so the focus lands on the new object (not on the opener).
    window.requestAnimationFrame(() => {
      if (change && request.pos !== null)
        controller.page.run(doc.id, 'graphic.setPicture', { pos: request.pos, scale, ...picture });
      else
        controller.page.run(doc.id, 'insert.interaction', {
          kind: request.interaction,
          ...picture,
          ...(request.interaction === 'graphic-gap-match'
            ? { pieces: pieces.split(/\r?\n/).filter((line) => line.trim() !== '') }
            : {}),
          // ---- 3b point ---- "Add object…" names the stage it adds to
          ...(request.pos !== null ? { pos: request.pos } : {}),
        });
    });
  };

  const buttons: DialogButton[] = [
    {
      id: 'insert',
      label: editorT(change ? 'editor.graphic.dialog.change' : 'editor.graphic.dialog.insert'),
      role: 'default',
      onPress: apply,
      keepOpen: true,
    },
    { id: 'cancel', label: editorT('editor.graphic.dialog.cancel'), role: 'cancel' },
  ];

  return (
    <ShellDialog
      isOpen
      title={editorT('editor.graphic.dialog.title')}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        close(false);
      }}
      dialogId="graphic-picture"
    >
      <label className="qe-field">
        <span className="qe-field-label">{editorT('editor.graphic.dialog.source')}</span>
        <input
          type="text"
          className="qe-input"
          data-control-id="graphic.dialog.src"
          aria-invalid={missingSrc || undefined}
          aria-describedby={missingSrc ? 'qe-graphic-needs-src' : undefined}
          value={src}
          onChange={(e) => {
            setSrc(e.target.value);
          }}
        />
      </label>
      {missingSrc ? (
        <p id="qe-graphic-needs-src" role="alert" className="qe-error">
          {editorT('editor.graphic.dialog.needsSource')}
        </p>
      ) : null}
      <label className="qe-field">
        <span className="qe-field-label">{editorT('editor.graphic.dialog.description')}</span>
        <input
          type="text"
          className="qe-input"
          data-control-id="graphic.dialog.alt"
          aria-invalid={missingAlt || undefined}
          aria-describedby={missingAlt ? 'qe-graphic-needs-alt' : undefined}
          value={alt}
          onChange={(e) => {
            setAlt(e.target.value);
          }}
        />
      </label>
      {missingAlt ? (
        <p id="qe-graphic-needs-alt" role="alert" className="qe-error">
          {editorT('editor.graphic.dialog.needs')}
        </p>
      ) : null}
      <div className="qe-graphic-size">
        <label className="qe-field">
          <span className="qe-field-label">{editorT('editor.graphic.dialog.width')}</span>
          <input
            type="number"
            min={1}
            className="qe-input"
            data-control-id="graphic.dialog.width"
            value={width}
            onChange={(e) => {
              setSized(true);
              setWidth(e.target.value);
            }}
          />
        </label>
        <label className="qe-field">
          <span className="qe-field-label">{editorT('editor.graphic.dialog.height')}</span>
          <input
            type="number"
            min={1}
            className="qe-input"
            data-control-id="graphic.dialog.height"
            value={height}
            onChange={(e) => {
              setSized(true);
              setHeight(e.target.value);
            }}
          />
        </label>
      </div>
      {request.interaction === 'graphic-gap-match' && !change ? (
        <label className="qe-field">
          <span className="qe-field-label">{editorT('editor.graphic.dialog.pieces')}</span>
          <textarea
            className="qe-input"
            rows={3}
            data-control-id="graphic.dialog.pieces"
            value={pieces}
            onChange={(e) => {
              setPieces(e.target.value);
            }}
          />
        </label>
      ) : null}
      {change ? (
        <fieldset className="qe-fieldset">
          <label className="qe-checkrow">
            <input
              type="radio"
              name="graphic-scale"
              data-control-id="graphic.dialog.scale"
              checked={scale}
              onChange={() => {
                setScale(true);
              }}
            />
            <span>{editorT('editor.graphic.dialog.scale')}</span>
          </label>
          <label className="qe-checkrow">
            <input
              type="radio"
              name="graphic-scale"
              data-control-id="graphic.dialog.keep"
              checked={!scale}
              onChange={() => {
                setScale(false);
              }}
            />
            <span>{editorT('editor.graphic.dialog.keep')}</span>
          </label>
        </fieldset>
      ) : null}
    </ShellDialog>
  );
}
