import { testOutline } from '@qti3-editor/editor';
import {
  mountPreviewTest,
  type PreviewTest,
  type NotShownForView,
  type PreviewTestItem,
  type TestPlayerOutcomes,
  type TestPlayerPosition,
} from '@qti3-editor/preview-citolab';
import {
  cp,
  parseItem,
  rp,
  type ModelMessage,
  type XmlElement,
  parseXsBoolean,
} from '@qti3-editor/qti-model';
import { ShellDialog } from '@qti3-editor/ui';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { presetOf } from '../a11y/simulate';
import { SimulatedBlocks } from '../a11y/SimulatedBlocks';
import { VoiceReads } from '../a11y/VoiceReads';
import { useTranslation } from 'react-i18next';
import { withResolvedMedia, mimeOf } from '../media';
import { modelMessageText, type PlainNames } from '../plainParams';
import { lexical, responseValuesOf } from '../preview/sitting';
import { itemMaximum } from './itemMaximum';
import { shownOutcomes, testTotal } from './testTotal';
import { previewStimuli } from '../preview/stimuli';
import { copyIndex, playerTestXml, type CopyIndex } from '../preview/testCopy';
import { testFiles } from '../preview/testFiles';
import { accessWords, pt } from '../preview/texts';
import { notShownLine } from '../preview/notShown';
import { useShell, useShellState } from '../context';
import type { Doc } from '../store';
import { ruleFormula, ruleSentence } from './format';
import { closeTestPreview, showRuleFromPreview, startTestPreviewAgain } from './previewState';
import {
  OutcomesTable,
  RunResult,
  useDecisionLine,
  useRuleSentence,
  usePlainNames,
  useTitleOf,
  withOccurrence,
} from './RunResult';
import { useTestStore, type TestDocState } from './state';
import { TestView } from './TestView';
import { tt } from './texts';
import { useTest } from './useTest';

/** A line in *What happened* of the test preview. */
type Happened =
  | {
      kind: 'question';
      item: string;
      /** Which time the plan asks this question (`with-replacement`). */
      occurrence: number;
      /** The editor's score, `null` when it has none (yet: a simultaneous part scores at the end). */
      engine: number | null;
      max: number | null;
      player: number | null;
      simultaneous: boolean;
      /** The score is given later by a person (or another machine): `external-scored`. */
      byPerson: boolean;
      differs: boolean;
      /** Test feedback `access="during"` shown after this answer, by either engine. */
      feedback: string[];
      /** Which attempt at this question this was, from 1. */
      attempt: number;
      /**
       * The student may try again: an adaptive item until it is completed (info§7.19.1), or
       * attempts left under `max-attempts` (info§5.159.5) (walkthrough branch rules, H2).
       */
      again: boolean;
    }
  | { kind: 'decision'; decision: rp.Decision }
  | { kind: 'timedOut'; items: Array<{ identifier: string; occurrence: number }> }
  | { kind: 'route'; player: string | null; engine: string | null }
  | {
      kind: 'stopped';
      error: string;
      /** While working out the outcomes at the end. */ outcomes?: boolean;
      /** Elements of the outcome processing the player does not know (citolab-issues.md, 12). */
      unknown?: string[];
    };

/** The end of the test: the outcomes and test feedback of both engines. */
interface Ending {
  editor: Readonly<Record<string, rp.Value>>;
  player: TestPlayerOutcomes | null;
  feedbackEditor: string[];
  feedbackPlayer: string[] | null;
}

const asNumber = (v: string | string[] | null | undefined): number | null => {
  const s = v === null || v === undefined ? '' : Array.isArray(v) ? v.join(' ') : v;
  return s.trim() === '' || Number.isNaN(Number(s)) ? null : Number(s);
};
const scoreOf = (outcomes: Readonly<Record<string, rp.Value>> | undefined): number | null =>
  asNumber(lexical(outcomes?.['SCORE']));

const elements = (el: XmlElement, name: string): XmlElement[] => {
  const out: XmlElement[] = [];
  const walk = (e: XmlElement) => {
    for (const c of e.children) {
      if (c.kind !== 'element') continue;
      if (c.name === name) out.push(c);
      walk(c);
    }
  };
  walk(el);
  return out;
};
/** `el` and every element below it. */
const allElements = (el: XmlElement): XmlElement[] => [
  el,
  ...el.children.flatMap((c) => (c.kind === 'element' ? allElements(c) : [])),
];
const textOf = (el: XmlElement): string =>
  el.children
    .map((c) => (c.kind === 'text' ? c.value : c.kind === 'element' ? ` ${textOf(c)} ` : ''))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();

/** How the margin names a test feedback: its title, or its identifier. */
function feedbackTitleIn(test: XmlElement, id: string): string {
  const fb = elements(test, 'qti-test-feedback').find((f) => f.attributes['identifier'] === id);
  return fb?.attributes['title'] || id;
}

/**
 * The test feedback that applies for these outcomes (info§5.157: show-hide on the outcome's value).
 * With `part`: only the feedback of the test and of that part, as *during* is shown in the part the
 * candidate is in (info§2.10).
 */
function feedbackShown(
  test: XmlElement,
  outcomes: Readonly<Record<string, rp.Value>>,
  access: 'atEnd' | 'during',
  part?: string,
): string[] {
  const all =
    part === undefined
      ? elements(test, 'qti-test-feedback')
      : [
          test,
          ...elements(test, 'qti-test-part').filter((p) => p.attributes['identifier'] === part),
        ]
          .flatMap((el) => el.children)
          .filter((c): c is XmlElement => c.kind === 'element' && c.name === 'qti-test-feedback');
  return all
    .filter((fb) => (fb.attributes['access'] ?? 'during') === access)
    .filter((fb) => {
      const value = outcomes[fb.attributes['outcome-identifier'] ?? ''];
      const values =
        value === null || value === undefined || value.cardinality === 'record'
          ? []
          : rp.scalars(value).map((s) => rp.formatScalar(value.baseType, s));
      const has = values.includes(fb.attributes['identifier'] ?? '');
      return fb.attributes['show-hide'] === 'hide' ? !has : has;
    })
    .map((fb) => fb.attributes['identifier'] ?? '');
}

const clockText = (seconds: number): string => {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60))}:${String(s % 60).padStart(2, '0')}`;
};

/** The test tab: the outline, or the preview of the test while it is on (Ctrl+F2). */
export function TestTab({ doc }: { doc: Doc }) {
  const previewing = useTestStore((s) => (s.docs[doc.id]?.preview ?? null) !== null);
  return previewing ? <TestPreview doc={doc} /> : <TestView doc={doc} />;
}

/**
 * Preview of a whole test (ADR 0052 aanvulling 2026-12-19, design 12-ontwerpvragen/toets-preview
 * variant A): the test as the student gets it in the Citolab player in the middle, *What
 * happened* in the margin. The editor's own test session (`rp.createTestSession`) follows the
 * player step by step with the same draw number, so the margin can say why the route is what it
 * is and where the two players differ.
 */
export function TestPreview({ doc }: { doc: Doc }) {
  const { t } = useTranslation();
  const test = useTest(doc);
  const state = test.state;
  const preview = state?.preview;
  const self = preview?.answers === 'self';
  if (!state || !preview) return null;
  return (
    <div className="qe-preview" data-citolab-preview data-test-preview>
      <div className="qe-previewbar" role="group" aria-label={t('preview.bar')}>
        <button
          type="button"
          className="qe-btn"
          data-start-again
          onClick={() => {
            startTestPreviewAgain(doc.id);
          }}
        >
          {t('preview.startAgain')}
        </button>
        <button
          type="button"
          className="qe-btn"
          data-back-to-editing
          onClick={() => {
            closeTestPreview(doc.id);
          }}
        >
          {t('preview.backToEditing')}
        </button>
      </div>
      {self ? (
        <PlayerRun key={preview.run} doc={doc} state={state} />
      ) : (
        <EngineRun doc={doc} state={state} />
      )}
    </div>
  );
}

/** *Run to the end*: the model's session answered every question; the player does not take part. */
function EngineRun({ doc, state }: { doc: Doc; state: TestDocState }) {
  const preview = state.preview;
  const tried = preview && preview.ran > 0 ? state.tryRun : null;
  const titleOf = useTitleOf(doc);
  const names = usePlainNames(doc);
  return (
    <div className="qe-try">
      <article className="qe-page qe-page-preview" data-test-player>
        {tried ? (
          <>
            <h2>{tt('preview.ended')}</h2>
            <p role="note" data-by-engine>
              {tt('preview.byEngine')}
            </p>
            <h3>{tt('try.outcomes')}</h3>
            <OutcomesTable
              editor={shownOutcomes(tried.run.outcomes, tried.run.session)}
              names={names}
              test={state.doc.root}
            />
            <EndFeedback
              test={state.doc.root}
              shown={feedbackShown(state.doc.root, tried.run.outcomes, 'atEnd')}
            />
          </>
        ) : (
          <p className="qe-muted" data-run-first>
            {tt('preview.runFirst')}
          </p>
        )}
      </article>
      <aside className="qe-margin" aria-label={pt('happened.title')} data-what-happened>
        <h2>{pt('happened.title')}</h2>
        {tried ? <RunResult doc={doc} tried={tried} /> : null}
        {tried && preview?.showNotDrawn ? (
          <NotDrawn titles={tried.run.plan.notSelected.map((n) => titleOf(n.identifier).title)} />
        ) : null}
      </aside>
    </div>
  );
}

function NotDrawn({ titles }: { titles: readonly string[] }) {
  if (titles.length === 0) return null;
  return (
    <p className="qe-margin-sub" data-not-drawn>
      {tt('preview.notDrawn', { items: titles.join(', ') })}
    </p>
  );
}

/** The test feedback of the end, with its text from the test (`access="atEnd"`). */
function EndFeedback({
  test,
  shown,
  player,
  during = false,
}: {
  test: XmlElement;
  shown: readonly string[];
  player?: readonly string[] | null;
  /** Feedback after an answer (`access="during"`) instead of at the end. */
  during?: boolean;
}) {
  const all = elements(test, 'qti-test-feedback');
  const ids = [...new Set([...shown, ...(player ?? [])])];
  const headingId = during ? 'qe-test-preview-feedback-now' : 'qe-test-preview-feedback';
  if (during && ids.length === 0) return null;
  return (
    <section
      aria-labelledby={headingId}
      {...(during ? { 'data-test-feedback-during': '' } : { 'data-test-feedback-end': '' })}
    >
      <h3 id={headingId}>{tt(during ? 'preview.feedbackNow' : 'preview.feedback')}</h3>
      {ids.length === 0 ? <p className="qe-muted">{tt('preview.noFeedback')}</p> : null}
      {ids.map((id) => {
        const fb = all.find((f) => f.attributes['identifier'] === id);
        const inEditor = shown.includes(id);
        const inPlayer = player ? player.includes(id) : inEditor;
        return (
          <div
            key={id}
            className="qe-margin-note"
            {...(during ? { 'data-during-feedback': id } : { 'data-end-feedback': id })}
          >
            {fb?.attributes['title'] ? <h4>{fb.attributes['title']}</h4> : null}
            <p>{(fb ? textOf(fb) : '') || id}</p>
            {inEditor === inPlayer ? null : (
              <p className="qe-to-src">
                {inPlayer ? pt('happened.playerShows') : pt('happened.playerHides')}
              </p>
            )}
          </div>
        );
      })}
    </section>
  );
}

/**
 * A line in the margin: a text of the editor, or a message of the test session that is put in
 * words when it is shown, so that Show QTI names and the section titles apply (H4).
 */
type Note = string | ModelMessage;

const noteText = (n: Note, showQtiNames: boolean, names: PlainNames): string =>
  typeof n === 'string' ? n : modelMessageText(n, showQtiNames, names);

/** What a run of the preview starts from: the editor's session and the player copy's order. */
interface Prepared {
  session: rp.TestSession | null;
  error: string | null;
  files: ReturnType<typeof testFiles>;
  /** The copy of the test for the player, from this session (`rp.resolvedTestForPlayer`). */
  copy: rp.PlayerTest | null;
  index: CopyIndex;
  /** Identifiers of the copy, in its order. */
  order: readonly string[];
  /** Per part of the plan: the identifiers in the copy of its questions. */
  partItems: ReadonlyArray<readonly string[]>;
  notes: readonly Note[];
  /** Where the player cannot follow the plan or the editor: the *Players can differ* cards. */
  differ: readonly Note[];
  notDrawn: readonly string[];
}

/** Where the copy cannot carry the plan exactly, in teacher words: titles, not identifiers. */
function copyMessage(m: rp.PlayerTest['messages'][number], titleOf: (id: string) => string): Note {
  const p = m.params ?? {};
  if (m.code === 'rp.player-occurrence-renamed')
    return tt('preview.differRenamed', {
      title: titleOf(String(p['identifier'] ?? '')),
      n: Number(p['occurrence'] ?? 2),
    });
  if (m.code === 'rp.player-section-dissolved')
    return tt('preview.differDissolved', { title: titleOf(String(p['section'] ?? '')) });
  return m;
}

/** The fixed *Players can differ* rules that apply to this test (ADR 0052 aanvulling, point 3). */
export function fixedDiffers(test: XmlElement, files: ReturnType<typeof testFiles>): string[] {
  const out: string[] = [];
  const drawsOwn = Object.values(files.items).some(
    (item) =>
      elements(item, 'qti-template-declaration').length > 0 ||
      allElements(item).some((el) => parseXsBoolean(el.attributes['shuffle']) === true),
  );
  if (drawsOwn) out.push(tt('preview.differTemplates'));
  // Only a limit counts: time limits without max-time limit nothing (walkthrough QTI 2.x corpus, K2).
  const timed = [test, ...Object.values(files.sections)].some((el) =>
    elements(el, 'qti-time-limits').some((l) => l.attributes['max-time'] !== undefined),
  );
  if (timed) out.push(tt('preview.differTimeLimits'));
  // Rules inside a nonlinear part: the standard ignores them (info§2.8.3), the player does not;
  // its copy goes without them (citolab-issues.md, 24; walkthrough branch rules, H3).
  const freeRules = elements(test, 'qti-test-part')
    .filter((p) => p.attributes['navigation-mode'] === 'nonlinear')
    .some((p) =>
      allElements(p).some(
        (el) =>
          (el.name === 'qti-pre-condition' || el.name === 'qti-branch-rule') &&
          !p.children.includes(el),
      ),
    );
  if (freeRules) out.push(tt('preview.differFreeRules'));
  return out;
}

function prepare(
  state: TestDocState,
  packageText: (path: string) => string | null,
  clock: boolean,
  titleOf: (id: string) => string,
): Prepared {
  const files = testFiles(state.doc, state.filePath, packageText);
  let session: rp.TestSession;
  try {
    session = rp.createTestSession(state.doc.root, {
      items: files.items,
      sections: files.sections,
      seed: state.trySeed,
      ...(clock ? { now: () => performance.now() / 1000 } : {}),
    });
  } catch (e) {
    return {
      session: null,
      error: e instanceof Error ? e.message : String(e),
      files,
      copy: null,
      index: copyIndex([]),
      order: [],
      partItems: [],
      notes: [],
      differ: [],
      notDrawn: [],
    };
  }
  // The copy comes from this session before it moves, so player and margin follow one plan.
  const copy = rp.resolvedTestForPlayer(session);
  return {
    session,
    error: null,
    files,
    copy,
    index: copyIndex(copy.items),
    order: copy.items.map((i) => i.identifier),
    partItems: session.plan.parts.map((part) => {
      const ids: string[] = [];
      const walk = (n: rp.PlanNode) => {
        if (n.kind === 'item') ids.push(copyIndex(copy.items).copyIdOf(n.identifier, n.occurrence));
        n.children.forEach(walk);
      };
      walk(part);
      return ids;
    }),
    differ: [
      ...copy.messages.map((m) => copyMessage(m, titleOf)),
      ...fixedDiffers(state.doc.root, files),
    ],
    notDrawn: session.plan.notSelected.map((n) => n.identifier),
    notes: [
      ...(files.missing.length ? [tt('try.noItems', { names: files.missing.join(', ') })] : []),
      ...session.plan.messages,
    ],
  };
}

/** Where the editor's session is: what the line above the question says. */
interface EngineView {
  partIndex: number;
  section: string | null;
  linear: boolean;
  /** Seconds left of the tightest time limit; `null`: none, or the clock stands still. */
  left: number | null;
  /**
   * Every scope around the question with a `max-time`, innermost first, with its seconds left. A
   * scope's clock counts only the time spent in it (info§2.8.5, ADR 0072), so an outer one can
   * have less left than an inner one (walkthrough time per section, K3).
   */
  clocks: Array<{ level: rp.TimeLimit['level']; left: number }>;
  /**
   * The time of this scope is up (the model locks it): answers are refused unless every expired
   * level allows late submission (info§7.40.3).
   */
  timeUp: { level: rp.TimeLimit['level']; identifier: string; lateAllowed: boolean } | null;
}

function engineView(session: rp.TestSession | null): EngineView {
  const pos = session?.position ?? null;
  const report = session && pos ? session.time() : null;
  const remaining = report
    ? report.levels.map((l) => l.remaining).filter((r): r is number => r !== undefined)
    : [];
  const expired = report ? report.levels.filter((l) => l.state === 'expired') : [];
  return {
    partIndex: pos && session ? session.plan.parts.findIndex((p) => p.identifier === pos.part) : -1,
    section: pos?.sections[pos.sections.length - 1] ?? null,
    linear: pos ? pos.navigationMode === 'linear' : true,
    left: remaining.length ? Math.min(...remaining) : null,
    clocks: report
      ? report.levels
          .flatMap((l) =>
            l.remaining === undefined ? [] : [{ level: l.level, left: l.remaining }],
          )
          .reverse()
      : [],
    timeUp: report?.locked
      ? { ...report.locked, lateAllowed: expired.every((l) => l.allowLateSubmission) }
      : null,
  };
}

/**
 * *Show the rule* in the margin: the rule opens in place, in teacher words, with its formula only
 * under Show QTI names (walkthrough branch rules, K4). Edit in Structure goes to its row; the
 * preview starts again when the author comes back, so it says so.
 */
function RuleShown({
  state,
  decision,
  showQtiNames,
  itemTitle,
  onEdit,
}: {
  state: TestDocState;
  decision: rp.Decision;
  showQtiNames: boolean;
  itemTitle: Parameters<typeof ruleSentence>[2];
  onEdit: () => void;
}) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  const path = testOutline.pathOfIdentifier(state.doc, decision.owner);
  const rule = path ? testOutline.rulesOf(state.doc, path)[decision.index] : undefined;
  if (!rule) return null;
  const formula = ruleFormula(rule);
  return (
    <>
      <button
        type="button"
        className="qe-btn"
        data-show-rule
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => {
          setOpen((o) => !o);
        }}
      >
        {tt(open ? 'preview.hideRule' : 'preview.showRule')}
      </button>
      {open ? (
        <div id={panel} className="qe-margin-sub" data-rule-shown>
          <p>
            {tt(rule.kind === 'branch-rule' ? 'rule.jump' : 'rule.condition')}:{' '}
            {ruleSentence(state.doc, rule, itemTitle)}
          </p>
          {showQtiNames && formula ? (
            <p>
              {tt('rule.formula', { formula: '' })}
              <code>{formula}</code>
            </p>
          ) : null}
          <p>
            <button type="button" className="qe-btn" data-edit-rule onClick={onEdit}>
              {tt('preview.editRule')}
            </button>{' '}
            <span className="qe-muted">{tt('preview.editRuleNote')}</span>
          </p>
        </div>
      ) : null}
    </>
  );
}

/** The author answers in the player; the editor's session follows step by step. */
function PlayerRun({ doc, state }: { doc: Doc; state: TestDocState }) {
  const { t } = useTranslation();
  const test = useTest(doc);
  const { controller } = test;
  const titleOf = useTitleOf(doc);
  const line = useDecisionLine(doc);
  const preview = state.preview;
  const clock = preview?.clock === 'runs';
  const [prepared] = useState(() =>
    prepare(state, test.packageText, clock, (id) => titleOf(id).title),
  );
  const session = prepared.session;
  const order = prepared.order;
  const { index } = prepared;
  /** The identifier in the copy of where the editor's session is. */
  const idOf = (pos: rp.TestPosition | null | undefined): string | null =>
    pos ? index.copyIdOf(pos.item, pos.occurrence) : null;
  /** The title of a question of the copy (`a-2` is the question `a`). */
  const feedbackTitle = (id: string) => feedbackTitleIn(state.doc.root, id);
  /** The outline row of the rule behind a decision; `null` for a rule in a section file. */
  const ruleRowOf = (d: rp.Decision): string | null => {
    const path = testOutline.pathOfIdentifier(state.doc, d.owner);
    const rule = path ? testOutline.rulesOf(state.doc, path)[d.index] : undefined;
    return rule ? testOutline.pathKey(rule.path) : null;
  };
  const titleOfCopy = (id: string) => {
    const planned = index.planOf(id);
    return planned
      ? withOccurrence(titleOf(planned.planIdentifier).title, planned.occurrence)
      : titleOf(id).title;
  };
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<PreviewTest | null>(null);
  /** Where the editor's session went with the last step; `undefined` before the first. */
  const expected = useRef<string | null | undefined>(idOf(session?.position));
  const seen = useRef(0);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'ended' | 'failed'>(
    prepared.error === null ? 'loading' : 'failed',
  );
  const [failure, setFailure] = useState<string | null>(prepared.error);
  const [entries, setEntries] = useState<Happened[]>(() => {
    const first = session?.decisions ?? [];
    return first.map((decision) => ({ kind: 'decision', decision }));
  });
  const [position, setPosition] = useState<TestPlayerPosition | null>(null);
  /** What the student does not see here, because it is for another audience (info§5.120.2). */
  const [notShown, setNotShown] = useState<readonly NotShownForView[]>([]);
  const [handedIn, setHandedIn] = useState(false);
  /**
   * Questions handed in for good: per item in an individual part, with no attempt left (info§5.159.5).
   * Going back to one shows it, but it cannot be handed in again (walkthrough Try the test, K5).
   */
  const handedInForGood = useRef(new Set<string>());
  const [backToHandedIn, setBackToHandedIn] = useState(false);
  /** Finish test asks first, as a player does: the answers cannot change after it. */
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const { env } = useShell();
  /** Test feedback `access="during"` after the last answer, by both engines (info§2.10). */
  const [during, setDuring] = useState<{ editor: string[]; player: string[] | null } | null>(null);
  const [ending, setEnding] = useState<Ending | null>(null);
  /** At the end the focus goes to "The test is over.", not back to a button that is gone. */
  const endHeading = useRef<HTMLHeadingElement>(null);
  const ended = ending !== null;
  /** After Start again the focus goes to the first question, not to the button that was pressed. */
  const whereLine = useRef<HTMLParagraphElement>(null);
  const focusedWhere = useRef(false);
  const askedAgain = state.preview?.run !== undefined && state.preview.run > 0;
  useEffect(() => {
    if (!askedAgain || focusedWhere.current || !position || phase !== 'ready') return;
    focusedWhere.current = true;
    whereLine.current?.focus();
  }, [askedAgain, position, phase]);
  useEffect(() => {
    if (!ended) return;
    const frame = window.requestAnimationFrame(() => endHeading.current?.focus());
    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [ended]);
  const [engine, setEngine] = useState<EngineView>(() => engineView(session));

  const add = (...more: Happened[]) => {
    if (more.length) setEntries((list) => [...list, ...more]);
  };
  /** The rules the editor's session evaluated since the last look. */
  const newDecisions = (): Happened[] => {
    if (!session) return [];
    const list = session.decisions.slice(seen.current);
    seen.current = session.decisions.length;
    return list.map((decision) => ({ kind: 'decision', decision }));
  };
  const finish = () => {
    if (!session) return;
    if (session.state !== 'closed') {
      session.finish();
      add(...newDecisions());
    }
    const handle = player.current;
    const playerOutcomes = handle ? handle.outcomes() : null;
    setEnding({
      editor: session.outcomes,
      player: playerOutcomes,
      feedbackEditor: feedbackShown(state.doc.root, session.outcomes, 'atEnd'),
      feedbackPlayer: handle ? handle.feedback('atEnd') : null,
    });
    if (playerOutcomes && !playerOutcomes.ok)
      add({
        kind: 'stopped',
        error: playerOutcomes.error ?? '',
        outcomes: true,
        ...(playerOutcomes.unknown ? { unknown: playerOutcomes.unknown } : {}),
      });
    setPosition(null);
    setPhase('ended');
  };
  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  });

  useEffect(() => {
    const el = host.current;
    if (!el || !session) return;
    seen.current = session.decisions.length;
    // A new session: nothing is handed in yet.
    handedInForGood.current = new Set();
    let gone = false;
    const urls: string[] = [];
    const blob = (bytes: BlobPart, type: string): string => {
      const url = URL.createObjectURL(new Blob([bytes], { type }));
      urls.push(url);
      return url;
    };
    const data = controller.packageData() ?? controller.looseData();
    const fileUrls = new Map<string, string>();
    /** A package file as a `blob:` URL, for an address in a file at `fromPath`. */
    const resolverFor =
      (fromPath: string) =>
      (src: string): string => {
        const path = cp.resolvePackagePath(fromPath, src);
        const bytes =
          path === undefined ? undefined : data?.files.find((f) => f.path === path)?.bytes;
        if (path === undefined || !bytes) return src;
        const known = fileUrls.get(path);
        if (known) return known;
        const url = blob(bytes as BlobPart, mimeOf(path));
        fileUrls.set(path, url);
        return url;
      };
    const { files } = prepared;
    const itemUrls: Record<string, string> = {};
    for (const [href, file] of Object.entries(files.itemFiles))
      itemUrls[href] = blob(withResolvedMedia(file.xml, resolverFor(file.path)), 'application/xml');
    const xml = prepared.copy ? playerTestXml(prepared.copy, (href) => itemUrls[href]) : '';
    const pkg = data ? (cp.openPackageData(data).opened?.package ?? null) : null;
    const playerItems: Record<string, PreviewTestItem> = {};
    for (const { identifier: id, href } of prepared.copy?.items ?? []) {
      const file = files.itemFiles[href];
      if (!file) continue;
      try {
        const stimuli = previewStimuli(pkg, file.path, parseItem(file.xml), resolverFor(file.path));
        playerItems[id] = { stimuli: stimuli.shown };
      } catch {
        playerItems[id] = {};
      }
    }

    mountPreviewTest(el, xml, {
      seed: String(state.trySeed),
      testIdentifier: state.doc.root.attributes['identifier'] ?? '',
      items: playerItems,
      accessWords: accessWords(),
      inputNames: {
        textEntry: pt('input.textEntry'),
        extendedText: pt('input.extendedText'),
        slider: pt('input.slider'),
        upload: pt('input.upload'),
        noValue: pt('input.noValue'),
      },
      onPosition: (pos) => {
        if (gone) return;
        setPosition(pos);
        setNotShown(player.current?.notShown() ?? []);
        const back = handedInForGood.current.has(pos.item);
        setHandedIn(back);
        setBackToHandedIn(back);
        setDuring(null);
        setEngine(engineView(session));
        const went = expected.current;
        if (went !== undefined && went !== pos.item)
          setEntries((list) => [...list, { kind: 'route', player: pos.item, engine: went }]);
      },
      onEnd: () => {
        if (gone) return;
        setPosition(null);
        const went = expected.current;
        if (went) setEntries((list) => [...list, { kind: 'route', player: null, engine: went }]);
        finishRef.current();
      },
      onError: (message) => {
        if (!gone) setEntries((list) => [...list, { kind: 'stopped', error: message }]);
      },
    }).then(
      (handle) => {
        if (gone) {
          handle.dispose();
          return;
        }
        player.current = handle;
        setNotShown(handle.notShown());
        setPhase((p) => (p === 'ended' ? p : 'ready'));
        // Ctrl+F2 lands on Back to editing while the player loads; go on to the question.
        if (document.activeElement?.hasAttribute('data-back-to-editing'))
          el.querySelector('test-container')
            ?.shadowRoot?.querySelector<HTMLElement>('[tabindex="0"]')
            ?.focus();
      },
      (e: unknown) => {
        if (gone) return;
        setFailure(e instanceof Error ? e.message : String(e));
        setPhase('failed');
      },
    );
    return () => {
      gone = true;
      player.current?.dispose();
      player.current = null;
      for (const url of urls) URL.revokeObjectURL(url);
    };
    // The preview starts again with a new run (the key of this component); nothing else restarts it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The clock of the time limits, once a second (only when it runs and the test has limits).
  const timed = clock && engine.left !== null;
  useEffect(() => {
    if (!timed || phase !== 'ready') return;
    const timer = setInterval(() => {
      setEngine(engineView(session));
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, [timed, phase, session]);

  const submit = () => {
    const handle = player.current;
    const pos = handle?.position();
    if (!handle || !pos) return;
    const given = handle.responses();
    const result = handle.endAttempt();
    let score: number | null = null;
    let max: number | null = null;
    let simultaneous = false;
    let byPerson = false;
    let again = false;
    let shownNow: { editor: string[]; player: string[] | null } | null = null;
    const current = session?.position;
    if (session && current && idOf(current) === pos.item) {
      const root = prepared.files.items[current.href];
      const answered = Object.fromEntries(Object.entries(given).filter(([, v]) => v.length > 0));
      const res = session.submit(root ? responseValuesOf(root, answered) : {});
      simultaneous = res.attempt === null;
      if (!simultaneous && !res.canRetry) handedInForGood.current.add(pos.item);
      again = !simultaneous && res.canRetry;
      byPerson =
        root !== undefined &&
        elements(root, 'qti-outcome-declaration').some(
          (d) =>
            d.attributes['identifier'] === 'SCORE' && d.attributes['external-scored'] !== undefined,
        );
      score = scoreOf(res.attempt?.outcomes);
      max = itemMaximum(res);
      // Outcome processing ran after this answer: feedback "during" shows now (info§2.10). In a
      // part submitted all at once there is none during the test (info§5.159.5).
      if (!simultaneous) {
        handle.outcomes();
        shownNow = {
          editor: feedbackShown(state.doc.root, session.outcomes, 'during', current.part),
          player: handle.feedback('during'),
        };
      }
    }
    const playerScore = result.ok ? asNumber(result.outcomes['SCORE'] ?? null) : null;
    add({
      kind: 'question',
      item: index.planOf(pos.item)?.planIdentifier ?? pos.item,
      occurrence: index.planOf(pos.item)?.occurrence ?? 1,
      engine: score,
      max,
      player: playerScore,
      simultaneous,
      byPerson,
      differs: !simultaneous && !byPerson && (!result.ok || playerScore !== score),
      feedback: shownNow ? [...new Set([...shownNow.editor, ...(shownNow.player ?? [])])] : [],
      attempt:
        entries.filter(
          (e) =>
            e.kind === 'question' &&
            e.item === (index.planOf(pos.item)?.planIdentifier ?? pos.item) &&
            e.occurrence === (index.planOf(pos.item)?.occurrence ?? 1),
        ).length + 1,
      again,
    });
    setDuring(shownNow);
    if (!result.ok) add({ kind: 'stopped', error: result.error ?? '' });
    // Another attempt keeps the question open; the student may also go on (info§2.2.2.3).
    setHandedIn(!again);
  };
  /**
   * The questions the time took by a step: every one whose record got a time reason, opened ones
   * too, in the order of the plan (walkthrough time per section, K4). `step` moves the session.
   */
  const timedOutBy = <T,>(
    step: (s: rp.TestSession) => T,
  ): { out: T; items: Array<{ identifier: string; occurrence: number }> } => {
    if (!session) throw new Error('no session');
    const key = (r: rp.ItemRecord) => `${r.identifier} ${String(r.occurrence)}`;
    const had = new Set(session.items().flatMap((r) => (r.timedOutBy ? [key(r)] : [])));
    const out = step(session);
    const items = session
      .items()
      .filter((r) => r.timedOutBy && !had.has(key(r)))
      .map(({ identifier, occurrence }) => ({ identifier, occurrence }));
    return { out, items };
  };
  const next = () => {
    const handle = player.current;
    if (!handle || !session) return;
    const locked = session.position?.locked !== undefined;
    const { out: nav, items: timedOut } = timedOutBy((s) =>
      s.state === 'closed' ? null : s.next(),
    );
    add(
      ...newDecisions(),
      ...(timedOut.length ? [{ kind: 'timedOut' as const, items: timedOut }] : []),
    );
    expected.current = idOf(nav?.position);
    // The player keeps no time limits; the editor's clock counts (preview.differTimeLimits). When the
    // time took the student out of a section, part or the test, the player goes where the editor went.
    if ((locked || timedOut.length) && nav) {
      const to = idOf(nav.position);
      if (to === null) finish();
      else handle.goTo(to);
    } else handle.next();
  };
  /** To a question of this part, as a student does in a nonlinear part (info§5.159.2). */
  const goToQuestion = (id: string) => {
    const handle = player.current;
    const planned = index.planOf(id);
    if (!handle || !session || !planned) return;
    // A question in a scope whose time ran out cannot be entered again (reading 6): the model
    // refuses, and the player stays where the editor is (walkthrough time per section, H1).
    if (!session.reachable(planned.planIdentifier, planned.occurrence)) return;
    // Leaving a section whose time ran out: the questions it took are said, as after Next.
    const { items: timedOut } = timedOutBy((s) =>
      s.goto(planned.planIdentifier, planned.occurrence),
    );
    if (timedOut.length) add({ kind: 'timedOut' as const, items: timedOut });
    expected.current = idOf(session.position);
    handle.goTo(id);
  };
  const inPart = prepared.partItems[engine.partIndex] ?? [];
  /** The last question of the plan: Next would end the test, so the button says Finish test. */
  const lastQuestion = position !== null && order[order.length - 1] === position.item;
  // Questions the student has not handed in and no rule or time limit took away.
  const unanswered = confirmFinish
    ? (session?.items().filter((r) => !r.attempted && !r.skippedBy && !r.timedOutBy).length ?? 0)
    : 0;
  /** Whether the student can go to this question of the part now (no scope ran out around it). */
  const reachable = (id: string): boolean => {
    const planned = index.planOf(id);
    return !!planned && !!session && session.reachable(planned.planIdentifier, planned.occurrence);
  };
  /**
   * Next on the last question of a part that is not the last: leaving a test part is final
   * (ADR 0072), so the student confirms when questions of it are still open (walkthrough time per
   * section, K2). Not when the time of a scope already took the student out: Next is the only way.
   */
  const leavesPart =
    position !== null &&
    !lastQuestion &&
    inPart[inPart.length - 1] === position.item &&
    !(clock && engine.timeUp);
  const openInPart = leavesPart
    ? (session
        ?.items()
        .filter((r) =>
          inPart.some((id) => {
            const planned = index.planOf(id);
            return planned?.planIdentifier === r.identifier && planned.occurrence === r.occurrence;
          }),
        )
        .filter((r) => r.status !== 'not-selected' && !r.attempted && !r.skippedBy && !r.timedOutBy)
        .length ?? 0)
    : 0;
  const previous = () => {
    const pos = player.current?.position();
    const before = pos ? inPart[inPart.indexOf(pos.item) - 1] : undefined;
    if (before !== undefined) goToQuestion(before);
  };
  const before = position ? inPart[inPart.indexOf(position.item) - 1] : undefined;
  /** Questions handed in, as `identifier occurrence`. */
  const handedInSet = new Set(
    entries.flatMap((e) => (e.kind === 'question' ? [`${e.item} ${String(e.occurrence)}`] : [])),
  );

  /** What a handed-in question says about itself: its points, or only that it was handed in. */
  const questionResult = (e: Extract<Happened, { kind: 'question' }>): string =>
    e.byPerson
      ? tt('preview.byPerson')
      : e.simultaneous
        ? tt('preview.handedInLater')
        : preview?.showPoints
          ? e.engine === null
            ? tt('preview.noScore')
            : e.max === null
              ? tt('preview.points', { count: e.engine })
              : tt('preview.pointsOf', { score: e.engine, count: e.max })
          : tt('preview.handedIn');

  const ruleSentenceOf = useRuleSentence(doc);
  /** Why a question was not handed in; a rule that skipped it is named by its sentence (K3). */
  const endReason = (r: rp.ItemRecord): string => {
    if (r.timedOutBy) return tt('preview.end.timedOut');
    // Ending the test early marks the rest as skipped by `finish` (rp endTest).
    if (r.skippedBy && r.skippedBy.owner !== 'finish') {
      const rule = ruleSentenceOf(r.skippedBy.owner, r.skippedBy.index);
      return rule ? tt('preview.end.skippedByThisRule', { rule }) : tt('preview.end.skippedByRule');
    }
    return tt('preview.end.notAnswered');
  };
  // The last attempt at each question counts: the end lists each question once.
  const handedInList = entries.filter(
    (e, i): e is Extract<Happened, { kind: 'question' }> =>
      e.kind === 'question' &&
      !entries
        .slice(i + 1)
        .some((l) => l.kind === 'question' && l.item === e.item && l.occurrence === e.occurrence),
  );
  /**
   * At the end: the questions of the run the student did not hand in, and why, so the teacher sees
   * them next to the handed-in ones (walkthrough Try the test, H4). Not drawn ones are not part of it.
   */
  const notHandedIn =
    ending && session
      ? session
          .items()
          .filter((r) => r.status !== 'not-selected' && !r.attempted)
          .filter(
            (r) =>
              !handedInList.some((e) => e.item === r.identifier && e.occurrence === r.occurrence),
          )
      : [];
  /** The total of the run in one sentence, when the editor has both the score and the maximum. */
  const total = ending && session ? testTotal(ending.editor, session) : null;
  const at = position ? order.indexOf(position.item) : -1;
  // The question the student is at, for Student needs below it.
  const currentHref = position ? index.planOf(position.item)?.href : undefined;
  const currentXml =
    currentHref === undefined ? undefined : prepared.files.itemFiles[currentHref]?.xml;
  const currentItem = useMemo(() => {
    if (currentXml === undefined) return null;
    try {
      return parseItem(currentXml);
    } catch {
      return null;
    }
  }, [currentXml]);
  const supports = preview?.supports;
  const asksSupports = supports !== undefined && presetOf(supports) !== 'nothing';
  const linear = engine.linear;
  const left = clock ? engine.left : null;
  const timeUp = clock ? engine.timeUp : null;
  const scopeName = (up: NonNullable<EngineView['timeUp']>): string =>
    up.level === 'section'
      ? tt('preview.scope.section', { title: titleOf(up.identifier).title })
      : up.level === 'part'
        ? tt('preview.scope.part', { n: partIndex + 1 })
        : tt(up.level === 'test' ? 'preview.scope.test' : 'preview.scope.item');
  const sectionTitle = engine.section === null ? '' : titleOf(engine.section).title;
  const partIndex = engine.partIndex;
  const showQtiNames = useShellState((st) => st.showQtiNames);
  const names = usePlainNames(doc);
  const notes = prepared.notes.map((n) => noteText(n, showQtiNames, names));
  const differ = prepared.differ.map((n) => noteText(n, showQtiNames, names));
  const notDrawn = prepared.notDrawn;

  return (
    <div className="qe-try">
      <article className="qe-page qe-page-preview" data-test-player>
        <p className="qe-muted">{pt('onePlayer')}</p>
        {position && at >= 0 ? (
          <p className="qe-sitting-sentence" data-test-where tabIndex={-1} ref={whereLine}>
            {tt('preview.where', {
              part: partIndex + 1,
              section: sectionTitle,
              n: at + 1,
              count: order.length,
            })}
            {left === null
              ? ''
              : engine.clocks.length > 1
                ? ` · ${tt('preview.timeLeftScopes', {
                    clocks: engine.clocks
                      .map((c) =>
                        tt('preview.clockOf', {
                          scope: tt(`preview.clockScope.${c.level}`),
                          time: clockText(c.left),
                        }),
                      )
                      .join(' · '),
                  })}`
                : ` · ${tt('preview.timeLeft', { time: clockText(left) })}`}
          </p>
        ) : null}
        {/* The model locks a scope whose time is up (rp test-session 6c); say so at once. */}
        {position && timeUp && phase === 'ready' ? (
          <p className="qe-sitting-sentence" role="status" data-test-time-up>
            {tt(timeUp.lateAllowed ? 'preview.expiredLate' : 'preview.expired', {
              scope: scopeName(timeUp),
              button: tt(lastQuestion ? 'preview.finishTest' : 'preview.next'),
            })}
          </p>
        ) : null}
        {phase === 'failed' ? (
          <p role="alert" data-test-player-failed>
            {tt('preview.notRendered', { error: failure ?? '' })}
          </p>
        ) : null}
        <div
          ref={host}
          className="qe-player-host"
          data-player-state={phase}
          inert={phase !== 'ready' || handedIn}
          hidden={phase === 'ended'}
        />
        {phase === 'ready' && position ? (
          <>
            {during ? (
              <EndFeedback
                test={state.doc.root}
                shown={during.editor}
                player={during.player}
                during
              />
            ) : null}
            {!linear && inPart.length > 1 ? (
              <nav aria-label={tt('preview.questions')} data-test-questions>
                <ol className="qe-question-list">
                  {inPart.map((id) => {
                    const planned = index.planOf(id);
                    const done = planned
                      ? handedInSet.has(`${planned.planIdentifier} ${String(planned.occurrence)}`)
                      : false;
                    const current = id === position.item;
                    const closed = !current && !reachable(id);
                    return (
                      <li key={id}>
                        <button
                          type="button"
                          className="qe-btn"
                          data-test-question={id}
                          aria-current={current ? 'step' : undefined}
                          title={titleOfCopy(id)}
                          disabled={closed}
                          data-time-up={closed ? '' : undefined}
                          onClick={() => {
                            if (!current) goToQuestion(id);
                          }}
                        >
                          {tt('preview.questionN', { n: order.indexOf(id) + 1 })}
                          {done ? ` · ${tt('preview.handedIn')}` : ''}
                          {closed && !done ? ` · ${tt('preview.questionTimeUp')}` : ''}
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </nav>
            ) : null}
            {backToHandedIn ? (
              <p className="qe-sitting-sentence" role="status" data-test-handed-in-already>
                {tt('preview.handedInAlready')}
              </p>
            ) : null}
            <p className="qe-note-actions" data-test-nav>
              <button
                type="button"
                className="qe-btn"
                data-test-previous
                disabled={linear || before === undefined || !reachable(before)}
                title={linear ? tt('preview.previousLinear') : undefined}
                onClick={previous}
              >
                {tt('preview.previous')}
              </button>
              <button
                type="button"
                className="qe-btn qe-submit"
                data-test-submit
                disabled={handedIn || (timeUp !== null && !timeUp.lateAllowed)}
                onClick={submit}
              >
                {t('preview.submit')}
              </button>
              {lastQuestion ? null : (
                <button
                  type="button"
                  className="qe-btn"
                  data-test-next
                  onClick={() => {
                    if (leavesPart && openInPart > 0) setConfirmLeave(true);
                    else next();
                  }}
                >
                  {tt('preview.next')}
                </button>
              )}
              <button
                type="button"
                className="qe-btn"
                data-test-finish
                data-last={lastQuestion ? '' : undefined}
                onClick={() => {
                  setConfirmFinish(true);
                }}
              >
                {/* One name on every question, as the confirmation says it (walkthrough L5). */}
                {tt('preview.finishTest')}
              </button>
            </p>
            {confirmLeave ? (
              <ShellDialog
                isOpen
                title={tt('preview.leaveConfirm.title', { n: partIndex + 1 })}
                os={env.os}
                dialogId="test-preview-leave-part"
                onClose={() => {
                  setConfirmLeave(false);
                }}
                buttons={[
                  {
                    id: 'leave',
                    label: tt('preview.leaveConfirm.leave'),
                    role: 'default',
                    onPress: () => {
                      setConfirmLeave(false);
                      next();
                    },
                  },
                  { id: 'cancel', label: tt('preview.finishConfirm.back'), role: 'cancel' },
                ]}
              >
                <p data-leave-confirm>{tt('preview.leaveConfirm.text', { count: openInPart })}</p>
              </ShellDialog>
            ) : null}
            {confirmFinish ? (
              <ShellDialog
                isOpen
                title={tt('preview.finishConfirm.title')}
                os={env.os}
                dialogId="test-preview-finish"
                onClose={() => {
                  setConfirmFinish(false);
                }}
                buttons={[
                  {
                    id: 'finish',
                    label: tt('preview.finishTest'),
                    role: 'default',
                    onPress: () => {
                      setConfirmFinish(false);
                      finish();
                    },
                  },
                  { id: 'cancel', label: tt('preview.finishConfirm.back'), role: 'cancel' },
                ]}
              >
                <p data-finish-confirm>
                  {unanswered > 0
                    ? tt('preview.finishConfirm.unanswered', { count: unanswered })
                    : tt('preview.finishConfirm.text')}
                </p>
              </ShellDialog>
            ) : null}
          </>
        ) : null}
        {phase === 'ready' && position && asksSupports && currentItem ? (
          <section
            className="qe-sitting-supports"
            aria-labelledby="qe-test-preview-supports"
            data-test-supports
          >
            <h3 id="qe-test-preview-supports">{pt('supports.title')}</h3>
            <p className="qe-muted">{pt('supports.hint')}</p>
            <SimulatedBlocks item={currentItem} supports={supports.supports} profile={supports} />
            {supports.reader !== '' ? (
              <VoiceReads item={currentItem} reader={supports.reader} />
            ) : null}
          </section>
        ) : null}
        {ending ? (
          <section aria-labelledby="qe-test-preview-end" data-test-ended>
            <h2 id="qe-test-preview-end" tabIndex={-1} ref={endHeading}>
              {tt('preview.ended')}
            </h2>
            {preview?.showPoints && total !== null ? (
              <p className="qe-total" data-test-total>
                {tt('preview.total', { score: total.score, count: total.max })}
              </p>
            ) : null}
            {preview?.showPoints && handedInList.length + notHandedIn.length > 0 ? (
              <ul className="qe-total-items" data-test-end-questions>
                {handedInList.map((e) => (
                  <li key={`${e.item}-${String(e.occurrence)}`}>
                    {withOccurrence(titleOf(e.item).title, e.occurrence)}: {questionResult(e)}
                  </li>
                ))}
                {notHandedIn.map((r) => (
                  <li
                    key={`${r.identifier}-${String(r.occurrence)}`}
                    data-test-end-not-handed-in={r.identifier}
                  >
                    {withOccurrence(titleOf(r.identifier).title, r.occurrence)}: {endReason(r)}
                  </li>
                ))}
              </ul>
            ) : null}
            <h3>{tt('try.outcomes')}</h3>
            <OutcomesTable
              editor={session ? shownOutcomes(ending.editor, session) : ending.editor}
              player={ending.player?.values}
              names={names}
              test={state.doc.root}
            />
            <EndFeedback
              test={state.doc.root}
              shown={ending.feedbackEditor}
              player={ending.feedbackPlayer}
            />
          </section>
        ) : null}
      </article>
      <aside className="qe-margin" aria-label={pt('happened.title')} data-what-happened>
        <h2>{pt('happened.title')}</h2>
        <ol className="qe-margin-list" aria-live="polite" data-test-happened>
          <li className="qe-margin-note">
            <p>{pt('happened.started')}</p>
            {notes.map((n) => (
              <p key={n} className="qe-margin-sub">
                {n}
              </p>
            ))}
            {position
              ? notShown.map((block, i) => (
                  <p
                    key={`${block.element}-${String(i)}`}
                    className="qe-margin-sub"
                    data-not-shown={block.views.join(' ')}
                  >
                    {notShownLine(block)}
                  </p>
                ))
              : null}
            {preview?.showNotDrawn ? (
              <NotDrawn titles={notDrawn.map((id) => titleOf(id).title)} />
            ) : null}
            {entries.every((e) => e.kind !== 'question') ? (
              <p className="qe-muted">{pt('happened.nothingYet')}</p>
            ) : null}
          </li>
          {/* One card with one heading for all of them (walkthrough Try the test, K1). */}
          {differ.length ? (
            <li className="qe-margin-note" data-players-differ>
              <p>
                <strong>{tt('preview.differ')}</strong>
              </p>
              {differ.map((d) => (
                <p key={d} className="qe-margin-sub" data-players-differ-note>
                  {d}
                </p>
              ))}
            </li>
          ) : null}
          {entries.map((e, i) => (
            <li key={i} className="qe-margin-note" data-happened={e.kind}>
              {e.kind === 'question' ? (
                <>
                  <p data-happened-item={e.item} data-happened-occurrence={e.occurrence}>
                    {withOccurrence(titleOf(e.item).title, e.occurrence)}: {questionResult(e)}
                    {e.attempt > 1 || e.again
                      ? ` · ${tt('preview.attemptN', { n: e.attempt })}${
                          e.again ? `, ${tt('preview.mayTryAgain')}` : ''
                        }`
                      : ''}
                    {e.differs ? (
                      <span className="qe-to-src">
                        {' '}
                        ·{' '}
                        {pt('happened.differ', {
                          player: e.player === null ? '—' : String(e.player),
                          engine: e.engine === null ? '—' : String(e.engine),
                        })}
                      </span>
                    ) : null}
                  </p>
                  {e.feedback.length ? (
                    <p className="qe-margin-sub" data-happened-feedback>
                      {tt('preview.feedbackNow')}: {e.feedback.map(feedbackTitle).join(', ')}
                    </p>
                  ) : null}
                </>
              ) : e.kind === 'decision' ? (
                <>
                  <p data-try-decision={e.decision.owner}>{line(e.decision)}</p>
                  {ruleRowOf(e.decision) ? (
                    <RuleShown
                      state={state}
                      decision={e.decision}
                      showQtiNames={showQtiNames}
                      itemTitle={test.itemTitle}
                      onEdit={() => {
                        const key = ruleRowOf(e.decision);
                        if (key) showRuleFromPreview(doc.id, key);
                      }}
                    />
                  ) : null}
                </>
              ) : e.kind === 'timedOut' ? (
                <p>
                  {tt('preview.timedOut', {
                    items: e.items
                      .map((x) => withOccurrence(titleOf(x.identifier).title, x.occurrence))
                      .join(', '),
                  })}
                </p>
              ) : e.kind === 'route' ? (
                <p data-happened-route>
                  {tt('preview.differRoute', {
                    player: e.player === null ? tt('preview.theEnd') : titleOfCopy(e.player),
                    engine: e.engine === null ? tt('preview.theEnd') : titleOfCopy(e.engine),
                  })}
                </p>
              ) : (
                <p role="alert">
                  {e.unknown
                    ? // The XML names only with Show QTI names (walkthrough shared text, K11).
                      showQtiNames
                      ? tt('preview.outcomesUnknownNamed', { elements: e.unknown.join(', ') })
                      : tt('preview.outcomesUnknown')
                    : tt(e.outcomes ? 'preview.outcomesStopped' : 'preview.stopped', {
                        error: e.error,
                      })}
                </p>
              )}
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
