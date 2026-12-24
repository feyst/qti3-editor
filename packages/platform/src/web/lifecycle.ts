import type {
  CloseGuard,
  PlatformDialogs,
  PlatformLifecycle,
  PlatformMenu,
  Unsubscribe,
} from '../types';
import { PlatformError } from '../types';

export const MODIFIED_TITLE_PREFIX = '• ';

/** Window blur, page hide or a hidden tab: time to write recovery copies. */
export function watchBackground(win: Window, listener: () => void): Unsubscribe {
  const onVisibility = () => {
    if (win.document.visibilityState === 'hidden') listener();
  };
  win.addEventListener('pagehide', listener);
  // A write that starts at `pagehide` is cut off by a reload; one that starts here is not, also while the
  // browser asks whether to leave.
  win.addEventListener('beforeunload', listener);
  win.addEventListener('blur', listener);
  win.document.addEventListener('visibilitychange', onVisibility);
  return () => {
    win.removeEventListener('pagehide', listener);
    win.removeEventListener('beforeunload', listener);
    win.removeEventListener('blur', listener);
    win.document.removeEventListener('visibilitychange', onVisibility);
  };
}

export function createWebLifecycle(win: Window): PlatformLifecycle {
  let guard: CloseGuard | null = null;
  const onBeforeUnload = (event: BeforeUnloadEvent) => {
    if (!guard?.hasUnsavedWork()) return;
    // The browser shows its own generic text; custom messages are ignored by all browsers.
    event.preventDefault();
    // Older Chromium versions still need returnValue to show the prompt.
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    event.returnValue = '';
  };
  win.addEventListener('beforeunload', onBeforeUnload);

  return {
    setTitle(title, options) {
      win.document.title = `${options?.modified ? MODIFIED_TITLE_PREFIX : ''}${title}`;
      return Promise.resolve();
    },
    setCloseGuard(next) {
      guard = next;
      return () => {
        if (guard === next) guard = null;
      };
    },
    async requestClose() {
      if (guard?.hasUnsavedWork() && !(await guard.confirmClose())) return;
      // Only works for windows opened by script; the browser ignores it otherwise.
      guard = null;
      win.close();
    },
    requestExit() {
      return this.requestClose();
    },
    openNewWindow() {
      win.open(win.location.href, '_blank', 'noopener');
      return Promise.resolve();
    },
    openExternal(url) {
      if (!url.startsWith('https://')) return Promise.reject(new Error('Only https addresses'));
      win.open(url, '_blank', 'noopener,noreferrer');
      return Promise.resolve();
    },
    showInFolder: () =>
      Promise.reject(
        new PlatformError('unsupported', 'Showing a file is not available in a browser'),
      ),
    onBackground: (listener) => watchBackground(win, listener),
  };
}

export function createWebDialogs(win: Window): PlatformDialogs {
  return {
    message({ title, message }) {
      win.alert(`${title}\n\n${message}`);
      return Promise.resolve();
    },
    confirm({ title, message }) {
      return Promise.resolve(win.confirm(`${title}\n\n${message}`));
    },
  };
}

/** The web build has the in-app menubar; there is no native menu. */
export const webMenu: PlatformMenu = {
  native: false,
  install: () => Promise.resolve(),
  onCommand: () => () => undefined,
};
