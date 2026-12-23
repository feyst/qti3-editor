import { useEffect } from 'react';

/**
 * Edit > Paste while a test is in front: the test view says what it does with the copied questions
 * (they become item refs in the chosen section). The view in front registers itself while it is shown.
 */
let handler: (() => void) | null = null;

export function registerTestPaste(run: (() => void) | null): () => void {
  handler = run;
  return () => {
    if (handler === run) handler = null;
  };
}

export const pasteInTest = (): boolean => {
  if (!handler) return false;
  handler();
  return true;
};

/** Renders nothing: registers `run` for Edit > Paste while the test view that renders it is shown. */
export function TestPasteRegistration({ run }: { run: () => void }): null {
  useEffect(() => registerTestPaste(run));
  return null;
}
