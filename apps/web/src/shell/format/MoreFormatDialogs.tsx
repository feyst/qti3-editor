import { rubyValues, type DialogRequest } from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useState } from 'react';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import type { Doc } from '../store';

type MarkRequest = Extract<DialogRequest, { kind: 'markDetail' }>;
type RubyRequest = Extract<DialogRequest, { kind: 'ruby' }>;

function useClose(doc: Doc) {
  const { controller } = useShell();
  return () => {
    controller.page.closeDialog(doc.id);
    window.requestAnimationFrame(() => {
      controller.focusDocument();
    });
  };
}

const DIRECTIONS = ['ltr', 'rtl'] as const;

/**
 * Format › More formatting › Abbreviation…, Short quotation…, Override text direction… (ADR 0055 part 3):
 * the value the element asks for, then the mark. Empty is allowed for the source of a quotation and for
 * the long form of an abbreviation; a direction is always chosen (the XSD requires `dir` on `bdo`).
 */
export function MarkDetailDialog({ doc, request }: { doc: Doc; request: MarkRequest }) {
  const { env, controller } = useShell();
  const close = useClose(doc);
  const [value, setValue] = useState(request.mark === 'bdo' ? 'rtl' : '');
  const [title, setTitle] = useState('');
  const mark = request.mark;

  const apply = () => {
    const editor = controller.page.editor(doc.id);
    close();
    if (!editor) return;
    const args =
      mark === 'abbr'
        ? { title: value.trim() }
        : mark === 'q'
          ? { cite: value.trim() }
          : { dir: value, title: title.trim() };
    editor.run(`mark.${mark}`, args);
  };
  const buttons: DialogButton[] = [
    {
      id: 'apply',
      label: editorT('page.more.dialog.apply'),
      role: 'default',
      onPress: apply,
      keepOpen: true,
    },
    { id: 'cancel', label: editorT('page.more.dialog.cancel'), role: 'cancel' },
  ];
  return (
    <ShellDialog
      isOpen
      title={editorT(`page.more.dialog.${mark}.title`)}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId={`more-${mark}`}
    >
      {mark === 'bdo' ? (
        <>
          <label className="qe-field">
            <span className="qe-field-label">{editorT('page.more.dialog.bdo.dir')}</span>
            <select
              className="qe-input"
              data-control-id="page.attr.dir"
              data-autofocus
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
              }}
            >
              {DIRECTIONS.map((d) => (
                <option key={d} value={d}>
                  {editorT(`page.more.dialog.bdo.dir.${d}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="qe-field">
            <span className="qe-field-label">{editorT('page.own.label.bdo.title')}</span>
            <input
              type="text"
              className="qe-input"
              data-control-id="page.own.bdo.title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  apply();
                }
              }}
            />
          </label>
        </>
      ) : (
        <label className="qe-field">
          <span className="qe-field-label">
            {editorT(
              mark === 'abbr' ? 'page.more.dialog.abbr.title.label' : 'page.own.label.q.cite',
            )}
          </span>
          <input
            type="text"
            className="qe-input"
            data-control-id={mark === 'abbr' ? 'page.own.abbr.title' : 'page.own.q.cite'}
            data-autofocus
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                apply();
              }
            }}
          />
        </label>
      )}
      <p className="qe-hint">{editorT(`page.more.dialog.${mark}.hint`)}</p>
    </ShellDialog>
  );
}

/**
 * Format › More formatting › Ruby annotation… (ADR 0055 part 4): the base text, its reading and, if wanted,
 * the brackets for browsers that cannot show ruby and a second row. Opens again from Properties.
 */
export function RubyDialog({ doc, request }: { doc: Doc; request: RubyRequest }) {
  const { env, controller } = useShell();
  const close = useClose(doc);
  const editor = controller.page.editor(doc.id);
  const existing = (() => {
    if (request.pos === null || !editor) return null;
    const node = editor.view.state.doc.nodeAt(request.pos);
    const xml = node?.attrs['xml'] as Parameters<typeof rubyValues>[0] | null | undefined;
    return xml ? rubyValues(xml) : null;
  })();
  const [base, setBase] = useState(existing?.base ?? request.base);
  const [reading, setReading] = useState(existing?.reading ?? '');
  const [brackets, setBrackets] = useState(existing?.brackets ?? true);
  const [rtc, setRtc] = useState(existing?.rtc ?? '');
  const [error, setError] = useState<string | null>(null);

  const apply = () => {
    if (base.trim() === '' || reading.trim() === '') {
      setError(editorT('page.more.dialog.ruby.need'));
      return;
    }
    close();
    editor?.run('insert.ruby', {
      base,
      reading,
      brackets,
      rtc,
      ...(request.pos !== null ? { pos: request.pos } : {}),
    });
  };
  const buttons: DialogButton[] = [
    {
      id: 'apply',
      label: editorT('page.more.dialog.apply'),
      role: 'default',
      onPress: apply,
      keepOpen: true,
    },
    { id: 'cancel', label: editorT('page.more.dialog.cancel'), role: 'cancel' },
  ];
  const field = (
    id: string,
    label: string,
    value: string,
    set: (v: string) => void,
    autofocus = false,
  ) => (
    <label className="qe-field">
      <span className="qe-field-label">{label}</span>
      <input
        type="text"
        className="qe-input"
        data-control-id={id}
        {...(autofocus ? { 'data-autofocus': true } : {})}
        value={value}
        onChange={(e) => {
          set(e.target.value);
          setError(null);
        }}
      />
    </label>
  );
  return (
    <ShellDialog
      isOpen
      title={editorT('page.more.dialog.ruby.title')}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId="more-ruby"
    >
      {field('format.ruby.base', editorT('page.more.dialog.ruby.base'), base, setBase, true)}
      {field('format.ruby.reading', editorT('page.more.dialog.ruby.reading'), reading, setReading)}
      <label className="qe-field qe-field-inline">
        <input
          type="checkbox"
          className="qe-checkbox"
          data-control-id="format.ruby.brackets"
          checked={brackets}
          onChange={(e) => {
            setBrackets(e.target.checked);
          }}
        />
        <span>{editorT('page.more.dialog.ruby.brackets')}</span>
      </label>
      <details>
        <summary>{editorT('page.more.dialog.ruby.more')}</summary>
        {field('format.ruby.second', editorT('page.more.dialog.ruby.second'), rtc, setRtc)}
      </details>
      {error ? (
        <p role="alert" className="qe-error">
          {error}
        </p>
      ) : null}
    </ShellDialog>
  );
}
