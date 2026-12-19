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

// A retry must not take the focus from a field the author started typing in meanwhile (a Playwright
// fill under load typed the address of a learning goal into the goal's name field).
describe('focusSoon and an author who did not wait', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  it('leaves the focus in a text field that got it after the call', () => {
    vi.useFakeTimers();
    const typing = document.createElement('input');
    const target = document.createElement('input');
    document.body.append(typing);
    focusSoon(() => (target.isConnected ? target : null));
    typing.focus();
    document.body.append(target);
    vi.advanceTimersByTime(200);
    expect(document.activeElement).toBe(typing);
  });

  it('still focuses when the focus only left for the body', () => {
    vi.useFakeTimers();
    const target = document.createElement('input');
    focusSoon(() => (target.isConnected ? target : null));
    document.body.append(target);
    vi.advanceTimersByTime(200);
    expect(document.activeElement).toBe(target);
  });
});

// Start puts the focus on its first tile, but never over a focus the author has moved meanwhile.
describe('focusSoon and an abandoned search', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('stops without the fallback once the author has moved the focus', () => {
    vi.useFakeTimers();
    const tab = document.createElement('button');
    const other = document.createElement('button');
    const tile = document.createElement('button');
    document.body.append(tab, other);
    tab.focus();
    const fallback = vi.fn(() => true);
    focusSoon(
      () => (tile.isConnected ? tile : null),
      fallback,
      30,
      () => document.activeElement !== tab,
    );
    other.focus();
    document.body.append(tile);
    vi.advanceTimersByTime(5000);
    expect(document.activeElement).toBe(other);
    expect(fallback).not.toHaveBeenCalled();
    tab.remove();
    other.remove();
    tile.remove();
  });
});
