// @vitest-environment jsdom
// The whole shell in jsdom: what the teacher meets on Start, in the menus and toolbar, when saving,
// closing and leaving. What needs a real browser (layout, focus order, keys) stays in e2e.
import { testOutline } from '@qti3-editor/editor';
import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { closeHistory } from '@tiptap/pm/history';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { flowPlane } from './flowPlane';
import { forgetViewsForTests } from './lazyViews';
import { ReloadBoundary } from './ReloadBoundary';
import { Shell } from './Shell';
import { activeDoc, START_ID } from './store';
import { useTestStore } from './test/state';
import { createTestRuntime } from './testing';
import { forgetXmlEditorForTests } from './xml/load';

beforeAll(() => {
  // This file has its own module graph (vi.stubEnv): it forgets what testSetup.ts loaded, so Try
  // the test, the scoring view and the XML editor load the way they do before the idle prefetch.
  forgetViewsForTests();
  forgetXmlEditorForTests();
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
  Object.assign(globalThis, {
    ResizeObserver: class {
      observe = () => undefined;
      unobserve = () => undefined;
      disconnect = () => undefined;
    },
  });
});
afterEach(cleanup);

/** The environment of the platform, overridden as in an e2e build; undone after each test. */
const as = (env: string) => {
  vi.stubEnv('MODE', 'e2e');
  window.history.replaceState(null, '', `/?env=${env}`);
};
afterEach(() => {
  vi.unstubAllEnvs();
  window.history.replaceState(null, '', '/');
});

/** Exit and New window are the desktop's. */
function bootDesktop() {
  as('os:linux,runtime:tauri');
  return boot({ os: 'linux' });
}

const QUESTION = 'Which pigment makes a leaf green?';

function boot(opts: Parameters<typeof createTestRuntime>[0] = {}) {
  const t = createTestRuntime(opts);
  render(<Shell />, { wrapper: t.wrapper });
  const { controller } = t.runtime;
  const state = () => t.runtime.store.getState();
  return {
    ...t,
    state,
    async run(id: string) {
      await act(async () => {
        t.runtime.services.commands.execute(id);
        await Promise.resolve();
      });
    },
    newItem(o?: { withChoice: boolean }): string {
      let id = '';
      act(() => {
        id = controller.newItem(o);
      });
      return id;
    },
    newTest() {
      let id = '';
      act(() => {
        id = controller.newTest();
      });
      return id;
    },
    type(text: string) {
      act(() => {
        const view = controller.page.editor(state().activeId)?.view;
        if (!view) throw new Error('no page');
        view.dispatch(view.state.tr.insertText(text, view.state.selection.from));
      });
    },
    async saveAs(path: string, name: string, format: 'zip' | 'folder' = 'zip') {
      t.controller.nextPick(path);
      await act(async () => {
        expect(await controller.performSaveAs(state().activeId, name, format)).toBe(true);
      });
    },
    async open(path: string, bytes: Uint8Array) {
      t.controller.disk.set(path, bytes);
      t.controller.nextPick(path);
      await act(() => controller.openPackage('file'));
    },
  };
}

const q = (selector: string) => document.querySelector(selector) as HTMLElement;
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const status = () => q('.qe-statusbar').textContent;
const dialog = () => screen.getByRole('dialog');
const press = (name: string) =>
  act(async () => {
    fireEvent.click(within(dialog()).getByRole('button', { name }));
    await Promise.resolve();
  });

describe('Start, first use', () => {
  it('[K11, K12, W1, K1] says what the files are, six tiles with their own picture, nothing later', () => {
    boot();
    const start = q('.qe-start');
    expect(start.textContent).not.toContain('standard QTI 3 files');
    expect(start.textContent).toMatch(/files that other test systems can read \(QTI 3\)/);
    const shapes = all('[data-start-tile] svg').map((svg) => svg.innerHTML);
    expect(shapes).toHaveLength(6);
    expect(new Set(shapes).size).toBe(6);
    expect(q('[data-start-tile="item"]').textContent).toContain(
      'A blank page for one or more questions',
    );
    expect(q('[data-start-tile="test"]').textContent).not.toContain('blank page');
    for (const tile of all('[data-start-tile]')) {
      expect(tile.hasAttribute('disabled')).toBe(false);
      expect(tile.textContent).not.toContain('Not built yet');
    }
  });

  it('[K2, K9, H5] an empty package from Start starts clean and says the same in status bar and panel', async () => {
    boot();
    await act(async () => {
      fireEvent.click(q('[data-start-tile="emptyPackage"]'));
      await Promise.resolve();
    });
    expect(q('[data-package-list] .qe-to-note').textContent).not.toMatch(/^\./);
    expect(document.querySelector('[data-arrival]')).toBeNull();
    expect(status()).not.toContain('Item 1 of 1');
    expect(q('.qe-pkg-title').textContent).toContain('My package');
    // The package is counted once the page is quiet; until then the bar says nothing about it.
    await waitFor(() => {
      expect(status()).toContain('No problems');
    });
    act(() => {
      fireEvent.click(within(q('.qe-statusbar')).getByRole('button', { name: 'No problems' }));
    });
    // A panel that opens counts too; it says nothing until its count is in.
    await waitFor(() => {
      expect(q('[data-region="problems"]').textContent).toContain('No problems in this package.');
    });
    expect(q('[data-region="problems"]').textContent).not.toContain('in this item');
  });

  it('[W-desktop, K4] a saved package is under Recent once closed, in words zip file or folder', async () => {
    const t = boot({ os: 'linux' });
    t.newItem();
    t.type(QUESTION);
    await t.saveAs('/home/teacher/plants.zip', 'plants');
    await t.run('file.closePackage');
    t.newItem();
    t.type('Second question');
    await t.saveAs('/home/teacher/animals-folder', 'animals-folder', 'folder');
    await t.run('file.closePackage');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /plants, Zip file,/ })).toBeTruthy();
    });
    expect(screen.getByRole('button', { name: /animals-folder, Folder,/ })).toBeTruthy();
  });

  it('[K5, K9] recovered work is named by its question and package, without the word crash', () => {
    const t = boot();
    act(() => {
      t.state().set({
        recovered: [
          {
            id: 'r1',
            title: `${QUESTION} (in plants)`,
            format: 'zip',
            location: null,
            lastChangeAt: new Date(),
            lastDownloadAt: null,
            changesSinceDownload: 0,
            newerThanDownload: false,
            intermediateCount: 0,
          },
        ],
      });
    });
    expect(
      screen.getByRole('heading', { name: `Recovered: ${QUESTION} (in plants)` }),
    ).toBeTruthy();
    expect(q('.qe-start').textContent).not.toContain('closed unexpectedly');
    expect(q('.qe-start').textContent).toContain('not saved when the editor was last closed');
  });
});

describe('skip links', () => {
  it('[WCAG 2.4.1] schil.md B5: the skip link moves the focus to the document', async () => {
    const t = boot();
    t.newItem();
    const sheet = await waitFor(() => {
      const el = q('#qe-doc-panel [contenteditable="true"]');
      expect(el).not.toBeNull();
      return el;
    });
    act(() => {
      (document.activeElement as HTMLElement | null)?.blur();
    });
    fireEvent.click(all('.qe-skip')[0] as HTMLElement);
    await waitFor(() => {
      expect(document.activeElement).toBe(sheet);
    });
  });
});

describe('the problems of a new question', () => {
  it('[H2] one to-do for the empty answers and one for the correct answer; the fix takes all away in one step', async () => {
    const t = boot();
    t.newItem({ withChoice: true });
    const notes = () => all('[data-problem-margin] [data-note]').map((n) => n.textContent);
    await waitFor(() => {
      expect(notes()).toHaveLength(2);
    });
    expect(notes().join()).toMatch(/3 answers are empty/);
    expect(notes().join()).toMatch(/Give the correct answer/);
    expect(status()).toContain('2 to do');
    expect(all('.qe-ix-row')).toHaveLength(3);
    const fix = () =>
      all('[data-problem-margin] [data-fix-main]').find((el) =>
        el.textContent.includes('Delete the 3 empty answers'),
      );
    await waitFor(() => {
      expect(fix()).toBeTruthy();
    });
    act(() => {
      fireEvent.click(fix() as HTMLElement);
    });
    await waitFor(() => {
      expect(all('.qe-ix-row')).toHaveLength(0);
    });
    await t.run('edit.undo');
    expect(all('.qe-ix-row')).toHaveLength(3);
  });
});

describe('toolbar and menus', () => {
  const COMMANDS = {
    Undo: 'edit.undo',
    Redo: 'edit.redo',
    Bold: 'format.bold',
    Italic: 'format.italic',
    Underline: 'format.underline',
    Picture: 'insert.picture',
    Table: 'insert.table',
    Equation: 'insert.equation',
  };
  const button = (id: string) => q(`[data-control-id="toolbar.${id}"]`);
  const openMore = () => {
    act(() => {
      fireEvent.click(button('more'));
    });
    return screen.getByRole('menu');
  };
  const off = (el: HTMLElement) =>
    el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true';

  it('[WCAG 4.1.2] on Start, Insert question and Paragraph style are off and say why, as in Word without a document (walkthrough 2026-12-26, L3)', () => {
    const t = boot();
    for (const id of ['insertQuestion', 'paragraphStyle']) {
      const el = button(id);
      expect(off(el), id).toBe(true);
      const reason = document.getElementById(el.getAttribute('aria-describedby') ?? '');
      expect(reason?.textContent, id).toBe(
        'Open or create an item first. The tiles on Start make one.',
      );
      act(() => {
        fireEvent.click(el);
      });
      expect(screen.queryByRole('menu'), id).toBeNull();
    }
    t.newItem();
    for (const id of ['insertQuestion', 'paragraphStyle']) expect(off(button(id)), id).toBe(false);
  });

  it('[WCAG 4.1.2] on a test, Insert question and Paragraph style are off and say why: a test has no page (walkthrough 2026-12-26 steps 11-20)', () => {
    const t = boot();
    const item = t.newItem();
    const editor = t.runtime.controller.page.editor(item);
    const testId = t.newTest();
    for (const id of ['insertQuestion', 'paragraphStyle']) {
      const el = button(id);
      expect(off(el), id).toBe(true);
      const reason = document.getElementById(el.getAttribute('aria-describedby') ?? '');
      expect(reason?.textContent, id).toBe(
        'This goes on the page of an item. Switch to the tab of an item first.',
      );
    }
    // With the text of instructions or feedback open, the test has a page: then they work.
    if (!editor) throw new Error('no page editor');
    let close: () => void = () => undefined;
    act(() => {
      close = flowPlane.register({ editor, openDialog: () => undefined });
      t.runtime.controller.activate(testId);
    });
    try {
      for (const id of ['insertQuestion', 'paragraphStyle'])
        expect(off(button(id)), id).toBe(false);
    } finally {
      act(() => {
        close();
      });
    }
  });

  it('[B1] every item of More is on or off like its button, without a document, on the page and in XML', async () => {
    const t = boot();
    const compare = () => {
      const buttons = Object.values(COMMANDS).map((id) => {
        const el = document.querySelector<HTMLElement>(`[data-control-id="toolbar.${id}"]`);
        return el ? !off(el) : false;
      });
      const menu = openMore();
      const items = Object.keys(COMMANDS).map((name) => {
        const item = within(menu).getByRole('menuitem', {
          name: new RegExp(`^${name}( Typing)?$`),
        });
        expect(item.textContent).not.toContain('Later');
        return !off(item);
      });
      expect(items).toEqual(buttons);
      act(() => {
        fireEvent.keyDown(menu, { key: 'Escape' });
      });
      return items;
    };
    expect(compare()).not.toContain(true);
    t.newItem();
    t.type('Hello');
    expect(compare()).toContain(true);
    await t.run('view.xml');
    compare();
  });

  it('[K13] the Save button says Save', () => {
    const t = boot();
    t.newItem();
    expect(button('file.save').textContent).toBe('Save');
  });

  it('Undo and Redo follow the history: button and menu; the shortcut says there is nothing', async () => {
    const t = boot();
    t.newItem();
    expect(off(button('edit.undo'))).toBe(true);
    expect(off(button('edit.redo'))).toBe(true);
    t.type('Hello');
    expect(off(button('edit.undo'))).toBe(false);
    await t.run('edit.undo');
    expect(off(button('edit.undo'))).toBe(true);
    expect(off(button('edit.redo'))).toBe(false);
    act(() => {
      t.runtime.services.commands.refuse('edit.undo');
    });
    expect(q('[data-announcer]').textContent).toBe('Nothing to undo.');
    await t.run('edit.redo');
    expect(off(button('edit.redo'))).toBe(true);
  });

  it('the label says Typing only for a step the page knows was typing', async () => {
    const t = boot();
    t.newItem();
    const named = (id: string) => button(id).getAttribute('aria-label') ?? button(id).textContent;
    expect(named('edit.undo')).toBe('Undo');
    t.type('a');
    expect(named('edit.undo')).toBe('Undo Typing');
    act(() => {
      fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
    });
    expect(screen.getByRole('menuitem', { name: /^Undo Typing/ })).toBeTruthy();
    await t.run('edit.undo');
    expect(named('edit.undo')).toBe('Undo');
    expect(named('edit.redo')).toBe('Redo Typing');
    await t.run('edit.redo');
    expect(named('edit.undo')).toBe('Undo Typing');
    // A paste, or a command, is not typing.
    t.type('pasted text');
    expect(named('edit.undo')).toBe('Undo');
    // Two keys close together are one step; this one is made a step of its own.
    act(() => {
      const view = t.runtime.controller.page.editor(t.state().activeId)?.view;
      view?.dispatch(closeHistory(view.state.tr));
    });
    t.type('b');
    // Each step keeps its own name, going back and coming again.
    await t.run('edit.undo');
    expect(named('edit.undo')).toBe('Undo');
    expect(named('edit.redo')).toBe('Redo Typing');
    await t.run('edit.undo');
    expect(named('edit.undo')).toBe('Undo Typing');
    expect(named('edit.redo')).toBe('Redo');
    await t.run('edit.redo');
    expect(named('edit.undo')).toBe('Undo');
    expect(named('edit.redo')).toBe('Redo Typing');
  });
});

describe('attributes of the item', () => {
  it('typing in one field is one step: one undo takes the whole title back (ADR 0062)', () => {
    const t = boot();
    const id = t.newItem();
    const page = t.runtime.controller.page;
    const title = () => page.currentItem(id)?.root.attributes['title'];
    const before = title();
    act(() => {
      page.setAttrs(id, { title: 'a' }, 'attr-title');
      page.setAttrs(id, { title: 'ab' }, 'attr-title');
    });
    expect(title()).toBe('ab');
    act(() => {
      t.runtime.controller.undoRedo('undo');
    });
    expect(title()).toBe(before);
  });
});

describe('saving', () => {
  it('[K8] the Save dialog offers the name of the question and says what each choice is', async () => {
    const t = boot();
    t.newItem();
    await t.run('file.save');
    const name = () => within(dialog()).getByRole<HTMLInputElement>('textbox', { name: 'Name' });
    expect(name().value).toBe('Untitled item');
    await press('Cancel');
    t.type(QUESTION);
    await t.run('file.save');
    expect(name().value).toBe('Which pigment makes a leaf green');
    const d = within(dialog());
    expect(d.getByRole<HTMLInputElement>('radio', { name: /One file \(\.zip\)/ }).checked).toBe(
      true,
    );
    expect(d.getByRole('radio', { name: /Folder of files/ })).toBeTruthy();
    // Woordenlijst W1: the file is the item; "question" stays free for what the student answers
    // (Dutch walkthrough 2026-12-26, L4 and L5).
    expect(d.getByRole('radio', { name: /This item only \(\.xml\)/ })).toBeTruthy();
    expect(dialog().textContent).toContain('Just this item, without a package.');
    expect(dialog().textContent).not.toContain('version control');
    expect(dialog().textContent).not.toContain('Package');
  });

  it('a tab without changes of its own says the others have them, not "Unsaved changes"', async () => {
    const t = boot();
    const first = t.newItem();
    t.type('First');
    await t.saveAs('/Documents/two.zip', 'two');
    expect(status()).toMatch(/Saved \d\d:\d\d/);
    t.newItem();
    t.type('Second');
    expect(status()).toContain('Unsaved changes');
    act(() => {
      t.runtime.controller.activate(first);
    });
    expect(status()).toContain('Saved · other tabs have changes');
    expect(status()).not.toContain('Unsaved changes');
  });
});

describe('Close package and Exit ask like Word', () => {
  it('[K3] Close package: nothing to ask when saved; Cancel keeps it; Save saves and closes', async () => {
    const t = boot({ os: 'linux' });
    t.newItem();
    t.type(QUESTION);
    await t.saveAs('/home/teacher/plants.zip', 'plants');
    await t.run('file.closePackage');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(t.state().activeId).toBe(START_ID);
    expect(document.querySelector('.qe-pkg-where')).toBeNull();

    await act(() => t.runtime.controller.openRecent(t.state().recent[0]?.id ?? ''));
    await waitFor(() => {
      expect(t.state().pkg).not.toBeNull();
    });
    t.newItem();
    t.type('More text.');
    await t.run('file.closePackage');
    expect(dialog().textContent).toContain('has changes that are not saved');
    await press('Cancel');
    expect(t.state().pkg).not.toBeNull();
    await t.run('file.closePackage');
    await press("Don't save");
    await waitFor(() => {
      expect(t.state().pkg).toBeNull();
    });
  });

  it('[A2] the question names three and counts the rest; Cancel keeps the window', async () => {
    const t = bootDesktop();
    for (const words of ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo']) {
      t.newItem();
      t.type(words);
    }
    await t.run('file.exit');
    expect(
      within(dialog())
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Alpha', 'Bravo', 'Charlie', 'and 2 more']);
    await press('Cancel');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(t.controller.state.closed).toBe(false);
  });

  it('[A1, A2] New window opens one; Exit without unsaved work ends the app at once', async () => {
    const t = bootDesktop();
    await t.run('file.newWindow');
    expect(t.controller.state.newWindows).toBe(1);
    await t.run('file.exit');
    await waitFor(() => {
      expect(t.controller.state.exited).toBe(true);
    });
  });

  it("[A2] Don't save leaves without saving and keeps no recovery copy", async () => {
    const t = bootDesktop();
    t.newItem();
    t.type('Unsaved words');
    await act(async () => {
      t.controller.goToBackground();
      await new Promise((r) => setTimeout(r, 20));
    });
    await t.run('file.exit');
    expect(dialog().textContent).toContain('“Unsaved words” has changes that are not saved.');
    await press("Don't save");
    await waitFor(() => {
      expect(t.controller.state.exited).toBe(true);
    });
    const { platform } = t.controller.restart();
    expect(await platform.recovery.list()).toEqual([]);
  });

  it('[A2] Cancel in the Save as dialog of Exit keeps the window', async () => {
    const t = bootDesktop();
    t.newItem();
    t.type('Unsaved words');
    await t.run('file.exit');
    // Nothing queued: the system's Save window is cancelled.
    await press('Save');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(t.controller.state.exited).toBe(false);
    expect(t.controller.state.closed).toBe(false);
    expect(activeDoc(t.state())).toBeTruthy();
  });
});

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (id: string, title: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p>${title}</p></qti-item-body>
</qti-assessment-item>`);

/** Two questions at the same paths in every package. */
function build(prefix: string): Uint8Array {
  const p = cp.createPackage({ identifier: `PKG-${prefix}` });
  cp.addItem(p, item('q1', `${prefix} one`), { path: 'items/q1.xml' });
  cp.addItem(p, item('q2', `${prefix} two`), { path: 'items/q2.xml' });
  cp.finalizePackage(p);
  return zipPackage(createPackageData(cp.toPackageData(p).data.files));
}

describe('tabs per package', () => {
  const treeitem = (name: RegExp) => screen.queryAllByRole('treeitem', { name });
  const clickItem = (name: RegExp) =>
    act(async () => {
      fireEvent.click(screen.getByRole('treeitem', { name }));
      await Promise.resolve();
    });
  const current = () => all('[role="treeitem"][aria-current="page"]').map((e) => e.textContent);

  it('the same path in two packages is two tabs; list, sheet, tree and rename are per package', async () => {
    const t = boot();
    const tabId = () => t.state().activeId;
    await t.open('/Documents/Alpha.zip', build('Alpha'));
    await clickItem(/Alpha one/);
    const alpha = tabId();
    expect(current()).toHaveLength(1);
    await t.run('view.packageList');
    await t.run('view.sharedSheet');
    await t.open('/Documents/Beta.zip', build('Beta'));
    // Beta has nothing open: its tree marks nothing.
    expect(current()).toEqual([]);
    await clickItem(/Beta one/);
    expect(tabId()).not.toBe(alpha);
    expect(current().join()).toContain('Beta one');
    await t.run('view.packageList');
    await t.run('view.sharedSheet');
    const names = all('[role="tab"]').map((e) => e.getAttribute('aria-label') ?? e.textContent);
    expect(names.filter((n) => /packing list/i.test(n))).toHaveLength(2);
    expect(names.filter((n) => /package sheet|shared/i.test(n))).toHaveLength(2);
    // Two of a kind: the tab says of which package (web walkthrough W-M4).
    expect(names.filter((n) => /packing list · Alpha/i.test(n))).toHaveLength(1);
    expect(names.filter((n) => /packing list · Beta/i.test(n))).toHaveLength(1);
    act(() => {
      t.runtime.controller.activate(alpha);
    });
    expect(treeitem(/Alpha two/)).toHaveLength(1);
    expect(treeitem(/Beta/)).toEqual([]);
    expect(current().join()).toContain('Alpha one');
    expect(q('#qe-doc-panel .ProseMirror').textContent).toContain('Alpha one');
  });
});

describe('typing and the check of the page', () => {
  it('[H10] the list of problems follows long typing: it does not wait for a pause', async () => {
    const t = boot();
    t.newItem({ withChoice: true });
    const before = () => document.querySelector('[data-problem-margin]')?.textContent;
    await waitFor(() => {
      expect(before()).toContain('3 answers are empty');
    });
    vi.useFakeTimers();
    try {
      act(() => {
        fireEvent.input(all('.qe-ix-row input')[0] as HTMLElement, { target: { value: 'a' } });
      });
      // A change every 80 ms, so no pause of a quarter of a second ever comes.
      for (let i = 2; i <= 14; i += 1) {
        act(() => {
          vi.advanceTimersByTime(80);
          fireEvent.input(all('.qe-ix-row input')[0] as HTMLElement, {
            target: { value: 'a'.repeat(i) },
          });
        });
      }
      expect(before()).toContain('2 answers are empty');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('a new question from Start and a picture address', () => {
  it('Start › Multiple choice puts the cursor in the prompt (user test #2)', async () => {
    boot();
    act(() => {
      fireEvent.click(q('[data-start-tile="multipleChoice"]'));
    });
    await waitFor(() => {
      expect(document.activeElement?.className).toContain('qe-ix-prompt');
    });
    expect(all('#qe-doc-panel [data-qe-object="interaction"]')).toHaveLength(1);
  });
});

describe('one name for a new question, however it is made (woordenlijst rule 4)', () => {
  it.each([
    ['multipleChoice', 'Multiple choice 1'],
    ['shortAnswer', 'Short answer 1'],
  ])('Start › %s is called %s, as in New in this package', async (tile, name) => {
    const t = boot();
    await act(async () => {
      fireEvent.click(q(`[data-start-tile="${tile}"]`));
      await Promise.resolve();
    });
    const active = () => t.state().docs.find((d) => d.id === t.state().activeId);
    expect(active()?.attrs.title).toBe(name);
  });

  it('File › New › Multiple choice numbers on; a blank item stays unnamed', async () => {
    const t = boot();
    const title = () => t.state().docs.find((d) => d.id === t.state().activeId)?.attrs.title;
    await t.run('file.new.multipleChoice');
    expect(title()).toBe('Multiple choice 1');
    await t.run('file.new.multipleChoice');
    expect(title()).toBe('Multiple choice 2');
    await t.run('file.new');
    expect(title()).toBe('');
  });
});

describe('export and the first save in a package', () => {
  it('[P2-6] Export asks for a title when there is none, names the file after it and writes it', async () => {
    const saved: { name: string; blob: Blob }[] = [];
    let blob = new Blob();
    URL.createObjectURL = (b) => {
      blob = b as Blob;
      return 'blob:x';
    };
    URL.revokeObjectURL = () => undefined;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push({ name: this.download, blob });
    });
    const t = boot();
    t.newItem();
    t.type('What is 2 + 2?');
    await t.run('file.export.item');
    const title = () => within(dialog()).getByLabelText<HTMLInputElement>('Title');
    const button = () =>
      within(dialog()).getByRole<HTMLButtonElement>('button', { name: 'Export' });
    expect(title().value).toBe('What is 2 + 2?');
    act(() => {
      fireEvent.change(title(), { target: { value: '' } });
    });
    expect(button().disabled).toBe(true);
    act(() => {
      fireEvent.change(title(), { target: { value: 'Arithmetic' } });
    });
    await press('Export');
    await waitFor(() => {
      expect(saved.map((f) => f.name)).toEqual(['Arithmetic.xml']);
    });
    expect(await saved[0]?.blob.text()).toContain('title="Arithmetic"');
    // The title is the item's now: a second export does not ask again.
    await t.run('file.export.item');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(saved).toHaveLength(2);
    vi.restoreAllMocks();
  });

  it('[W-desktop] the first save of a question in a package offers its first line as the title', async () => {
    const t = boot({ os: 'linux' });
    await t.run('file.new.package');
    t.newItem();
    t.type(QUESTION);
    await t.run('file.save');
    await waitFor(() => {
      expect(within(dialog()).getByLabelText<HTMLInputElement>('Title').value).toBe(QUESTION);
    });
    expect(within(dialog()).getByRole<HTMLButtonElement>('button', { name: 'Save' }).disabled).toBe(
      false,
    );
  });

  it('Item › Set label status to draft writes it in the label of the item', async () => {
    const t = boot();
    t.newItem();
    t.type('Bees live in a hive.');
    await t.saveAs('/Documents/bees.zip', 'bees');
    await t.run('item.markDraft');
    await waitFor(() => {
      expect((q('[data-control-id="label.status"]') as HTMLSelectElement).value).toBe('draft');
    });
  });
});

describe('a part of the app that cannot be drawn', () => {
  const broken = window as { __qti3Fail?: { place: string; docId?: string } };
  beforeEach(() => {
    vi.stubEnv('MODE', 'e2e');
    // React reports the failure on the console; it is on purpose here.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    delete broken.__qti3Fail;
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  function twoItemsSecondBroken(place: 'document' | 'properties') {
    const t = boot();
    const alpha = t.newItem();
    t.type('Alpha');
    const bravo = t.newItem();
    t.type('Bravo');
    act(() => {
      t.runtime.controller.activate(alpha);
    });
    broken.__qti3Fail = { place, docId: bravo };
    act(() => {
      t.runtime.controller.activate(bravo);
    });
    return { t, alpha, bravo };
  }
  const message = () =>
    screen.queryAllByRole('alert').find((a) => a.textContent.includes('cannot be shown'));

  it.each(['document', 'properties'] as const)(
    'a failure in the %s leaves the app and the other tab working',
    (place) => {
      const { t, alpha } = twoItemsSecondBroken(place);
      expect(message()?.textContent).toContain('kept for recovery');
      expect(screen.getByRole('menubar', { name: 'Main menu' })).toBeTruthy();
      act(() => {
        t.runtime.controller.activate(alpha);
      });
      expect(message()).toBeUndefined();
      t.type(' still here');
      expect(q('#qe-doc-panel .ProseMirror').textContent).toContain('still here');
    },
  );

  it('Open in XML view shows the XML; Close asks and takes only that tab away', async () => {
    const { t, bravo } = twoItemsSecondBroken('document');
    delete broken.__qti3Fail;
    act(() => {
      fireEvent.click(within(message() as HTMLElement).getByText('Open in XML view'));
    });
    await waitFor(() => {
      expect(q('[data-xml-view]')).toBeTruthy();
    });
    expect((q('[data-xml-view]') as HTMLTextAreaElement).value).toContain('Bravo');
    expect(message()).toBeUndefined();
    broken.__qti3Fail = { place: 'document', docId: bravo };
    await t.run('view.page');
    act(() => {
      fireEvent.click(within(message() as HTMLElement).getByRole('button', { name: 'Close' }));
    });
    await press("Don't save");
    await waitFor(() => {
      expect(t.state().docs).toHaveLength(1);
    });
    expect(q('#qe-doc-panel .ProseMirror').textContent).toContain('Alpha');
  });

  it('a failure in the package list leaves the document working', () => {
    const t = boot();
    t.newItem();
    t.type('Alpha');
    broken.__qti3Fail = { place: 'packageList' };
    act(() => {
      t.runtime.controller.newItem();
    });
    const notice = screen.getByRole('alert');
    expect(notice.textContent).toContain('contents of the package cannot be shown');
    expect(notice.textContent).toContain('offered again after reloading');
    expect(q('#qe-doc-panel .ProseMirror')).toBeTruthy();
    expect(screen.getByRole('menubar', { name: 'Main menu' })).toBeTruthy();
  });
});

describe('menus say the keys and follow the view (WCAG 2.2 3.2.4)', () => {
  const openMenu = (name: string) => {
    act(() => {
      fireEvent.click(screen.getByRole('menuitem', { name }));
    });
  };
  const close = () => {
    act(() => {
      fireEvent.keyDown(screen.getAllByRole('menu')[0] as HTMLElement, { key: 'Escape' });
    });
  };
  const entry = (name: RegExp) => screen.getByRole('menuitem', { name });
  const keys = (name: RegExp) => entry(name).getAttribute('aria-keyshortcuts');
  const off = (name: RegExp) => entry(name).getAttribute('aria-disabled') === 'true';

  it('[info§2.3] Edit, Item and View carry the keys; F9 calculates from anywhere in Scoring', async () => {
    const t = boot();
    t.newItem({ withChoice: true });
    openMenu('Edit');
    expect(keys(/^Move up/)).toContain('Alt+Shift+ArrowUp');
    expect(keys(/^Move down/)).toContain('Alt+Shift+ArrowDown');
    expect(keys(/^Redo/)).toMatch(/Control\+Y.*Control\+Shift\+Z|Control\+Shift\+Z.*Control\+Y/);
    expect(keys(/^Context menu/)).toBe('Shift+F10');
    close();
    openMenu('Item');
    expect(keys(/^Try it/)).toBe('Control+Shift+F2');
    expect(keys(/^Calculate score/)).toBe('F9');
    expect(keys(/^Draw again/)).toBe('Shift+F9');
    close();
    openMenu('View');
    expect(keys(/^Previous region/)).toBe('Shift+F6');
    expect(off(/^Start again/)).toBe(true);
    expect(off(/^Back to editing/)).toBe(true);
    close();
    await t.run('view.scoring');
    const rules = await screen.findByRole('tab', { name: /Rules/ });
    act(() => {
      fireEvent.keyDown(rules, { key: 'F9' });
    });
    await waitFor(() => {
      expect(q('[data-announcer]').textContent).toContain('Result:');
    });
  });

  it('View › Test outline shows as checked what the outline shows', async () => {
    const t = boot();
    act(() => {
      t.runtime.controller.newTest();
    });
    await screen.findByRole('treegrid', { name: 'Test outline' });
    await t.run('outline.showHeadings');
    await t.run('outline.showSettings');
    openMenu('View');
    act(() => {
      fireEvent.click(entry(/^Test outline/));
    });
    const radio = (name: RegExp) => screen.getByRole('menuitemradio', { name });
    expect(radio(/^Show everything/).getAttribute('aria-checked')).toBe('false');
    expect(radio(/^Show everything/).getAttribute('aria-keyshortcuts')).toBe('Alt+Shift+A');
    expect(radio(/^Show parts and sections only/).getAttribute('aria-checked')).toBe('true');
    const settings = screen.getByRole('menuitemcheckbox', { name: /^Show settings/ });
    expect(settings.getAttribute('aria-checked')).toBe('true');
    expect(settings.getAttribute('aria-keyshortcuts')).toBe('Alt+Shift+S');
  });

  it('the status bar counts the page as it is, also in another view (user test #9)', async () => {
    const t = boot();
    t.newItem({ withChoice: true });
    await waitFor(() => {
      expect(status()).toContain('2 to do');
    });
    await t.run('view.xml');
    expect(status()).toContain('2 to do');
  });
});

describe('a test and the questions open next to it (web walkthrough W-M1)', () => {
  it('[impl§6.1] counts the points of a question as its tab has it, before it is saved', async () => {
    const t = boot();
    const item = t.newItem({ withChoice: true });
    t.type('Which pigment?');
    await t.saveAs('/Documents/points.zip', 'points');
    const test = t.newTest();
    const href = t.runtime.controller.pathOfDoc(item);
    act(() => {
      const open = useTestStore.getState().docs[test];
      if (!open) throw new Error('no test');
      const added = testOutline.addItems(open.doc, [], [{ identifier: 'q1', href }]);
      useTestStore.getState().commit(test, added.doc, open.selected, 'add');
    });
    const points = () => all('[data-test-row] .qe-to-num').map((c) => c.textContent);
    await waitFor(() => {
      expect(points()).toContain('no points set');
    });
    act(() => {
      t.runtime.controller.activate(item);
    });
    await waitFor(() => {
      expect(q('[aria-label^="Mark correct"]')).toBeTruthy();
    });
    act(() => {
      fireEvent.click(q('[aria-label^="Mark correct"]'));
    });
    act(() => {
      t.runtime.controller.activate(test);
    });
    await waitFor(() => {
      expect(points()).not.toContain('no points set');
      expect(points()).toContain('1');
    });
  });
});

describe('a converted package (web walkthrough W-M4)', () => {
  it('opens at the top: the focus is on the conversion bar, not down in the list', async () => {
    const t = boot();
    const v2 = 'http://www.imsglobal.org/xsd/imsqti_v2p2';
    const question = (id: string) =>
      `<assessmentItem xmlns="${v2}" identifier="${id}" title="${id}" adaptive="false" timeDependent="false"><itemBody><p>${id}</p></itemBody></assessmentItem>`;
    const resource = (id: string) =>
      `<resource identifier="${id}" type="imsqti_item_xmlv2p2" href="${id}.xml"><file href="${id}.xml"/></resource>`;
    const manifest = `<manifest xmlns="http://www.imsglobal.org/xsd/imscp_v1p1" identifier="M1"><metadata><schema>QTIv2.2 Package</schema><schemaversion>1.0.0</schemaversion></metadata><organizations/><resources>${resource('one')}${resource('two')}</resources></manifest>`;
    await t.open(
      '/Documents/old.zip',
      zipPackage(
        createPackageData([
          textFile('imsmanifest.xml', manifest),
          textFile('one.xml', question('one')),
          textFile('two.xml', question('two')),
        ]),
      ),
    );
    await waitFor(() => {
      expect(document.activeElement?.getAttribute('data-import-bar')).toBe('package');
    });
  });
});

describe('platform differences and the package filter', () => {
  const openNew = () => {
    act(() => {
      fireEvent.click(screen.getByRole('menuitem', { name: 'File' }));
    });
    act(() => {
      fireEvent.click(screen.getByRole('menuitem', { name: 'New' }));
    });
    const menu = screen.getByRole('menu', { name: 'New' });
    return within(menu).getByRole('menuitem', { name: /^Item(?! )/ }).textContent;
  };

  it('web: New item has no shortcut; desktop: it has Ctrl+N and Save asks name and place in one window', async () => {
    boot();
    expect(openNew()).not.toContain('Ctrl');
    cleanup();
    as('os:linux,runtime:tauri');
    boot({ os: 'linux' });
    expect(openNew()).toContain('Ctrl+N');
    cleanup();
    const t = boot({ os: 'linux' });
    t.newItem();
    t.controller.nextPick('/home/teacher/new.zip');
    await t.run('file.save');
    await waitFor(() => {
      expect(status()).toMatch(/Saved \d\d:\d\d/);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it("[A2] desktop: Save at Exit takes the system's Save window, writes the file and ends the app", async () => {
    as('os:linux,runtime:tauri');
    const t = boot({ os: 'linux' });
    t.newItem();
    t.type('Unsaved words');
    await t.run('file.exit');
    t.controller.nextPick('/home/teacher/exit.zip');
    await press('Save');
    await waitFor(() => {
      expect(t.controller.state.exited).toBe(true);
    });
    expect(t.controller.disk.has('/home/teacher/exit.zip')).toBe(true);
  });

  it('macOS desktop: no menu bar in the window', () => {
    as('os:mac,runtime:tauri');
    boot({ os: 'macos' });
    expect(screen.queryByRole('menubar')).toBeNull();
  });

  it('the filter narrows the tree of the package and says how many are shown', async () => {
    const t = boot();
    await t.open('/Documents/Alpha.zip', build('Alpha'));
    expect(screen.getAllByRole('treeitem', { name: /Alpha/ })).toHaveLength(2);
    act(() => {
      fireEvent.change(screen.getByRole('searchbox', { name: 'Filter items' }), {
        target: { value: 'two' },
      });
    });
    expect(screen.getByText('1 of 2')).toBeTruthy();
    expect(screen.queryByRole('treeitem', { name: /Alpha one/ })).toBeNull();
  });
});

describe('the last safety net', () => {
  function Broken(): never {
    throw new Error('on purpose');
  }

  it('a failure in the shell shows a message with Reload, not a white screen', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(
      <ReloadBoundary what="app">
        <Broken />
      </ReloadBoundary>,
    );
    const notice = screen.getByRole('alert');
    expect(document.activeElement).toBe(notice);
    expect(notice.textContent).toContain('Something went wrong');
    expect(notice.textContent).toContain('offered again after reloading');
    expect(within(notice).getByRole('button', { name: 'Reload' })).toBeTruthy();
    vi.restoreAllMocks();
  });
});

describe('Help', () => {
  it('Keyboard shortcuts opens with the focus on the list, not on Close below it', async () => {
    const t = boot();
    await t.run('help.shortcuts');
    const list = within(dialog()).getByRole('region', { name: 'Keyboard shortcuts' });
    await waitFor(() => {
      expect(document.activeElement).toBe(list);
    });
  });
});
