import { DrawNote } from './template/DrawNote';
import { DrawingNote } from './preview/DrawingNote';
import { previewItem } from './template/drawsStore';
import { hasPci } from '@qti3-editor/editor';
import {
  moduleDataUrl,
  mountPreviewItem,
  PCI_FRAME_WEB_FILE,
  pciFramePage,
  setPciFramePage,
  type PlayerResult,
  type NotShownForView,
  type PreviewAdjustment,
  type PreviewItem,
} from '@qti3-editor/preview-citolab';
import {
  serializeItem,
  validation,
  type ItemDocument,
  parseXsBoolean,
} from '@qti3-editor/qti-model';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ReadAloudButton } from './a11y/ReadAloud';
import { SimulatedBlocks } from './a11y/SimulatedBlocks';
import { presetOf } from './a11y/simulate';
import { PRESET_KEY, READER_KEY, supportLabel } from './a11y/simulateLabels';
import { VoiceReads } from './a11y/VoiceReads';
import { editorT } from './editorTexts';
import { useShell } from './context';
import { previewMedia } from './media';
import { logPlayerDifference, playerDifferences } from './playerLog';
import {
  contextValue,
  contextVariables,
  emptyScoreFix,
  feedbackOff,
  playerContext,
  startSitting,
  type AttemptEntry,
  type EmptyScoreFix,
  type Invalid,
  type Scenario,
  type Sitting,
  type SolutionLine,
} from './preview/sitting';
import { previewStimuli } from './preview/stimuli';
import { accessWords, engineText, pt } from './preview/texts';
import { WhatHappened, type HappenedEntry } from './preview/WhatHappened';
import { packageNow } from './shared/itemShared';
import type { Doc } from './store';

const lexical = (v: string | string[] | null | undefined): string =>
  v === null || v === undefined ? '' : Array.isArray(v) ? v.join(' ') : v;

const asNumber = (v: string | string[] | null | undefined): number | null => {
  const s = lexical(v).trim();
  return s === '' || Number.isNaN(Number(s)) ? null : Number(s);
};

// Every fix is its own step in the history of the item.
let fixSerial = 0;

/** Whether the student of this sitting asks for any support. */
const asksSupports = (scenario: Scenario): boolean => presetOf(scenario.supports) !== 'nothing';

/** The supports of the sitting by name: the profile when it is one, else each support. */
function supportsList(scenario: Scenario): string {
  const preset = presetOf(scenario.supports);
  if (preset) return editorT(PRESET_KEY[preset]);
  const { reader, supports, others } = scenario.supports;
  return [
    ...(reader === '' ? [] : [editorT(READER_KEY[reader])]),
    ...[...supports, ...others].map(supportLabel),
  ].join(', ');
}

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
    asksSupports(scenario) ? pt('sentence.supports', { list: supportsList(scenario) }) : '',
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
  const { env, controller } = useShell();
  // A PCI module runs only when the author asks for it, and again after leaving this view.
  const [runModules, setRunModules] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<PreviewItem | null>(null);
  /** The latest hand-in, for a button pressed in the player (it lives longer than one render). */
  const press = useRef<(pressed: string) => void>(() => undefined);
  const sitting = useRef<Sitting | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [entries, setEntries] = useState<HappenedEntry[]>([]);
  const [invalid, setInvalid] = useState<Invalid[]>([]);
  const [closed, setClosed] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  const [noFeedback, setNoFeedback] = useState(false);
  // After the last attempt: whether the student may see the question again and the solution.
  const [views, setViews] = useState<{ question: boolean; solution: boolean }>({
    question: true,
    solution: false,
  });
  // The solution while it is shown: its lines, and the responses the question itself shows.
  const [solution, setSolution] = useState<{
    lines: readonly SolutionLine[];
    inPlayer: readonly string[];
  } | null>(null);
  // The responses that had an answer at some hand-in of this sitting.
  const answered = useRef(new Set<string>());
  // When the attempt that is open now began.
  const attemptStart = useRef(0);
  const [ended, setEnded] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [adjustments, setAdjustments] = useState<readonly PreviewAdjustment[]>([]);
  const [notShown, setNotShown] = useState<readonly NotShownForView[]>([]);
  const [logged, setLogged] = useState(playerDifferences().length);

  // The run of the sitting at which an empty score was solved from the margin; null: none.
  const [solvedAt, setSolvedAt] = useState<number | null>(null);

  // Read again at every start: a solution from the margin changes the question.
  // ---- 6 template ---- with a draw shown on the page, Try it runs that draw (ADR 0045)
  const item = useMemo(
    () => previewItem(doc.id, controller.page.currentItem(doc.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [controller, doc.id, doc.preview.run],
  );
  // The player loads pictures itself: package files become the blob URLs of the page (user test #6).
  const media = useMemo(
    () => (item ? previewMedia(serializeItem(item), controller.resolveMedia) : null),
    [item, controller],
  );
  const xml = media?.xml ?? null;
  // The shared texts of the question come from the package: the player never loads them itself.
  const stimuli = useMemo(
    () =>
      item
        ? previewStimuli(
            packageNow(controller, doc.id),
            controller.pathOfDoc(doc.id),
            item,
            controller.resolveMedia,
          )
        : { shown: [], missing: [] },
    // Read again at every start: the shared text can have changed while the question did not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [item, controller, doc.id, doc.preview.run],
  );
  const { scenario, run, changed } = doc.preview;
  const scenarioKey = JSON.stringify(scenario);
  const adaptive = parseXsBoolean(item?.root.attributes['adaptive']) === true;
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
    setNotShown([]);
    setClosed(started.closed);
    setLeft(started.attemptsLeft);
    setNoFeedback(false);
    setViews({ question: true, solution: false });
    setSolution(null);
    answered.current = new Set();
    attemptStart.current = performance.now();
    setEnded(false);
    setStartError(started.error);
    // The module frame loads a page of its own, not srcdoc: a scheme of its own on desktop, a file
    // of the build on the web (ADR 0071).
    setPciFramePage(
      env.runtime === 'tauri'
        ? pciFramePage(env.os === 'win')
        : new URL(PCI_FRAME_WEB_FILE, document.baseURI).href,
    );
    mountPreviewItem(el, xml, {
      contextValues: playerContext(item, current),
      stimuli: stimuli.shown,
      pci: {
        notice: pt('pci.notRun'),
        ...(runModules
          ? {
              // The module runs in a sandboxed frame of its own origin, where a blob: address of the
              // app does not load: it gets the file itself as a data: address (ADR 0071).
              file: (href: string) => {
                const found = controller.moduleFile(href);
                return found ? moduleDataUrl(found.text()) : undefined;
              },
              text: (href: string) => controller.moduleFile(href)?.text(),
              scripts: (href: string) =>
                controller
                  .moduleScripts(href)
                  .map((script) => ({ path: script.path, url: moduleDataUrl(script.text()) })),
            }
          : {}),
      },
      inputNames: {
        textEntry: pt('input.textEntry'),
        extendedText: pt('input.extendedText'),
        slider: pt('input.slider'),
        upload: pt('input.upload'),
        noValue: pt('input.noValue'),
      },
      accessWords: accessWords(),
      // A button in the item ends the attempt here, not in the player alone (info§5.45).
      onPress: (id) => {
        press.current(id);
      },
    }).then(
      (handle) => {
        if (gone) handle.dispose();
        else {
          player.current = handle;
          // Ctrl+F2 lands on Back to editing while the player loads; go on to the question.
          // The focus can also have been lost while the bar re-rendered (it fell to the page): then it
          // goes to the question too, or else back to the bar, never stays on the page itself.
          const active = document.activeElement;
          if (
            active?.hasAttribute('data-back-to-editing') ||
            active === document.body ||
            active?.tagName === 'MAIN'
          ) {
            // The preview opens at its top, with the bar and the question in view, not scrolled to the
            // first answer (desktop walkthrough 2026-12-25, M1).
            const scroller = el.closest<HTMLElement>('.qe-doc');
            if (scroller) scroller.scrollTop = 0;
            (
              el.querySelector<HTMLElement>('[tabindex="0"]') ??
              document.querySelector<HTMLElement>('[data-citolab-preview] [data-back-to-editing]')
            )?.focus({ preventScroll: true });
          }
          setAdjustments(handle.adjustments);
          setNotShown(handle.notShown);
          // The first attempt begins when the student can see the question.
          attemptStart.current = performance.now();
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
  }, [item, xml, stimuli, run, scenarioKey, runModules, controller, env.runtime, env.os]);

  const handIn = (pressed?: string) => {
    const handle = player.current;
    const current = sitting.current;
    if (!handle || !current || !item || current.closed) return;
    // An interaction the candidate never answered is left out: the engine then keeps the default
    // of the declaration ("at the start of the first attempt", info§2.2.2.2). The player reports
    // no value for it either way, so "answered once, then emptied" is what makes it NULL.
    const all = handle.responses();
    for (const [id, value] of Object.entries(all)) if (value.length > 0) answered.current.add(id);
    const given: Record<string, string[]> = Object.fromEntries(
      Object.entries(all).filter(([id]) => answered.current.has(id)),
    );
    // The button that ended the attempt is true for this attempt only (info§5.45).
    if (pressed !== undefined) given[pressed] = ['true'];
    const refused = current.invalid(given);
    setInvalid(refused);
    if (refused.length > 0) return;
    const result: PlayerResult = handle.endAttempt(pressed === undefined ? {} : { pressed });
    // The time of this attempt goes into `duration` before the rules run (info§2.2.2.2).
    const now = performance.now();
    const seconds = Math.max(0, (now - attemptStart.current) / 1000);
    attemptStart.current = now;
    const entry: AttemptEntry = current.submit(given, seconds);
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
    // An empty score that this player does not share: the note offers the solution of the model.
    const emptyFix =
      differs && result.ok && entry.score === null ? emptyScoreFix(item, given) : null;
    setEntries((list) => [
      ...list,
      {
        entry,
        player: result,
        differs,
        doneDiffers,
        notCompared: hasRules && drawsValues,
        timed: parseXsBoolean(item.root.attributes['time-dependent']) === true,
        ...(emptyFix ? { emptyFix } : {}),
      },
    ]);
    setClosed(current.closed);
    setLeft(current.attemptsLeft);
    setNoFeedback(off);
    setViews({
      question: current.views.review.questionVisible,
      solution: current.views.solution.available,
    });
  };
  // The player calls the latest hand-in (it closes over this render's state).
  useEffect(() => {
    press.current = handIn;
  });

  /** The solution of an empty score: one step of the question, then the sitting starts again. */
  const solveEmptyScore = ({ problem, fix }: EmptyScoreFix) => {
    fixSerial += 1;
    const done = controller.page.replaceItem(
      doc.id,
      (now: ItemDocument) => {
        const result = validation.applyFix(now, problem, fix.id);
        return result.error ? null : (result.document as ItemDocument);
      },
      `fix-${problem.ruleId}-${fix.id}-try-${String(fixSerial)}`,
    );
    if (!done) return;
    // The button goes with the attempt; the focus goes to a button that stays.
    document.querySelector<HTMLElement>('[data-citolab-preview] [data-start-again]')?.focus();
    setSolvedAt(run + 1);
    controller.startAgain();
  };

  /**
   * The solution state (info§2.2.1): the question shows the correct values in place of the
   * answers, and the student's answers again when it is hidden. What the question cannot show
   * (no correct response, an interaction that takes no value, a question that is not shown)
   * stands in words below it.
   */
  const toggleSolution = () => {
    const handle = player.current;
    if (solution !== null) {
      handle?.showSolution(null);
      setSolution(null);
      return;
    }
    const lines = sitting.current?.solution ?? [];
    const correct = Object.fromEntries(
      lines.filter((s) => s.hasSolution).map((s) => [s.identifier, s.values]),
    );
    const inPlayer = handle && views.question ? handle.showSolution(correct) : [];
    setSolution({ lines, inPlayer });
  };

  /**
   * The student stops (info§2.2.2.3: the candidate can always end the session): the way out of an
   * adaptive question that no rule completes.
   */
  const endSitting = () => {
    const current = sitting.current;
    if (!current || current.closed) return;
    const feedback = current.end();
    // With feedback off after the end, each element shows as the model says.
    if (feedback.some((f) => f.feedbackOff))
      player.current?.showFeedback(feedback.map((f) => f.visible));
    setEnded(true);
    setClosed(true);
    setNoFeedback(feedback.some((f) => f.feedbackOff));
    setViews({
      question: current.views.review.questionVisible,
      solution: current.views.solution.available,
    });
    // The button goes; without an attempt to go to, the focus goes to a button that stays.
    if (entries.length === 0)
      document.querySelector<HTMLElement>('[data-citolab-preview] [data-start-again]')?.focus();
  };

  // The button is off once the sitting is over: the focus goes to what happened, not to nothing.
  const last = entries[entries.length - 1]?.entry.attempt;
  useEffect(() => {
    if (!closed || last === undefined) return;
    document
      .querySelector<HTMLElement>(`[data-what-happened] [data-attempt="${String(last)}"]`)
      ?.focus();
  }, [closed, last]);

  // A picture written as object reaches the player as img already (ADR 0071): said as the player's.
  const adjusted: readonly PreviewAdjustment[] = [
    ...(media?.pictures ?? [])
      .filter((file) => !adjustments.some((a) => a.kind === 'picture' && a.identifier === file))
      .map((file): PreviewAdjustment => ({
        kind: 'picture',
        identifier: file,
        value: [],
        playerIdentifier: '',
      })),
    ...adjustments,
  ];
  /** An object of the package that is no picture: the player shows its fallback (ADR 0071). */
  const objects = media?.objects ?? [];
  const fromOutside = adjusted.filter(
    (a) => a.kind === 'context-variable' || a.kind === 'context-field',
  );
  const undeclared = adjusted.filter((a) => a.kind === 'undeclared-variable');
  /** A picture of a graphic interaction the player got as `img` (citolab-issues.md, issue 23). */
  const pictures = adjusted.filter((a) => a.kind === 'picture');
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
        <article className="qe-page qe-page-preview" dir="ltr">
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
            {run === 0
              ? ''
              : solvedAt === run
                ? pt('emptyScoreSolved')
                : changed
                  ? pt('restarted')
                  : pt('startedAgain')}
          </p>
          <p className="qe-muted">{pt('onePlayer')}</p>
          <DrawNote doc={doc} />
          {item ? <DrawingNote item={item} /> : null}
          {item && hasPci(item) ? (
            <div role="note" data-pci-modules={runModules ? 'on' : 'off'}>
              {runModules ? (
                <p className="qe-muted">{pt('pci.running')}</p>
              ) : (
                <>
                  <p>{pt('pci.warning')}</p>
                  <button
                    type="button"
                    className="qe-btn"
                    onClick={() => {
                      setRunModules(true);
                    }}
                  >
                    {pt('pci.run')}
                  </button>
                </>
              )}
            </div>
          ) : null}
          {xml === null ? <p className="qe-muted">{t('preview.noQuestion')}</p> : null}
          {state === 'failed' ? <p role="alert">{pt('notRendered')}</p> : null}
          {startError !== null ? (
            <p role="alert">{pt('notStarted', { error: startError })}</p>
          ) : null}
          {stimuli.missing.length > 0 ? (
            <p role="note" data-shared-missing={stimuli.missing.length}>
              {pt('sharedMissing', {
                count: stimuli.missing.length,
                list: stimuli.missing.join(', '),
              })}
            </p>
          ) : null}
          {adjusted.length + objects.length > 0 ? (
            <p role="note" data-player-adjusted={adjusted.length + objects.length}>
              {fromOutside.length > 0
                ? `${t('preview.player.adjustedContext', { list: named(fromOutside) })} `
                : null}
              {undeclared.length > 0
                ? `${t('preview.player.adjustedUndeclared', {
                    list: undeclared.map((a) => a.identifier).join(', '),
                  })} `
                : null}
              {pictures.length > 0 ? `${t('preview.player.adjustedPicture')} ` : null}
              {objects.length > 0
                ? `${t('preview.player.adjustedObject', {
                    count: objects.length,
                    list: objects.join(', '),
                  })} `
                : null}
              {t('preview.player.adjustedUnchanged')}
            </p>
          ) : null}
          <div
            ref={host}
            className="qe-player-host"
            data-qti-theme=""
            data-player-state={state}
            data-feedback={noFeedback ? 'off' : 'on'}
            inert={closed}
            hidden={!views.question}
          />
          {views.question ? null : (
            <p role="note" data-sitting-no-review>
              {pt('noReview')}
            </p>
          )}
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
            onClick={() => {
              handIn();
            }}
          >
            {t('preview.submit')}
          </button>
          {adaptive && !closed && state === 'ready' ? (
            <p className="qe-note-actions">
              <button type="button" className="qe-btn" data-end-sitting onClick={endSitting}>
                {pt('endSitting')}
              </button>
              <span className="qe-muted">{pt('endSittingHint')}</span>
            </p>
          ) : null}
          {views.solution ? (
            <button
              type="button"
              className="qe-btn"
              data-show-solution
              aria-expanded={solution !== null}
              aria-controls="qe-sitting-solution"
              onClick={toggleSolution}
            >
              {pt(solution === null ? 'showSolution' : 'hideSolution')}
            </button>
          ) : null}
          <section
            id="qe-sitting-solution"
            aria-labelledby="qe-sitting-solution-h"
            hidden={solution === null}
            data-sitting-solution
          >
            <h3 id="qe-sitting-solution-h">{pt('solution.title')}</h3>
            {solution !== null && solution.lines.length === 0 ? (
              <p>{pt('solution.empty')}</p>
            ) : null}
            {solution !== null && solution.inPlayer.length > 0 ? (
              <p data-solution-in-question>{pt('solution.inQuestion')}</p>
            ) : null}
            <ul>
              {(solution?.lines ?? [])
                .filter((s) => !solution?.inPlayer.includes(s.identifier))
                .map((s) => (
                  <li key={s.identifier} data-solution={s.hasSolution ? s.text : ''}>
                    {s.hasSolution
                      ? pt('solution.value', { name: s.identifier, value: s.text })
                      : pt('solution.none', { name: s.identifier })}
                  </li>
                ))}
            </ul>
          </section>
          <p className="qe-muted" data-sitting-left>
            {ended
              ? pt('ended')
              : closed && entries.length > 0
                ? pt(adaptive ? 'overAdaptive' : 'over')
                : left !== null && entries.length > 0
                  ? pt('left', { count: left })
                  : ''}
          </p>
          {asksSupports(scenario) ? (
            <section className="qe-sitting-supports" aria-labelledby="qe-sitting-supports-h">
              <h3 id="qe-sitting-supports-h">{pt('supports.title')}</h3>
              <p className="qe-muted">{pt('supports.hint')}</p>
              <SimulatedBlocks
                doc={doc}
                supports={scenario.supports.supports}
                profile={scenario.supports}
              />
              {scenario.supports.reader !== '' ? (
                <VoiceReads
                  doc={doc}
                  reader={scenario.supports.reader}
                  supports={scenario.supports.supports}
                />
              ) : null}
            </section>
          ) : null}
        </article>
        <WhatHappened
          entries={entries}
          question={item}
          outside={outside}
          notShown={notShown}
          nullScore={engineText('preview.null-score')}
          onFix={solveEmptyScore}
        />
      </div>
      <PlayerLogLine count={logged} />
    </div>
  );
}

/**
 * How many attempts the preview player scored otherwise than the editor in this session (kept in
 * playerLog.ts, nothing is sent). Not there while they agree (desktop walkthrough L4).
 */
export function PlayerLogLine({ count }: { count: number }) {
  const { t } = useTranslation();
  if (count === 0) return null;
  return (
    <p className="qe-muted" data-player-log={count}>
      {t('preview.player.logged', { count })}
    </p>
  );
}
