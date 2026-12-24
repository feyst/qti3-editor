// @vitest-environment jsdom
// The journal on the pages of the shell (ADR 0062 §2c): a step with files on a page that is not
// shown, taken back from Scoring, and typing in Properties right after such a step.
import { describe, expect, it } from 'vitest';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

const b = (text: string) => new TextEncoder().encode(text);

function setup() {
  const { runtime } = createTestRuntime();
  const files = new Map<string, Uint8Array>();
  runtime.controller.undoJournal.connect({
    read: (path) => files.get(path) ?? null,
    write: (changes) => {
      for (const [path, bytes] of changes) {
        if (bytes) files.set(path, bytes);
        else files.delete(path);
      }
    },
    skipped: () => undefined,
  });
  const id = runtime.controller.newItem();
  const host = document.createElement('div');
  document.body.appendChild(host);
  runtime.controller.page.mount(id, host);
  /** An action that put a new file in the package, as one step of its own. */
  const act = (): boolean => {
    files.set('stimuli/copy.xml', b('copy'));
    return runtime.controller.recordFiles(id, {
      before: new Map([['stimuli/copy.xml', null]]),
      after: new Map([['stimuli/copy.xml', b('copy')]]),
    });
  };
  return { runtime, files, id, act };
}

describe('the journal on a page', () => {
  it('a step with files on a page that is not shown: Ctrl+Z in Scoring takes the files back', () => {
    const { runtime, files, id, act } = setup();
    runtime.controller.page.unmount(id);
    expect(act()).toBe(true);
    expect(runtime.controller.page.stepItem(id, 'undo')).toBe(true);
    expect(files.has('stimuli/copy.xml')).toBe(false);
    expect(runtime.controller.page.stepItem(id, 'redo')).toBe(true);
    expect(files.has('stimuli/copy.xml')).toBe(true);
  });

  it('typing in Properties right after the step is a step of its own: one Ctrl+Z takes back the typing first', () => {
    const { runtime, files, id, act } = setup();
    const title = () => activeDoc(runtime.store.getState())?.attrs.title;
    runtime.controller.page.setAttrs(id, { title: 'Bees' }, 'attr-title');
    expect(act()).toBe(true);
    // The same field, the same key: without the step in between it would join the typing before.
    runtime.controller.page.setAttrs(id, { title: 'Bees and honey' }, 'attr-title');
    expect(title()).toBe('Bees and honey');
    runtime.controller.page.stepItem(id, 'undo');
    expect(title()).toBe('Bees');
    expect(files.has('stimuli/copy.xml')).toBe(true);
    runtime.controller.page.stepItem(id, 'undo');
    expect(files.has('stimuli/copy.xml')).toBe(false);
    expect(title()).toBe('Bees');
  });
});
