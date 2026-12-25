import {
  checkExpr,
  fits,
  isNCName,
  parseFormula,
  printFormula,
  readDeclarations,
  sayExpr,
  testOutline,
  type Declaration,
  type Expr,
  type ExprDecl,
  type ExprEnv,
  type ExprProblem,
} from '@qti3-editor/editor';
import { appTr } from '../scoring/model';
import { getAttribute, parseItem } from '@qti3-editor/qti-model';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useId, useState } from 'react';
import { useShell } from '../context';
import { focusSoon } from '../focus';
import type { Doc } from '../store';
import { testRulesEnv } from './OwnRuleDialog';
import { tt } from './texts';
import { useTest } from './useTest';

type Mode = 'names' | 'values';

/** The declarations of the item file an item ref points to; [] when it cannot be read. */
function itemDecls(text: string | null): Declaration[] {
  if (text === null) return [];
  try {
    return readDeclarations(parseItem(text).root);
  } catch {
    return [];
  }
}

interface NameRow {
  source: string;
  target: string;
}
interface ValueRow {
  identifier: string;
  formula: string;
}

/**
 * *Variable names…* and *Template values…* of an item in the test (ADR 0054 section 2, kaart.md
 * §7). Names: an outcome of the item counts under another name in the outcome processing of the
 * test (`qti-variable-mapping`, info§7.48). Values: a template variable of the item starts from a
 * formula of the test (`qti-template-default`, info§5.152), in the notation of the scoring editor,
 * checked against the type of the template variable; it may read outcomes of the test and
 * variables of other items as `ITEM.VARIABLE`. OK writes the rows; rows with a problem keep OK off.
 */
export function ItemLinksDialog({ doc, mode }: { doc: Doc; mode: Mode }) {
  const { env, controller } = useShell();
  const test = useTest(doc);
  const state = test.state;
  const ids = useId();
  const at = state ? testOutline.pathFromKey(state.selected) : [];
  const ref = state ? testOutline.elementAt(state.doc, at) : undefined;
  const href = ref ? (getAttribute(ref, 'href') ?? '') : '';
  const filePath = state?.filePath ?? '';
  const decls = itemDecls(controller.packageText(testOutline.resolveHref(filePath, href)));
  const outcomes = decls.filter((d) => d.kind === 'outcome');
  const templates = decls.filter((d) => d.kind === 'template');

  const [names, setNames] = useState<NameRow[]>(() =>
    state ? testOutline.variableMappings(state.doc, at) : [],
  );
  const [values, setValues] = useState<ValueRow[]>(() =>
    state
      ? testOutline.templateDefaults(state.doc, at).map((t) => ({
          identifier: t.identifier,
          formula: t.expr ? printFormula(t.expr) : '',
        }))
      : [],
  );
  if (!state || !ref) return null;

  // ---- the checks of a row ----
  const refs = testOutline.itemWeights(state.doc);
  const here = refs.findIndex((r) => testOutline.pathKey(r.path) === state.selected);
  const part = testOutline.chainAt(state.doc, at).find((e) => testOutline.kindOf(e) === 'part');
  const linear = (part ? getAttribute(part, 'navigation-mode') : undefined) !== 'nonlinear';
  const base = testRulesEnv(state.doc);
  /** `ITEM.VARIABLE`: a variable of another item of the test, read from its file. */
  const itemDecl = (id: string): (ExprDecl & { ref: number }) | undefined => {
    const dot = id.indexOf('.');
    if (dot < 1) return undefined;
    const index = refs.findIndex((r) => r.identifier === id.slice(0, dot));
    const r = refs[index];
    if (!r) return undefined;
    const d = itemDecls(controller.packageText(testOutline.resolveHref(filePath, r.href))).find(
      (x) => x.id === id.slice(dot + 1),
    );
    return d ? { kind: d.kind, b: d.baseType ?? 'any', c: d.cardinality, ref: index } : undefined;
  };
  const formulaEnv: ExprEnv = { ...base, decl: (id) => base.decl(id) ?? itemDecl(id) };

  const nameProblem = (row: NameRow, i: number): string | null => {
    if (!outcomes.some((d) => d.id === row.source)) return tt('links.names.noSource');
    if (!isNCName(row.target)) return tt('links.names.badTarget');
    if (names.some((x, j) => j < i && x.source === row.source))
      return tt('links.names.twice', { name: row.source });
    return null;
  };
  const nameNote = (row: NameRow): string | null =>
    outcomes.some((d) => d.id === row.target && d.id !== row.source)
      ? tt('links.names.clash', { name: row.target })
      : null;

  const parsed = (
    row: ValueRow,
  ): { x: Expr | null; problem: string | null; note: string | null } => {
    const t = templates.find((d) => d.id === row.identifier);
    if (!t) return { x: null, problem: tt('links.values.noTemplate'), note: null };
    let x: Expr;
    try {
      x = parseFormula(row.formula);
    } catch {
      return { x: null, problem: tt('links.values.notRight'), note: null };
    }
    const errs: ExprProblem[] = [];
    const got = checkExpr(x, formulaEnv, errs, appTr);
    const error = errs.find((e) => e.sev === 'error');
    if (error) return { x: null, problem: error.msg, note: null };
    if (!fits(got, { b: t.baseType ?? 'any', c: t.cardinality }))
      return { x: null, problem: tt('links.values.wrongType', { name: t.id }), note: null };
    // A response that has no value yet when the formula is worked out (info§5.152).
    const early = responsesRead(x)
      .map((id) => itemDecl(id))
      .find((d) => d && d.kind === 'response' && (linear ? d.ref >= here : samePart(d.ref)));
    return { x, problem: null, note: early ? tt('links.values.empty') : null };
  };
  const samePart = (index: number): boolean => {
    const r = refs[index];
    return r !== undefined && r.path[0] === at[0];
  };

  const problems =
    mode === 'names'
      ? names.map((r, i) => nameProblem(r, i))
      : values.map((r) => parsed(r).problem);
  const blocked = problems.some((p) => p !== null);

  const save = () => {
    if (blocked) return;
    const result =
      mode === 'names'
        ? testOutline.setVariableMappings(state.doc, at, names)
        : testOutline.setTemplateDefaults(
            state.doc,
            at,
            values.map((r) => ({ identifier: r.identifier, expr: parsed(r).x })),
          );
    test.apply(result, `test-links-${mode}-${state.selected}`);
    test.patch({ itemLinks: null });
  };
  const buttons: DialogButton[] = [
    { id: 'ok', label: tt('links.ok'), role: 'default', onPress: save, disabled: blocked },
    { id: 'cancel', label: tt('links.cancel'), role: 'cancel' },
  ];
  const addRow = () => {
    if (mode === 'names') {
      const free = outcomes.find((d) => !names.some((x) => x.source === d.id));
      setNames([...names, { source: free?.id ?? '', target: '' }]);
    } else {
      const free = templates.find((d) => !values.some((x) => x.identifier === d.id));
      setValues([...values, { identifier: free?.id ?? '', formula: '' }]);
    }
    const n = (mode === 'names' ? names.length : values.length) + 1;
    focusSoon(() => document.querySelector<HTMLElement>(`[data-links-row="${String(n)}"] select`));
  };
  const timing = linear ? tt('links.values.whenLinear') : tt('links.values.whenNonlinear');
  const title = tt(mode === 'names' ? 'links.names.title' : 'links.values.title');
  const none =
    mode === 'names'
      ? outcomes.length === 0
        ? tt('links.names.noOutcomes')
        : null
      : templates.length === 0
        ? tt('links.values.noTemplates')
        : null;

  return (
    <ShellDialog
      isOpen
      title={title}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        test.patch({ itemLinks: null });
      }}
      dialogId={`test-links-${mode}`}
    >
      <p className="qe-to-note">
        {tt(mode === 'names' ? 'links.names.intro' : 'links.values.intro')}
      </p>
      {none ? <p data-links-none>{none}</p> : null}
      {mode === 'names' ? (
        <table className="qe-to-table" aria-label={title} data-links={mode}>
          <thead>
            <tr>
              <th scope="col">{tt('links.names.inItem')}</th>
              <th scope="col">{tt('links.names.inTest')}</th>
              <th scope="col">
                <span className="qe-sr">{tt('score.col.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {names.map((r, i) => {
              const n = i + 1;
              const problem = problems[i] ?? null;
              const note = problem === null ? nameNote(r) : null;
              const said = `${ids}-n${String(n)}`;
              return (
                <tr key={i} data-links-row={n}>
                  <td>
                    <select
                      className="qe-input"
                      data-control-id="test.links.source"
                      aria-label={tt('links.names.inItemOf', { n })}
                      value={r.source}
                      onChange={(e) => {
                        setNames(
                          names.map((x, j) => (j === i ? { ...x, source: e.target.value } : x)),
                        );
                      }}
                    >
                      {outcomes.some((d) => d.id === r.source) ? null : (
                        <option value={r.source}>{r.source}</option>
                      )}
                      {outcomes.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.id}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input
                      type="text"
                      className="qe-input"
                      data-control-id="test.links.target"
                      aria-label={tt('links.names.inTestOf', { n })}
                      aria-invalid={problem !== null}
                      aria-describedby={said}
                      spellCheck={false}
                      value={r.target}
                      onChange={(e) => {
                        setNames(
                          names.map((x, j) => (j === i ? { ...x, target: e.target.value } : x)),
                        );
                      }}
                    />
                    <span className="qe-prop-hint" id={said} data-links-said={n}>
                      {problem ??
                        note ??
                        (r.target
                          ? tt('links.names.sentence', { source: r.source, target: r.target })
                          : '')}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="qe-btn qe-to-linkbtn"
                      onClick={() => {
                        setNames(names.filter((_, j) => j !== i));
                      }}
                    >
                      {tt('links.remove', { n })}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <table className="qe-to-table" aria-label={title} data-links={mode}>
          <thead>
            <tr>
              <th scope="col">{tt('links.values.variable')}</th>
              <th scope="col">{tt('links.values.value')}</th>
              <th scope="col">
                <span className="qe-sr">{tt('score.col.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {values.map((r, i) => {
              const n = i + 1;
              const p = parsed(r);
              const said = `${ids}-v${String(n)}`;
              return (
                <tr key={i} data-links-row={n}>
                  <td>
                    <select
                      className="qe-input"
                      data-control-id="test.links.template"
                      aria-label={tt('links.values.variableOf', { n })}
                      value={r.identifier}
                      onChange={(e) => {
                        setValues(
                          values.map((x, j) =>
                            j === i ? { ...x, identifier: e.target.value } : x,
                          ),
                        );
                      }}
                    >
                      {templates.some((d) => d.id === r.identifier) ? null : (
                        <option value={r.identifier}>{r.identifier}</option>
                      )}
                      {templates.map((d) => (
                        <option key={d.id} value={d.id}>
                          {`${d.id} (${d.baseType ?? ''})`}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input
                      type="text"
                      className="qe-input"
                      data-control-id="test.links.formula"
                      aria-label={tt('links.values.valueOf', { n })}
                      aria-invalid={p.problem !== null}
                      aria-describedby={said}
                      spellCheck={false}
                      value={r.formula}
                      onChange={(e) => {
                        setValues(
                          values.map((x, j) => (j === i ? { ...x, formula: e.target.value } : x)),
                        );
                      }}
                    />
                    <span className="qe-prop-hint" id={said} data-links-said={n}>
                      {p.problem ??
                        p.note ??
                        (p.x ? tt('links.values.readsAs', { text: sayExpr(p.x, formulaEnv) }) : '')}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="qe-btn qe-to-linkbtn"
                      onClick={() => {
                        setValues(values.filter((_, j) => j !== i));
                      }}
                    >
                      {tt('links.remove', { n })}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <div className="qe-to-btnrow">
        <button
          type="button"
          className="qe-btn"
          data-links-add
          disabled={none !== null}
          onClick={addRow}
        >
          {tt('links.add')}
        </button>
      </div>
      {mode === 'values' ? (
        <p className="qe-to-note" data-links-when>
          {timing}
        </p>
      ) : (
        <p className="qe-to-note">{tt('links.names.effect')}</p>
      )}
    </ShellDialog>
  );
}

/** Every variable an expression reads. */
function responsesRead(x: Expr): string[] {
  const out: string[] = [];
  const walk = (n: Expr) => {
    if (n.q === 'variable' && typeof n.a['identifier'] === 'string') out.push(n.a['identifier']);
    n.k.forEach(walk);
  };
  walk(x);
  return out;
}
