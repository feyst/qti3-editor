/**
 * What the adapter needs from `@citolab/qti-components` 10.0 (pinned; tried with 10.0.0-next.106,
 * see `native.test.ts`, which asks the real player for each of these). The 9.x ways are gone:
 *
 * - the test notifications are `qc-test-*` (9.x: `cito-test-*`);
 * - a host reads a test outcome with `getOutcome(identifier)` (9.x: `testContext`, which `qti-test`
 *   no longer has);
 * - the item's `processResponse()` is internal; a host ends an attempt with `endAttempt()` on the
 *   `qti-item` that wraps the item (it calls `processResponse()` itself);
 * - the test runs its outcome processing itself after every item of an individual part, so an
 *   error there (issue 12: `qti-outcome-maximum` is not implemented) no longer comes from our own
 *   call but from inside the player.
 */
import { parseXsBoolean } from '@qti3-editor/qti-model';

/** The four test notifications the adapter listens to. */
export const TEST_NOTIFICATIONS = {
  skipped: 'qc-test-items-skipped',
  navigated: 'qc-test-navigated',
  endReached: 'qc-test-end-reached',
  navigationFailed: 'qc-test-navigation-failed',
} as const;

/** Listens to each notification; the returned function stops listening. */
export function listenToTest(
  target: EventTarget,
  handlers: { [K in keyof typeof TEST_NOTIFICATIONS]: (e: Event) => void },
): () => void {
  const added: Array<[string, (e: Event) => void]> = [];
  for (const key of Object.keys(TEST_NOTIFICATIONS) as Array<keyof typeof TEST_NOTIFICATIONS>) {
    const type = TEST_NOTIFICATIONS[key];
    const listener = (e: Event): void => {
      handlers[key](e);
    };
    target.addEventListener(type, listener);
    added.push([type, listener]);
  }
  return () => {
    for (const [type, listener] of added) target.removeEventListener(type, listener);
  };
}

/** What the adapter reads of `qti-test` for its outcomes. */
export interface OutcomeSource {
  getOutcome?(
    identifier: string,
  ): { value: string | string[] | number | boolean | null } | null | undefined;
  _testElement?: Element;
}

/** The test outcomes: per declared outcome of the test, through `getOutcome()`. */
export function readTestOutcomes(test: OutcomeSource): Record<string, string | string[] | null> {
  const values: Record<string, string | string[] | null> = {};
  if (typeof test.getOutcome !== 'function') return values;
  for (const d of Array.from(
    test._testElement?.querySelectorAll('qti-outcome-declaration') ?? [],
  )) {
    const id = d.getAttribute('identifier');
    if (!id) continue;
    const value = test.getOutcome(id)?.value;
    values[id] =
      value === undefined || value === null
        ? null
        : Array.isArray(value)
          ? value.map(String)
          : String(value);
  }
  return values;
}

/**
 * An outcome value of the player as the lexical values of the editor. A container that
 * `qti-multiple` built from another container comes back nested, and with whole variables
 * (`{ value, ... }`) as members: shown as "[object Object]" (walkthrough adaptive P3). The members
 * are flattened (info§5.95: a container in `qti-multiple` adds its values) and read by value.
 */
export function outcomeValue(value: unknown): string | string[] | null {
  if (value === null || value === undefined) return null;
  if (!Array.isArray(value)) {
    if (typeof value === 'object') return 'value' in value ? outcomeValue(value.value) : null;
    if (typeof value === 'string') return value;
    return typeof value === 'number' || typeof value === 'boolean' ? String(value) : null;
  }
  return value.flatMap((member: unknown) => {
    const v = outcomeValue(member);
    return v === null ? [] : Array.isArray(v) ? v : [v];
  });
}

/**
 * Ends the navigation a player test is still working on. 9.x waits for the item of a navigation by
 * looking every 10 ms until it is loaded or the navigation is aborted, and aborts only for a next
 * navigation: a test taken off the page in between kept looking for as long as the app ran.
 * `_activeController` is no public API; `navigation.internals.test.ts` guards it.
 */
export function abortPendingNavigation(test: Element): void {
  (test as { _activeController?: AbortController | null })._activeController?.abort();
}

/** What the adapter calls on an item to end an attempt. */
export interface AttemptTarget extends Element {
  processResponse(countNumAttempts?: boolean, reportValidityAfterScoring?: boolean): boolean;
}
interface ItemHost extends Element {
  endAttempt?(): boolean;
}

/**
 * Ends an attempt the way the player asks a host to: `endAttempt()` on the `qti-item` around the
 * item when there is one that has it, else the item's own `processResponse()` (a bare item, which
 * is all `qti-item.endAttempt()` does as well).
 */
export function endAttemptOn(item: AttemptTarget): void {
  const host = item.closest<ItemHost>('qti-item');
  if (host && typeof host.endAttempt === 'function') host.endAttempt();
  else item.processResponse();
}

/**
 * Presses a `qti-end-attempt-interaction` as the candidate does: its `end-attempt` event, which the
 * item (9.x and 10.0) answers by setting that response to true and running response processing.
 * The item runs it inside its event listener, where an error does not reach the caller; it is
 * caught here from the window and thrown again, so a failing run is reported like any other.
 * Returns false when there is no such interaction.
 */
export function pressEndAttempt(host: Element, responseIdentifier: string): boolean {
  const button = Array.from(host.querySelectorAll('qti-end-attempt-interaction')).find(
    (el) => el.getAttribute('response-identifier') === responseIdentifier,
  );
  if (!button) return false;
  const view = host.ownerDocument.defaultView;
  let failure: Error | undefined;
  const onError = (e: ErrorEvent): void => {
    failure ??= e.error instanceof Error ? e.error : new Error(e.message);
    e.preventDefault();
  };
  view?.addEventListener('error', onError);
  try {
    button.dispatchEvent(
      new CustomEvent('end-attempt', {
        bubbles: true,
        composed: true,
        // info§5.45.3: a button with count-attempt="false" ends an attempt that does not count, as
        // in the editor's engine (item-session.ts); the player reads this from the event.
        detail: {
          responseIdentifier,
          countAttempt: parseXsBoolean(button.getAttribute('count-attempt')) !== false,
        },
      }),
    );
  } finally {
    view?.removeEventListener('error', onError);
  }
  if (failure !== undefined) throw failure;
  return true;
}

/** What the adapter guards of `qti-test`. */
export interface OutcomeProcessor {
  outcomeProcessing(): boolean;
}

/**
 * Catches an error of the test's outcome processing, also when the player runs it itself (10.0
 * does after every item). The method is replaced on this one element only; the player calls it as
 * `this.outcomeProcessing()`, so its own runs pass through here. Each different message is
 * reported once. `run()` calls the original and lets its error through, for the caller that asks
 * for the outcomes and reports the error itself.
 */
export function guardOutcomeProcessing(
  test: OutcomeProcessor,
  report: (message: string) => void,
): { run(): boolean; restore(): void } {
  const original = test.outcomeProcessing.bind(test);
  const seen = new Set<string>();
  const guarded = (): boolean => {
    try {
      return original();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (!seen.has(message)) {
        seen.add(message);
        report(message);
      }
      return false;
    }
  };
  Object.defineProperty(test, 'outcomeProcessing', {
    value: guarded,
    configurable: true,
    writable: true,
  });
  return {
    run: original,
    restore: () => {
      Reflect.deleteProperty(test, 'outcomeProcessing');
    },
  };
}

/**
 * Names of the elements in the test's outcome processing that the player has no custom element for:
 * evaluating one stops outcome processing with "e.calculate is not a function" (citolab-issues.md,
 * 12: `qti-outcome-maximum` in 9.6.2).
 */
export function unknownInOutcomeProcessing(test: Element): string[] {
  const registry = test.ownerDocument.defaultView?.customElements ?? null;
  if (!registry) return [];
  const names = new Set<string>();
  for (const el of test.querySelectorAll('qti-outcome-processing *')) {
    const name = el.localName;
    if (name.startsWith('qti-') && registry.get(name) === undefined) names.add(name);
  }
  return [...names];
}
