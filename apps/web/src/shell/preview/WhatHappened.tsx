import type { NotShownForView, PlayerResult } from '@qti3-editor/preview-citolab';
import type { ItemDocument } from '@qti3-editor/qti-model';
import { notShownLine } from './notShown';
import { useShellState } from '../context';
import { fixText } from '../margin/texts';
import { plainParams } from '../plainParams';
import { answerWords, feedbackWords } from './answerWords';
import { responseName } from '../plainNames';
import type { AttemptEntry, EmptyScoreFix, FeedbackLine, TraceLine, TypedNote } from './sitting';
import { pt, type TryTextKey } from './texts';

/** One attempt in the margin: what the engine has, and what the player reported beside it. */
export interface HappenedEntry {
  entry: AttemptEntry;
  player: PlayerResult;
  /** The player's score is not the editor's (NULL against 0 counts). */
  differs: boolean;
  /**
   * An adaptive item: the player and the editor disagree on `completed`, which closes the session
   * (ADR 0033, point 4). For other items the state is not compared.
   */
  doneDiffers: boolean;
  /** The scores were not compared: the player drew its own template values. */
  notCompared: boolean;
  /** The question is time-dependent: the time of the attempt is part of what happened. */
  timed: boolean;
  /** The way to solve an empty score that the player does not share, when the model has one. */
  emptyFix?: EmptyScoreFix;
}

const lexical = (v: string | string[] | null | undefined): string =>
  v === null || v === undefined ? '' : Array.isArray(v) ? v.join(' ') : v;

const or = (text: string): string => (text === '' ? pt('happened.noValue') : text);

function ruleLine(line: TraceLine): string {
  if (line.kind === 'rule')
    return pt('happened.assigned', {
      variable: line.variable ?? '',
      value: or(line.value ?? ''),
    });
  const taken = line.taken ?? 'none';
  return pt(`happened.branch.${taken}`);
}

const TYPED_TEXT = {
  'rp.entered-text-not-a-number': 'notANumber',
  'rp.entered-text-bad-base': 'badBase',
  'rp.entered-text-base-ignored': 'baseIgnored',
  'rp.entered-text-base-type': 'unreadable',
  'rp.entered-text-string-identifier': 'notKept',
  'rp.entered-text-undeclared': 'undeclared',
} as const;

/** What the model said about a typed answer, in a sentence; empty for a code without words. */
function typedLine(note: TypedNote): string {
  const key = TYPED_TEXT[note.code as keyof typeof TYPED_TEXT] as
    (typeof TYPED_TEXT)[keyof typeof TYPED_TEXT] | undefined;
  if (key === undefined) return '';
  if (key === 'notANumber' && note.base !== '10')
    return pt('happened.typed.notANumberInBase', { text: note.text, base: note.base });
  return pt(`happened.typed.${key}`, { text: note.text, base: note.base });
}

/** Why the student sees this feedback, or not: the reason of the model in a sentence. */
function feedbackLine(f: FeedbackLine, showQtiNames: boolean, words = ''): string {
  // The feedback by its name in words (H4); the variable and its value only with Show QTI names.
  // An identifier without a word is named by the first words of the feedback (K3).
  const plain = plainParams({ name: f.identifier }, showQtiNames);
  const named = plain['name'] === f.identifier && words !== '';
  const params = {
    ...plain,
    ...(named ? { name: showQtiNames ? `${words} (${f.identifier})` : words } : {}),
    outcome: f.outcome,
    value: or(f.value),
  };
  const key = (base: TryTextKey): TryTextKey =>
    showQtiNames ? (`${base}.qti` as TryTextKey) : base;
  const off = f.feedbackOff ? ` ${pt('happened.fb.off')}` : '';
  if (f.reason === 'shown-by-outcome')
    return pt(key(f.hides ? 'happened.fb.shownByHide' : 'happened.fb.shown'), params) + off;
  if (f.reason === 'outcome-null') return pt(key('happened.fb.null'), params) + off;
  if (f.reason === 'hidden-by-hide') return pt(key('happened.fb.hide'), params) + off;
  if (f.reason === 'identifier-not-in-value') return pt(key('happened.fb.other'), params) + off;
  return pt('happened.fb.modalOff', params);
}

/**
 * Whether the player shows this feedback; undefined: the player does not have it. Feedbacks of one
 * kind that share outcome and identifier are matched in document order.
 */
const playerShows = (
  player: PlayerResult,
  lines: readonly FeedbackLine[],
  f: FeedbackLine,
): boolean | undefined => {
  const nth = lines
    .filter((l) => l.kind === f.kind && l.identifier === f.identifier && l.outcome === f.outcome)
    .findIndex((l) => l.position === f.position);
  return player.feedback.filter(
    (p) => p.kind === f.kind && p.identifier === f.identifier && p.outcomeIdentifier === f.outcome,
  )[nth]?.shown;
};

function Attempt({
  item,
  question,
  nullScore,
  onFix,
}: {
  item: HappenedEntry;
  question: ItemDocument | null;
  nullScore: string;
  onFix: (fix: EmptyScoreFix) => void;
}) {
  const { entry, player } = item;
  const showQtiNames = useShellState((st) => st.showQtiNames);
  const answers = Object.entries(entry.given).filter(([, v]) => v.length > 0);
  // The state of the session is not an outcome of the rules; the sitting says it in words.
  const ids = Array.from(
    new Set([...Object.keys(entry.outcomes), ...Object.keys(player.outcomes)]),
  ).filter((id) => id !== 'completionStatus');
  // An empty score against a score of the player is one note, not two (ADR 0052, supplement B).
  const emptyDiffers = item.differs && player.ok && entry.score === null;
  const playerScore = lexical(player.outcomes['SCORE']);
  const zeroForNothing = answers.length === 0 && playerScore !== '' && Number(playerScore) === 0;
  return (
    <li className="qe-margin-note" data-attempt={entry.attempt} tabIndex={-1}>
      <h3>{pt('happened.attempt', { n: entry.attempt })}</h3>
      {entry.counted ? null : <p>{pt('happened.notCounted')}</p>}
      {item.timed ? (
        <p data-attempt-time={entry.duration}>
          {pt('happened.time', {
            count: Math.round(entry.seconds),
            total: Math.round(entry.duration),
          })}
        </p>
      ) : null}
      <p data-attempt-answer>
        {answers.length === 0
          ? pt('happened.answeredNothing')
          : pt('happened.answered', {
              list: answers
                .map(([id, v]) => {
                  const { name, button } = question
                    ? responseName(question.root, id, showQtiNames)
                    : { name: id, button: false };
                  if (button) return pt('happened.pressed', { button: name });
                  return `${name} = ${answerWords(question, id, v, showQtiNames).join('; ')}`;
                })
                .join(', '),
            })}
      </p>
      {entry.typed.map((note, i) => {
        const line = typedLine(note);
        return line === '' ? null : (
          <p
            key={`${note.code}-${String(i)}`}
            data-attempt-typed={note.code.replace('rp.entered-text-', '')}
          >
            {line}
          </p>
        );
      })}
      <p
        data-attempt-score={entry.score === null ? 'null' : String(entry.score)}
        {...(emptyDiffers ? { 'data-players-differ': 'empty-score' } : {})}
      >
        {emptyDiffers
          ? pt(zeroForNothing ? 'happened.emptyScoreZero' : 'happened.emptyScoreOther', {
              player: or(playerScore),
            })
          : entry.score === null
            ? nullScore
            : pt('happened.score', { score: entry.score })}
      </p>
      {emptyDiffers && item.emptyFix ? (
        <div className="qe-note-actions">
          <button
            type="button"
            className="qe-btn"
            data-fix={item.emptyFix.fix.id}
            onClick={() => {
              if (item.emptyFix) onFix(item.emptyFix);
            }}
          >
            {fixText(item.emptyFix.fix.labelKey, item.emptyFix.fix.params)}
          </button>
        </div>
      ) : null}
      {entry.feedback.length > 0 ? (
        <ul className="qe-margin-feedback">
          {entry.feedback.map((f) => (
            <li key={f.position} data-attempt-feedback={f.visible ? 'shown' : 'hidden'}>
              {feedbackLine(f, showQtiNames, feedbackWords(question, f.position))}
              {playerShows(player, entry.feedback, f) === !f.visible && !f.feedbackOff ? (
                <span data-players-differ-feedback>
                  {' '}
                  {pt(f.visible ? 'happened.playerHides' : 'happened.playerShows')}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {item.differs && !emptyDiffers ? (
        <p data-players-differ>
          {player.ok
            ? pt('happened.differ', {
                player: or(lexical(player.outcomes['SCORE'])),
                engine: entry.score === null ? pt('happened.noValue') : entry.score,
              })
            : pt('happened.playerFailed', { error: player.error ?? '' })}
        </p>
      ) : null}
      {item.notCompared ? <p data-not-compared>{pt('happened.notCompared')}</p> : null}
      {item.doneDiffers ? (
        <p data-players-differ-done>
          {pt('happened.differDone', {
            player: pt(
              lexical(player.outcomes['completionStatus']) === 'completed'
                ? 'happened.done'
                : 'happened.notDone',
            ),
            engine: pt(
              entry.completionStatus === 'completed' ? 'happened.done' : 'happened.notDone',
            ),
          })}
        </p>
      ) : null}
      <details className="qe-details">
        <summary>{pt('happened.details')}</summary>
        <table className="qe-margin-values">
          <caption>{pt('happened.values')}</caption>
          <thead>
            <tr>
              <th scope="col">{pt('happened.value')}</th>
              <th scope="col">{pt('happened.editor')}</th>
              <th scope="col">{pt('happened.player')}</th>
            </tr>
          </thead>
          <tbody>
            {ids.map((id) => (
              <tr key={id}>
                <th scope="row">
                  <code className="qe-qtiname">{id}</code>
                </th>
                <td>{or(entry.outcomes[id] ?? '')}</td>
                <td>{or(lexical(player.outcomes[id]))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="qe-margin-sub">{pt('happened.rules')}</p>
        {entry.trace.length === 0 ? (
          <p>{pt('happened.noRules')}</p>
        ) : (
          <ol className="qe-margin-rules">
            {entry.trace.map((line, i) => (
              <li key={`${line.path}-${String(i)}`}>
                <code className="qe-qtiname">{line.element}</code> {ruleLine(line)}
              </li>
            ))}
          </ol>
        )}
      </details>
    </li>
  );
}

/** The margin of Try it: per attempt the answer, the score, the feedback and the details. */
export function WhatHappened({
  entries,
  question = null,
  outside,
  notShown = [],
  nullScore,
  onFix,
}: {
  entries: readonly HappenedEntry[];
  /** What the player keeps hidden because it is for another audience than students. */
  notShown?: readonly NotShownForView[];
  /** The question, to say an answer in its words; without it the answers are said as they are. */
  question?: ItemDocument | null;
  /** The values from outside this sitting runs with, as a sentence part; empty: none. */
  outside: string;
  /** The engine's sentence for a score without a value (PREV-02). */
  nullScore: string;
  /** Applies the solution of an empty score to the question. */
  onFix: (fix: EmptyScoreFix) => void;
}) {
  return (
    <aside className="qe-margin" aria-label={pt('happened.title')} data-what-happened>
      <h2>{pt('happened.title')}</h2>
      <ol className="qe-margin-list" aria-live="polite">
        <li className="qe-margin-note">
          <p>{pt('happened.started')}</p>
          {outside === '' ? null : <p>{pt('sentence.outside', { list: outside })}</p>}
          {notShown.map((block, i) => (
            <p key={`${block.element}-${String(i)}`} data-not-shown={block.views.join(' ')}>
              {notShownLine(block)}
            </p>
          ))}
          {entries.length === 0 ? <p className="qe-muted">{pt('happened.nothingYet')}</p> : null}
        </li>
        {entries.map((item) => (
          <Attempt
            key={item.entry.attempt}
            item={item}
            question={question}
            nullScore={nullScore}
            onFix={onFix}
          />
        ))}
      </ol>
    </aside>
  );
}
