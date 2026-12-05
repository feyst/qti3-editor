import { exprFromXml, printFormula, sayExpr, testOutline, trEn } from '@qti3-editor/editor';
import { rp } from '@qti3-editor/qti-model';
import type { Doc } from '../store';
import { outcomeLabel } from './format';
import { tt, type TestTextKey } from './texts';
import { useTest } from './useTest';

/** A value of a run as text. */
export function valueOf(v: rp.Value | undefined): string {
  if (v === undefined || v === null) return tt('try.empty');
  const scalar = (x: unknown): string => (Array.isArray(x) ? x.join(' ') : String(x));
  if (v.cardinality === 'single') return scalar(v.value);
  if (v.cardinality === 'record') return Object.keys(v.value).join(', ') || tt('try.empty');
  return v.value.map(scalar).join(', ') || tt('try.empty');
}

/**
 * The Rules sheet (ADR 0046 §6, kaart.md §6): the outcome processing of the test, one row per
 * rule with its formula (notation of step 4, ADR 0034) and the rule in words, and the value it
 * set in the last *Try the test*. Read-only in this slice; *Edit rules myself…* comes later.
 */
export function RulesSheet({ doc }: { doc: Doc }) {
  const test = useTest(doc);
  const state = test.state;
  if (!state) return null;
  const rows = testOutline.processingRows(state.doc);
  const variables = testOutline.outcomeVariables(state.doc);
  const label = outcomeLabel(state.doc);
  const run = state.tryRun && state.tryRun.doc === state.doc ? state.tryRun.run : null;
  const sets = new Map(run?.outcomeTrace.map((t) => [t.ruleIndex, t.set]) ?? []);

  return (
    <div className="qe-to-sheet-body" data-test-sheet="rules" tabIndex={-1}>
      <h2 className="qe-to-h">{tt('rules.title')}</h2>
      <p className="qe-to-note">{tt('rules.note')}</p>
      {rows.length === 0 ? (
        <p>{tt('rules.none')}</p>
      ) : (
        <table className="qe-to-table" aria-label={tt('rules.title')}>
          <thead>
            <tr>
              <th scope="col">{tt('rules.col.rule')}</th>
              <th scope="col">{tt('rules.col.formula')}</th>
              <th scope="col">{tt('rules.col.words')}</th>
              <th scope="col">
                {run
                  ? tt('rules.col.try', { seed: state.tryRun?.seed ?? 0 })
                  : tt('rules.col.tryNone')}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const expr = row.expr ? exprFromXml(row.expr) : null;
              const head =
                row.kind === 'set' || row.kind === 'lookup'
                  ? tt(`rules.kind.${row.kind}` as TestTextKey, { name: row.identifier ?? '' })
                  : row.kind === 'include'
                    ? tt('rules.kind.include', { href: row.identifier ?? '' })
                    : tt(`rules.kind.${row.kind}` as TestTextKey, { name: row.identifier ?? '' });
              const value =
                row.depth === 0 && row.identifier
                  ? sets.get(row.ruleIndex)?.[row.identifier]
                  : undefined;
              const nested =
                row.identifier && row.depth > 0
                  ? sets.get(row.ruleIndex)?.[row.identifier]
                  : undefined;
              const shown = value ?? nested;
              return (
                <tr key={i} data-rules-row={i} data-by-editor={row.byEditor || undefined}>
                  <th
                    scope="row"
                    style={{ paddingInlineStart: `calc(${String(row.depth)} * 1.25rem + 0.5rem)` }}
                  >
                    {head}
                    {row.byEditor ? (
                      <span className="qe-to-src"> · {tt('rules.byEditor')}</span>
                    ) : null}
                  </th>
                  <td>
                    <code>{expr ? printFormula(expr) : ''}</code>
                  </td>
                  <td>{expr ? sayExpr(expr, { label }, trEn) : ''}</td>
                  <td>
                    {run && (row.kind === 'set' || row.kind === 'lookup') ? valueOf(shown) : ''}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <h3 className="qe-to-h">{tt('rules.variables')}</h3>
      {variables.length === 0 ? (
        <p>{tt('rules.noVariables')}</p>
      ) : (
        <table className="qe-to-table" aria-label={tt('rules.variables')}>
          <thead>
            <tr>
              <th scope="col">{tt('rules.col.name')}</th>
              <th scope="col">{tt('rules.col.type')}</th>
              <th scope="col">{tt('rules.col.for')}</th>
              <th scope="col">
                {run
                  ? tt('rules.col.try', { seed: state.tryRun?.seed ?? 0 })
                  : tt('rules.col.tryNone')}
              </th>
            </tr>
          </thead>
          <tbody>
            {variables.map((v) => (
              <tr key={v.identifier}>
                <th scope="row">
                  <code>{v.identifier}</code>
                  {v.byEditor ? <span className="qe-to-src"> · {tt('rules.byEditor')}</span> : null}
                </th>
                <td>{`${v.baseType} · ${v.cardinality}`}</td>
                <td>{v.view ?? tt('rules.forEveryone')}</td>
                <td>{run ? valueOf(run.outcomes[v.identifier]) : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
