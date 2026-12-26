/**
 * Preview renderer based on Citolab qti-components (ADR 0001).
 *
 * This is the only package allowed to import `@citolab/*` (ADR 0003): the library is
 * GPL-3.0-only, so it is loaded lazily and kept out of the MIT-only packages.
 *
 * Nothing here talks to the network: the item is handed over as XML text and rendered in the
 * page. Files the item refers to are not resolved here: the caller does that (pictures and sound
 * in the XML, PCI modules through `PreviewOptions.pci`).
 */

import { exposeInteractions, type AccessWords } from './access';
import { exposeChoices } from './choice-roles';
import { clickToPlace } from './click-place';
import { expandTemplateValues, type TemplateExpansion } from './template-values';
import {
  adaptForPlayer,
  type ContextValues,
  type PciOptions,
  type PreviewAdjustment,
} from './adapt';
import { endAttemptOn, outcomeValue, pressEndAttempt } from './compat';
import { DEFAULT_INPUT_NAMES, nameInputs, syncSliders, type InputNames } from './names';
import { applySolution, restoreAnswers } from './solution';
import { placeStimuli, type PlacedStimulus, type StimulusContent } from './stimulus';
import { ensureStyles, loadPreviewRenderer } from './renderer';
import { pciForPlayer } from './pciSandbox';
import { applyView, type NotShownForView } from './view';

export {
  expandTemplateValues,
  type TemplateExpansion,
  type TemplateVariable,
} from './template-values';
export {
  adaptForPlayer,
  type ContextValues,
  type PciOptions,
  type PreviewAdjustment,
} from './adapt';
export { DEFAULT_INPUT_NAMES, type InputNames } from './names';
export { DEFAULT_ACCESS_WORDS, type AccessWords } from './access';
export { type PlacedStimulus } from './stimulus';
export { loadPreviewRenderer } from './renderer';
export {
  moduleDataUrl,
  PCI_FRAME_CSP,
  PCI_FRAME_SANDBOX,
  PCI_FRAME_WEB_FILE,
  pciFramePage,
  pciFrameWebPage,
  pciSandboxReady,
  setPciFramePage,
} from './pciSandbox';
export { applyView, CANDIDATE_VIEW, narrowViews, type NotShownForView } from './view';
export {
  mountPreviewTest,
  type PreviewTest,
  type PreviewTestItem,
  type PreviewTestOptions,
  type TestPlayerOutcomes,
  type TestPlayerPosition,
} from './test';

/** Custom element that renders a single QTI assessment item. */
export const PREVIEW_ITEM_ELEMENT = 'qti-assessment-item';

/** A feedback element of the item as the player has it after an attempt. */
export interface PlayerFeedback {
  kind: 'modal' | 'block' | 'inline';
  outcomeIdentifier: string;
  identifier: string;
  shown: boolean;
}

/** What the player reports after an attempt. Values are lexical, as the player keeps them. */
export interface PlayerResult {
  /** False when the player threw while processing; `error` then says what. */
  ok: boolean;
  error?: string;
  outcomes: Record<string, string | string[] | null>;
  numAttempts: number | null;
  feedback: PlayerFeedback[];
}

export interface PreviewOptions {
  /**
   * Values from outside the item: per context variable, and per field of QTI_CONTEXT as
   * `QTI_CONTEXT.<field>`. Without an entry a context variable keeps its own default.
   */
  contextValues?: ContextValues;
  /** What happens with a custom question (PCI). Without it nothing of the module runs. */
  pci?: PciOptions;
  /**
   * The shared texts of the item (info§7.6): per `qti-assessment-stimulus-ref`, in document order,
   * its identifier and the stimulus document of the package as XML. The player is never left to
   * load one itself (see `stimulus.ts`).
   */
  stimuli?: ReadonlyArray<{ refIdentifier: string; xml: string }>;
  /**
   * The words for an input the item gives no name: a text entry, long answer, slider or upload
   * without a prompt (see `names.ts`). Without them the English defaults are used.
   */
  inputNames?: InputNames;
  /** The words for the choices, places and keys the player does not name itself (see `access.ts`). */
  accessWords?: AccessWords;
  /**
   * The audience the item is shown to (info§5.120.2); elements with a `view` that does not name
   * it stay hidden. Default: `candidate`, a student.
   */
  view?: string;
  /**
   * The candidate pressed a `qti-end-attempt-interaction` (info§5.45). Without it the player ends
   * the attempt itself and the host never hears of it. With it the player does nothing on its own:
   * the host ends the attempt with `endAttempt({ pressed })`, so that its own engine runs the same
   * attempt.
   */
  onPress?: (responseIdentifier: string) => void;
}

/** One item rendered by the player. */
export interface PreviewItem {
  /** What was changed in the copy the player got, so that it can run the item (see `adapt.ts`). */
  readonly adjustments: readonly PreviewAdjustment[];
  /** Template values written into formulas and object parameters after the render (see `template-values.ts`). */
  readonly templateExpansions: readonly TemplateExpansion[];
  /** Where each shared text that was handed over shows (see `stimulus.ts`). */
  readonly stimuli: readonly PlacedStimulus[];
  /** What the preview does not show, because it is for another audience (see `view.ts`). */
  readonly notShown: readonly NotShownForView[];
  /** The candidate's answers now, per response identifier; an empty list is "no answer". */
  responses(): Record<string, string[]>;
  /** Response identifiers of the interactions the player calls not valid (min-choices, …). */
  invalid(): string[];
  /**
   * Ends the attempt: the player runs its own response processing. With `pressed`, the attempt
   * ends by that `qti-end-attempt-interaction`, as when the candidate presses it: its response is
   * true, and the other end-attempt responses are false (info§5.45).
   */
  endAttempt(options?: { pressed?: string }): PlayerResult;
  /**
   * Shows and hides each feedback element as the caller decides, in document order (blocks, inline
   * and modal together). For the state the player does not know: after the last attempt with
   * show-feedback off, integrated feedback follows the default values of the outcomes, so an
   * element can stay visible (info§7.19.2, §7.19.3). A list of another length changes nothing.
   */
  showFeedback(shown: readonly boolean[]): void;
  /**
   * The solution state (info§2.2.1): the answers in the interactions are "temporarily replaced by
   * the correct values" given per response identifier (one string per value of a container).
   * `null` puts the candidate's own answers back. Returns the response identifiers whose
   * interaction holds the value afterwards (it is read back); the caller shows the others in its
   * own words.
   */
  showSolution(correct: Readonly<Record<string, readonly string[]>> | null): string[];
  /** Removes the item from the host. */
  dispose(): void;
}

/** The parts of Citolab's item element this adapter uses. */
interface PlayerVariable {
  identifier: string;
  value: string | string[] | null;
  type: string;
  mathVariable?: boolean;
  paramVariable?: boolean;
}
interface PlayerItemElement extends HTMLElement {
  variables: PlayerVariable[];
  processResponse(countNumAttempts?: boolean, reportValidityAfterScoring?: boolean): boolean;
  updateResponseVariable?(identifier: string, value: string | string[] | null): void;
  updateComplete?: Promise<unknown>;
}
interface PlayerInteractionElement extends HTMLElement {
  updateComplete?: Promise<unknown>;
  validate?: () => boolean;
  response?: string | string[] | null;
}
interface PlayerFeedbackElement extends HTMLElement {
  showStatus?: string;
}

const BUILT_IN_RESPONSES = new Set(['numAttempts', 'duration']);
const FEEDBACK_KINDS = {
  'qti-modal-feedback': 'modal',
  'qti-feedback-block': 'block',
  'qti-feedback-inline': 'inline',
} as const;

/**
 * The player runs the template processing a moment after the first render, so the template values
 * are not there yet when `updateComplete` resolves. The player says when it is done with the
 * event `qti-template-processing-complete` (bubbling, composed; it is also sent when a rule
 * failed). `listen` is called before the item is placed in the page, because the event can come
 * before `updateComplete` resolves; `done()` then resolves at once. The time limit is only for an
 * item whose processing never starts (the player threw before it): the preview goes on without
 * the values instead of hanging.
 */
const TEMPLATE_EVENT = 'qti-template-processing-complete';
const TEMPLATE_LIMIT_MS = 5000;
/** Sent by an interaction when the candidate changed its answer (bubbling, composed). */
const RESPONSE_EVENT = 'qti-interaction-response';
/** Sent by a stimulus ref when it connects; cancelling it stops the player from loading the href. */
const STIMULUS_REF_EVENT = 'qti-assessment-stimulus-ref-connected';

function listenForTemplateProcessing(host: HTMLElement): { done(): Promise<void>; stop(): void } {
  let finished = false;
  let notify: (() => void) | undefined;
  const on = (): void => {
    finished = true;
    notify?.();
  };
  host.addEventListener(TEMPLATE_EVENT, on);
  return {
    done: () =>
      finished || !host.querySelector('qti-template-processing')
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            const timer = setTimeout(resolve, TEMPLATE_LIMIT_MS);
            notify = () => {
              clearTimeout(timer);
              resolve();
            };
          }),
    stop: () => {
      host.removeEventListener(TEMPLATE_EVENT, on);
    },
  };
}

/**
 * Renders one item in `host` with the Citolab player and returns a handle to read the answers
 * and to end the attempt. `xml` is the item as the editor would save it; it is parsed into a copy
 * for the player, and only that copy is adapted.
 */
export async function mountPreviewItem(
  host: HTMLElement,
  xml: string,
  options: PreviewOptions = {},
): Promise<PreviewItem> {
  await loadPreviewRenderer();
  const { qtiTransformItem } = await import('@citolab/qti-components/qti-transformers');
  await ensureStyles(host.ownerDocument);
  let adjustments: PreviewAdjustment[] = [];
  const fragment = qtiTransformItem()
    .parse(xml)
    .fn((doc) => {
      // A module only runs in a sandboxed frame, from data: addresses (ADR 0071).
      adjustments = adaptForPlayer(doc, options.contextValues, pciForPlayer(options.pci));
    })
    // The player shows catalog cards as ordinary text; they are support content, not item text.
    .fn((doc) => {
      for (const el of Array.from(doc.querySelectorAll('qti-catalog-info'))) el.remove();
    })
    .htmlDoc();
  // The stimuli of the package, made into elements the same way as the item.
  const stimuli: StimulusContent[] = [];
  for (const { refIdentifier, xml: stimulusXml } of options.stimuli ?? []) {
    const root = qtiTransformItem()
      .parse(stimulusXml)
      .fn((doc) => {
        for (const el of Array.from(doc.querySelectorAll('qti-catalog-info'))) el.remove();
      })
      .htmlDoc()
      .querySelector('qti-assessment-stimulus');
    if (root) stimuli.push({ refIdentifier, root });
  }
  // The player would fetch the href of a stimulus ref; nothing here talks to the network.
  const keepOffline = (event: Event): void => {
    event.preventDefault();
  };
  host.addEventListener(STIMULUS_REF_EVENT, keepOffline);
  const processing = listenForTemplateProcessing(host);
  host.replaceChildren(fragment);
  const item = host.querySelector<PlayerItemElement>(PREVIEW_ITEM_ELEMENT);
  if (!item) {
    host.removeEventListener(STIMULUS_REF_EVENT, keepOffline);
    processing.stop();
    throw new Error('The player rendered no qti-assessment-item.');
  }
  try {
    await item.updateComplete;
    // An interaction that throws while it renders does not fail the item: the page would show a
    // Submit button and no question. Its own update promise says it, so the preview reports it.
    for (const el of Array.from(host.querySelectorAll<PlayerInteractionElement>('*'))) {
      if (!el.localName.endsWith('-interaction') || el.updateComplete === undefined) continue;
      await el.updateComplete;
    }
  } catch (e) {
    host.removeEventListener(STIMULUS_REF_EVENT, keepOffline);
    processing.stop();
    host.replaceChildren();
    throw new Error(
      `The player could not render the question: ${e instanceof Error ? e.message : String(e)}`,
      { cause: e },
    );
  }
  // info§2.3.3, §7.29.2: what the player leaves of math-variable and param-variable.
  try {
    await processing.done();
  } finally {
    processing.stop();
  }
  const templateExpansions = expandTemplateValues(host, item.variables);

  // WCAG 4.1.2: every input has a name, and a slider the value its role requires. A field that is
  // not rendered yet is named after the next render of its interaction.
  const inputNames = options.inputNames ?? DEFAULT_INPUT_NAMES;
  const late = nameInputs(host, inputNames) as PlayerInteractionElement[];
  if (late.length > 0) {
    for (const el of late) await el.updateComplete;
    nameInputs(host, inputNames);
  }
  const onResponse = (): void => {
    syncSliders(host, inputNames);
  };
  // In the capture phase: the player's item stops the event on its way up.
  host.addEventListener(RESPONSE_EVENT, onResponse, true);
  const stopChoiceRoles = exposeChoices(host, options.accessWords);
  const stopClickToPlace = clickToPlace(host);
  const stopAccess = exposeInteractions(host, options.accessWords);
  syncSliders(host, inputNames);
  // info§5.45: a pressed end-attempt button ends the attempt. The host hears of it first and ends
  // the attempt itself (`endAttempt({ pressed })`); the press made by `endAttempt` passes through.
  const buttons = (): string[] =>
    Array.from(host.querySelectorAll('qti-end-attempt-interaction')).map(
      (el) => el.getAttribute('response-identifier') ?? '',
    );
  let pressing = false;
  const onPress = (e: Event): void => {
    const id = (e as CustomEvent<{ responseIdentifier?: string } | null>).detail
      ?.responseIdentifier;
    if (pressing || !options.onPress || !id) return;
    e.stopImmediatePropagation();
    options.onPress(id);
  };
  host.addEventListener('end-attempt', onPress, true);
  const placedStimuli = placeStimuli(item, stimuli);
  const notShown = applyView(item, options.view);

  // The variables the copy got in place of context variables are not outcomes of the item.
  const added = new Set(adjustments.map((a) => a.playerIdentifier));
  const variables = (): PlayerVariable[] => item.variables.filter((v) => !added.has(v.identifier));
  const feedback = (): PlayerFeedback[] =>
    Array.from(
      host.querySelectorAll<PlayerFeedbackElement>(Object.keys(FEEDBACK_KINDS).join(',')),
    ).map((el) => ({
      kind: FEEDBACK_KINDS[el.localName as keyof typeof FEEDBACK_KINDS],
      outcomeIdentifier: el.getAttribute('outcome-identifier') ?? '',
      identifier: el.getAttribute('identifier') ?? '',
      shown: el.showStatus === 'on',
    }));

  // The candidate's own answers while the solution is shown, per interaction element.
  let own: ReadonlyMap<PlayerInteractionElement, string | string[] | null> = new Map();
  const interactions = (): PlayerInteractionElement[] =>
    Array.from(host.querySelectorAll<PlayerInteractionElement>('[response-identifier]')).filter(
      (el) => el.localName.endsWith('-interaction') && 'response' in el,
    );

  return {
    adjustments,
    templateExpansions,
    stimuli: placedStimuli,
    notShown,
    showSolution(correct) {
      restoreAnswers(own);
      own = new Map();
      if (correct === null) {
        syncSliders(host, inputNames);
        return [];
      }
      const result = applySolution(interactions(), correct);
      own = result.own;
      syncSliders(host, inputNames);
      return result.shown;
    },
    showFeedback(shown) {
      const els = Array.from(
        host.querySelectorAll<PlayerFeedbackElement>(Object.keys(FEEDBACK_KINDS).join(',')),
      );
      if (els.length !== shown.length) return;
      els.forEach((el, i) => {
        el.showStatus = shown[i] ? 'on' : 'off';
      });
    },
    responses() {
      const out: Record<string, string[]> = {};
      // An end-attempt response is no answer: it is true only for the attempt its button ends.
      const pressable = new Set(buttons());
      for (const v of variables()) {
        if (v.type !== 'response' || BUILT_IN_RESPONSES.has(v.identifier)) continue;
        if (pressable.has(v.identifier)) continue;
        out[v.identifier] = v.value === null ? [] : Array.isArray(v.value) ? v.value : [v.value];
      }
      return out;
    },
    invalid() {
      const out: string[] = [];
      for (const el of Array.from(host.querySelectorAll<PlayerInteractionElement>('*'))) {
        if (!el.localName.endsWith('-interaction') || typeof el.validate !== 'function') continue;
        if (!el.validate()) out.push(el.getAttribute('response-identifier') ?? '');
      }
      return out;
    },
    endAttempt(endOptions = {}) {
      let ok = true;
      let error: string | undefined;
      try {
        const by = endOptions.pressed;
        // The player keeps a pressed button true; per attempt only the button that ends it is
        // true, the others are false (info§5.45). Not as "false": this player keeps a boolean as
        // text, and `qti-not` of the text "false" is false. NULL is what the rules of the editor
        // read as "not pressed" (ADR 0029 §2a, the `qti-is-null` branch).
        for (const id of buttons()) item.updateResponseVariable?.(id, null);
        pressing = true;
        try {
          if (by === undefined || !pressEndAttempt(host, by)) endAttemptOn(item);
        } finally {
          pressing = false;
        }
      } catch (e) {
        // Seen with a qti-variable that points at a context variable or at nothing declared: the
        // player throws and leaves its outcomes empty.
        ok = false;
        error = e instanceof Error ? e.message : String(e);
      }
      const outcomes: PlayerResult['outcomes'] = {};
      let numAttempts: number | null = null;
      for (const v of variables()) {
        if (v.type === 'outcome') outcomes[v.identifier] = outcomeValue(v.value);
        if (v.identifier === 'numAttempts' && typeof v.value === 'string')
          numAttempts = Number(v.value);
      }
      return {
        ok,
        ...(error === undefined ? {} : { error }),
        outcomes,
        numAttempts,
        feedback: feedback(),
      };
    },
    dispose() {
      host.removeEventListener(STIMULUS_REF_EVENT, keepOffline);
      host.removeEventListener(RESPONSE_EVENT, onResponse, true);
      stopChoiceRoles();
      stopClickToPlace();
      stopAccess();
      host.removeEventListener('end-attempt', onPress, true);
      host.replaceChildren();
    },
  };
}
