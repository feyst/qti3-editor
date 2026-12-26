// @vitest-environment jsdom
// New shared text before the first save: the questions on the screen are a package that is not
// saved yet, and a shared text is a file of a package (ADR 0057 §3; info§4.3).
import { describe, expect, it } from 'vitest';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { newSharedText } from './newSharedText';

describe('a new shared text without a saved package (info§4.3 qti-assessment-stimulus)', () => {
  it('[info§4.3] with a question on the screen it asks to save, and shows where', () => {
    const { runtime } = createTestRuntime();
    const { controller, store } = runtime;
    controller.newItem({ withChoice: true });
    newSharedText(controller);
    expect(store.getState().announcement.text).toBe(
      'A shared text is a file of a saved package. Save your items first, then add the shared text.',
    );
    // The sheet of the unsaved package has the button that saves it (ux P1-2).
    expect(activeDoc(store.getState())?.view).toBe('shared');
  });

  it('[info§4.3] with nothing open it makes a new package with the shared text in it (walkthrough 2026-12-26c M1)', () => {
    const { runtime } = createTestRuntime();
    newSharedText(runtime.controller);
    const state = runtime.store.getState();
    expect(state.announcement.text).toBe(
      'New shared text stimuli/new-shared-text.xml added to the package. Type its text here; its title is in Properties.',
    );
    expect(activeDoc(state)?.view).toBe('sharedText');
    expect(runtime.controller.packageData()?.files.map((f) => f.path)).toContain(
      'stimuli/new-shared-text.xml',
    );
  });
});
