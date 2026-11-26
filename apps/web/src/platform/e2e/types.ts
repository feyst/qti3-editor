import type { MemoryController } from '@qti3-editor/platform/testing';

/** What the e2e platform publishes on `window.__qti3` for the Playwright tests. */
export interface Qti3Hooks {
  readonly controller: MemoryController;
  queueSample: () => void;
  /** Simulates a crash, then starts the app again on the same disk and recovery store. */
  crashAndRestart: () => void;
}
