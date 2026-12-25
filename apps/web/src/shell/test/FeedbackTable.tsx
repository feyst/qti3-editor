import { testOutline } from '@qti3-editor/editor';
import { getAttribute, rp, type XmlElement } from '@qti3-editor/qti-model';
import { useId, useState, type ReactNode } from 'react';
import { XmlAttributes } from '../attributes/SharedAttributes';
import type { Doc } from '../store';
import type { ControlId } from '../controls';
import { editorT } from '../editorTexts';
import { Row } from '../propsParts';
import { plainTitle } from './format';
import { tt } from './texts';
import { useTest } from './useTest';
import { openTextPlane } from './state';
import { TestFeedbackDialog } from './TestFeedbackDialog';

type Score = testOutline.TestScore;
type Access = 'atEnd' | 'during';

/** A number field that writes every valid value and says why when it is not (one undo step). */
export function NumberField({
  label,
  value,
  allowEmpty,
  onCommit,
  id,
  controlId,
  placeholder,
}: {
  label: string;
  value: number | null;
  allowEmpty: boolean;
  onCommit: (v: number | null) => void;
  id: string;
  /** The id in the controls registry (`test/controls.ts`). */
  controlId: string;
  /** What an empty field counts as, shown in it ("1" for a weight). */
  placeholder?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (value === null ? '' : String(value));
  const parse = (v: string): number | null | undefined => {
    const t = v.trim().replace(',', '.');
    if (t === '') return allowEmpty ? null : undefined;
    const n = Number(t);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  };
  const bad = draft !== null && parse(draft) === undefined;
  return (
    <>
      <input
        type="text"
        inputMode="decimal"
        className="qe-input qe-to-value"
        aria-label={label}
        aria-invalid={bad}
        aria-describedby={bad ? `${id}-bad` : undefined}
        value={shown}
        placeholder={placeholder}
        data-score-field={id}
        data-control-id={controlId}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = parse(e.target.value);
          if (n !== undefined) onCommit(n);
        }}
        onBlur={() => {
          setDraft(null);
        }}
      />
      {bad ? (
        <span className="qe-to-error" id={`${id}-bad`}>
          {tt('score.numberBad')}
        </span>
      ) : null}
    </>
  );
}

/**
 * The value that shows an own feedback (its identifier): written on Enter or when the field is
 * left, so a half-typed name never renames it.
 */
function ValueField({
  label,
  value,
  onCommit,
}: {
  label: string;
  value: string;
  onCommit: (v: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft !== null && draft.trim() !== value) onCommit(draft);
    setDraft(null);
  };
  return (
    <input
      type="text"
      className="qe-input qe-to-value"
      aria-label={label}
      value={draft ?? value}
      data-feedback-field="value"
      data-control-id="test.feedback.value"
      onChange={(e) => {
        setDraft(e.target.value);
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commit();
        }
      }}
    />
  );
}

/** What every feedback row has, standard or own: when, where, show or hide, title. */
interface Common {
  readonly identifier: string;
  readonly title: string;
  readonly access: Access;
  readonly partId: string | null;
  readonly showHide: 'show' | 'hide';
}

/** The parts of the test, for the *For* column. */
function partsOf(
  doc: testOutline.TestDocument,
): { id: string; title: string; simultaneous: boolean }[] {
  return testOutline
    .outlineChildren(doc.root)
    .filter((c) => testOutline.kindOf(c.el) === 'part')
    .map((c) => ({
      id: getAttribute(c.el, 'identifier') ?? '',
      title: plainTitle(doc, c.el),
      simultaneous: getAttribute(c.el, 'submission-mode') === 'simultaneous',
    }));
}

/**
 * The *Feedback* table of the Test score sheet (ADR 0046 aanvulling 2026-12-05 §4): per
 * `qti-test-feedback` (info§5.157) *When* (`access`), *For* (the test or a part), *Show or hide*,
 * *Title*, and the threshold (standard score) or the variable and value (own rules).
 *
 * In a simultaneous part "feedback cannot be seen during the test" (info§5.159.5): *After each
 * answer* is not offered there; one that is read stays, with the TEST-09 `during-feedback` warning.
 */
export function FeedbackTable({
  doc,
  score,
  max,
  at,
}: {
  doc: Doc;
  /** The standard score, or null with own rules. */
  score: Score | null;
  /** The maximum in points, or null when the points of an item are not known. */
  max: number | null;
  at: testOutline.NodePath;
}) {
  const test = useTest(doc);
  const ids = useId();
  const [adding, setAdding] = useState(false);
  const state = test.state;
  if (!state) return null;
  const parts = partsOf(state.doc);
  const partOf = (id: string | null) => parts.find((p) => p.id === id);
  const unit = score?.kind === 'percent' ? tt('score.unit.percent') : tt('score.unit.points');
  const own = score === null;
  const outcomes = rp
    .readTestOutcomes(state.doc.root)
    .filter((o) => o.baseType === 'identifier' && o.cardinality !== 'record');

  const writeScore = (next: Score, key: string) => {
    test.apply({ ...testOutline.setScore(state.doc, next), selected: at }, `score-${key}`);
  };
  const base: Score | null = score
    ? {
        kind: score.kind,
        weighted: score.weighted,
        categories: score.categories,
        feedback: score.feedback,
      }
    : null;

  type Row = Common & { threshold?: number; outcome?: string };
  // By threshold, the highest first: the highest one the student reaches wins (walkthrough 23 Dec, K7).
  const rows: Row[] = base
    ? [...base.feedback]
        .sort((x, y) => y.threshold - x.threshold)
        .map((f) => ({
          identifier: f.identifier,
          title: f.title,
          access: f.access ?? 'atEnd',
          partId: f.partId ?? null,
          showHide: f.showHide ?? 'show',
          threshold: f.threshold,
        }))
    : testOutline.allFeedback(state.doc).map((f) => ({
        identifier: f.identifier,
        title: f.title ?? '',
        access: f.access,
        partId: f.partId,
        showHide: f.showHide,
        outcome: f.outcomeIdentifier,
      }));

  const change = (row: Row, patch: Partial<Row>) => {
    const key = `fb-${row.identifier}-${Object.keys(patch).join()}`;
    // A part that is submitted all at once has no feedback during the test.
    const next = { ...row, ...patch };
    if (patch.partId !== undefined && !testOutline.duringAllowed(state.doc, next.partId))
      next.access = 'atEnd';
    if (base) {
      writeScore(
        {
          ...base,
          feedback: base.feedback.map((f) =>
            f.identifier === row.identifier
              ? {
                  threshold: next.threshold ?? f.threshold,
                  identifier: f.identifier,
                  title: next.title,
                  access: next.access,
                  partId: next.partId,
                  showHide: next.showHide,
                }
              : f,
          ),
        },
        key,
      );
      return;
    }
    test.apply(
      {
        ...testOutline.setFeedback(state.doc, {
          identifier: row.identifier,
          outcomeIdentifier: next.outcome ?? '',
          access: next.access,
          showHide: next.showHide,
          partId: next.partId,
          ...(next.title ? { title: next.title } : {}),
        }),
        selected: at,
      },
      key,
    );
  };
  const remove = (row: Row) => {
    if (base) {
      writeScore(
        { ...base, feedback: base.feedback.filter((f) => f.identifier !== row.identifier) },
        `fb-remove-${row.identifier}`,
      );
      test.controller.announce(tt('score.feedbackRemoved'));
    } else {
      test.apply({ ...testOutline.removeFeedback(state.doc, row.identifier), selected: at });
    }
  };
  const select = (
    label: string,
    value: string,
    options: readonly { value: string; label: string }[],
    onChange: (v: string) => void,
    extra: { describedBy?: string | undefined; data: string },
  ): ReactNode => (
    <select
      className="qe-input"
      aria-label={label}
      value={value}
      aria-describedby={extra.describedBy}
      data-feedback-field={extra.data}
      data-control-id={`test.feedback.${extra.data}`}
      onChange={(e) => {
        onChange(e.target.value);
      }}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
  const simultaneous = parts.filter((p) => p.simultaneous);

  return (
    <>
      <h3 className="qe-to-h">{tt(own ? 'score.ownFeedback' : 'score.feedback')}</h3>
      <p className="qe-prop-hint">
        {own ? tt('score.ownFeedbackHint') : tt('score.feedbackHint', { unit })}
      </p>
      <div className="qe-to-btnrow">
        <button
          type="button"
          className="qe-btn"
          data-score-add-feedback
          disabled={own && outcomes.length === 0}
          onClick={() => {
            setAdding(true);
          }}
        >
          {tt('score.addFeedback')}
        </button>
      </div>
      {rows.length ? (
        <div className="qe-to-tablescroll">
          <table
            className="qe-to-table qe-to-feedback"
            aria-label={tt('score.feedback')}
            data-score-feedback
          >
            <thead>
              <tr>
                <th scope="col">{tt('score.col.title')}</th>
                {own ? (
                  <>
                    <th scope="col">{tt('score.col.outcome')}</th>
                    <th scope="col">{tt('score.col.value')}</th>
                  </>
                ) : (
                  <th scope="col">{tt('score.col.from', { unit })}</th>
                )}
                <th scope="col">{tt('score.col.when')}</th>
                <th scope="col">{tt('score.col.for')}</th>
                <th scope="col">{tt('score.col.showHide')}</th>
                <th scope="col">
                  <span className="qe-sr">{tt('score.col.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const name = row.title || row.identifier;
                const part = partOf(row.partId);
                const duringOk = testOutline.duringAllowed(state.doc, row.partId);
                const warn = !duringOk && row.access === 'during';
                const noteId = `${ids}-${row.identifier}-when`;
                const whenOptions = (['atEnd', 'during'] as const)
                  .filter((a) => a === 'atEnd' || duringOk || row.access === 'during')
                  .map((a) => ({ value: a, label: tt(`score.when.${a}`) }));
                return (
                  <tr key={row.identifier} data-feedback={row.identifier}>
                    <td>
                      <input
                        type="text"
                        className="qe-input"
                        aria-label={tt('score.titleOf', { identifier: row.identifier })}
                        data-control-id="test.feedback.title"
                        value={row.title}
                        onChange={(e) => {
                          change(row, { title: e.target.value });
                        }}
                      />
                    </td>
                    {own ? (
                      <>
                        <td>
                          {select(
                            tt('score.outcomeOf', { title: name }),
                            row.outcome ?? '',
                            [
                              ...(outcomes.some((o) => o.identifier === row.outcome)
                                ? []
                                : [{ value: row.outcome ?? '', label: row.outcome ?? '' }]),
                              ...outcomes.map((o) => ({
                                value: o.identifier,
                                label: o.identifier,
                              })),
                            ],
                            (v) => {
                              change(row, { outcome: v });
                            },
                            { data: 'outcome' },
                          )}
                        </td>
                        <td>
                          <ValueField
                            label={tt('score.valueOf', { title: name })}
                            value={row.identifier}
                            onCommit={(to) => {
                              test.apply(
                                {
                                  ...testOutline.renameFeedback(state.doc, row.identifier, to),
                                  selected: at,
                                },
                                `fb-rename-${row.identifier}`,
                              );
                            }}
                          />
                        </td>
                      </>
                    ) : (
                      <td>
                        <NumberField
                          id={`${ids}-fb-${row.identifier}`}
                          controlId="test.feedback.from"
                          label={tt('score.fromOf', { unit, title: name })}
                          value={row.threshold ?? 0}
                          allowEmpty={false}
                          onCommit={(v) => {
                            if (v !== null) change(row, { threshold: v });
                          }}
                        />
                      </td>
                    )}
                    <td>
                      {select(
                        tt('score.whenOf', { title: name }),
                        row.access,
                        whenOptions,
                        (v) => {
                          change(row, { access: v === 'during' ? 'during' : 'atEnd' });
                        },
                        { describedBy: !duringOk ? noteId : undefined, data: 'when' },
                      )}
                      {!duringOk ? (
                        <span id={noteId} className={warn ? 'qe-to-warn' : 'qe-sr'}>
                          {tt(warn ? 'score.duringWarn' : 'score.duringNot', {
                            part: part?.title ?? '',
                          })}
                        </span>
                      ) : null}
                    </td>
                    <td>
                      {select(
                        tt('score.forOf', { title: name }),
                        row.partId ?? '',
                        [
                          { value: '', label: tt('score.for.test') },
                          ...parts.map((p) => ({ value: p.id, label: p.title })),
                        ],
                        (v) => {
                          change(row, { partId: v === '' ? null : v });
                        },
                        { data: 'for' },
                      )}
                    </td>
                    <td>
                      {select(
                        tt('score.showHideOf', { title: name }),
                        row.showHide,
                        [
                          { value: 'show', label: tt('score.show') },
                          { value: 'hide', label: tt('score.hide') },
                        ],
                        (v) => {
                          change(row, { showHide: v === 'hide' ? 'hide' : 'show' });
                        },
                        { data: 'showHide' },
                      )}
                    </td>
                    <td className="qe-to-actions">
                      <button
                        type="button"
                        className="qe-btn"
                        data-feedback-text={row.identifier}
                        aria-label={tt('score.textOf', { title: name })}
                        onClick={() => {
                          openTextPlane(doc.id, { kind: 'feedback', identifier: row.identifier });
                        }}
                      >
                        {tt('score.text')}
                      </button>{' '}
                      <button
                        type="button"
                        className="qe-btn"
                        aria-label={tt('score.remove', { title: name })}
                        onClick={() => {
                          remove(row);
                        }}
                      >
                        {tt('score.delete')}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="qe-to-note">{tt('score.noFeedback')}</p>
      )}
      {rows.length ? (
        <FeedbackAttributes
          identifiers={rows.map((r) => r.identifier)}
          nameOf={(id) => rows.find((r) => r.identifier === id)?.title || id}
          element={(id) => testOutline.feedbackElement(state.doc, id)}
          apply={(id, next) => {
            test.apply(
              { ...testOutline.replaceFeedbackElement(state.doc, id, next), selected: at },
              `fb-attrs-${id}`,
            );
          }}
        />
      ) : null}
      {own && outcomes.length === 0 ? <p className="qe-to-note">{tt('score.noOutcome')}</p> : null}
      {adding ? (
        <TestFeedbackDialog
          doc={doc}
          score={score}
          max={max}
          at={at}
          onClose={() => {
            setAdding(false);
          }}
        />
      ) : null}
      {simultaneous.length ? (
        <p className="qe-prop-hint" data-feedback-simultaneous>
          {tt('score.duringNot', { part: simultaneous.map((p) => p.title).join(', ') })}
        </p>
      ) : null}
      <p className="qe-prop-hint">{tt('score.feedbackText')}</p>
    </>
  );
}

/**
 * The free `data-*` attributes of one test feedback (info§5.157); the feedback is chosen in the
 * list, as for the lists of Match. A feedback that is not an element of the file yet has none.
 */
function FeedbackAttributes({
  identifiers,
  nameOf,
  element,
  apply,
}: {
  identifiers: readonly string[];
  nameOf: (identifier: string) => string;
  element: (identifier: string) => XmlElement | undefined;
  apply: (identifier: string, next: XmlElement) => void;
}) {
  const [chosen, setChosen] = useState(0);
  const identifier = identifiers[chosen] ?? identifiers[0] ?? '';
  const el = element(identifier);
  if (!el) return null;
  return (
    <XmlAttributes
      key={identifier}
      element={el}
      only="data-*"
      apply={(next) => {
        apply(identifier, next);
      }}
    >
      {identifiers.length > 1 ? (
        <Row id={'page.attr.scope' as ControlId} label={editorT('page.attr.scope')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={chosen}
              onChange={(e) => {
                setChosen(Number(e.target.value));
              }}
            >
              {identifiers.map((id, i) => (
                <option key={id} value={i}>
                  {nameOf(id)}
                </option>
              ))}
            </select>
          )}
        </Row>
      ) : null}
    </XmlAttributes>
  );
}
