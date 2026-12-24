// @vitest-environment jsdom
// The files of an action in a test tab follow its step in the test's history (ADR 0062 §2c, G5).
import { beforeEach, describe, expect, it } from 'vitest';
import { createUndoJournal } from '../undoJournal';
import { createNewTest } from './testDocs';
import { useTestStore } from './state';
import { stepTest, tieFilesToTestStep } from './testFiles';

const b = (text: string) => new TextEncoder().encode(text);
const text = (bytes: Uint8Array | null | undefined) =>
  bytes ? new TextDecoder().decode(bytes) : null;

function setup() {
  const files = new Map<string, Uint8Array>([['imsmanifest.xml', b('m1')]]);
  const skipped: string[][] = [];
  const open = new Map<string, string>();
  const journal = createUndoJournal();
  journal.connect({
    read: (path) => files.get(path) ?? null,
    write: (changes) => {
      for (const [path, bytes] of changes) {
        if (bytes) files.set(path, bytes);
        else files.delete(path);
      }
    },
    skipped: (paths) => skipped.push([...paths]),
    openTabOf: (path) => open.get(path) ?? null,
  });
  const snapshot = () => new Map(files);
  /** Move a section to a file: the file and the manifest, then the step of the test. */
  const move = (key: string) => {
    const then = snapshot();
    files.set('tests/s.xml', b('section'));
    files.set('imsmanifest.xml', b('m2'));
    const doc = useTestStore.getState().docs['t1']?.doc;
    if (!doc) throw new Error('no test');
    useTestStore.getState().commit('t1', structuredClone(doc), 'root', key);
    tieFilesToTestStep('t1', then, snapshot());
  };
  return { files, skipped, open, journal, move };
}

describe('files of a test step', () => {
  beforeEach(() => {
    useTestStore.setState({ docs: {} });
    useTestStore.getState().open('t1', createNewTest(1), 'tests/t.xml');
  });

  it('[ADR 0062 §2c] undo puts the files back, redo brings them again', () => {
    const { files, journal, move } = setup();
    move('move-1');
    expect(files.has('tests/s.xml')).toBe(true);
    expect(stepTest(journal, 't1', 'undo')).toBe(true);
    expect(files.has('tests/s.xml')).toBe(false);
    expect(text(files.get('imsmanifest.xml'))).toBe('m1');
    expect(stepTest(journal, 't1', 'redo')).toBe(true);
    expect(text(files.get('tests/s.xml'))).toBe('section');
    expect(text(files.get('imsmanifest.xml'))).toBe('m2');
  });

  it('[ADR 0062 §1.4] a file that changed since stays as it is, and the author is told', () => {
    const { files, skipped, journal, move } = setup();
    move('move-1');
    files.set('tests/s.xml', b('edited elsewhere'));
    stepTest(journal, 't1', 'undo');
    expect(text(files.get('tests/s.xml'))).toBe('edited elsewhere');
    expect(skipped).toEqual([['tests/s.xml']]);
    expect(text(files.get('imsmanifest.xml'))).toBe('m1');
  });

  it('[ADR 0062 §2c] a file that is open in another tab is left alone', () => {
    const { files, open, journal, move } = setup();
    move('move-1');
    open.set('tests/s.xml', 'Section');
    stepTest(journal, 't1', 'undo');
    expect(files.has('tests/s.xml')).toBe(true);
  });

  it('[ADR 0062 §2c] only the step that carries the files moves them', () => {
    const { files, journal, move } = setup();
    move('move-1');
    // a later change without files
    const doc = useTestStore.getState().docs['t1']?.doc;
    if (!doc) throw new Error('no test');
    useTestStore.getState().commit('t1', structuredClone(doc), 'root', 'later');
    stepTest(journal, 't1', 'undo');
    expect(files.has('tests/s.xml')).toBe(true);
    stepTest(journal, 't1', 'undo');
    expect(files.has('tests/s.xml')).toBe(false);
    stepTest(journal, 't1', 'redo');
    expect(files.has('tests/s.xml')).toBe(true);
  });

  it('[ADR 0062 §2c] nothing to tie when the action wrote no files', () => {
    const { files, journal } = setup();
    const then = new Map(files);
    const doc = useTestStore.getState().docs['t1']?.doc;
    if (!doc) throw new Error('no test');
    useTestStore.getState().commit('t1', structuredClone(doc), 'root', 'plain');
    tieFilesToTestStep('t1', then, new Map(files));
    expect(stepTest(journal, 't1', 'undo')).toBe(true);
    expect(text(files.get('imsmanifest.xml'))).toBe('m1');
  });

  it('a change with the same key right after a step with files is a step of its own', () => {
    const { files, journal, move } = setup();
    move('same');
    const doc = useTestStore.getState().docs['t1']?.doc;
    if (!doc) throw new Error('no test');
    useTestStore.getState().commit('t1', structuredClone(doc), 'root', 'same');
    expect(useTestStore.getState().docs['t1']?.undo).toHaveLength(2);
    // Undo takes back the later change first; the files stay until the step that wrote them.
    stepTest(journal, 't1', 'undo');
    expect(files.has('tests/s.xml')).toBe(true);
    stepTest(journal, 't1', 'undo');
    expect(files.has('tests/s.xml')).toBe(false);
  });
});
