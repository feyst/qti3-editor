// @vitest-environment jsdom
import '../editorTexts';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { createMemoryPlatform } from '@qti3-editor/platform/testing';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { PackagePanel } from '../PackagePanel';
import { createShellRuntime } from '../runtime';
import { createTestRuntime } from '../testing';

// The menu of a file in the package tree (ux-jury P2-5) and the order of the tree.

beforeAll(() => {
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(cleanup);

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (id: string, title: string) =>
  parseItem(
    `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="${NS}" identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body><p>${title}</p></qti-item-body></qti-assessment-item>`,
  );
const testXml = (id: string, title: string) =>
  `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-test xmlns="${NS}" identifier="${id}" title="${title}"><qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="A" title="Section A" visible="true"/><qti-assessment-section identifier="B" title="Section B" visible="true"/></qti-test-part></qti-assessment-test>`;

async function open(build: (p: cp.QtiPackage) => void) {
  const made = createTestRuntime();
  const p = cp.createPackage({ identifier: 'PKG-tree' });
  build(p);
  made.controller.disk.set(
    '/Documents/Tree.zip',
    zipPackage(createPackageData(cp.toPackageData(p).data.files)),
  );
  made.controller.nextPick('/Documents/Tree.zip');
  await made.runtime.controller.openPackage('file');
  render(<PackagePanel />, { wrapper: made.wrapper });
  return made;
}

const withTest = (p: cp.QtiPackage): void => {
  cp.addItem(p, item('q1', 'Question 1'), { path: 'items/q1.xml' });
  cp.addItem(p, item('q2', 'Question 2'), { path: 'items/q2.xml' });
  cp.addTest(p, testXml('t1', 'Final test'), { path: 'tests/t1.xml', identifier: 't1' });
};

const row = (name: string) => screen.getByRole('treeitem', { name });
const menuOf = (name: string) => {
  fireEvent.contextMenu(row(name));
  return screen.getByRole('menu');
};
const choose = async (name: string, entry: string) => {
  const menu = menuOf(name);
  await act(async () => {
    fireEvent.click(within(menu).getByRole('menuitem', { name: entry }));
    await Promise.resolve();
  });
};
const text = (made: Awaited<ReturnType<typeof open>>, path: string): string => {
  const file = made.runtime.controller.packageData()?.files.find((f) => f.path === path);
  return file ? cp.bytesToText(file.bytes) : '';
};

describe('the order of the package tree', () => {
  it('sorts per kind by title, numbers by value and without regard for case', async () => {
    await open((p) => {
      cp.addItem(p, item('a', 'Question 10'), { path: 'items/a.xml' });
      cp.addItem(p, item('b', 'question 2'), { path: 'items/b.xml' });
      cp.addItem(p, item('c', 'Apple'), { path: 'items/c.xml' });
      cp.addItem(p, item('d', 'Question 1'), { path: 'items/d.xml' });
      cp.addTest(p, testXml('t2', 'Zeta test'), { path: 'tests/t2.xml', identifier: 't2' });
      cp.addTest(p, testXml('t1', 'Alpha test'), { path: 'tests/t1.xml', identifier: 't1' });
    });
    const names = screen.getAllByRole('treeitem').map((r) => r.textContent);
    const at = (n: string) => names.findIndex((x) => x.startsWith(n));
    const order = ['Apple', 'Question 1', 'question 2', 'Question 10'].map(at);
    expect(order).toEqual([...order].toSorted((a, b) => a - b));
    expect(at('Alpha test')).toBeLessThan(at('Zeta test'));
  });
});

describe('Add to test… in the menu of a question', () => {
  it('[asi-3.0.1:qti-assessment-item-ref/@href] the dialog asks for the section; Add puts an item ref in it', async () => {
    const made = await open(withTest);
    await choose('Question 2', 'Add to test…');
    const dialog = screen.getByRole('dialog');
    const section = within(dialog).getByRole('combobox', { name: 'Section' });
    fireEvent.change(section, {
      target: {
        value: within(dialog).getByRole<HTMLOptionElement>('option', { name: 'Section B' }).value,
      },
    });
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }));
      await Promise.resolve();
    });
    expect(text(made, 'tests/t1.xml')).toMatch(
      /title="Section B"[^>]*>\s*<qti-assessment-item-ref[^>]*href="\.\.\/items\/q2\.xml"/,
    );
  });

  it('[asi-3.0.1:qti-assessment-item-ref/@href] it is not there for a test, and a test open in a tab is not changed', async () => {
    const made = await open(withTest);
    expect(
      within(menuOf('Final test')).queryByRole('menuitem', { name: 'Add to test…' }),
    ).toBeNull();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    const before = text(made, 'tests/t1.xml');
    act(() => {
      made.runtime.controller.openItem({
        id: 'tests/t1.xml',
        title: 'Final test',
        folder: '',
        draft: false,
        kind: 'test',
      });
    });
    await choose('Question 2', 'Add to test…');
    await act(async () => {
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add' }));
      await Promise.resolve();
    });
    expect(text(made, 'tests/t1.xml')).toBe(before);
  });

  it('it is not there without a test', async () => {
    await open((p) => {
      cp.addItem(p, item('q1', 'Question 1'), { path: 'items/q1.xml' });
    });
    expect(
      within(menuOf('Question 1')).queryByRole('menuitem', { name: 'Add to test…' }),
    ).toBeNull();
  });
});

describe('a package that is not saved yet', () => {
  it('Duplicate is off and says to save first', () => {
    const made = createTestRuntime();
    made.runtime.controller.newItem();
    render(<PackagePanel />, { wrapper: made.wrapper });
    const menu = menuOf('Untitled item');
    expect(
      within(menu)
        .getByRole('menuitem', { name: /^Duplicate/ })
        .getAttribute('aria-disabled'),
    ).toBe('true');
    expect(menu.textContent).toContain('Save the package first.');
  });
});

describe('an XML draft that nothing can find again (ADR 0059, addendum 1)', () => {
  it('is removed at start', async () => {
    const { platform, controller } = createMemoryPlatform({ mode: 'fs-access', os: 'windows' });
    // Under a key of before addendum 1, of a window that is gone, without a recovery copy.
    controller.world.xmlDrafts.set('0f0f:qe-item.xml', {
      docKey: '0f0f:qe-item.xml',
      ownerId: 'gone',
      title: '',
      text: '<x/>',
      base: '<y/>',
      savedAt: Date.now(),
    });
    createShellRuntime({ platform });
    await waitFor(() => {
      expect(controller.world.xmlDrafts.size).toBe(0);
    });
  });
});
