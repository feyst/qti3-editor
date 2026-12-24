// Waiting for the app to be done instead of waiting a fixed time. Every page of a test counts the
// timers and animation frames the app has asked for and not yet run (installed by fixtures.ts before the
// app starts); `waitForIdle` waits until none is left and two frames have passed. "A moment later" in the app (a check after
// typing, an announcement after an action, focus that is put back a few frames after a dialog) is then
// over, also on a busy machine where a fixed wait is sometimes too short and always too long.
import { expect, type Page } from '@playwright/test';

/** Timers of at most this delay are work the app still has to do; longer ones (a fade, a reminder) are not. */
const SHORT = 2_000;

/** Runs in the page before the app (`page.addInitScript`). */
export function trackTimers(short: number): void {
  const w = window as unknown as { __qeTimers?: Set<number> };
  if (w.__qeTimers) return;
  const open = new Set<number>();
  w.__qeTimers = open;
  const set = window.setTimeout.bind(window);
  const clear = window.clearTimeout.bind(window);
  window.setTimeout = ((handler: TimerHandler, delay?: number, ...args: unknown[]) => {
    const ms = typeof delay === 'number' ? delay : 0;
    let id = 0;
    const run = (...a: unknown[]) => {
      open.delete(id);
      if (typeof handler === 'function') (handler as (...x: unknown[]) => void)(...a);
      // A string handler is not used by the app (and blocked by its CSP).
    };
    id = set(run, ms, ...args);
    if (ms <= short) open.add(id);
    return id;
  }) as typeof window.setTimeout;
  window.clearTimeout = ((id?: number) => {
    if (id !== undefined) open.delete(id);
    clear(id);
  }) as typeof window.clearTimeout;
  // A chain of frames is work too (focus that is held for a few frames after a dialog). Frame ids
  // and timer ids are separate counters: they are kept apart by a sign.
  const frame = window.requestAnimationFrame.bind(window);
  const cancelFrame = window.cancelAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback: FrameRequestCallback) => {
    const id = frame((time) => {
      open.delete(-id);
      callback(time);
    });
    open.add(-id);
    return id;
  };
  window.cancelAnimationFrame = (id: number) => {
    open.delete(-id);
    cancelFrame(id);
  };
}

export const SHORT_TIMER = SHORT;

/** Waits until the app has no short timer or frame left and two frames have passed after that. */
export async function waitForIdle(page: Page): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            new Promise<number>((done) => {
              requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                  done((window as unknown as { __qeTimers?: Set<number> }).__qeTimers?.size ?? 0);
                });
              });
            }),
        ),
      { message: 'the app keeps setting timers: it does not come to rest', timeout: 15_000 },
    )
    .toBe(0);
}
