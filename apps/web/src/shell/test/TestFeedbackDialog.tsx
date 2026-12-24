import { testOutline } from '@qti3-editor/editor';
import { getAttribute, rp } from '@qti3-editor/qti-model';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useId, useState } from 'react';
import { useShell } from '../context';
import type { Doc } from '../store';
import { NumberField } from './FeedbackTable';
import { openTextPlane } from './state';
import { plainTitle } from './format';
import { tt } from './texts';
import { useTest } from './useTest';

type Score = testOutline.TestScore;
type Access = 'atEnd' | 'during';

/**
 * *Add feedback…* of the Test score sheet (ux-jury P1-4): the same steps as Add feedback of an
 * item (ADR 0042) — *Where* and *When* in plain words, then the text on its own page (the text
 * plane, ADR 0046 aanvulling 2026-12-05). Writes one `qti-test-feedback` (info§5.157): with the
 * standard score a threshold in points or percent (`rp.writeTestScore`), with own rules the
 * variable that shows it (its value is the new feedback's name, renamed in the table). A part submitted all at once has no feedback during the
 * test (info§5.159.5).
 */
export function TestFeedbackDialog({
  doc,
  score,
  max,
  at,
  onClose,
}: {
  doc: Doc;
  /** The standard score, or null with own rules. */
  score: Score | null;
  /** The maximum in points, or null when an item's points are not known. */
  max: number | null;
  at: testOutline.NodePath;
  onClose: () => void;
}) {
  const { env, controller } = useShell();
  const test = useTest(doc);
  const ids = useId();
  const state = test.state;
  const percent = score?.kind === 'percent';
  const unit = percent ? tt('score.unit.percent') : tt('score.unit.points');
  const top = percent ? 100 : max;

  const parts = state
    ? testOutline
        .outlineChildren(state.doc.root)
        .filter((c) => testOutline.kindOf(c.el) === 'part')
        .map((c) => ({
          id: getAttribute(c.el, 'identifier') ?? '',
          title: plainTitle(state.doc, c.el),
        }))
    : [];
  const outcomes = state
    ? rp
        .readTestOutcomes(state.doc.root)
        .filter((o) => o.baseType === 'identifier' && o.cardinality !== 'record')
    : [];

  const highest = score?.feedback[0]?.threshold;
  const start =
    highest === undefined
      ? percent
        ? 50
        : Math.ceil((max ?? 0) / 2)
      : Math.min(top ?? highest + 10, highest + 10);
  const [partId, setPartId] = useState<string | null>(null);
  const [access, setAccess] = useState<Access>('atEnd');
  const [threshold, setThreshold] = useState(start);
  const [title, setTitle] = useState('');
  const [outcome, setOutcome] = useState(outcomes[0]?.identifier ?? '');
  if (!state) return null;

  const duringOk = testOutline.duringAllowed(state.doc, partId);
  const owner = parts.find((p) => p.id === partId)?.title ?? tt('feedbackDlg.theTest');
  const own = score === null;
  const tooHigh = !own && top !== null && threshold > top;
  const value = testOutline.newTestFeedbackIdentifier(state.doc);
  const ready = !own || outcome !== '';

  const add = () => {
    if (!ready) return;
    const when: Access = duringOk ? access : 'atEnd';
    let identifier: string;
    if (score) {
      identifier = testOutline.newFeedbackIdentifier(score);
      test.apply(
        {
          ...testOutline.setScore(state.doc, {
            kind: score.kind,
            weighted: score.weighted,
            categories: score.categories,
            feedback: [
              ...score.feedback,
              { threshold, identifier, title: title.trim(), access: when, partId },
            ],
          }),
          selected: at,
        },
        'fb-add',
      );
      controller.announce(tt('score.feedbackAdded', { threshold, unit }));
    } else {
      identifier = value;
      test.apply(
        {
          ...testOutline.setFeedback(state.doc, {
            identifier,
            outcomeIdentifier: outcome,
            access: when,
            showHide: 'show',
            partId,
            ...(title.trim() ? { title: title.trim() } : {}),
          }),
          selected: at,
        },
        'fb-add',
      );
      controller.announce(tt('score.feedbackAddedOwn', { name: outcome }));
    }
    onClose();
    // As with an item: after the dialog the teacher writes the text the student sees.
    openTextPlane(doc.id, { kind: 'feedback', identifier });
  };

  /** "Use percentage": the score of the test becomes percent; the bands already there keep their share. */
  const usePercent = () => {
    if (!score) return;
    const convert = (t: number) => (max ? Math.round((t / max) * 100) : t);
    test.apply(
      {
        ...testOutline.setScore(state.doc, {
          kind: 'percent',
          weighted: score.weighted,
          categories: score.categories,
          feedback: score.feedback.map((f) => ({ ...f, threshold: convert(f.threshold) })),
        }),
        selected: at,
      },
      'score-kind',
    );
    setThreshold(50);
  };

  const buttons: DialogButton[] = [
    { id: 'add', label: tt('feedbackDlg.add'), role: 'default', disabled: !ready, onPress: add },
    { id: 'cancel', label: tt('feedbackDlg.cancel'), role: 'cancel' },
  ];

  return (
    <ShellDialog
      isOpen
      title={tt('feedbackDlg.title')}
      os={env.os}
      buttons={buttons}
      onClose={onClose}
      dialogId="test-feedback-add"
    >
      <p id={`${ids}-intro`} className="qe-hint">
        {tt('feedbackDlg.intro')}
      </p>
      {parts.length > 1 ? (
        <label className="qe-field">
          <span className="qe-field-label">{tt('feedbackDlg.for')}</span>
          <select
            className="qe-input"
            data-control-id="test.feedback.for"
            value={partId ?? ''}
            onChange={(e) => {
              setPartId(e.target.value === '' ? null : e.target.value);
            }}
          >
            <option value="">{tt('feedbackDlg.theTest')}</option>
            {parts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <fieldset className="qe-field">
        <legend className="qe-field-label">{tt('feedbackDlg.where')}</legend>
        {(['atEnd', 'during'] as const).map((a) => {
          const off = a === 'during' && !duringOk;
          return (
            <label key={a} className="qe-radio">
              <input
                type="radio"
                name={`${ids}-where`}
                data-control-id="test.feedback.when"
                checked={(off ? 'atEnd' : access) === a}
                disabled={off}
                aria-describedby={off ? `${ids}-during` : undefined}
                onChange={() => {
                  setAccess(a);
                }}
              />{' '}
              {tt(`feedbackDlg.where.${a}`, { owner })}
            </label>
          );
        })}
        {!duringOk ? (
          <p id={`${ids}-during`} className="qe-hint">
            {tt('score.duringNot', { part: owner })}
          </p>
        ) : null}
      </fieldset>
      {own ? (
        <fieldset className="qe-field">
          <legend className="qe-field-label">{tt('feedbackDlg.when')}</legend>
          {outcomes.length === 0 ? (
            <p className="qe-hint">{tt('score.noOutcome')}</p>
          ) : (
            <>
              <label className="qe-field">
                <span className="qe-field-label">{tt('feedbackDlg.ownVariable')}</span>
                <select
                  className="qe-input"
                  data-control-id="test.feedback.outcome"
                  value={outcome}
                  onChange={(e) => {
                    setOutcome(e.target.value);
                  }}
                >
                  {outcomes.map((o) => (
                    <option key={o.identifier} value={o.identifier}>
                      {o.identifier}
                    </option>
                  ))}
                </select>
              </label>
              <p className="qe-hint">{tt('feedbackDlg.ownHint', { name: outcome })}</p>
            </>
          )}
        </fieldset>
      ) : (
        <div className="qe-field">
          <span className="qe-field-label">{tt('feedbackDlg.when')}</span>
          <span>
            {tt('feedbackDlg.from')}{' '}
            <NumberField
              id={`${ids}-from`}
              controlId="test.feedback.from"
              label={tt('feedbackDlg.fromLabel', { unit })}
              value={threshold}
              allowEmpty={false}
              onCommit={(v) => {
                if (v !== null) setThreshold(v);
              }}
            />{' '}
            {unit}
          </span>
          {score.kind === 'sum' ? (
            <p className="qe-hint" data-feedback-percent>
              {tt('feedbackDlg.inPoints')}{' '}
              <button
                type="button"
                className="qe-btn"
                data-control-id="test.score.percent"
                onClick={usePercent}
              >
                {tt('feedbackDlg.usePercent')}
              </button>
            </p>
          ) : null}
          <p className="qe-hint" data-feedback-max>
            {top === null
              ? tt('feedbackDlg.maxUnknown')
              : tooHigh
                ? tt('feedbackDlg.tooHigh', { max: top, unit })
                : tt('feedbackDlg.max', { max: top, unit })}
          </p>
        </div>
      )}
      <label className="qe-field">
        <span className="qe-field-label">{tt('feedbackDlg.titleLabel')}</span>
        <input
          type="text"
          className="qe-input"
          data-control-id="test.feedback.title"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
          }}
        />
      </label>
      <p className="qe-hint">{tt('feedbackDlg.hint')}</p>
    </ShellDialog>
  );
}
