// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { focusSoon } from './focus';

// A retry that waits for a frame must not throw once the page is gone: a test environment torn
// down while focusSoon still waited gave "requestAnimationFrame is not defined" (lead 2026-12-12).
describe('focusSoon after the page is gone', () => {
  const raf = globalThis.requestAnimationFrame;
  afterEach(() => {
    globalThis.requestAnimationFrame = raf;
    vi.useRealTimers();
  });

  it('stops quietly when frames are no longer there', () => {
    vi.useFakeTimers();
    const find = vi.fn(() => null);
    focusSoon(find);
    expect(find).toHaveBeenCalledTimes(1);
    // @ts-expect-error: the environment takes it away on teardown
    delete globalThis.requestAnimationFrame;
    expect(() => vi.advanceTimersByTime(200)).not.toThrow();
    expect(find).toHaveBeenCalledTimes(1);
  });

  it('still focuses an element that comes a moment later', () => {
    vi.useFakeTimers();
    const button = document.createElement('button');
    focusSoon(() => (button.isConnected ? button : null));
    document.body.append(button);
    vi.advanceTimersByTime(60);
    expect(document.activeElement).toBe(button);
    button.remove();
  });
});
