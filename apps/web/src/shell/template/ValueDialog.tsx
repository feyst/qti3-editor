import {
  VariableStep,
  buildVariable,
  printedVariable,
  proposeKind,
  suggestName,
  templateVariables,
  type DialogRequest,
  type NewVariable,
  type VariableKind,
} from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { closeHistory } from '@tiptap/pm/history';
import { TextSelection } from '@tiptap/pm/state';
import { useMemo, useState, type KeyboardEvent } from 'react';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import type { Doc } from '../store';
import { saysOf } from './says';
import './template.css';
import { afterDialogFrame } from '../focus';

type Request = Extract<DialogRequest, { kind: 'templateValue' }>;
type KindName = VariableKind['kind'];

const KINDS: KindName[] = ['integer', 'decimal', 'words', 'formula'];
const NEW = '';

/** Enter presses the main button from a list too, not only from a text field. */
const submitOnEnter = (event: KeyboardEvent<HTMLSelectElement>) => {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  event.currentTarget.form?.requestSubmit();
};

const number = (text: string): number =>
  text.trim() === '' ? Number.NaN : Number(text.trim().replace(',', '.'));

/**
 * Ctrl+F9 (ADR 0045): one dialog makes the declaration, the rule and the field in the text.
 * With words selected, they become the variable and the field takes their place.
 */
export function ValueDialog({ doc, request }: { doc: Doc; request: Request }) {
  const { env, controller } = useShell();
  const editor = controller.page.editor(doc.id);
  const root = useMemo(() => controller.page.currentItem(doc.id)?.root, [controller, doc.id]);
  const variables = useMemo(() => (root ? templateVariables(root) : []), [root]);
  const proposal = useMemo(() => proposeKind(request.text), [request.text]);
  const converting = request.text.trim() !== '';

  const [which, setWhich] = useState<string>(NEW);
  const [name, setName] = useState(() => (root ? suggestName(root) : 'a'));
  const [kind, setKind] = useState<KindName>(converting ? proposal.kind : 'integer');
  const [min, setMin] = useState(
    proposal.kind === 'integer' || proposal.kind === 'decimal' ? String(proposal.min) : '2',
  );
  const [max, setMax] = useState(
    proposal.kind === 'integer' || proposal.kind === 'decimal' ? String(proposal.max) : '9',
  );
  const [step, setStep] = useState('1');
  const [decimals, setDecimals] = useState(
    proposal.kind === 'decimal' ? String(proposal.decimals) : '2',
  );
  const [words, setWords] = useState(proposal.kind === 'words' ? proposal.words.join('\n') : '');
  const [formula, setFormula] = useState('');
  const [error, setError] = useState<string | null>(null);

  const close = (inserted: boolean) => {
    controller.page.closeDialog(doc.id);
    afterDialogFrame(() => {
      // The editor of now: the page may have been mounted again since the dialog opened.
      if (inserted) controller.page.editor(doc.id)?.focus();
      else controller.focusDocument();
    });
  };

  const kindNow = (): VariableKind => {
    switch (kind) {
      case 'integer':
        return { kind, min: number(min), max: number(max), step: number(step) };
      case 'decimal':
        return { kind, min: number(min), max: number(max), decimals: number(decimals) };
      case 'words':
        return { kind, words: words.split('\n') };
      case 'formula':
        return { kind, text: formula };
    }
  };

  const insert = () => {
    if (!editor || !root) return;
    const { view } = editor;
    const { state } = view;
    const type = state.schema.nodes['printed_variable'];
    const size = state.doc.content.size;
    const from = Math.min(request.from, size);
    const to = Math.min(Math.max(request.to, from), size);
    const $from = state.doc.resolve(from);
    const $to = state.doc.resolve(to);
    // A value goes inside a sentence: the place must take an inline object.
    if (
      !type ||
      !$from.parent.inlineContent ||
      !$from.sameParent($to) ||
      !$from.parent.canReplaceWith($from.index(), $to.index(), type)
    ) {
      setError(editorT('template.value.error.place'));
      return;
    }
    let id = which;
    let made: NewVariable | null = null;
    let done = editorT('template.value.doneExisting', { name: id });
    if (which === NEW) {
      const built = buildVariable(root, name, kindNow());
      if (!built.ok) {
        setError(
          built.name
            ? editorT(`template.value.error.name.${built.name}`)
            : editorT(`template.value.error.kind.${built.kind ?? 'formulaType'}`, {
                message: built.message ?? '',
              }),
        );
        return;
      }
      made = built.variable;
      id = made.id;
    }
    // A number with decimals shows as many as it was drawn with (2.50, not 2.5).
    const shownDecimals = made && kind === 'decimal' ? number(decimals) : Number.NaN;
    const node = type.create({
      xml: printedVariable(
        id,
        Number.isInteger(shownDecimals) ? { format: `%.${String(shownDecimals)}f` } : {},
      ),
    });
    const now = view.state;
    // One transaction, so one undo step: the declaration and the rule travel with the field.
    const tr = now.tr;
    if (made) tr.step(new VariableStep(true, made));
    tr.replaceRangeWith(from, to, node);
    // The cursor goes behind the field, so the author types on.
    const after = Math.min(tr.mapping.map(to, 1), tr.doc.content.size);
    tr.setSelection(TextSelection.near(tr.doc.resolve(after), 1));
    view.dispatch(closeHistory(tr).scrollIntoView());
    if (made) {
      const now2 = templateVariables(controller.page.currentItem(doc.id)?.root ?? root).find(
        (v) => v.id === id,
      );
      done = editorT('template.value.done', { name: id, says: now2 ? saysOf(now2) : '' });
    }
    editor.announce(done);
    close(true);
  };

  const buttons: DialogButton[] = [
    {
      id: 'insert',
      label: editorT('template.value.insert'),
      role: 'default',
      onPress: insert,
      keepOpen: true,
    },
    { id: 'cancel', label: editorT('template.value.cancel'), role: 'cancel' },
  ];
  const clear = () => {
    setError(null);
  };
  const field = (
    id: string,
    label: string,
    value: string,
    set: (v: string) => void,
    numeric = true,
  ) => (
    <label className="qe-field">
      <span className="qe-field-label">{label}</span>
      <input
        type="text"
        inputMode={numeric ? 'decimal' : undefined}
        className="qe-input"
        data-control-id={id}
        value={value}
        onChange={(e) => {
          set(e.target.value);
          clear();
        }}
      />
    </label>
  );

  return (
    <ShellDialog
      isOpen
      title={
        converting
          ? editorT('template.value.titleConvert', { text: request.text.trim() })
          : editorT('template.value.title')
      }
      os={env.os}
      buttons={buttons}
      onClose={() => {
        close(false);
      }}
      dialogId="template-value"
    >
      <p className="qe-hint" id="qe-template-value-intro">
        {converting
          ? editorT('template.value.introConvert', { text: request.text.trim() })
          : editorT('template.value.intro')}
      </p>
      {variables.length > 0 ? (
        <label className="qe-field">
          <span className="qe-field-label">{editorT('template.value.which')}</span>
          <select
            onKeyDown={submitOnEnter}
            className="qe-input"
            data-control-id="template.value.which"
            aria-describedby="qe-template-value-intro"
            value={which}
            onChange={(e) => {
              setWhich(e.target.value);
              clear();
            }}
          >
            <option value={NEW}>{editorT('template.value.new')}</option>
            {variables.map((v) => (
              <option key={v.id} value={v.id}>
                {editorT('template.value.existing', { name: v.id, says: saysOf(v) })}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {which === NEW ? (
        <>
          <label className="qe-field">
            <span className="qe-field-label">{editorT('template.value.name')}</span>
            <input
              type="text"
              className="qe-input"
              data-control-id="template.value.name"
              data-autofocus
              aria-describedby="qe-template-value-name-hint"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                clear();
              }}
            />
            <span className="qe-hint" id="qe-template-value-name-hint">
              {editorT('template.value.nameHint')}
            </span>
          </label>
          <label className="qe-field">
            <span className="qe-field-label">{editorT('template.value.kind')}</span>
            <select
              onKeyDown={submitOnEnter}
              className="qe-input"
              data-control-id="template.value.kind"
              value={kind}
              onChange={(e) => {
                setKind(e.target.value as KindName);
                clear();
              }}
            >
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {editorT(`template.value.kind.${k}`)}
                </option>
              ))}
            </select>
          </label>
          {kind === 'integer' || kind === 'decimal' ? (
            <div className="qe-tpl-range">
              {field('template.value.min', editorT('template.value.from'), min, setMin)}
              {field('template.value.max', editorT('template.value.to'), max, setMax)}
              {kind === 'integer'
                ? field('template.value.step', editorT('template.value.step'), step, setStep)
                : field(
                    'template.value.decimals',
                    editorT('template.value.decimals'),
                    decimals,
                    setDecimals,
                  )}
            </div>
          ) : null}
          {kind === 'words' ? (
            <label className="qe-field">
              <span className="qe-field-label">{editorT('template.value.words')}</span>
              <textarea
                className="qe-input"
                rows={4}
                data-control-id="template.value.words"
                value={words}
                onChange={(e) => {
                  setWords(e.target.value);
                  clear();
                }}
              />
            </label>
          ) : null}
          {kind === 'formula' ? (
            <label className="qe-field">
              <span className="qe-field-label">{editorT('template.value.formula')}</span>
              <input
                type="text"
                className="qe-input qe-tpl-formula"
                data-control-id="template.value.formula"
                aria-describedby="qe-template-value-formula-hint"
                spellCheck={false}
                value={formula}
                onChange={(e) => {
                  setFormula(e.target.value);
                  clear();
                }}
              />
              <span className="qe-hint" id="qe-template-value-formula-hint">
                {editorT('template.value.formulaHint')}
              </span>
            </label>
          ) : null}
        </>
      ) : null}
      {error ? (
        <p className="qe-error" role="alert">
          {error}
        </p>
      ) : null}
    </ShellDialog>
  );
}
