import type { DialogRequest } from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useEffect, useRef, useState } from 'react';
import { useShell } from './context';
import { useMediaStep } from './useMediaStep';
import { editorT } from './editorTexts';
import type { Doc } from './store';
import { afterDialogFrame } from './focus';
import { readablePath } from './media';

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
  const media = useMediaStep(doc);
  const change = request.mode === 'change';
  const [src, setSrc] = useState(request.src);
  // The address the size is read from: set when the field is left or Enter is pressed, never on
  // every key, so typing an address does not ask a server for each half-typed one (user test #6).
  const [probe, setProbe] = useState(request.src);
  const [alt, setAlt] = useState(request.alt);
  const [width, setWidth] = useState(String(request.width));
  const [height, setHeight] = useState(String(request.height));
  const [scale, setScale] = useState(true);
  // ---- 3b graphic-gap ---- the pictures students drag, one address per line
  const [pieces, setPieces] = useState('');
  const [sized, setSized] = useState(false);
  // "Choose file…" (user test #6): the file goes into the package, its name is said.
  const filePicker = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<{ name: string; path: string } | null>(null);
  const choose = async (file: File | undefined) => {
    if (!file) return;
    const href = await media.addMedia(file);
    setSrc(href);
    setSized(false);
    setProbe(URL.createObjectURL(file));
    setChosen({ name: file.name, path: readablePath(href) });
  };
  const [attempted, setAttempted] = useState(false);
  const missingAlt = attempted && alt.trim() === '';
  const missingSrc = attempted && src.trim() === '';

  // The size follows the picture when it can be loaded and the author has not typed one.
  useEffect(() => {
    if (sized || probe.trim() === '') return undefined;
    const image = new Image();
    image.onload = () => {
      if (image.naturalWidth > 0 && image.naturalHeight > 0) {
        setWidth(String(image.naturalWidth));
        setHeight(String(image.naturalHeight));
      }
    };
    image.src = probe.trim();
    return () => {
      image.onload = null;
    };
  }, [probe, sized]);

  const close = (done: boolean) => {
    controller.page.closeDialog(doc.id);
    afterDialogFrame(() => {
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
        media.run('graphic.setPicture', { pos: request.pos, scale, ...picture });
      else
        media.run('insert.interaction', {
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
          onBlur={() => {
            setProbe(src);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') setProbe(src);
          }}
        />
      </label>
      <div className="qe-graphic-file">
        <button
          type="button"
          className="qe-btn"
          data-control-id="graphic.dialog.chooseFile"
          onClick={() => filePicker.current?.click()}
        >
          {editorT('editor.graphic.dialog.chooseFile')}
        </button>
        <input
          ref={filePicker}
          type="file"
          accept="image/*"
          hidden
          tabIndex={-1}
          aria-hidden="true"
          data-control-id="graphic.dialog.file"
          onChange={(e) => {
            void choose(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <span role="status">{chosen ? editorT('editor.graphic.dialog.chosen', chosen) : ''}</span>
      </div>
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
