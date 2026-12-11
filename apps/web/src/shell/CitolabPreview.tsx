import {
  mountPreviewItem,
  type PlayerResult,
  type PreviewAdjustment,
  type PreviewItem,
} from '@qti3-editor/preview-citolab';
import { serializeItem } from '@qti3-editor/qti-model';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ReadAloudButton } from './a11y/ReadAloud';
import { useShell } from './context';
import { withResolvedMedia } from './media';
import { logPlayerDifference, playerDifferences } from './playerLog';
import {
  contextValue,
  contextVariables,
  feedbackOff,
  playerContext,
  startSitting,
  type AttemptEntry,
  type Invalid,
  type Scenario,
  type Sitting,
} from './preview/sitting';
import { engineText, pt } from './preview/texts';
import { WhatHappened, type HappenedEntry } from './preview/WhatHappened';
import type { Doc } from './store';

const lexical = (v: string | string[] | null | undefined): string =>
  v === null || v === undefined ? '' : Array.isArray(v) ? v.join(' ') : v;

const asNumber = (v: string | string[] | null | undefined): number | null => {
  const s = lexical(v).trim();
  return s === '' || Number.isNaN(Number(s)) ? null : Number(s);
};

/** The scenario as the sentence above the question says it. */
function sentence(scenario: Scenario, adaptive: boolean, outside: string): string {
  const feedback = scenario.showFeedback ? pt('sentence.feedbackOn') : pt('sentence.feedbackOff');
  const attempts =
    scenario.maxAttempts === 0
      ? pt('sentence.attemptsAny')
      : pt('sentence.attempts', { count: scenario.maxAttempts });
  return [
    adaptive ? pt('sentence.adaptive', { feedback }) : pt('sentence.lead', { attempts, feedback }),
    scenario.validateResponses ? pt('sentence.validate') : '',
    outside === '' ? '' : pt('sentence.outside', { list: outside }),
  ]
    .filter((s) => s !== '')
    .join(' ');
}

/**
 * Try it (ADR 0052, on ADR 0001): the question in the Citolab player in the middle, *What
 * happened* in the margin beside it. The item session of `packages/qti-model` runs every attempt;
 * the player shows the question and its own score is only compared ("Players can differ").
 */
export function CitolabPreview({ doc }: { doc: Doc }) {
  const { t } = useTranslation();
  const { controller } = useShell();
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<PreviewItem | null>(null);
  const sitting = useRef<Sitting | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [entries, setEntries] = useState<HappenedEntry[]>([]);
  const [invalid, setInvalid] = useState<Invalid[]>([]);
  const [closed, setClosed] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  const [noFeedback, setNoFeedback] = useState(false);
  // The responses that had an answer at some hand-in of this sitting.
  const answered = useRef(new Set<string>());
  const [startError, setStartError] = useState<string | null>(null);
  const [adjustments, setAdjustments] = useState<readonly PreviewAdjustment[]>([]);
  const [logged, setLogged] = useState(playerDifferences().length);

  const item = useMemo(() => controller.page.currentItem(doc.id), [controller, doc.id]);
  // The player loads pictures itself: package files become the blob URLs of the page (user test #6).
  const xml = useMemo(
    () => (item ? withResolvedMedia(serializeItem(item), controller.resolveMedia) : null),
    [item, controller],
  );
  const { scenario, run, changed } = doc.preview;
  const scenarioKey = JSON.stringify(scenario);
  const adaptive = item?.root.attributes['adaptive'] === 'true';
  const outside = item
    ? contextVariables(item)
        .map((v) => `${v.identifier} = ${contextValue(scenario, v) || pt('happened.noValue')}`)
        .join(', ')
    : '';

  useEffect(() => {
    const el = host.current;
    if (!el || xml === null || !item) return;
    let gone = false;
    const current = JSON.parse(scenarioKey) as Scenario;
    const started = startSitting(item, current);
    sitting.current = started;
    setState('loading');
    setEntries([]);
    setInvalid([]);
    setAdjustments([]);
    setClosed(started.closed);
    setLeft(started.attemptsLeft);
    setNoFeedback(false);
    answered.current = new Set();
    setStartError(started.error);
    mountPreviewItem(el, xml, { contextValues: playerContext(item, current) }).then(
      (handle) => {
        if (gone) handle.dispose();
        else {
          player.current = handle;
          // Ctrl+F2 lands on Back to editing while the player loads; go on to the question.
          if (document.activeElement?.hasAttribute('data-back-to-editing'))
            el.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
          setAdjustments(handle.adjustments);
          setState('ready');
        }
      },
      () => {
        if (!gone) setState('failed');
      },
    );
    return () => {
      gone = true;
      player.current?.dispose();
      player.current = null;
      sitting.current = null;
    };
  }, [item, xml, run, scenarioKey]);

  const handIn = () => {
    const handle = player.current;
    const current = sitting.current;
    if (!handle || !current || !item || current.closed) return;
    // An interaction the candidate never answered is left out: the engine then keeps the default
    // of the declaration ("at the start of the first attempt", info§2.2.2.2). The player reports
    // no value for it either way, so "answered once, then emptied" is what makes it NULL.
    const all = handle.responses();
    for (const [id, value] of Object.entries(all)) if (value.length > 0) answered.current.add(id);
    const given = Object.fromEntries(
      Object.entries(all).filter(([id]) => answered.current.has(id)),
    );
    const refused = current.invalid(given);
    setInvalid(refused);
    if (refused.length > 0) return;
    const result: PlayerResult = handle.endAttempt();
    const entry: AttemptEntry = current.submit(given);
    // The player drew its own numbers for a template item: its score says nothing about ours.
    const drawsValues = xml !== null && xml.includes('<qti-template-processing');
    const hasRules = xml !== null && xml.includes('<qti-response-processing');
    const playerScore = asNumber(result.outcomes['SCORE']);
    const comparable = hasRules && !drawsValues;
    const differs = comparable && (!result.ok || playerScore !== entry.score);
    if (differs) {
      logPlayerDifference({
        at: new Date().toISOString(),
        item: item.root.attributes['identifier'] ?? '',
        responses: given,
        kind: result.ok ? 'score' : 'failed',
        player: result.outcomes['SCORE'] === undefined ? null : lexical(result.outcomes['SCORE']),
        // NULL stays NULL in the log: that is the difference to see (spec-brief step 11, §6.4).
        engine: entry.score,
        ...(result.error === undefined ? {} : { error: result.error }),
      });
      setLogged(playerDifferences().length);
    }
    const off = feedbackOff(entry);
    // Feedback is off after the last attempt: each element is shown as the model says (integrated
    // feedback follows the default values, ADR 0033 point 2), not all of it hidden.
    if (off) handle.showFeedback(entry.feedback.map((f) => f.visible));
    // An adaptive item ends when it is completed, so there a difference in that does count.
    const doneDiffers =
      current.adaptive &&
      result.ok &&
      (lexical(result.outcomes['completionStatus']) === 'completed') !==
        (entry.completionStatus === 'completed');
    setEntries((list) => [...list, { entry, player: result, differs, doneDiffers }]);
    setClosed(current.closed);
    setLeft(current.attemptsLeft);
    setNoFeedback(off);
  };

  // The button is off once the sitting is over: the focus goes to what happened, not to nothing.
  const last = entries[entries.length - 1]?.entry.attempt;
  useEffect(() => {
    if (!closed || last === undefined) return;
    document
      .querySelector<HTMLElement>(`[data-what-happened] [data-attempt="${String(last)}"]`)
      ?.focus();
  }, [closed, last]);

  const fromOutside = adjustments.filter((a) => a.kind !== 'undeclared-variable');
  const undeclared = adjustments.filter((a) => a.kind === 'undeclared-variable');
  const named = (list: readonly PreviewAdjustment[]): string =>
    list
      .map((a) =>
        a.value.length > 0
          ? t('preview.player.adjustedValue', { name: a.identifier, value: a.value.join(' ') })
          : t('preview.player.adjustedNoValue', { name: a.identifier }),
      )
      .join(', ');

  return (
    <div className="qe-preview" data-citolab-preview>
      <div className="qe-previewbar" role="group" aria-label={t('preview.bar')}>
        <button
          type="button"
          className="qe-btn"
          data-start-again
          onClick={() => {
            controller.startAgain();
          }}
        >
          {t('preview.startAgain')}
        </button>
        <button
          type="button"
          className="qe-btn"
          data-back-to-editing
          onClick={() => {
            controller.backToEditing();
          }}
        >
          {t('preview.backToEditing')}
        </button>
        <ReadAloudButton doc={doc} />
      </div>
      <div className="qe-try">
        <article className="qe-page qe-page-preview">
          <p className="qe-sitting-sentence" data-sitting-sentence>
            {sentence(scenario, adaptive, outside)}{' '}
            <button
              type="button"
              className="qe-linkbtn"
              onClick={() => {
                document
                  .querySelector<HTMLElement>(
                    '[data-sitting-props] select, [data-sitting-props] input',
                  )
                  ?.focus();
              }}
            >
              {pt('sentence.change')}
            </button>
          </p>
          <p role="status" className="qe-muted" data-sitting-run={run}>
            {run === 0 ? '' : changed ? pt('restarted') : pt('startedAgain')}
          </p>
          <p className="qe-muted">{pt('onePlayer')}</p>
          {xml === null ? <p className="qe-muted">{t('preview.noQuestion')}</p> : null}
          {state === 'failed' ? <p role="alert">{pt('notRendered')}</p> : null}
          {startError !== null ? (
            <p role="alert">{pt('notStarted', { error: startError })}</p>
          ) : null}
          {adjustments.length > 0 ? (
            <p role="note" data-player-adjusted={adjustments.length}>
              {fromOutside.length > 0
                ? `${t('preview.player.adjustedContext', { list: named(fromOutside) })} `
                : null}
              {undeclared.length > 0
                ? `${t('preview.player.adjustedUndeclared', {
                    list: undeclared.map((a) => a.identifier).join(', '),
                  })} `
                : null}
              {t('preview.player.adjustedUnchanged')}
            </p>
          ) : null}
          <div
            ref={host}
            className="qe-player-host"
            data-player-state={state}
            data-feedback={noFeedback ? 'off' : 'on'}
            inert={closed}
          />
          {invalid.length > 0 ? (
            <div role="alert" className="qe-sitting-invalid" data-sitting-invalid>
              <p>{pt('invalid')}</p>
              <ul>
                {invalid.map((v) => (
                  <li key={`${v.response}-${v.kind}`}>
                    {v.custom ?? engineText(v.code, v.params)}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <button
            type="button"
            className="qe-btn qe-submit"
            disabled={state !== 'ready' || closed}
            onClick={handIn}
          >
            {t('preview.submit')}
          </button>
          <p className="qe-muted" data-sitting-left>
            {closed && entries.length > 0
              ? pt('over')
              : left !== null && entries.length > 0
                ? pt('left', { count: left })
                : ''}
          </p>
        </article>
        <WhatHappened
          entries={entries}
          outside={outside}
          nullScore={engineText('preview.null-score')}
        />
      </div>
      <p className="qe-muted" data-player-log={logged}>
        {t('preview.player.logged', { count: logged })}
      </p>
    </div>
  );
}
