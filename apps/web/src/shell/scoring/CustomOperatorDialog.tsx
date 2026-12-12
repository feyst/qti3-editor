import {
  FormulaError,
  keepLexical,
  parseFormula,
  printFormula,
  stripSpans,
  type Expr,
  type ExtraSetting,
} from '@qti3-editor/editor';
import { QTI_ASI_NAMESPACE } from '@qti3-editor/qti-model';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useId, useState } from 'react';
import { useShell } from '../context';
import { s, type Scoring } from './useScoring';

const CLASS = /^[A-Za-z_][\w.-]*$/;
const NAME = /^[A-Za-z_][\w.-]*$/;
const URI = /^[a-z][\w+.-]*:\S+$/i;
/** Namespaces an extra setting may not use: QTI itself, `xml` and `xmlns`. */
const RESERVED = new Set([
  QTI_ASI_NAMESPACE,
  'http://www.w3.org/XML/1998/namespace',
  'http://www.w3.org/2000/xmlns/',
]);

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
    const seen = new Set<string>();
    for (const e of ext) {
      const key = `${e.ns || e.prefix} ${e.name}`;
      const nsOk = e.ns ? URI.test(e.ns) && !RESERVED.has(e.ns) : e.prefix !== '';
      if (!nsOk || !NAME.test(e.name) || seen.has(key)) p.ext = s('custom.extBad');
      seen.add(key);
    }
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

        <table className="qe-sc-table" data-custom-ext>
          <caption>{s('custom.ext')}</caption>
          <thead>
            <tr>
              <th scope="col">{s('custom.extNs')}</th>
              <th scope="col">{s('custom.extName')}</th>
              <th scope="col">{s('custom.extValue')}</th>
              <th scope="col">
                <span className="qe-sc-sr">{s('custom.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {ext.map((e, i) => {
              const n = i + 1;
              const change = (patch: Partial<ExtraSetting>) => {
                setExt(ext.map((x, j) => (j === i ? { ...x, ...patch } : x)));
              };
              return (
                <tr key={i} data-custom-ext-row={n}>
                  <td>
                    <input
                      id={`${ids}-x${String(i)}-ns`}
                      className="qe-input"
                      type="text"
                      spellCheck={false}
                      value={e.ns}
                      placeholder={e.ns === '' && e.prefix ? `${e.prefix}:` : undefined}
                      data-control-id="scoringview.custom.extNs"
                      aria-label={s('custom.extNsOf', { n })}
                      aria-invalid={problems.ext ? true : undefined}
                      aria-describedby={problems.ext ? `${ids}-x-e` : undefined}
                      onChange={(ev) => {
                        // Another namespace needs its own prefix: the writer picks one.
                        change({ ns: ev.target.value, prefix: '' });
                      }}
                    />
                  </td>
                  <td>
                    <input
                      className="qe-input"
                      type="text"
                      spellCheck={false}
                      value={e.name}
                      data-control-id="scoringview.custom.extName"
                      aria-label={s('custom.extNameOf', { n })}
                      onChange={(ev) => {
                        change({ name: ev.target.value });
                      }}
                    />
                  </td>
                  <td>
                    <input
                      className="qe-input"
                      type="text"
                      spellCheck={false}
                      value={e.value}
                      data-control-id="scoringview.custom.extValue"
                      aria-label={s('custom.extValueOf', { n })}
                      onChange={(ev) => {
                        change({ value: ev.target.value });
                      }}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="qe-btn"
                      aria-label={s('custom.extRemove', { n })}
                      onClick={() => {
                        setExt(ext.filter((_, j) => j !== i));
                      }}
                    >
                      {s('custom.remove')}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {problems.ext ? (
          <p id={`${ids}-x-e`} className="qe-sc-problem">
            {problems.ext}
          </p>
        ) : null}
        <button
          type="button"
          className="qe-btn"
          data-control-id="scoringview.custom.extAdd"
          onClick={() => {
            setExt([...ext, { ns: '', prefix: '', name: '', value: '' }]);
          }}
        >
          {s('custom.extAdd')}
        </button>
        <p className="qe-sc-help" role="note">
          {s('custom.preview')}
        </p>
      </div>
    </ShellDialog>
  );
}
