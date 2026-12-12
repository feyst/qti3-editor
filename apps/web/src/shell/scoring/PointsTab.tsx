import {
  computedMaxScore,
  isFloat,
  mappingTotals,
  maxOf,
  maxScoreOf,
  pointsOf,
  ruleKindOf,
  scoringOf,
  scoringOptions,
  setMappingTotal,
  validTolerance,
  type MappingAttr,
  type MappingTotals,
  type MarginChoice,
  type ScoringMode,
} from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import { useId, useState } from 'react';
import { useShell, useShellState } from '../context';
import { editorT } from '../editorTexts';
import { kindName } from '../plainNames';
import { withRoot, type Question } from './model';
import { CommitInput } from './CommitInput';
import { TemplateLocation } from './TemplateLocation';
import { s, useRevision, type Scoring } from './useScoring';

/** The interaction element of a question in the item body. */
function interactionOf(root: XmlElement, rid: string): XmlElement | undefined {
  const walk = (el: XmlElement): XmlElement | undefined => {
    if (el.name.endsWith('-interaction') && el.attributes['response-identifier'] === rid) return el;
    for (const c of el.children)
      if (c.kind === 'element') {
        const found = walk(c);
        if (found) return found;
      }
    return undefined;
  };
  return walk(root);
}

const asMargin = (v: unknown): MarginChoice | null => {
  if (typeof v !== 'object' || v === null) return null;
  const m = v as Partial<MarginChoice>;
  return (m.mode === 'absolute' || m.mode === 'relative') && typeof m.tolerance === 'string'
    ? (m as MarginChoice)
    : null;
};

/** Points of a right answer, as Properties keep them (`state.points`, 1 when not chosen). */
const autoPoints = (state: Readonly<Record<string, unknown>>): number =>
  typeof state['points'] === 'number' ? state['points'] : 1;

/** A number typed in a points cell, or null when it is not one (empty, letters, too small). */
function typedPoints(text: string, external: boolean): number | null {
  const n = Number(text.trim().replace(',', '.'));
  if (text.trim() === '' || !Number.isFinite(n)) return null;
  return external ? (n >= 0 ? n : null) : n > 0 ? n : null;
}

const fmt = (n: number): string => String(Number(n.toFixed(6)));

interface Row {
  q: Question;
  xml: XmlElement;
  state: Readonly<Record<string, unknown>>;
  mode: ScoringMode;
  /** The answer is a number (integer or float text entry): it can have a margin. */
  numeric: boolean;
}

/** How a question is scored now, in the words of scoring.md section 3. */
function howWords(row: Row): string {
  const { q, mode } = row;
  if (mode === 'human') return s('points.byPerson');
  if (mode === 'externalMachine') return s('points.byMachine');
  if (mode === 'none') return s('points.notScored');
  if (q.decl.hasAreaMapping) return s('points.perArea');
  if (q.decl.hasMapping)
    return q.kind === 'text-entry' ? s('points.perAccepted') : s('points.perAnswer');
  if (asMargin(row.state['margin'])) return s('points.withMargin');
  return s('points.rightOrWrong');
}

/** The highest score of one question (ADR 0029 section 3); null when it has no upper limit. */
function highestOf(row: Row): number | null {
  const { mode, q, xml, state } = row;
  if (mode === 'none') return 0;
  if (mode === 'human' || mode === 'externalMachine') return pointsOf(state);
  const kind = ruleKindOf(q.decl.element);
  if (kind === null) return 0;
  return maxOf(asMargin(state['margin']) ? 'margin' : kind, q.decl.element, xml, autoPoints(state));
}

/**
 * Layer 1 (scoring.md section 3): one row per question, with how its points are given, its points
 * and its highest score. Every change goes through the editor state of the question on the page
 * (`controller.page.editQuestion`), the same state its Properties set, so the item is written the
 * same way from both places; each change is one step of Ctrl+Z in this view.
 */
export function PointsTab({ sc }: { sc: Scoring }) {
  const { controller } = useShell();
  const showQtiNames = useShellState((st) => st.showQtiNames);
  const ids = useId();
  const [open, setOpen] = useState<string | null>(null);
  const { model } = sc;
  const custom = model.form === 'custom' || sc.ui.editing;
  // A response processing template declares no MAXSCORE: the editor computes it (ADR 0029 section 3).
  const computed = computedMaxScore(model.root);
  const max = maxScoreOf(model.root) ?? (computed === null ? undefined : String(computed));

  const rows: Row[] = model.questions.flatMap((q) => {
    const xml = interactionOf(model.root, q.id);
    const state = controller.page.questionState(sc.doc.id, q.id);
    if (!xml || state === null) return [];
    const baseType = state['baseType'] ?? q.decl.baseType;
    return [
      {
        q,
        xml,
        state,
        mode: scoringOf(xml, state),
        numeric:
          xml.name === 'qti-text-entry-interaction' &&
          (baseType === 'integer' || baseType === 'float'),
      },
    ];
  });

  const change = (row: Row, next: Record<string, unknown>, key: string, said?: string) => {
    const done = controller.page.editQuestion(sc.doc.id, row.q.id, next, key);
    useRevision.getState().bump();
    if (done && said) sc.announce(said);
  };
  const question = (row: Row) => s('try.question', { n: row.q.n });

  return (
    <div className="qe-sc-points">
      {rows.length === 0 ? (
        <p>{s('points.noQuestions')}</p>
      ) : (
        <table className="qe-sc-table" data-scoring-points>
          <thead>
            <tr>
              <th scope="col">{s('points.colQuestion')}</th>
              <th scope="col">{s('points.colAnswer')}</th>
              <th scope="col">{s('points.colHow')}</th>
              <th scope="col">{s('points.colPoints')}</th>
              <th scope="col">{s('points.colHighest')}</th>
            </tr>
          </thead>
          {rows.map((row) => {
            const { q, mode, state } = row;
            const external = mode === 'human' || mode === 'externalMachine';
            const margin = asMargin(state['margin']);
            const totals = mode === 'auto' ? mappingTotals(sc.model.root, q.id) : null;
            const hasMargin = mode === 'auto' && row.numeric && !custom && totals === null;
            const hasDetails = hasMargin || totals !== null;
            const expanded = hasDetails && open === q.id;
            const detailsId = `${ids}-${q.id}-details`;
            const highest = highestOf(row);
            const options = scoringOptions(row.xml.name);
            const byKey = mode === 'auto' && !q.decl.hasMapping && !q.decl.hasAreaMapping;
            return (
              <tbody key={q.id} data-scoring-question={q.id}>
                <tr>
                  <th scope="row" id={`${ids}-${q.id}`}>
                    {question(row)}
                    {q.prompt ? <span className="qe-sc-prompt"> {q.prompt}</span> : null}
                    {hasDetails ? (
                      <>
                        {' '}
                        <button
                          type="button"
                          className="qe-btn qe-sc-more"
                          aria-expanded={expanded}
                          aria-controls={detailsId}
                          data-scoring-details={q.id}
                          onClick={() => {
                            setOpen(expanded ? null : q.id);
                          }}
                        >
                          {s('points.details', { q: question(row) })}
                        </button>
                      </>
                    ) : null}
                  </th>
                  <td data-scoring-kind={q.kind}>{kindName(q.kind, showQtiNames)}</td>
                  <td data-scoring-how={q.id}>
                    <select
                      className="qe-input"
                      data-control-id="scoringview.points.how"
                      aria-label={s('points.howOf', { q: question(row) })}
                      aria-describedby={`${ids}-${q.id}-words`}
                      value={mode}
                      onChange={(e) => {
                        const next = e.target.value as ScoringMode;
                        change(
                          row,
                          {
                            scoring: next,
                            ...(next === 'human' || next === 'externalMachine'
                              ? { points: pointsOf(state) }
                              : {}),
                          },
                          `scoring-points-how-${q.id}`,
                          editorT('editor.ix.scoring.chosen', {
                            how: editorT(`editor.ix.scoring.${next}`),
                          }),
                        );
                      }}
                    >
                      {options.map((o) => (
                        <option key={o.mode} value={o.mode} disabled={o.disabled}>
                          {editorT(`editor.ix.scoring.p.${o.mode}`)}
                        </option>
                      ))}
                    </select>{' '}
                    <span className="qe-sc-how-words" id={`${ids}-${q.id}-words`}>
                      {howWords(row)}
                    </span>
                  </td>
                  <td data-scoring-points-of={q.id}>
                    {external || (byKey && !custom) ? (
                      <PointsInput
                        key={`${q.id}-${mode}-${String(external ? pointsOf(state) : autoPoints(state))}`}
                        label={s('points.pointsOf', { q: question(row) })}
                        value={external ? pointsOf(state) : autoPoints(state)}
                        external={external}
                        onCommit={(n) => {
                          change(
                            row,
                            { points: n },
                            `scoring-points-n-${q.id}`,
                            s('points.pointsSet', { q: question(row), n: fmt(n) }),
                          );
                        }}
                      />
                    ) : mode === 'auto' && custom ? (
                      s('points.byRules')
                    ) : mode === 'auto' && (q.decl.hasMapping || q.decl.hasAreaMapping) ? (
                      s('points.perEntry')
                    ) : (
                      '–'
                    )}
                  </td>
                  <td data-scoring-row-highest={q.id}>
                    {custom && mode === 'auto'
                      ? s('points.byRules')
                      : highest === null
                        ? s('points.unknown')
                        : fmt(highest)}
                  </td>
                </tr>
                {expanded ? (
                  <tr id={detailsId} className="qe-sc-details">
                    <td colSpan={5}>
                      {totals ? (
                        <MappingDetails
                          label={question(row)}
                          totals={totals}
                          onChange={(attr, value) => {
                            sc.edit(
                              (item) =>
                                withRoot(item, (root) => {
                                  setMappingTotal(root, q.id, attr, value);
                                }),
                              `scoring-points-${attr}-${q.id}`,
                            );
                            sc.announce(
                              value === ''
                                ? s('points.totalOff', {
                                    q: question(row),
                                    what: s(`points.total.${attr}`),
                                  })
                                : s('points.totalSet', {
                                    q: question(row),
                                    what: s(`points.total.${attr}`),
                                    n: value,
                                  }),
                            );
                          }}
                        />
                      ) : (
                        <MarginDetails
                          label={question(row)}
                          margin={margin}
                          onChange={(next) => {
                            change(
                              row,
                              { margin: next },
                              `scoring-points-margin-${q.id}`,
                              next
                                ? s('points.marginSet', { q: question(row), t: next.tolerance })
                                : s('points.marginOff', { q: question(row) }),
                            );
                          }}
                        />
                      )}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            );
          })}
          <tfoot>
            <tr>
              <th scope="row" colSpan={4}>
                {s('points.highest')}
              </th>
              <td data-scoring-highest>{max ?? s('points.unknown')}</td>
            </tr>
          </tfoot>
        </table>
      )}
      <p className="qe-sc-help">{custom ? s('points.helpCustom') : s('points.helpEdit')}</p>
      {model.template !== undefined ? <TemplateLocation sc={sc} template={model.template} /> : null}
      <button
        type="button"
        className="qe-btn"
        onClick={() => {
          controller.setView('page');
        }}
      >
        {s('points.toPage')}
      </button>
    </div>
  );
}

/** A points cell: the value is written when the author leaves the field or presses Enter. */
function PointsInput({
  label,
  value,
  external,
  onCommit,
}: {
  label: string;
  value: number;
  external: boolean;
  onCommit: (n: number) => void;
}) {
  const [text, setText] = useState(fmt(value));
  const n = typedPoints(text, external);
  const commit = () => {
    if (n === null) {
      setText(fmt(value));
      return;
    }
    if (n !== value) onCommit(n);
  };
  return (
    <input
      type="text"
      inputMode="decimal"
      className="qe-input qe-sc-points-input"
      data-control-id="scoringview.points.n"
      aria-label={label}
      aria-invalid={n === null}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit();
      }}
    />
  );
}

/** The margin of a number answer (ADR 0029 section 2, "marge"), as in Properties of the question. */
function MarginDetails({
  label,
  margin,
  onChange,
}: {
  label: string;
  margin: MarginChoice | null;
  onChange: (next: MarginChoice | null) => void;
}) {
  const ids = useId();
  return (
    <fieldset className="qe-sc-margin">
      <legend>{s('points.marginOf', { q: label })}</legend>
      <label className="qe-field">
        <span className="qe-field-label">{editorT('page.props.scoring.margin')}</span>
        <select
          className="qe-input"
          data-control-id="scoringview.points.margin"
          value={margin?.mode ?? 'none'}
          onChange={(e) => {
            const mode = e.target.value;
            if (mode === 'absolute' || mode === 'relative') {
              onChange({ ...margin, mode, tolerance: margin?.tolerance ?? '0.1' });
            } else onChange(null);
          }}
        >
          <option value="none">{editorT('page.props.scoring.margin.none')}</option>
          <option value="absolute">{editorT('page.props.scoring.margin.absolute')}</option>
          <option value="relative">{editorT('page.props.scoring.margin.relative')}</option>
        </select>
      </label>
      {margin ? (
        <>
          <label className="qe-field">
            <span className="qe-field-label">{editorT('page.props.scoring.margin.tolerance')}</span>
            <CommitInput
              inputMode="decimal"
              className="qe-input"
              data-control-id="scoringview.points.tolerance"
              aria-describedby={`${ids}-hint`}
              value={margin.tolerance}
              problem={(t) =>
                validTolerance(t) ? null : editorT('page.props.scoring.margin.invalid')
              }
              onCommit={(t) => {
                onChange({ ...margin, tolerance: t });
              }}
            />
            <span className="qe-prop-hint" id={`${ids}-hint`}>
              {editorT('page.props.scoring.margin.toleranceHint')}
            </span>
          </label>
          {(['lower', 'upper'] as const).map((side) => (
            <label className="qe-check" key={side}>
              <input
                type="checkbox"
                className="qe-checkbox"
                data-control-id={`scoringview.points.${side}`}
                checked={(side === 'lower' ? margin.includeLower : margin.includeUpper) !== false}
                onChange={(e) => {
                  const lower = side === 'lower' ? e.target.checked : margin.includeLower !== false;
                  const upper = side === 'upper' ? e.target.checked : margin.includeUpper !== false;
                  onChange({
                    mode: margin.mode,
                    tolerance: margin.tolerance,
                    ...(lower ? {} : { includeLower: false }),
                    ...(upper ? {} : { includeUpper: false }),
                  });
                }}
              />{' '}
              {editorT(`page.props.scoring.margin.${side}`)}
            </label>
          ))}
        </>
      ) : null}
    </fieldset>
  );
}

const TOTALS: readonly MappingAttr[] = ['default-value', 'lower-bound', 'upper-bound'];

/**
 * The totals of points per answer or per area (scoring.md section 3: Any other answer, Total at
 * least, Total at most; info§5.88.1–3, info§5.5.1–3). Empty removes the attribute; the bounds are
 * offered for lists and areas, and whenever the item already has one.
 */
function MappingDetails({
  label,
  totals,
  onChange,
}: {
  label: string;
  totals: MappingTotals;
  onChange: (attr: MappingAttr, value: string) => void;
}) {
  const ids = useId();
  const value = (attr: MappingAttr): string =>
    attr === 'default-value'
      ? totals.defaultValue
      : attr === 'lower-bound'
        ? totals.lowerBound
        : totals.upperBound;
  return (
    <fieldset className="qe-sc-margin" data-scoring-totals>
      <legend>{s('points.totalsOf', { q: label })}</legend>
      {TOTALS.filter((a) => a === 'default-value' || totals.boundsOffered).map((attr) => (
        <label className="qe-field" key={attr}>
          <span className="qe-field-label">{s(`points.total.${attr}`)}</span>
          <CommitInput
            inputMode="decimal"
            className="qe-input"
            data-control-id={`scoringview.points.${attr}`}
            aria-describedby={`${ids}-${attr}`}
            placeholder={attr === 'default-value' ? '0' : ''}
            value={value(attr)}
            problem={(t) => (t.trim() === '' || isFloat(t) ? null : s('vars.table.notNumber'))}
            onCommit={(t) => {
              onChange(attr, t);
            }}
          />
          <span className="qe-prop-hint" id={`${ids}-${attr}`}>
            {s(`points.total.${attr}.hint`)}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
