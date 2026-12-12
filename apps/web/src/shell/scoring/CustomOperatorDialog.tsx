import {
  FormulaError,
  keepLexical,
  parseFormula,
  printFormula,
  stripSpans,
  type Expr,
  type ExtraSetting,
} from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useId, useState } from 'react';
import { useShell } from '../context';
import { ForeignAttributesTable } from '../ForeignAttributesTable';
import { foreignRowsValid } from '../foreignAttributes';
import { s, type Scoring } from './useScoring';

const CLASS = /^[A-Za-z_][\w.-]*$/;

interface Problems {
  cls?: string;
  def?: string;
  args: Record<number, string>;
  ext?: string;
}

/**
 * Function arguments of a custom operator (ADR 0049 point 2, aanvulling op ADR 0034; info§5.37):
 * Class, Definition, the values it receives (one formula per row) and the extra settings from other
 * namespaces (`qti-custom-operator/@{##other}*`). OK puts it in the selected row as its whole
 * formula; a value or setting that is not right keeps the dialog open and says why.
 */
export function CustomOperatorDialog({
  sc,
  initial,
  onDone,
  onClose,
}: {
  sc: Scoring;
  /** The custom operator of the row, when it already is one. */
  initial: Expr | null;
  onDone: (x: Expr) => void;
  onClose: () => void;
}) {
  const { env } = useShell();
  const ids = useId();
  const [cls, setCls] = useState(initial?.a['class'] ?? '');
  const [def, setDef] = useState(initial?.a['definition'] ?? '');
  const [args, setArgs] = useState<string[]>(
    initial ? initial.k.map((k) => printFormula(k)) : ['RESPONSE'],
  );
  const [ext, setExt] = useState<ExtraSetting[]>(initial?.ext?.map((e) => ({ ...e })) ?? []);
  const [problems, setProblems] = useState<Problems>({ args: {} });

  const check = (): { x: Expr | null; p: Problems } => {
    const p: Problems = { args: {} };
    if (cls && !CLASS.test(cls)) p.cls = s('custom.classBad');
    if (/\s/.test(def)) p.def = s('custom.definitionBad');
    const kids: Expr[] = [];
    args.forEach((text, i) => {
      try {
        kids.push(stripSpans(keepLexical(parseFormula(text, false, sc.tr), initial?.k[i] ?? null)));
      } catch (e) {
        p.args[i] = e instanceof FormulaError ? e.message : String(e);
      }
    });
    if (!foreignRowsValid(ext)) p.ext = s('custom.extBad');
    const bad = p.cls ?? p.def ?? p.ext ?? Object.values(p.args)[0];
    if (bad) return { x: null, p };
    const a: Record<string, string> = { ...initial?.a };
    delete a['class'];
    delete a['definition'];
    const x: Expr = {
      q: 'custom-operator',
      a: { ...(cls ? { class: cls } : {}), ...(def ? { definition: def } : {}), ...a },
      k: kids,
    };
    if (ext.length) x.ext = ext.map((e) => ({ ...e }));
    if (initial?.xmlns) x.xmlns = { ...initial.xmlns };
    return { x, p };
  };

  const firstBad = (p: Problems): string | null => {
    if (p.cls) return `${ids}-cls`;
    if (p.def) return `${ids}-def`;
    const i = Object.keys(p.args)[0];
    if (i !== undefined) return `${ids}-a${i}`;
    if (p.ext) return `${ids}-x0-ns`;
    return null;
  };

  const ok = () => {
    const { x, p } = check();
    setProblems(p);
    if (x) {
      onDone(x);
      return;
    }
    const msg = p.cls ?? p.def ?? Object.values(p.args)[0] ?? p.ext ?? '';
    sc.announce(s('custom.notApplied', { why: msg }));
    const id = firstBad(p);
    window.requestAnimationFrame(() => {
      if (id) document.getElementById(id)?.focus();
    });
  };

  const buttons: DialogButton[] = [
    { id: 'ok', label: s('custom.ok'), role: 'default', keepOpen: true, onPress: ok },
    { id: 'cancel', label: s('custom.cancel'), role: 'cancel' },
  ];
  const describe = (id: string, error: string | undefined, hint?: string) =>
    error ? `${id}-e` : hint ? `${id}-h` : undefined;

  return (
    <ShellDialog
      isOpen
      title={s('custom.title')}
      os={env.os}
      buttons={buttons}
      onClose={onClose}
      dialogId="scoring-custom-operator"
    >
      <div data-scoring-custom>
        <p className="qe-sc-help">{s('custom.intro')}</p>
        <label className="qe-field">
          <span>{s('custom.class')}</span>
          <input
            id={`${ids}-cls`}
            className="qe-input"
            type="text"
            spellCheck={false}
            value={cls}
            data-control-id="scoringview.custom.class"
            data-autofocus
            aria-invalid={problems.cls ? true : undefined}
            aria-describedby={describe(`${ids}-cls`, problems.cls, 'h')}
            onChange={(e) => {
              setCls(e.target.value);
            }}
          />
        </label>
        {problems.cls ? (
          <p id={`${ids}-cls-e`} className="qe-sc-problem">
            {problems.cls}
          </p>
        ) : (
          <p id={`${ids}-cls-h`} className="qe-sc-help">
            {s('custom.classHint')}
          </p>
        )}
        <label className="qe-field">
          <span>{s('custom.definition')}</span>
          <input
            id={`${ids}-def`}
            className="qe-input"
            type="text"
            spellCheck={false}
            value={def}
            data-control-id="scoringview.custom.definition"
            aria-invalid={problems.def ? true : undefined}
            aria-describedby={describe(`${ids}-def`, problems.def, 'h')}
            onChange={(e) => {
              setDef(e.target.value);
            }}
          />
        </label>
        {problems.def ? (
          <p id={`${ids}-def-e`} className="qe-sc-problem">
            {problems.def}
          </p>
        ) : (
          <p id={`${ids}-def-h`} className="qe-sc-help">
            {s('custom.definitionHint')}
          </p>
        )}

        <fieldset className="qe-sc-fieldset">
          <legend>{s('custom.values')}</legend>
          {args.map((text, i) => {
            const n = i + 1;
            const err = problems.args[i];
            return (
              <div key={i} className="qe-sc-custom-row" data-custom-value={n}>
                <label className="qe-field">
                  <span>{s('custom.value', { n })}</span>
                  <input
                    id={`${ids}-a${String(i)}`}
                    className="qe-input qe-sc-formula"
                    type="text"
                    spellCheck={false}
                    value={text}
                    data-control-id="scoringview.custom.value"
                    aria-invalid={err ? true : undefined}
                    aria-describedby={err ? `${ids}-a${String(i)}-e` : undefined}
                    onChange={(e) => {
                      setArgs(args.map((x, j) => (j === i ? e.target.value : x)));
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="qe-btn"
                  aria-label={s('custom.valueRemove', { n })}
                  onClick={() => {
                    setArgs(args.filter((_, j) => j !== i));
                  }}
                >
                  {s('custom.remove')}
                </button>
                {err ? (
                  <p id={`${ids}-a${String(i)}-e`} className="qe-sc-problem">
                    {err}
                  </p>
                ) : null}
              </div>
            );
          })}
          <button
            type="button"
            className="qe-btn"
            data-control-id="scoringview.custom.valueAdd"
            onClick={() => {
              setArgs([...args, '']);
            }}
          >
            {s('custom.valueAdd')}
          </button>
        </fieldset>

        <ForeignAttributesTable
          rows={ext}
          onChange={setExt}
          tableProps={{ 'data-custom-ext': true }}
          rowProp="data-custom-ext-row"
          problem={problems.ext}
          problemId={`${ids}-x-e`}
          firstNsId={(i) => `${ids}-x${String(i)}-ns`}
          controlIds={{
            ns: 'scoringview.custom.extNs',
            name: 'scoringview.custom.extName',
            value: 'scoringview.custom.extValue',
            add: 'scoringview.custom.extAdd',
          }}
          texts={{
            caption: s('custom.ext'),
            ns: s('custom.extNs'),
            name: s('custom.extName'),
            value: s('custom.extValue'),
            actions: s('custom.actions'),
            remove: s('custom.remove'),
            add: s('custom.extAdd'),
            nsOf: (n) => s('custom.extNsOf', { n }),
            nameOf: (n) => s('custom.extNameOf', { n }),
            valueOf: (n) => s('custom.extValueOf', { n }),
            removeOf: (n) => s('custom.extRemove', { n }),
          }}
        />
        <p className="qe-sc-help" role="note">
          {s('custom.preview')}
        </p>
      </div>
    </ShellDialog>
  );
}
