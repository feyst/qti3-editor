import {
  latexToMathML,
  linearToMathML,
  parseMathML,
  unsupportedLatexCommands,
  type CommandResult,
  type DialogRequest,
  type PageCommandId,
} from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useRef, useState } from 'react';
import { useShell } from './context';
import { useMediaStep } from './useMediaStep';
import { editorT } from './editorTexts';
import { ChangeTypeDialog } from './ChangeTypeDialog';
import { GraphicImageDialog } from './GraphicImageDialog';
import { SpeechDialog } from './a11y/SpeechDialog'; // ---- a11y speech ----
import { CatalogDialog } from './lazyViews'; // ---- a11y catalog (on demand) ----
import { ObjectInsertDialog } from './ObjectInsertDialog';
import { CustomInsertDialog } from './CustomInsertDialog';
import { PciInsertDialog } from './PciInsertDialog';
import { InteractionFileDialog } from './InteractionFileDialog';
import { LongDescriptionDialog } from './a11y/LongDescriptionDialog';
import { ShowWhenDialog } from './template/ShowWhenDialog'; // ---- 6 template ----
import { ValueDialog } from './template/ValueDialog';
import { FeedbackDialog } from './feedback/FeedbackDialog'; // ---- 5 feedback ----
import { IncludeDialog } from './include/IncludeDialog'; // ---- 5 include ----
import { LinkDialog } from './format/LinkDialog';
import { TableDialog } from './format/TableDialog';
import { MarkDetailDialog, RubyDialog } from './format/MoreFormatDialogs'; // ---- ADR 0055 ----
import type { Doc } from './store';
import { afterDialogFrame } from './focus';
import { readablePath } from './media';

type FormulaRequest = Extract<DialogRequest, { kind: 'formula' }>;
type ImageRequest = Extract<DialogRequest, { kind: 'image' }>;

/** Formula (Alt+=) and picture dialogs of the page (vlak.md sections 10 and 12). */
export function PageDialogs({ doc }: { doc: Doc }) {
  const request = doc.page.dialog;
  if (!request) return null;
  if (request.kind === 'changeType') return <ChangeTypeDialog doc={doc} request={request} />;
  if (request.kind === 'graphicImage') return <GraphicImageDialog doc={doc} request={request} />;
  if (request.kind === 'speech') return <SpeechDialog doc={doc} request={request} />; // ---- a11y speech ----
  if (request.kind === 'catalog') return <CatalogDialog doc={doc} request={request} />; // ---- a11y catalog ----
  // ---- a11y check ----
  if (request.kind === 'longDescription')
    return <LongDescriptionDialog doc={doc} request={request} />;
  // ---- 6 template ----
  if (request.kind === 'templateValue') return <ValueDialog doc={doc} request={request} />;
  if (request.kind === 'templateText') return <ShowWhenDialog doc={doc} request={request} />;
  if (request.kind === 'feedback') return <FeedbackDialog doc={doc} request={request} />; // ---- 5 feedback ----
  if (request.kind === 'include') return <IncludeDialog doc={doc} />; // ---- 5 include ----
  if (request.kind === 'markDetail') return <MarkDetailDialog doc={doc} request={request} />;
  if (request.kind === 'ruby') return <RubyDialog doc={doc} request={request} />;
  if (request.kind === 'table') return <TableDialog doc={doc} />;
  if (request.kind === 'link') return <LinkDialog doc={doc} request={request} />;
  // A flow plane (text of a test) shows its own printed-variable dialog.
  if (request.kind === 'flowPrinted') return null;
  // ---- 3c pci ----
  if (request.kind === 'objectInsert') return <ObjectInsertDialog doc={doc} />; // ---- more ----
  if (request.kind === 'customInsert') return <CustomInsertDialog doc={doc} />;
  if (request.kind === 'pciInsert') return <PciInsertDialog doc={doc} />;
  // ---- 3c media ----
  if (request.kind === 'interactionFile')
    return <InteractionFileDialog doc={doc} request={request} />;
  return request.kind === 'formula' ? (
    <FormulaDialog doc={doc} request={request} />
  ) : (
    <ImageDialog doc={doc} request={request} />
  );
}

/**
 * Where a formula or picture dialog inserts: the page of a document, or an open flow plane (the
 * text of instructions or test feedback, ADR 0046 aanvulling 2026-12-05).
 */
export interface DialogTarget {
  run: (id: PageCommandId, args: Record<string, unknown>) => CommandResult | null;
  close: (inserted: boolean) => void;
  /** *Choose file…* in the picture dialog: puts the file into the package and returns its href. */
  addMedia: (file: File) => Promise<string>;
}

/** The page of `doc` as a dialog target. */
function usePageTarget(doc: Doc): DialogTarget {
  const close = useDialogClose(doc);
  const step = useMediaStep(doc);
  return { run: step.run, close, addMedia: step.addMedia };
}

function FormulaDialog({ doc, request }: { doc: Doc; request: FormulaRequest }) {
  return <FormulaForm target={usePageTarget(doc)} request={request} />;
}

function ImageDialog({ doc, request }: { doc: Doc; request: ImageRequest }) {
  return <ImageForm target={usePageTarget(doc)} request={request} />;
}

/** Closes the dialog; focus never stays on body: cancel returns to the opener or the page. */
function useDialogClose(doc: Doc) {
  const { controller } = useShell();
  return (inserted: boolean) => {
    controller.page.closeDialog(doc.id);
    const fallback = () => {
      if (inserted || document.activeElement === document.body || !document.activeElement) {
        controller.focusDocument();
      }
    };
    afterDialogFrame(fallback);
  };
}

const MATHML_ERROR_KEYS = new Set([
  'editor.page.formula.notWellFormed',
  'editor.page.formula.notMath',
]);

/** The formula dialog (Alt+=) for a target. */
export function FormulaForm({
  target,
  request,
}: {
  target: DialogTarget;
  request: FormulaRequest;
}) {
  const { env } = useShell();
  const close = target.close;
  const linearRef = useRef<HTMLInputElement>(null);
  const [linear, setLinear] = useState('');
  const [spoken, setSpoken] = useState(request.spoken);
  const [source, setSource] = useState(request.mathml);
  const [sourceEdited, setSourceEdited] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const warnings =
    sourceEdited && !source.trim().startsWith('<') ? unsupportedLatexCommands(source) : [];
  const preview = linear.trim() !== '' ? linearToMathML(linear) : '';
  const pasted = source.trim().startsWith('<') ? parseMathML(source) : null;
  const cleaned = pasted?.ok === true && pasted.removed.length > 0;

  /** MathML to insert: the source when the author edited it, else the linear field. */
  const currentMathml = (): string => {
    if (sourceEdited && source.trim() !== '') {
      return source.trim().startsWith('<') ? source : latexToMathML(source);
    }
    return linear.trim() !== '' ? linearToMathML(linear) : request.mathml;
  };

  const apply = () => {
    const mathml = currentMathml();
    const parsed = parseMathML(mathml);
    if (!parsed.ok) {
      setError(
        MATHML_ERROR_KEYS.has(parsed.reasonKey)
          ? editorT('page.sourceInvalid')
          : editorT(parsed.reasonKey),
      );
      return;
    }
    const result = target.run('insert.formula', {
      mathml,
      spoken,
      ...(request.mode === 'edit' && request.pos !== null ? { pos: request.pos } : {}),
    });
    if (result && !result.ok) {
      setError(editorT(result.reasonKey));
      return;
    }
    close(true);
  };

  const wrap = (before: string, after = '') => {
    const input = linearRef.current;
    const start = input?.selectionStart ?? linear.length;
    const end = input?.selectionEnd ?? linear.length;
    const selected = linear.slice(start, end);
    return { start, end, selected, before, after };
  };
  const edit = (build: (s: string) => { text: string; caret: number }) => {
    const { start, end, selected } = wrap('');
    const { text, caret } = build(selected);
    setLinear(linear.slice(0, start) + text + linear.slice(end));
    window.requestAnimationFrame(() => {
      linearRef.current?.focus();
      linearRef.current?.setSelectionRange(start + caret, start + caret);
    });
  };
  const buttons: [string, string, (s: string) => { text: string; caret: number }][] = [
    ['power', 'page.formulaPower', (s) => ({ text: `${s}^`, caret: s.length + 1 })],
    ['subscript', 'page.formulaSubscript', (s) => ({ text: `${s}_`, caret: s.length + 1 })],
    [
      'fraction',
      'page.formulaFraction',
      (s) => (s ? { text: `(${s})/()`, caret: s.length + 5 } : { text: '/', caret: 1 }),
    ],
    ['root', 'page.formulaRoot', (s) => ({ text: `sqrt(${s})`, caret: s.length + 5 })],
    ['arrow', 'page.formulaArrow', (s) => ({ text: `${s}->`, caret: s.length + 2 })],
    ['times', 'page.formulaTimes', (s) => ({ text: `${s}*`, caret: s.length + 1 })],
  ];

  const dialogButtons: DialogButton[] = [
    {
      id: 'insert',
      label: editorT(request.mode === 'edit' ? 'page.formulaApply' : 'page.formulaInsert'),
      role: 'default',
      onPress: apply,
      keepOpen: true,
    },
    { id: 'cancel', label: editorT('page.cancel'), role: 'cancel' },
  ];

  return (
    <ShellDialog
      isOpen
      title={editorT('page.formulaTitle')}
      os={env.os}
      buttons={dialogButtons}
      onClose={() => {
        close(false);
      }}
      dialogId="formula"
    >
      <label className="qe-field">
        <span className="qe-field-label">{editorT('page.formulaLinear')}</span>
        <input
          ref={linearRef}
          type="text"
          className="qe-input"
          data-control-id="page.formula.linear"
          data-autofocus
          aria-describedby="qe-formula-hint"
          value={linear}
          onChange={(e) => {
            setLinear(e.target.value);
            setError(null);
          }}
        />
      </label>
      <p id="qe-formula-hint" className="qe-hint">
        {editorT('page.formulaLinearHint')}
      </p>
      <div className="qe-formula-tools" role="group" aria-label={editorT('page.formulaTitle')}>
        {buttons.map(([id, key, build]) => (
          <button
            key={id}
            type="button"
            className="qe-btn"
            data-formula-tool={id}
            onClick={() => {
              edit(build);
            }}
          >
            {editorT(key)}
          </button>
        ))}
      </div>
      <p className="qe-field-label">{editorT('page.formulaPreview')}</p>
      <pre className="qe-formula-preview" data-formula-preview>
        {preview}
      </pre>
      <label className="qe-field">
        <span className="qe-field-label">{editorT('page.formulaSpoken')}</span>
        <input
          type="text"
          className="qe-input"
          data-control-id="page.formula.spoken"
          value={spoken}
          onChange={(e) => {
            setSpoken(e.target.value);
          }}
        />
      </label>
      <details className="qe-details" open={request.mathml !== '' || undefined}>
        <summary>{editorT('page.formulaSource')}</summary>
        <textarea
          className="qe-input qe-formula-source"
          data-control-id="page.formula.source"
          aria-label={editorT('page.formulaSource')}
          rows={5}
          value={source}
          onChange={(e) => {
            setSource(e.target.value);
            setSourceEdited(true);
            setError(null);
          }}
        />
        {warnings.length > 0 ? (
          <p className="qe-hint">{warnings.map((w) => `\\${w}`).join(', ')}</p>
        ) : null}
        <p role="status" className="qe-hint" data-formula-cleaned>
          {cleaned ? editorT('page.formulaCleaned') : ''}
        </p>
      </details>
      {error ? (
        <p role="alert" className="qe-error" data-formula-error>
          {error}
        </p>
      ) : null}
    </ShellDialog>
  );
}

/** The picture dialog for a target. */
export function ImageForm({ target, request }: { target: DialogTarget; request: ImageRequest }) {
  const { env } = useShell();
  const close = target.close;
  const [src, setSrc] = useState(request.src);
  const [alt, setAlt] = useState(request.alt);
  const [decorative, setDecorative] = useState(request.decorative);
  const [width, setWidth] = useState(request.width ?? '');
  const [height, setHeight] = useState(request.height ?? '');
  const sizeBad = [width, height].some((v) => v.trim() !== '' && !/^\d+$/.test(v.trim()));
  const [attempted, setAttempted] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const invalid = attempted && !decorative && alt.trim() === '';
  // "Choose file…" (user test #6): the file goes into the package, its name is said.
  const filePicker = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<{ name: string; path: string } | null>(null);
  const choose = async (file: File | undefined) => {
    if (!file) return;
    const href = await target.addMedia(file);
    setSrc(href);
    setChosen({ name: file.name, path: readablePath(href) });
  };

  const apply = () => {
    if (!decorative && alt.trim() === '') {
      setAttempted(true);
      return;
    }
    if (sizeBad) {
      setAttempted(true);
      return;
    }
    const args = {
      src,
      alt: decorative ? '' : alt,
      decorative,
      width: width.trim(),
      height: height.trim(),
      ...(request.mode === 'edit' && request.pos !== null ? { pos: request.pos } : {}),
    };
    // From the Picture button of an answer or option the picture goes into that row (ux-jury P1-1).
    const result = request.into
      ? target.run('answer.setPicture', { ...args, ...request.into })
      : target.run('insert.image', args);
    if (result && !result.ok) {
      setRefusal(editorT(result.reasonKey));
      return;
    }
    close(true);
  };

  const buttons: DialogButton[] = [
    {
      id: 'insert',
      label: editorT(request.mode === 'edit' ? 'page.formulaApply' : 'page.formulaInsert'),
      role: 'default',
      onPress: apply,
      keepOpen: true,
    },
    { id: 'cancel', label: editorT('page.cancel'), role: 'cancel' },
  ];

  return (
    <ShellDialog
      isOpen
      title={editorT('page.pictureTitle')}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        close(false);
      }}
      dialogId="picture"
    >
      <label className="qe-field">
        <span className="qe-field-label">{editorT('page.pictureSource')}</span>
        <input
          type="text"
          className="qe-input"
          data-control-id="page.image.src"
          value={src}
          onChange={(e) => {
            setSrc(e.target.value);
          }}
        />
      </label>
      <div className="qe-graphic-file">
        <button
          type="button"
          className="qe-btn"
          data-control-id="page.image.chooseFile"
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
          data-control-id="page.image.file"
          onChange={(e) => {
            void choose(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <span role="status">{chosen ? editorT('editor.graphic.dialog.chosen', chosen) : ''}</span>
      </div>
      <label className="qe-field">
        <span className="qe-field-label">{editorT('page.pictureDescription')}</span>
        <input
          type="text"
          className="qe-input"
          data-control-id="page.image.alt"
          disabled={decorative}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? 'qe-picture-needs' : undefined}
          data-invalid={invalid ? 'true' : undefined}
          value={alt}
          onChange={(e) => {
            setAlt(e.target.value);
          }}
        />
      </label>
      <label className="qe-checkrow">
        <input
          type="checkbox"
          className="qe-checkbox"
          data-control-id="page.image.decorative"
          checked={decorative}
          onChange={(e) => {
            setDecorative(e.target.checked);
          }}
        />
        <span>{editorT('page.pictureDecorative')}</span>
      </label>
      <fieldset className="qe-field-group">
        <legend>{editorT('page.pictureSize')}</legend>
        <label className="qe-field">
          <span className="qe-field-label">{editorT('page.pictureWidth')}</span>
          <input
            type="text"
            inputMode="numeric"
            className="qe-input"
            data-control-id="page.image.width"
            aria-invalid={attempted && sizeBad ? true : undefined}
            value={width}
            onChange={(e) => {
              setWidth(e.target.value);
            }}
          />
        </label>
        <label className="qe-field">
          <span className="qe-field-label">{editorT('page.pictureHeight')}</span>
          <input
            type="text"
            inputMode="numeric"
            className="qe-input"
            data-control-id="page.image.height"
            aria-invalid={attempted && sizeBad ? true : undefined}
            value={height}
            onChange={(e) => {
              setHeight(e.target.value);
            }}
          />
        </label>
        <p className="qe-hint">{editorT('page.pictureSizeHint')}</p>
        {attempted && sizeBad ? (
          <p role="alert" className="qe-error">
            {editorT('page.pictureSizeInvalid')}
          </p>
        ) : null}
      </fieldset>
      {invalid ? (
        <p id="qe-picture-needs" role="alert" className="qe-error">
          {editorT('page.pictureNeedsChoice')}
        </p>
      ) : null}
      {refusal ? (
        <p role="alert" className="qe-error" data-control-id="page.image.refused">
          {refusal}
        </p>
      ) : null}
    </ShellDialog>
  );
}
