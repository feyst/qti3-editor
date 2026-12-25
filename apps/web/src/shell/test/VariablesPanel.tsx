import { BASETYPES, VIEWS, declProblems, testOutline, type Declaration } from '@qti3-editor/editor';
import { appTr } from '../scoring/model';
import { useId, useState, type ReactNode } from 'react';
import type { Doc } from '../store';
import { valueOf } from './format';
import { tt, type TestTextKey } from './texts';
import { useTest } from './useTest';
import { parseXsBoolean } from '@qti3-editor/qti-model';

const CARDINALITIES = ['single', 'multiple', 'ordered', 'record'] as const;
const EXTERNAL = ['', 'human', 'externalMachine'] as const;

const startsAt = (d: Declaration): string =>
  d.defaultValues ? d.defaultValues.map((v) => v.text).join(', ') : '';
const typeText = (d: Declaration): string =>
  d.cardinality === 'record'
    ? 'record'
    : `${d.cardinality === 'single' ? '' : `${d.cardinality} `}${d.baseType ?? ''}`;
const keyOf = (d: { kind: string; id: string }): string => `${d.kind}:${d.id}`;
/** A change to a declaration; `undefined` removes the attribute. */
type Patch = { [K in keyof Declaration]?: Declaration[K] | undefined };

/**
 * Rules › *Variables* (ADR 0046 aanvulling 2026-12-05 §5): the outcome and context declarations of
 * the test with every attribute of the outcome declaration (info§5.34: interpretation,
 * long-interpretation, normal-minimum/-maximum, mastery-value, view, external-scored,
 * variable-identifier-ref, interpolation table). The variables the editor writes itself are in the
 * same list, "written by the editor"; they keep their name and type.
 */
export function VariablesPanel({ doc }: { doc: Doc }) {
  const test = useTest(doc);
  const ids = useId();
  const [adding, setAdding] = useState({
    name: '',
    kind: 'outcome' as 'outcome' | 'context',
    type: 'float',
    card: 'single',
  });
  const state = test.state;
  if (!state) return null;
  const vars = testOutline.testVariables(state.doc);
  const selected =
    vars.find((v) => keyOf(v) === state.variableSelected) ?? vars.find((v) => !v.byEditor);
  const run = state.tryRun && state.tryRun.doc === state.doc ? state.tryRun.run : null;

  const save = (d: testOutline.TestVariable, patch: Patch, field: string) => {
    const next = { ...d, ...patch } as Declaration;
    Reflect.deleteProperty(next, 'byEditor');
    for (const [k, v] of Object.entries(patch))
      if (v === undefined) Reflect.deleteProperty(next, k);
    const result = testOutline.saveVariable(state.doc, d.id, next);
    test.apply(
      { ...result, selected: testOutline.pathFromKey(state.selected) },
      `var-${field}-${d.id}`,
    );
    if (result.changed && patch.id !== undefined && patch.id !== d.id)
      test.patch({ variableSelected: keyOf({ kind: d.kind, id: patch.id }) });
  };
  const add = () => {
    const result = testOutline.addVariable(
      state.doc,
      adding.kind,
      adding.name,
      adding.type,
      adding.card,
    );
    test.apply({ ...result, selected: testOutline.pathFromKey(state.selected) });
    if (result.changed) {
      test.patch({ variableSelected: keyOf({ kind: adding.kind, id: adding.name.trim() }) });
      setAdding({ ...adding, name: '' });
    }
  };
  const remove = () => {
    if (!selected) return;
    const result = testOutline.deleteVariable(state.doc, selected.kind, selected.id);
    test.apply({ ...result, selected: testOutline.pathFromKey(state.selected) });
    if (result.changed) test.patch({ variableSelected: '' });
  };

  const field = (
    id: string,
    label: string,
    control: (a: { id: string; 'aria-describedby'?: string }) => ReactNode,
    hint?: string,
  ) => (
    <div className="qe-field qe-to-var-field" key={id}>
      <label className="qe-field-label" htmlFor={`${ids}-${id}`}>
        {label}
      </label>
      {control({
        id: `${ids}-${id}`,
        ...(hint ? { 'aria-describedby': `${ids}-${id}-hint` } : {}),
      })}
      {hint ? (
        <span className="qe-prop-hint" id={`${ids}-${id}-hint`}>
          {hint}
        </span>
      ) : null}
    </div>
  );
  const text = (
    d: testOutline.TestVariable,
    id: string,
    label: string,
    value: string,
    commit: (v: string) => Patch,
    extra: { hint?: string; disabled?: boolean } = {},
  ) =>
    field(
      id,
      label,
      (a) => (
        <input
          {...a}
          type="text"
          className="qe-input"
          defaultValue={value}
          key={`${keyOf(d)}-${id}-${value}`}
          disabled={extra.disabled}
          data-control-id={`test.var.${id}`}
          onBlur={(e) => {
            const v = e.target.value.trim();
            if (v !== value) save(d, commit(v), id);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
        />
      ),
      extra.hint,
    );

  const detail = (d: testOutline.TestVariable) => {
    const problems = declProblems(vars, d, appTr);
    const outcome = d.kind === 'outcome';
    const table = d.table;
    const setEntries = (entries: Declaration['table'] | undefined) => {
      save(d, { table: entries }, 'table');
    };
    return (
      <section
        className="qe-to-var-detail"
        aria-label={tt('vars.detail', { name: d.id })}
        data-var-detail={d.id}
      >
        <h4 className="qe-to-h">{d.id}</h4>
        {d.byEditor ? <p className="qe-to-note">{tt('vars.byEditorNote')}</p> : null}
        {!outcome ? <p className="qe-to-note">{tt('vars.contextNote')}</p> : null}
        <div className="qe-to-var-grid">
          {text(d, 'name', tt('vars.name'), d.id, (v) => ({ id: v }), { disabled: d.byEditor })}
          {field('type', tt('vars.type'), (a) => (
            <select
              {...a}
              className="qe-input"
              value={d.cardinality === 'record' ? '' : (d.baseType ?? '')}
              disabled={d.byEditor || d.cardinality === 'record'}
              data-control-id="test.var.type"
              onChange={(e) => {
                save(d, { baseType: e.target.value }, 'type');
              }}
            >
              {d.cardinality === 'record' ? <option value="">{d.cardinality}</option> : null}
              {BASETYPES.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          ))}
          {field('card', tt('vars.cardinality'), (a) => (
            <select
              {...a}
              className="qe-input"
              value={d.cardinality}
              disabled={d.byEditor}
              data-control-id="test.var.cardinality"
              onChange={(e) => {
                const card = e.target.value;
                save(
                  d,
                  card === 'record'
                    ? { cardinality: card, baseType: undefined }
                    : { cardinality: card, baseType: d.baseType ?? 'float' },
                  'card',
                );
              }}
            >
              {CARDINALITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          ))}
          {text(
            d,
            'start',
            tt('vars.start'),
            startsAt(d),
            (v) => ({
              defaultValues:
                v === '' ? null : v.split(',').map((t) => ({ text: t.trim(), attributes: {} })),
            }),
            { hint: tt('vars.startHint') },
          )}
          {outcome ? (
            <>
              {text(
                d,
                'interpretation',
                tt('vars.interpretation'),
                d.interpretation ?? '',
                (v) => ({
                  interpretation: v || undefined,
                }),
              )}
              {text(d, 'long', tt('vars.longInterpretation'), d.longInterpretation ?? '', (v) => ({
                longInterpretation: v || undefined,
              }))}
              {text(d, 'min', tt('vars.normalMin'), d.normalMinimum ?? '', (v) => ({
                normalMinimum: v || undefined,
              }))}
              {text(d, 'max', tt('vars.normalMax'), d.normalMaximum ?? '', (v) => ({
                normalMaximum: v || undefined,
              }))}
              {text(d, 'mastery', tt('vars.mastery'), d.masteryValue ?? '', (v) => ({
                masteryValue: v || undefined,
              }))}
              {field('external', tt('vars.external'), (a) => (
                <select
                  {...a}
                  className="qe-input"
                  value={d.externalScored ?? ''}
                  data-control-id="test.var.external"
                  onChange={(e) => {
                    save(d, { externalScored: e.target.value || undefined }, 'external');
                  }}
                >
                  {EXTERNAL.map((x) => (
                    <option key={x} value={x}>
                      {tt(`vars.external.${x || 'none'}` as TestTextKey)}
                    </option>
                  ))}
                </select>
              ))}
              {text(
                d,
                'ref',
                tt('vars.ref'),
                d.variableIdentifierRef ?? '',
                (v) => ({ variableIdentifierRef: v || undefined }),
                { hint: tt('vars.refHint') },
              )}
            </>
          ) : null}
        </div>
        {outcome ? (
          <fieldset className="qe-to-fieldset" data-control-id="test.var.view">
            <legend>{tt('vars.shownTo')}</legend>
            {VIEWS.map((v) => (
              <label key={v} className="qe-to-radio">
                <input
                  type="checkbox"
                  checked={d.view?.includes(v) ?? false}
                  onChange={(e) => {
                    const now = new Set(d.view ?? []);
                    if (e.target.checked) now.add(v);
                    else now.delete(v);
                    const list = VIEWS.filter((w) => now.has(w));
                    save(d, { view: list.length ? list : undefined }, 'view');
                  }}
                />{' '}
                {v}
              </label>
            ))}
          </fieldset>
        ) : null}
        {outcome ? (
          <div className="qe-to-var-table">
            <h5 className="qe-to-h">{tt('vars.table')}</h5>
            {!table ? (
              <>
                <p className="qe-to-note">{tt('vars.tableNone')}</p>
                <button
                  type="button"
                  className="qe-btn"
                  data-var-table-add
                  onClick={() => {
                    setEntries({
                      kind: 'interpolation',
                      defaultValue: '0',
                      entries: [{ source: '0', target: '0', includeBoundary: 'true' }],
                    });
                  }}
                >
                  {tt('vars.tableAdd')}
                </button>
              </>
            ) : table.kind === 'match' ? (
              <p className="qe-to-note">{tt('vars.tableMatch')}</p>
            ) : (
              <>
                <table className="qe-to-table" aria-label={tt('vars.table')} data-var-table>
                  <thead>
                    <tr>
                      <th scope="col">{tt('vars.tableFrom')}</th>
                      <th scope="col">{tt('vars.tableIncl')}</th>
                      <th scope="col">{tt('vars.tableTo')}</th>
                      <th scope="col">
                        <span className="qe-sr">{tt('score.col.actions')}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {table.entries.map((entry, i) => {
                      const n = i + 1;
                      const change = (p: Partial<typeof entry>) => {
                        setEntries({
                          ...table,
                          entries: table.entries.map((x, j) => (j === i ? { ...x, ...p } : x)),
                        });
                      };
                      return (
                        <tr key={`${String(i)}-${entry.source}-${entry.target}`}>
                          <td>
                            <input
                              type="text"
                              inputMode="decimal"
                              className="qe-input qe-to-value"
                              aria-label={tt('vars.tableFromOf', { n })}
                              data-control-id="test.var.tableSource"
                              defaultValue={entry.source}
                              onBlur={(e) => {
                                if (e.target.value.trim() !== entry.source)
                                  change({ source: e.target.value.trim() });
                              }}
                            />
                          </td>
                          <td>
                            <input
                              type="checkbox"
                              aria-label={tt('vars.tableInclOf', { n })}
                              data-control-id="test.var.tableBoundary"
                              checked={parseXsBoolean(entry.includeBoundary) !== false}
                              onChange={(e) => {
                                change({ includeBoundary: e.target.checked ? 'true' : 'false' });
                              }}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              className="qe-input qe-to-value"
                              aria-label={tt('vars.tableToOf', { n })}
                              data-control-id="test.var.tableTarget"
                              defaultValue={entry.target}
                              onBlur={(e) => {
                                if (e.target.value.trim() !== entry.target)
                                  change({ target: e.target.value.trim() });
                              }}
                            />
                          </td>
                          <td>
                            <button
                              type="button"
                              className="qe-btn qe-to-linkbtn"
                              disabled={table.entries.length === 1}
                              onClick={() => {
                                setEntries({
                                  ...table,
                                  entries: table.entries.filter((_, j) => j !== i),
                                });
                              }}
                            >
                              {tt('vars.tableRowRemove', { n })}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <div className="qe-to-btnrow">
                  <button
                    type="button"
                    className="qe-btn"
                    onClick={() => {
                      const last = table.entries[table.entries.length - 1];
                      setEntries({
                        ...table,
                        entries: [
                          ...table.entries,
                          {
                            source: String(Number(last?.source ?? 0) + 1),
                            target: last?.target ?? '0',
                            includeBoundary: 'true',
                          },
                        ],
                      });
                    }}
                  >
                    {tt('vars.tableRowAdd')}
                  </button>
                  <button
                    type="button"
                    className="qe-btn"
                    onClick={() => {
                      setEntries(undefined);
                    }}
                  >
                    {tt('vars.tableRemove')}
                  </button>
                </div>
                {text(d, 'tableDefault', tt('vars.tableDefault'), table.defaultValue ?? '', (v) => {
                  const next = { ...table, defaultValue: v };
                  if (!v) Reflect.deleteProperty(next, 'defaultValue');
                  return { table: next };
                })}
              </>
            )}
          </div>
        ) : null}
        {problems.length > 0 ? (
          <ul className="qe-to-warnings" aria-label={tt('vars.problems')} data-var-problems>
            {problems.map((p) => (
              <li key={p.msg}>{p.msg}</li>
            ))}
          </ul>
        ) : null}
      </section>
    );
  };

  return (
    <section className="qe-to-vars" aria-labelledby={`${ids}-h`} data-test-variables>
      <h3 className="qe-to-h" id={`${ids}-h`}>
        {tt('rules.variables')}
      </h3>
      <div className="qe-to-bar qe-to-var-add" role="group" aria-label={tt('vars.toolbar')}>
        <label className="qe-field">
          <span className="qe-field-label">{tt('vars.newName')}</span>
          <input
            type="text"
            className="qe-input"
            value={adding.name}
            data-control-id="test.var.newName"
            onChange={(e) => {
              setAdding({ ...adding, name: e.target.value });
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && adding.name.trim()) add();
            }}
          />
        </label>
        <label className="qe-field">
          <span className="qe-field-label">{tt('vars.kind')}</span>
          <select
            data-control-id="test.var.newKind"
            className="qe-input"
            value={adding.kind}
            onChange={(e) => {
              setAdding({ ...adding, kind: e.target.value === 'context' ? 'context' : 'outcome' });
            }}
          >
            <option value="outcome">{tt('vars.kind.outcome')}</option>
            <option value="context">{tt('vars.kind.context')}</option>
          </select>
        </label>
        <label className="qe-field">
          <span className="qe-field-label">{tt('vars.type')}</span>
          <select
            data-control-id="test.var.newType"
            className="qe-input"
            value={adding.type}
            onChange={(e) => {
              setAdding({ ...adding, type: e.target.value });
            }}
          >
            {BASETYPES.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </label>
        <label className="qe-field">
          <span className="qe-field-label">{tt('vars.cardinality')}</span>
          <select
            data-control-id="test.var.newCardinality"
            className="qe-input"
            value={adding.card}
            onChange={(e) => {
              setAdding({ ...adding, card: e.target.value });
            }}
          >
            {CARDINALITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="qe-btn qe-to-btn"
          data-var-add
          disabled={adding.name.trim() === ''}
          onClick={add}
        >
          {tt('vars.add')}
        </button>
        <button
          type="button"
          className="qe-btn qe-to-btn"
          data-var-remove
          disabled={!selected || selected.byEditor}
          onClick={remove}
        >
          {tt('vars.remove')}
        </button>
      </div>
      {vars.length === 0 ? (
        <p>{tt('rules.noVariables')}</p>
      ) : (
        <table className="qe-to-table" aria-label={tt('rules.variables')} data-var-list>
          <thead>
            <tr>
              <th scope="col">{tt('rules.col.name')}</th>
              <th scope="col">{tt('vars.col.kind')}</th>
              <th scope="col">{tt('rules.col.type')}</th>
              <th scope="col">{tt('vars.col.start')}</th>
              <th scope="col">{tt('rules.col.for')}</th>
              <th scope="col">
                {run
                  ? tt('rules.col.try', { seed: state.tryRun?.seed ?? 0 })
                  : tt('rules.col.tryNone')}
              </th>
            </tr>
          </thead>
          <tbody>
            {vars.map((v) => {
              const isSel = selected !== undefined && keyOf(selected) === keyOf(v);
              return (
                <tr key={keyOf(v)} aria-selected={isSel} data-var-row={v.id}>
                  <th scope="row">
                    <button
                      type="button"
                      className="qe-btn qe-to-linkbtn"
                      aria-pressed={isSel}
                      aria-label={tt('vars.select', { name: v.id })}
                      onClick={() => {
                        test.patch({ variableSelected: keyOf(v) });
                      }}
                    >
                      <code>{v.id}</code>
                    </button>
                    {v.byEditor ? (
                      <span className="qe-to-src"> · {tt('rules.byEditor')}</span>
                    ) : null}
                  </th>
                  <td>{tt(`vars.kind.${v.kind === 'context' ? 'context' : 'outcome'}`)}</td>
                  <td>{typeText(v)}</td>
                  <td>{startsAt(v)}</td>
                  <td>{v.view?.join(', ') ?? tt('rules.forEveryone')}</td>
                  <td>{run && v.kind === 'outcome' ? valueOf(run.outcomes[v.id]) : ''}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {selected ? detail(selected) : null}
    </section>
  );
}
