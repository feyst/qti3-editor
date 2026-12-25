// @vitest-environment jsdom
// abortPendingNavigation uses a part of Citolab's test player that is no public API. This goes red
// when an upgrade of qti-components changes how a navigation waits or how it is aborted.
import { beforeAll, describe, expect, it } from 'vitest';
import { abortPendingNavigation } from './compat';
import { loadPreviewRenderer } from './renderer';

interface Navigating extends Element {
  _activeController: AbortController | null;
  _navigationId: number;
  _waitForLoadingComplete(navigationId: number, controller: AbortController): Promise<void>;
}

beforeAll(async () => {
  await loadPreviewRenderer();
}, 60_000);

describe('a player test taken off the page while it loads an item', () => {
  it('stops waiting for the item', async () => {
    const test = document.createElement('qti-test') as unknown as Navigating;
    const controller = new AbortController();
    test._activeController = controller;
    let waiting = true;
    const wait = test._waitForLoadingComplete(test._navigationId, controller).then(() => {
      waiting = false;
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(waiting).toBe(true);
    abortPendingNavigation(test);
    await wait;
    expect(waiting).toBe(false);
  });
});
