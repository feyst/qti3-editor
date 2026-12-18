import {
  BASETYPES,
  GRADE,
  VIEWS,
  addGrade,
  cloneRules,
  computedMaxScore,
  declProblems,
  gradeRefusal,
  interpretationOf,
  maxScoreOf,
  newUid,
  readDeclarations,
  removeDeclaration,
  setInterpretation,
  setMaxScore,
  templateUses,
  writeDeclaration,
  type Declaration,
  type ValuesHolder,
} from '@qti3-editor/editor';
import { useId, useState } from 'react';
import { useShell } from '../context';
import { CommitInput } from './CommitInput';
import { ConversionTable } from './ConversionTable';
import { RecordFields } from './RecordFields';
import { s, type Scoring } from './useScoring';
import { rpSignature, withRoot, withRules } from './model';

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

  // ---- 4 scoring variables ---- Add a grade… (scoring.md section 4)
  const { controller } = useShell();
  const ids = useId();
  const highest = (() => {
    const set = maxScoreOf(model.root);
    const n = set === undefined ? null : Number(set);
    return n !== null && Number.isFinite(n) ? n : computedMaxScore(model.root);
  })();
  const refusal = gradeRefusal(model.root, highest);
  /** The block is open when a box is ticked (ADR 0014 nr. 6: not on the usual path otherwise). */
  const fillOpen = (d: Declaration): boolean => d.mathVariable === true || d.paramVariable === true;
  /** The meanings this variable can have: of its start value, or of a response's two answers. */
  const meanings = (
    d: Declaration,
  ): { what: string; holder: ValuesHolder | null; value: string }[] => {
    if (d.kind !== 'response')
      return d.defaultValues === null
        ? []
        : [{ what: 'meaningStart', holder: null, value: d.defaultInterpretation ?? '' }];
    const out: { what: string; holder: ValuesHolder | null; value: string }[] = [];
    const correct = interpretationOf(model.root, d.id, 'qti-correct-response');
    if (correct !== null)
      out.push({ what: 'meaningCorrect', holder: 'qti-correct-response', value: correct });
    const prefilled = interpretationOf(model.root, d.id, 'qti-default-value');
    if (prefilled !== null)
      out.push({ what: 'meaningPrefilled', holder: 'qti-default-value', value: prefilled });
    return out;
  };
  const addTheGrade = () => {
    if (refusal !== null || highest === null) return;
    const own = model.form === 'custom' || sc.ui.editing;
    // With own rules the lookup is a Look up rule at the end; drafts stay where they are.
    const rules = own
      ? [
          ...cloneRules(sc.rules),
          {
            u: newUid(),
            t: 'lookup' as const,
            id: GRADE,
            x: { q: 'variable', a: { identifier: 'SCORE' }, k: [] },
          },
        ]
      : null;
    sc.edit((item) => {
      const next = withRoot(item, (root) => {
        addGrade(root, highest, s('vars.grade.interpretation'));
      });
      return rules ? withRules(next, rules) : next;
    }, 'scoring-var-grade');
    if (rules) {
      // As `commit` does: the view shows these rules (with their drafts) as long as the item has them.
      const rp = controller.page
        .currentItem(sc.doc.id)
        ?.root.children.find((c) => c.kind === 'element' && c.name === 'qti-response-processing');
      sc.patch({ rules, writtenSig: rpSignature(rp?.kind === 'element' ? rp : undefined) });
    }
    sc.patch({ variable: GRADE });
    sc.announce(s('vars.grade.added', { max: String(highest) }));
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
        <button
          type="button"
          className="qe-btn"
          data-control-id="scoringview.variable.grade"
          aria-disabled={refusal !== null}
          aria-describedby={refusal === null ? undefined : `${ids}-grade-why`}
          onClick={addTheGrade}
        >
          {s('vars.grade.add')}
        </button>
        {refusal === null ? null : (
          <span className="qe-sc-help" id={`${ids}-grade-why`}>
            {s(`vars.grade.why.${refusal}`)}
          </span>
        )}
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
          {selected.cardinality === 'record' ? (
            <RecordFields
              key={`r-${selected.id}`}
              name={selected.id}
              values={selected.defaultValues}
              disabled={!editableDecl}
              onChange={(next) => {
                change(
                  selected,
                  (x) => {
                    x.defaultValues = next;
                  },
                  `scoring-var-record-${selected.id}`,
                );
              }}
            />
          ) : (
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
          )}
          {/* ---- 4 scoring variables ---- meanings (scoring.md section 4; info§5.35.1, §5.41.1) */}
          {meanings(selected).map(({ what, holder, value }) => (
            <label className="qe-field" key={`${selected.id}-${what}`}>
              <span>{s(`vars.${what}`)}</span>
              <CommitInput
                className="qe-input"
                data-control-id={`scoringview.variable.${what}`}
                aria-describedby={`${ids}-meaning`}
                value={value}
                onCommit={(text) => {
                  sc.edit(
                    (item) =>
                      withRoot(item, (root) => {
                        if (holder) {
                          setInterpretation(root, selected.id, holder, text);
                          return;
                        }
                        const fresh = readDeclarations(root).find(
                          (x) => x.kind === selected.kind && x.id === selected.id,
                        );
                        if (!fresh) return;
                        if (text) fresh.defaultInterpretation = text;
                        else delete fresh.defaultInterpretation;
                        writeDeclaration(root, fresh);
                      }),
                    `scoring-var-${what}-${selected.id}`,
                  );
                  sc.announce(s('vars.meaningSet', { name: selected.id, what: s(`vars.${what}`) }));
                }}
              />
            </label>
          ))}
          {meanings(selected).length > 0 ? (
            <p className="qe-prop-hint" id={`${ids}-meaning`}>
              {s('vars.meaningHint')}
            </p>
          ) : null}
          {/* ---- 4 scoring variables ---- Fill in the value (ADR 0054 section 1) */}
          {selected.kind === 'template' ? (
            <details className="qe-sc-fill" data-scoring-fill open={fillOpen(selected)}>
              <summary>{s('vars.fill.title')}</summary>
              {(['mathVariable', 'paramVariable'] as const).map((flag) => {
                const uses = templateUses(model.root, selected.id);
                const n = flag === 'mathVariable' ? uses.formulas : uses.params;
                const where = flag === 'mathVariable' ? 'formulas' : 'params';
                return (
                  <div className="qe-field" key={flag}>
                    <label className="qe-check">
                      <input
                        type="checkbox"
                        data-control-id={`scoringview.variable.${flag}`}
                        aria-describedby={`${ids}-${flag}-hint ${ids}-${flag}-uses`}
                        checked={selected[flag] === true}
                        onChange={(e) => {
                          const on = e.target.checked;
                          change(
                            selected,
                            (x) => {
                              // false is the default: the attribute goes (info§5.151.4-5).
                              if (on) x[flag] = true;
                              else if (flag === 'mathVariable') delete x.mathVariable;
                              else delete x.paramVariable;
                            },
                            `scoring-var-${flag}-${selected.id}`,
                          );
                          sc.announce(
                            s(on ? 'vars.fill.on' : 'vars.fill.off', {
                              name: selected.id,
                              what: s(`vars.fill.${flag}`),
                            }),
                          );
                        }}
                      />{' '}
                      {s(`vars.fill.${flag}`)}
                    </label>
                    <span className="qe-prop-hint" id={`${ids}-${flag}-hint`}>
                      {s(`vars.fill.${flag}.hint`, { name: selected.id })}
                    </span>
                    <span
                      className="qe-prop-hint"
                      id={`${ids}-${flag}-uses`}
                      data-scoring-uses={flag}
                    >
                      {n === 0
                        ? s(`vars.fill.${where}.none`, { name: selected.id })
                        : s(`vars.fill.${where}.${n === 1 ? 'some_one' : 'some_other'}`, {
                            name: selected.id,
                            count: n,
                          })}
                    </span>
                    {n > 0 ? (
                      <button
                        type="button"
                        className="qe-linkbtn"
                        data-scoring-jump={flag}
                        aria-describedby={`${ids}-${flag}-uses`}
                        onClick={() => {
                          controller.goToTemplateUse(selected.id, flag);
                        }}
                      >
                        {s('vars.fill.jump')}
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </details>
          ) : null}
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
              <ConversionTable
                key={`t-${selected.id}`}
                name={selected.id}
                table={selected.table}
                onChange={(next) => {
                  change(
                    selected,
                    (x) => {
                      if (next) x.table = next;
                      else delete x.table;
                    },
                    `scoring-var-table-${selected.id}`,
                  );
                }}
              />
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
