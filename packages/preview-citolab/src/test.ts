/**
 * Preview of a whole test in the Citolab player (`qti-test`, ADR 0052 aanvulling 2026-12-19).
 *
 * What `qti-test` 9.6.2 does itself (spike 2026-12-19, `docs/ontwerpen/11-preview-validatie/
 * citolab-issues.md`): navigation, branch rules and pre-conditions in a linear part, response
 * processing per item, outcome processing and test feedback when asked. What it does not do, and
 * what the caller therefore does before the test comes here:
 * - `qti-selection` and `qti-ordering`: the caller hands over a *player copy* of the test in which
 *   both are already resolved (the same plan as the editor's own test session);
 * - `qti-assessment-section-ref`: the copy has the sections in place;
 * - `qti-time-limits`: the caller keeps the clock.
 *
 * Nothing here talks to the network: every item `href` in the copy is a `blob:` URL the caller
 * made, and shared texts are placed here (as in the item preview), not loaded by the player.
 */

import {
  adaptForPlayer,
  dropRulesOfNonlinearParts,
  type ContextValues,
  type PreviewAdjustment,
} from './adapt';
import { exposeInteractions, type AccessWords } from './access';
import { exposeChoices } from './choice-roles';
import { clickToPlace } from './click-place';
import {
  abortPendingNavigation,
  endAttemptOn,
  guardOutcomeProcessing,
  listenToTest,
  readTestOutcomes,
  unknownInOutcomeProcessing,
} from './compat';
import type { PlayerFeedback, PlayerResult } from './index';
import { DEFAULT_INPUT_NAMES, nameInputs, syncSliders, type InputNames } from './names';
import { ensureStyles, loadPreviewRenderer } from './renderer';
import { narrowViews, type NotShownForView } from './view';
import { placeStimuli, type StimulusContent } from './stimulus';

/** What the caller knows of one item reference of the copy. */
export interface PreviewTestItem {
  /** Values from outside the item (see `PreviewOptions.contextValues`). */
  contextValues?: ContextValues;
  /** The shared texts of the item: per stimulus ref, its identifier and the stimulus as XML. */
  stimuli?: ReadonlyArray<{ refIdentifier: string; xml: string }>;
}

export interface PreviewTestOptions {
  /** The shuffle seed of the player (`QTI_CONTEXT.seed`): it shuffles the choices in an item. */
  seed: string;
  testIdentifier?: string;
  /** Per item reference identifier. */
  items?: Readonly<Record<string, PreviewTestItem>>;
  inputNames?: InputNames;
  /** As for one item (`PreviewOptions.accessWords`). */
  accessWords?: AccessWords;
  /** The player moved to an item (after it is shown); `skipped`: what it passed over on the way. */
  onPosition?: (position: TestPlayerPosition, skipped: readonly string[]) => void;
  /** The player has no item left (a branch to EXIT_TEST, or past the last item). */
  onEnd?: (skipped: readonly string[]) => void;
  /** The player could not navigate or load an item. */
  onError?: (message: string) => void;
}

/** Where the student is in the player. */
export interface TestPlayerPosition {
  item: string;
  part: string | null;
  section: string | null;
}

/** Test outcomes after the player's outcome processing. */
export interface TestPlayerOutcomes {
  ok: boolean;
  error?: string;
  /**
   * Elements of the test's outcome processing the player does not know (no custom element of that
   * name), in document order; set when it stopped. Such as `qti-outcome-maximum` in 9.6.2
   * (citolab-issues.md, 12).
   */
  unknown?: string[];
  values: Record<string, string | string[] | null>;
}

/** One test in the player. */
export interface PreviewTest {
  /** Item reference identifiers in the order of the copy. */
  readonly items: readonly string[];
  /** The item shown now; `null` before the first and after the end. */
  position(): TestPlayerPosition | null;
  /** The answers of the item shown now, per response identifier. */
  responses(): Record<string, string[]>;
  /** Ends the attempt at the item shown now: the player runs its response processing. */
  endAttempt(): PlayerResult;
  /** What the copy of the item shown now got changed (context variables, see `adapt.ts`). */
  adjustments(): readonly PreviewAdjustment[];
  /**
   * What the student does not see, because it is for another audience: in the test itself and in
   * the item shown now (see `view.ts`).
   */
  notShown(): readonly NotShownForView[];
  /** To the item after this one: the player applies branch rules and pre-conditions. */
  next(): void;
  /** To an item by identifier (the student picks it in a nonlinear part). */
  goTo(item: string): void;
  /** Runs the test's outcome processing in the player and returns the test outcomes. */
  outcomes(): TestPlayerOutcomes;
  /** Identifiers of the test feedback that applies now, for `access` (run `outcomes()` first). */
  feedback(access: 'atEnd' | 'during'): string[];
  dispose(): void;
}

/** The parts of Citolab's elements this adapter uses. */
interface PlayerVariable {
  identifier: string;
  value: string | string[] | null;
  type: string;
}
interface PlayerItem extends HTMLElement {
  variables: PlayerVariable[];
  processResponse(countNumAttempts?: boolean, reportValidityAfterScoring?: boolean): boolean;
}
interface PlayerItemRef extends HTMLElement {
  identifier?: string;
}
interface ItemTransformer {
  fn(fn: (doc: XMLDocument) => void): ItemTransformer;
}
interface PlayerTest extends HTMLElement {
  navigate: 'item' | 'section' | null;
  qtiContext: unknown;
  sessionContext?: {
    navItemRefId?: string | null;
    navPartId?: string | null;
    navSectionId?: string | null;
  };
  /** 9.x only; 10.0 has `getOutcome()` (see `compat.ts`). */
  testContext?: {
    testOutcomeVariables?: Array<{ identifier: string; value: string | string[] | null }>;
  };
  getOutcome?(
    identifier: string,
  ): { value: string | string[] | number | boolean | null } | null | undefined;
  _testElement?: HTMLElement;
  postLoadTransformCallback:
    ((transformer: ItemTransformer, itemRef: PlayerItemRef) => ItemTransformer) | null;
  navigateTo(type: 'item' | 'section', id?: string): void;
  outcomeProcessing(): boolean;
  getTestFeedback(access?: 'atEnd' | 'during'): Element[];
}
interface PlayerContainer extends HTMLElement {
  testXML: string | null;
}

const BUILT_IN_RESPONSES = new Set(['numAttempts', 'duration']);
const FEEDBACK_KINDS = {
  'qti-modal-feedback': 'modal',
  'qti-feedback-block': 'block',
  'qti-feedback-inline': 'inline',
} as const;
const START_LIMIT_MS = 15000;

/**
 * Renders the player copy of a test (`testXml`) in `host` and resolves when the first item is
 * shown (or the test turns out to have none). The caller's buttons drive it: there is no
 * navigation bar of the player's own, so every text is the editor's.
 */
export async function mountPreviewTest(
  host: HTMLElement,
  testXml: string,
  options: PreviewTestOptions,
): Promise<PreviewTest> {
  await loadPreviewRenderer();
  const { qtiTransformItem } = await import('@citolab/qti-components/qti-transformers');
  const doc = host.ownerDocument;
  await ensureStyles(doc);
  const names = options.inputNames ?? DEFAULT_INPUT_NAMES;

  // Per item: its shared texts as elements, and what its copy got changed.
  const stimuli = new Map<string, StimulusContent[]>();
  for (const [id, item] of Object.entries(options.items ?? {})) {
    const list: StimulusContent[] = [];
    for (const { refIdentifier, xml } of item.stimuli ?? []) {
      const root = qtiTransformItem()
        .parse(xml)
        .fn((d) => {
          for (const el of Array.from(d.querySelectorAll('qti-catalog-info'))) el.remove();
        })
        .htmlDoc()
        .querySelector('qti-assessment-stimulus');
      if (root) list.push({ refIdentifier, root });
    }
    stimuli.set(id, list);
  }
  const adjusted = new Map<string, PreviewAdjustment[]>();
  const hidden = new Map<string, NotShownForView[]>();

  const test = doc.createElement('qti-test') as unknown as PlayerTest;
  test.setAttribute('navigate', 'item');
  test.qtiContext = {
    QTI_CONTEXT: {
      testIdentifier: options.testIdentifier ?? '',
      candidateIdentifier: '',
      environmentIdentifier: 'editor',
      seed: options.seed,
    },
  };
  // The copy of each item, as for one item: context variables made outcomes, catalog cards out,
  // and the stimulus refs out (the player would fetch them and wait for them; they are placed below).
  test.postLoadTransformCallback = (transformer, itemRef) => {
    const id = itemRef.identifier ?? itemRef.getAttribute('identifier') ?? '';
    return transformer.fn((d) => {
      adjusted.set(id, adaptForPlayer(d, options.items?.[id]?.contextValues));
      hidden.set(id, narrowViews(d.documentElement));
      for (const el of Array.from(d.querySelectorAll('qti-catalog-info'))) el.remove();
      for (const el of Array.from(d.querySelectorAll('qti-assessment-stimulus-ref'))) el.remove();
    });
  };
  const navigation = doc.createElement('test-navigation');
  const container = doc.createElement('test-container') as PlayerContainer;
  navigation.append(container);
  test.append(navigation);

  let current: TestPlayerPosition | null = null;
  let skippedSince: string[] = [];
  let ended = false;
  // WCAG 2.1.1, 4.1.2: roles, names and keys of the interactions of the item shown now.
  let stopChoiceRoles: (() => void) | undefined;
  let stopAccess: (() => void) | undefined;
  let started: ((ok: boolean, message?: string) => void) | null = null;

  const refs = (): PlayerItemRef[] =>
    Array.from(test._testElement?.querySelectorAll<PlayerItemRef>('qti-assessment-item-ref') ?? []);
  const idOf = (ref: PlayerItemRef): string =>
    ref.identifier ?? ref.getAttribute('identifier') ?? '';
  const activeItem = (): PlayerItem | null => {
    const id = current?.item;
    if (!id) return null;
    const ref = refs().find((r) => idOf(r) === id);
    return ref?.querySelector<PlayerItem>('qti-assessment-item') ?? null;
  };

  const onSkipped = (e: Event): void => {
    const ids = (e as CustomEvent<{ ids?: string[] } | null>).detail?.ids ?? [];
    skippedSince.push(...ids);
  };
  const onNavigated = (e: Event): void => {
    const detail = (e as CustomEvent<{ type?: string; id?: string } | null>).detail;
    if (detail?.type !== 'item' || !detail.id) return;
    const ref = refs().find((r) => idOf(r) === detail.id);
    current = {
      item: detail.id,
      part: ref?.closest('qti-test-part')?.getAttribute('identifier') ?? null,
      section: ref?.closest('qti-assessment-section')?.getAttribute('identifier') ?? null,
    };
    const item = activeItem();
    if (item) {
      placeStimuli(item, stimuli.get(detail.id) ?? []);
      nameInputs(item, names);
      syncSliders(item, names);
      stopChoiceRoles?.();
      stopChoiceRoles = exposeChoices(item, options.accessWords);
      stopAccess?.();
      stopAccess = exposeInteractions(item, options.accessWords);
    }
    const skipped = skippedSince;
    skippedSince = [];
    if (started) {
      started(true);
      started = null;
    }
    options.onPosition?.(current, skipped);
  };
  const end = (): void => {
    if (ended) return;
    ended = true;
    current = null;
    const skipped = skippedSince;
    skippedSince = [];
    if (started) {
      started(true);
      started = null;
    }
    options.onEnd?.(skipped);
  };
  const onEnd = (): void => {
    // The skipped list comes in its own event right after; let it arrive first.
    queueMicrotask(end);
  };
  const onFailed = (e: Event): void => {
    const message =
      (e as CustomEvent<{ message?: string } | null>).detail?.message ?? 'navigation failed';
    if (started) {
      started(false, message);
      started = null;
    }
    options.onError?.(message);
  };
  const onResponse = (): void => {
    const item = activeItem();
    if (item) syncSliders(item, names);
  };
  const stopListening = listenToTest(test, {
    skipped: onSkipped,
    navigated: onNavigated,
    endReached: onEnd,
    navigationFailed: onFailed,
  });
  // In the capture phase: the player's item stops the event on its way up.
  test.addEventListener('qti-interaction-response', onResponse, true);
  // 10.0 runs the test's outcome processing itself after every item; an error there is reported
  // like one of ours instead of escaping as an uncaught error of the page.
  const processing = guardOutcomeProcessing(test, (message) => options.onError?.(message));

  const ready = new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      started = null;
      reject(new Error('The player showed no question.'));
    }, START_LIMIT_MS);
    started = (ok, message) => {
      clearTimeout(timer);
      if (ok) resolve();
      else reject(new Error(message));
    };
  });
  // The test's own blocks get the same narrowing as the items' (citolab-issues issue 22); a test
  // without `view` goes to the player as it is.
  const testDoc =
    /\sview="/.test(testXml) || /navigation-mode="nonlinear"/.test(testXml)
      ? new DOMParser().parseFromString(testXml, 'application/xml')
      : null;
  const testHidden = testDoc ? narrowViews(testDoc.documentElement) : [];
  if (testDoc) dropRulesOfNonlinearParts(testDoc.documentElement);
  // Before it connects: `test-container` reads `testXML` in its connectedCallback, and its watcher
  // ignores a change before the first update.
  container.testXML = testDoc ? new XMLSerializer().serializeToString(testDoc) : testXml;
  host.replaceChildren(test);
  const stopClickToPlace = clickToPlace(host);
  const dispose = (): void => {
    stopListening();
    stopClickToPlace();
    stopChoiceRoles?.();
    stopAccess?.();
    test.removeEventListener('qti-interaction-response', onResponse, true);
    processing.restore();
    abortPendingNavigation(test);
    host.replaceChildren();
  };
  try {
    await ready;
  } catch (e) {
    dispose();
    throw e;
  }

  const variables = (): PlayerVariable[] => {
    const item = activeItem();
    if (!item || !current) return [];
    const added = new Set((adjusted.get(current.item) ?? []).map((a) => a.playerIdentifier));
    return item.variables.filter((v) => !added.has(v.identifier));
  };
  const feedbackOfItem = (): PlayerFeedback[] =>
    Array.from(
      activeItem()?.querySelectorAll<HTMLElement & { showStatus?: string }>(
        Object.keys(FEEDBACK_KINDS).join(','),
      ) ?? [],
    ).map((el) => ({
      kind: FEEDBACK_KINDS[el.localName as keyof typeof FEEDBACK_KINDS],
      outcomeIdentifier: el.getAttribute('outcome-identifier') ?? '',
      identifier: el.getAttribute('identifier') ?? '',
      shown: el.showStatus === 'on',
    }));

  return {
    items: refs().map(idOf),
    position: () => current,
    adjustments: () => (current ? (adjusted.get(current.item) ?? []) : []),
    notShown: () => [...testHidden, ...(current ? (hidden.get(current.item) ?? []) : [])],
    responses() {
      const out: Record<string, string[]> = {};
      for (const v of variables()) {
        if (v.type !== 'response' || BUILT_IN_RESPONSES.has(v.identifier)) continue;
        out[v.identifier] = v.value === null ? [] : Array.isArray(v.value) ? v.value : [v.value];
      }
      return out;
    },
    endAttempt() {
      const item = activeItem();
      let ok = true;
      let error: string | undefined;
      try {
        if (!item) throw new Error('No question is shown.');
        endAttemptOn(item);
      } catch (e) {
        ok = false;
        error = e instanceof Error ? e.message : String(e);
      }
      const outcomes: PlayerResult['outcomes'] = {};
      let numAttempts: number | null = null;
      for (const v of variables()) {
        if (v.type === 'outcome') outcomes[v.identifier] = v.value;
        if (v.identifier === 'numAttempts' && typeof v.value === 'string')
          numAttempts = Number(v.value);
      }
      return {
        ok,
        ...(error === undefined ? {} : { error }),
        outcomes,
        numAttempts,
        feedback: feedbackOfItem(),
      };
    },
    next() {
      if (ended) return;
      const list = refs();
      const at = list.findIndex((r) => idOf(r) === current?.item);
      const after = list[at + 1];
      // `test-next` of the player stops at the end of a test part; the request goes to the test
      // itself, which applies the rules of a linear part on the way (citolab-issues.md).
      if (at < 0 || !after) end();
      else test.navigateTo('item', idOf(after));
    },
    goTo(item) {
      if (!ended) test.navigateTo('item', item);
    },
    outcomes() {
      let ok = true;
      let error: string | undefined;
      let unknown: string[] = [];
      try {
        processing.run();
      } catch (e) {
        ok = false;
        error = e instanceof Error ? e.message : String(e);
        // The player reads the outcome processing from its test element (9.6.2: `_testElement`).
        unknown = unknownInOutcomeProcessing(test._testElement ?? test);
      }
      return {
        ok,
        ...(error === undefined ? {} : { error }),
        ...(unknown.length ? { unknown } : {}),
        values: readTestOutcomes(test),
      };
    },
    feedback(access) {
      try {
        return test.getTestFeedback(access).map((f) => f.getAttribute('identifier') ?? '');
      } catch {
        return [];
      }
    },
    dispose,
  };
}
