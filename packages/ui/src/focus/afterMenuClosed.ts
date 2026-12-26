/** How long an action waits for its menu at most, so that a menu that stays never swallows it. */
const MAX_WAIT_MS = 1000;

let flushWaiting: (() => void) | null = null;

/**
 * Runs the action of a menu item once the menu has left the page and given the focus back to its
 * button. An action that moves the focus itself (to the question it made) must come after that: a
 * menu that is still open takes the focus for the item under the pointer, and then hands it to its
 * button. How many frames a menu needs to close depends on how busy the page is, so this looks at the
 * page instead of counting frames.
 *
 * A key or a click that comes earlier (a slow frame, or a fast typist) first runs the action that
 * waits, so that the action never lands after the key that followed it.
 */
export function runAfterMenuClosed(action: () => void): void {
  flushWaiting?.();
  const menus = [...document.querySelectorAll('.qe-menu-popover')];
  const started = performance.now();
  let done = false;
  const run = () => {
    if (done) return;
    done = true;
    document.removeEventListener('keydown', run, true);
    document.removeEventListener('pointerdown', run, true);
    if (flushWaiting === run) flushWaiting = null;
    action();
  };
  const look = () => {
    if (done) return;
    if (menus.some((m) => m.isConnected) && performance.now() - started < MAX_WAIT_MS)
      requestAnimationFrame(look);
    // The focus goes back to the button in the frame after the menu has gone.
    else requestAnimationFrame(run);
  };
  flushWaiting = run;
  document.addEventListener('keydown', run, true);
  document.addEventListener('pointerdown', run, true);
  requestAnimationFrame(look);
}
