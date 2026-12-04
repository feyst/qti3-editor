import {
  BASETYPES,
  VIEWS,
  declProblems,
  maxScoreOf,
  readDeclarations,
  removeDeclaration,
  setMaxScore,
  writeDeclaration,
  type Declaration,
} from '@qti3-editor/editor';
import { useState } from 'react';
import { s, type Scoring } from './useScoring';
import { withRoot } from './model';

const CARDINALITIES = ['single', 'multiple', 'ordered', 'record'] as const;

const startsAt = (d: Declaration): string =>
  d.defaultValues ? d.defaultValues.map((v) => v.text).join(', ') : '';

/**
 * Layer 2 (scoring.md section 4): the variables of the item. Responses are listed and read only here
 * (their keys belong to the questions); outcomes, template and context variables can be changed.
 */
export function VariablesTab({ sc }: { sc: Scoring }) {
  const { model, ui, tr } = sc;
  const [adding, setAdding] = useState({ name: '', type: 'float', card: 'single' });
  const selected =
    model.decls.find((d) => d.id === ui.variable) ?? model.decls.find((d) => d.kind === 'outcome');
  const problems = selected ? declProblems(model.decls, selected, tr) : [];
  const max = maxScoreOf(model.root);
  const editableDecl = selected !== undefined && selected.kind !== 'response';

  const change = (d: Declaration, patch: (x: Declaration) => void, key: string) => {
    sc.edit(
      (item) =>
        withRoot(item, (root) => {
          const fresh = readDeclarations(root).find((x) => x.kind === d.kind && x.id === d.id);
          if (!fresh) return;
          patch(fresh);
          writeDeclaration(root, fresh);
        }),
      key,
    );
  };
  const rename = (d: Declaration, name: string) => {
    if (name === d.id || name.trim() === '') return;
    change(
      d,
      (x) => {
        x.id = name.trim();
      },
      `scoring-var-${d.id}`,
    );
    sc.patch({ variable: name.trim() });
  };

  return (
    <div className="qe-sc-vars">
      <div className="qe-sc-toolbar" role="toolbar" aria-label={s('vars.toolbar')}>
        <label>
          <span className="qe-sc-toolbar-label">{s('vars.newName')}</span>{' '}
          <input
            className="qe-input"
            value={adding.name}
            onChange={(e) => {
              setAdding({ ...adding, name: e.target.value });
            }}
          />
        </label>
        <label>
          <span className="qe-sc-toolbar-label">{s('vars.type')}</span>{' '}
          <select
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
        <label>
          <span className="qe-sc-toolbar-label">{s('vars.cardinality')}</span>{' '}
          <select
            className="qe-input"
            value={adding.card}
            onChange={(e) => {
              setAdding({ ...adding, card: e.target.value });
            }}
          >
            {CARDINALITIES.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="qe-btn"
          data-scoring-new-variable
          data-control-id="scoringview.variable.new"
          disabled={
            adding.name.trim() === '' || model.decls.some((d) => d.id === adding.name.trim())
          }
          onClick={() => {
            const d: Declaration = {
              kind: 'outcome',
              id: adding.name.trim(),
              cardinality: adding.card,
              ...(adding.card === 'record' ? {} : { baseType: adding.type }),
              defaultValues: null,
            };
            sc.edit(
              (item) =>
                withRoot(item, (root) => {
                  writeDeclaration(root, d);
                }),
              'scoring-var-new',
            );
            sc.patch({ variable: d.id });
            setAdding({ ...adding, name: '' });
            sc.announce(s('vars.added', { name: d.id }));
          }}
        >
          {s('vars.add')}
        </button>
        <button
          type="button"
          className="qe-btn"
          disabled={!editableDecl || selected.id === 'SCORE' || selected.id === 'MAXSCORE'}
          onClick={() => {
            if (!selected) return;
            sc.edit(
              (item) =>
                withRoot(item, (root) => {
                  removeDeclaration(root, selected);
                }),
              'scoring-var-delete',
            );
            sc.patch({ variable: null });
            sc.announce(s('vars.deleted', { name: selected.id }));
          }}
        >
          {s('vars.delete')}
        </button>
      </div>
      <table className="qe-sc-table" aria-label={s('vars.table')} data-scoring-vars>
        <thead>
          <tr>
            <th scope="col">{s('vars.colName')}</th>
            <th scope="col">{s('vars.colKind')}</th>
            <th scope="col">{s('vars.colType')}</th>
            <th scope="col">{s('vars.colStart')}</th>
          </tr>
        </thead>
        <tbody>
          {model.decls.map((d) => (
            <tr
              key={`${d.kind}-${d.id}`}
              aria-selected={selected?.id === d.id && selected.kind === d.kind}
            >
              <th scope="row">
                <button
                  type="button"
                  className="qe-sc-link"
                  aria-pressed={selected?.id === d.id && selected.kind === d.kind}
                  onClick={() => {
                    sc.patch({ variable: d.id });
                  }}
                >
                  {d.id}
                </button>
              </th>
              <td>{s(`vars.kind.${d.kind}`)}</td>
              <td>
                {d.cardinality === 'record'
                  ? 'record'
                  : `${d.cardinality === 'single' ? '' : `${d.cardinality} `}${d.baseType ?? ''}`}
              </td>
              <td>{startsAt(d)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {selected ? (
        <section className="qe-sc-detail" aria-label={s('vars.detail', { name: selected.id })}>
          <h3 className="qe-sc-h">{selected.id}</h3>
          {selected.kind === 'response' ? (
            <p className="qe-sc-help">{s('vars.responseNote')}</p>
          ) : null}
          <label className="qe-field">
            <span>{s('vars.colName')}</span>
            <input
              className="qe-input"
              defaultValue={selected.id}
              data-control-id="scoringview.variable.name"
              key={`n-${selected.id}`}
              disabled={!editableDecl || selected.id === 'SCORE' || selected.id === 'MAXSCORE'}
              onBlur={(e) => {
                rename(selected, e.target.value);
              }}
            />
          </label>
          <label className="qe-field">
            <span>{s('vars.colStart')}</span>
            <input
              className="qe-input"
              data-scoring-start
              data-control-id="scoringview.variable.start"
              defaultValue={startsAt(selected)}
              key={`s-${selected.id}-${startsAt(selected)}`}
              disabled={!editableDecl}
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v === startsAt(selected)) return;
                change(
                  selected,
                  (x) => {
                    x.defaultValues =
                      v === ''
                        ? null
                        : v.split(',').map((t) => ({ text: t.trim(), attributes: {} }));
                  },
                  `scoring-var-start-${selected.id}`,
                );
              }}
            />
          </label>
          {selected.kind === 'outcome' ? (
            <>
              <label className="qe-field">
                <span>{s('vars.normalMin')}</span>
                <input
                  className="qe-input"
                  data-control-id="scoringview.variable.normalMin"
                  defaultValue={selected.normalMinimum ?? ''}
                  key={`a-${selected.id}-${selected.normalMinimum ?? ''}`}
                  onBlur={(e) => {
                    change(
                      selected,
                      (x) => {
                        if (e.target.value.trim()) x.normalMinimum = e.target.value.trim();
                        else delete x.normalMinimum;
                      },
                      `scoring-var-min-${selected.id}`,
                    );
                  }}
                />
              </label>
              <label className="qe-field">
                <span>{s('vars.normalMax')}</span>
                <input
                  className="qe-input"
                  data-control-id="scoringview.variable.normalMax"
                  defaultValue={selected.normalMaximum ?? ''}
                  key={`b-${selected.id}-${selected.normalMaximum ?? ''}`}
                  onBlur={(e) => {
                    change(
                      selected,
                      (x) => {
                        if (e.target.value.trim()) x.normalMaximum = e.target.value.trim();
                        else delete x.normalMaximum;
                      },
                      `scoring-var-max-${selected.id}`,
                    );
                  }}
                />
              </label>
              <label className="qe-field">
                <span>{s('vars.mastery')}</span>
                <input
                  className="qe-input"
                  data-control-id="scoringview.variable.mastery"
                  defaultValue={selected.masteryValue ?? ''}
                  key={`m-${selected.id}-${selected.masteryValue ?? ''}`}
                  onBlur={(e) => {
                    change(
                      selected,
                      (x) => {
                        if (e.target.value.trim()) x.masteryValue = e.target.value.trim();
                        else delete x.masteryValue;
                      },
                      `scoring-var-mastery-${selected.id}`,
                    );
                  }}
                />
              </label>
              <fieldset className="qe-field" data-control-id="scoringview.variable.view">
                <legend>{s('vars.shownTo')}</legend>
                {VIEWS.map((v) => (
                  <label key={v}>
                    <input
                      type="checkbox"
                      checked={selected.view?.includes(v) ?? false}
                      onChange={(e) => {
                        change(
                          selected,
                          (x) => {
                            const now = new Set(x.view ?? []);
                            if (e.target.checked) now.add(v);
                            else now.delete(v);
                            const list = VIEWS.filter((w) => now.has(w));
                            if (list.length) x.view = list;
                            else delete x.view;
                          },
                          `scoring-var-view-${selected.id}`,
                        );
                      }}
                    />{' '}
                    {v}
                  </label>
                ))}
              </fieldset>
            </>
          ) : null}
          {selected.id === 'MAXSCORE' ? (
            <p className="qe-sc-help">{s('vars.maxscoreNote')}</p>
          ) : null}
          {problems.length > 0 ? (
            <ul className="qe-sc-warnings" data-scoring-var-problems>
              {problems.map((p) => (
                <li key={p.msg}>{p.msg}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      <section className="qe-sc-detail" aria-label={s('vars.maxscore')}>
        <label className="qe-field">
          <span>{s('vars.maxscore')}</span>
          <input
            className="qe-input"
            data-scoring-maxscore
            data-control-id="scoringview.maxscore"
            defaultValue={max ?? ''}
            key={`mx-${max ?? ''}`}
            disabled={sc.model.form !== 'custom' && !sc.ui.editing}
            onBlur={(e) => {
              if (e.target.value.trim() === (max ?? '')) return;
              sc.edit(
                (item) =>
                  withRoot(item, (root) => {
                    setMaxScore(root, e.target.value);
                  }),
                'scoring-maxscore',
              );
            }}
          />
        </label>
        <p className="qe-sc-help">
          {sc.model.form === 'custom' || sc.ui.editing
            ? s('vars.maxscoreCustom')
            : s('vars.maxscoreAuto')}
        </p>
      </section>
    </div>
  );
}
