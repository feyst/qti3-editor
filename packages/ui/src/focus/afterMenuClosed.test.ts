import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runAfterMenuClosed } from './afterMenuClosed';

function openMenu(): HTMLElement {
  const menu = document.createElement('div');
  menu.className = 'qe-menu qe-menu-popover';
  document.body.append(menu);
  return menu;
}

const frames = (n: number) => {
  for (let i = 0; i < n; i += 1) vi.advanceTimersToNextFrame();
};

describe('runAfterMenuClosed', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'performance'] });
  });
  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  it('waits for a menu that needs more than two frames to close, and one frame more', () => {
    const menu = openMenu();
    const action = vi.fn();
    runAfterMenuClosed(action);
    frames(5);
    expect(action).not.toHaveBeenCalled();
    menu.remove();
    frames(1);
    expect(action).not.toHaveBeenCalled();
    frames(1);
    expect(action).toHaveBeenCalledTimes(1);
  });

  it('runs the action before the key that follows it, and only once', () => {
    openMenu();
    const action = vi.fn();
    runAfterMenuClosed(action);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
    expect(action).toHaveBeenCalledTimes(1);
    frames(200);
    expect(action).toHaveBeenCalledTimes(1);
  });

  it('runs the action when the menu never closes', () => {
    openMenu();
    const action = vi.fn();
    runAfterMenuClosed(action);
    frames(200);
    expect(action).toHaveBeenCalledTimes(1);
  });
});
