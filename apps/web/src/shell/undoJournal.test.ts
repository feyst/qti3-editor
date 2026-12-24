// @vitest-environment jsdom
// The files of an action tied to a step of its tab (ADR 0062 §2c, §1.4).
import { describe, expect, it } from 'vitest';
import { JournalMarkStep } from '@qti3-editor/editor';
import { Schema } from '@tiptap/pm/model';
import { closeHistory, history, redo, undo } from '@tiptap/pm/history';
import { EditorState, type Transaction } from '@tiptap/pm/state';
import {
  JOURNAL_LIMIT,
  createUndoJournal,
  filesSince,
  followTransaction,
  snapshotFiles,
} from './undoJournal';

const b = (text: string) => new TextEncoder().encode(text);
const text = (bytes: Uint8Array | null | undefined) =>
  bytes ? new TextDecoder().decode(bytes) : null;

function setup() {
  const files = new Map<string, Uint8Array>([
    ['items/q1.xml', b('q1')],
    ['imsmanifest.xml', b('m1')],
  ]);
  const skipped: string[][] = [];
  const openTabs = new Map<string, string>();
  const refused: string[] = [];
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
    openTabOf: (path, docId) => {
      const title = openTabs.get(path);
      return title !== undefined && title !== docId ? title : null;
    },
    openInTab: (title) => refused.push(title),
  });
  /** A copy for the question: a new file and a new manifest. */
  const act = () => {
    const then = snapshotFiles([...files].map(([path, bytes]) => ({ path, bytes })));
    files.set('stimuli/copy.xml', b('copy'));
    files.set('imsmanifest.xml', b('m2'));
    return filesSince(then, new Map(files));
  };
  return { files, skipped, journal, act, openTabs, refused };
}

describe('undoJournal', () => {
  it('filesSince: new, changed and removed files', () => {
    const then = new Map([
      ['a', b('1')],
      ['b', b('2')],
    ]);
    const now = new Map([
      ['a', b('1')],
      ['b', b('3')],
      ['c', b('4')],
    ]);
    const patch = filesSince(then, now);
    expect([...patch.before].map(([p, x]) => [p, text(x)])).toEqual([
      ['b', '2'],
      ['c', null],
    ]);
    expect([...patch.after].map(([p, x]) => [p, text(x)])).toEqual([
      ['b', '3'],
      ['c', '4'],
    ]);
    const gone = filesSince(now, then);
    expect(text(gone.after.get('c'))).toBeNull();
  });

  /** An action whose step carries a new mark. */
  const placed = (journal: ReturnType<typeof setup>['journal']): string => {
    const id = journal.newId();
    journal.placed([id]);
    return id;
  };

  it('Ctrl+Z of the step puts the files back, Ctrl+Y brings them again', () => {
    const { files, journal, act } = setup();
    const id = placed(journal);
    expect(journal.record('q1', id, act())).toBe(true);
    journal.stepped('q1', 'undo', [id]);
    expect(files.has('stimuli/copy.xml')).toBe(false);
    expect(text(files.get('imsmanifest.xml'))).toBe('m1');
    journal.stepped('q1', 'redo', [id]);
    expect(text(files.get('stimuli/copy.xml'))).toBe('copy');
    expect(text(files.get('imsmanifest.xml'))).toBe('m2');
  });

  it('take: the files of the marks of a closed page as one patch, without what was taken back', () => {
    const { files, journal } = setup();
    const first = placed(journal);
    let then = snapshotFiles([...files].map(([path, bytes]) => ({ path, bytes })));
    files.set('images/a.png', b('a'));
    journal.record('t', first, filesSince(then, new Map(files)));
    const second = placed(journal);
    then = snapshotFiles([...files].map(([path, bytes]) => ({ path, bytes })));
    files.set('images/b.png', b('b'));
    journal.record('t', second, filesSince(then, new Map(files)));
    journal.stepped('t', 'undo', [second]);
    const patch = journal.take('t', [first, second]);
    expect([...(patch?.after.keys() ?? [])]).toEqual(['images/a.png']);
    expect(patch?.before.get('images/a.png')).toBeNull();
    // Out of the journal: a later undo of those marks does nothing.
    journal.stepped('t', 'undo', [first]);
    expect(text(files.get('images/a.png'))).toBe('a');
    expect(journal.take('t', [first, second])).toBeNull();
  });

  it('a mark that went into no step of a page records nothing', () => {
    const { journal, act } = setup();
    expect(journal.record('q1', journal.newId(), act())).toBe(false);
  });

  it('another step of the page leaves the files alone', () => {
    const { files, journal, act } = setup();
    const id = placed(journal);
    journal.record('q1', id, act());
    journal.stepped('q1', 'undo', []); // a later step (typing) was taken back
    expect(files.has('stimuli/copy.xml')).toBe(true);
    journal.stepped('q2', 'undo', [id]); // another tab
    expect(files.has('stimuli/copy.xml')).toBe(true);
  });

  it('a file changed since stays, and the author is told (ADR 0062 part 1.4)', () => {
    const { files, skipped, journal, act } = setup();
    const id = placed(journal);
    journal.record('q1', id, act());
    files.set('stimuli/copy.xml', b('typed in the copy elsewhere'));
    journal.stepped('q1', 'undo', [id]);
    expect(text(files.get('stimuli/copy.xml'))).toBe('typed in the copy elsewhere');
    expect(text(files.get('imsmanifest.xml'))).toBe('m1');
    expect(skipped).toEqual([['stimuli/copy.xml']]);
  });

  it('a new change after Ctrl+Z: the files cannot come back with Ctrl+Y', () => {
    const { files, journal, act } = setup();
    const id = placed(journal);
    journal.record('q1', id, act());
    journal.stepped('q1', 'undo', [id]);
    journal.edited('q1');
    journal.stepped('q1', 'redo', [id]);
    expect(files.has('stimuli/copy.xml')).toBe(false);
  });

  it('a file open in another tab is left alone, and the author is told (G9 rule)', () => {
    const { files, journal, act, openTabs, refused } = setup();
    const id = placed(journal);
    journal.record('items/q1.xml', id, act());
    openTabs.set('stimuli/copy.xml', 'Copy of the text');
    journal.stepped('items/q1.xml', 'undo', [id]);
    expect(text(files.get('stimuli/copy.xml'))).toBe('copy');
    expect(text(files.get('imsmanifest.xml'))).toBe('m1');
    expect(refused).toEqual(['Copy of the text']);
  });

  it('forget: a new history of the tab does not take back files of the old one', () => {
    const { files, journal, act } = setup();
    const id = placed(journal);
    journal.record('items/q1.xml', id, act());
    journal.forget('items/q1.xml');
    journal.stepped('items/q1.xml', 'undo', [id]);
    expect(text(files.get('stimuli/copy.xml'))).toBe('copy');
  });

  it(`keeps at most ${String(JOURNAL_LIMIT)} actions per tab`, () => {
    const { files, journal } = setup();
    const first = placed(journal);
    journal.record('q1', first, {
      before: new Map([['old.xml', null]]),
      after: new Map([['old.xml', b('old')]]),
    });
    files.set('old.xml', b('old'));
    for (let i = 0; i < JOURNAL_LIMIT; i += 1) {
      const id = placed(journal);
      journal.record('q1', id, {
        before: new Map([[`f${String(i)}`, null]]),
        after: new Map([[`f${String(i)}`, b('x')]]),
      });
    }
    journal.stepped('q1', 'undo', [first]);
    expect(text(files.get('old.xml'))).toBe('old');
  });
});

/** A page with a real history (prosemirror-history), as pageHost and SharedTextView have it. */
describe('undoJournal on a real history (ADR 0062 §2c)', () => {
  const schema = new Schema({
    nodes: { doc: { content: 'text*' }, text: {} },
  });

  function page(journal: ReturnType<typeof setup>['journal']) {
    let state = EditorState.create({ schema, plugins: [history()] });
    const dispatch = (tr: Transaction) => {
      state = state.apply(tr);
      followTransaction(journal, 'q1', tr);
    };
    return {
      type(n: number) {
        for (let i = 0; i < n; i += 1) dispatch(closeHistory(state.tr.insertText('a')));
      },
      mark(): string {
        const id = journal.newId();
        dispatch(closeHistory(state.tr).step(new JournalMarkStep(id)));
        return id;
      },
      undo(n = 1) {
        for (let i = 0; i < n; i += 1) undo(state, dispatch);
      },
      redo() {
        redo(state, dispatch);
      },
    };
  }
  const copy = {
    before: new Map([['stimuli/copy.xml', null]]),
    after: new Map([['stimuli/copy.xml', b('copy')]]),
  };

  it('50 steps, the action, 70 steps (the history is cut short): 70 undos leave the file, the 71st takes it back', () => {
    const { files, journal } = setup();
    const p = page(journal);
    p.type(50);
    const id = p.mark();
    files.set('stimuli/copy.xml', b('copy'));
    expect(journal.record('q1', id, copy)).toBe(true);
    p.type(70);
    p.undo(70);
    expect(text(files.get('stimuli/copy.xml'))).toBe('copy');
    p.undo();
    expect(files.has('stimuli/copy.xml')).toBe(false);
    p.redo();
    expect(text(files.get('stimuli/copy.xml'))).toBe('copy');
  });

  it('the action, then 130 steps: 130 undos leave the file, and so does every undo after (its step is gone)', () => {
    const { files, journal } = setup();
    const p = page(journal);
    const id = p.mark();
    files.set('stimuli/copy.xml', b('copy'));
    journal.record('q1', id, copy);
    p.type(130);
    p.undo(130);
    expect(text(files.get('stimuli/copy.xml'))).toBe('copy');
    // prosemirror-history keeps 100 to 120 steps: the step of the action was dropped, so no undo
    // reaches it, and no other step is taken for it.
    p.undo(5);
    expect(text(files.get('stimuli/copy.xml'))).toBe('copy');
  });
});

describe('undoJournal.restore (a history without marks, ADR 0062 §2c)', () => {
  it('puts the files back on undo, brings them on redo, and checks they are as expected', () => {
    const { files, journal, skipped, act } = setup();
    const patch = act();
    journal.restore('t', patch, 'undo');
    expect(files.has('stimuli/copy.xml')).toBe(false);
    expect(text(files.get('imsmanifest.xml'))).toBe('m1');
    journal.restore('t', patch, 'redo');
    expect(text(files.get('stimuli/copy.xml'))).toBe('copy');
    files.set('stimuli/copy.xml', b('changed'));
    journal.restore('t', patch, 'undo');
    expect(text(files.get('stimuli/copy.xml'))).toBe('changed');
    expect(skipped).toEqual([['stimuli/copy.xml']]);
  });

  it('a file that differs only in a way `equivalent` accepts still goes back (the saved manifest)', () => {
    const { files, journal, skipped, act } = setup();
    const patch = act();
    files.set('imsmanifest.xml', b('m2 saved'));
    journal.connect({
      read: (path) => files.get(path) ?? null,
      write: (changes) => {
        for (const [path, bytes] of changes) {
          if (bytes) files.set(path, bytes);
          else files.delete(path);
        }
      },
      skipped: (paths) => skipped.push([...paths]),
      equivalent: (path, x, y) =>
        path === 'imsmanifest.xml' && text(x)?.startsWith(text(y) ?? '?') === true,
    });
    journal.restore('t', patch, 'undo');
    expect(text(files.get('imsmanifest.xml'))).toBe('m1');
    expect(skipped).toEqual([]);
  });
});
