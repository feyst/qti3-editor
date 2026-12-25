// @vitest-environment jsdom
import {
  createPageEditor,
  selectionInfo,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { createItem, serializeItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ShellContextProvider } from '../context';
import { editorT } from '../editorTexts';
import { PageProperties } from '../PageProperties';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});

const cleanups: (() => void)[] = [];
afterEach(() => {
  cleanup();
  for (const c of cleanups.splice(0)) c();
});

const callbacks: PageEditorCallbacks = {
  announce: () => undefined,
  status: () => undefined,
  onChange: () => undefined,
  onSelection: () => undefined,
  onPasteReport: () => undefined,
  requestDialog: () => undefined,
  requestBlockMenu: () => undefined,
  requestLeave: () => undefined,
};

function setup(kind: 'match' | 'associate') {
  const mount = document.createElement('div');
  document.body.append(mount);
  const editor: PageEditor = createPageEditor(mount, {
    item: createItem({ identifier: 'i1', title: 'T', lang: 'en' }),
    t: editorT,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  editor.run('insert.interaction', { kind });
  cleanups.push(() => {
    editor.destroy();
    mount.remove();
  });
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.store.getState().newItem();
  const context = {
    ...runtime.context,
    controller: { page: { editor: () => editor } },
  } as unknown as typeof runtime.context;
  const ui = () => {
    runtime.store.getState().update(id, (d) => {
      d.page.selection = selectionInfo(editor.view.state);
    });
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('no doc');
    return (
      <ShellContextProvider value={context}>
        <PageProperties doc={doc} />
      </ShellContextProvider>
    );
  };
  const view = render(ui(), { wrapper: ({ children }) => wrapper({ children }) });
  const control = (name: string) => {
    const el = document.querySelector<HTMLInputElement | HTMLSelectElement>(
      `[data-control-id="${name}"]`,
    );
    if (!el) throw new Error(`no control ${name}`);
    return el;
  };
  const change = (name: string, value: string, within = '') => {
    const inside = within
      ? document.querySelector<HTMLInputElement | HTMLSelectElement>(
          `${within} [data-control-id="${name}"]`,
        )
      : null;
    const target = inside ?? control(name);
    fireEvent.change(target, { target: { value } });
    if (within) fireEvent.blur(target);
    view.rerender(ui());
  };
  return { editor, change, control, view, ui, xml: () => serializeItem(editor.currentItem()) };
}

describe('Match Properties set the XML (info§5.89)', () => {
  it('max/min associations, left and right match-max, shuffle', () => {
    const t = setup('match');
    t.change('match.maxAssociations', '1');
    expect(t.xml()).toContain('max-associations="1"');
    t.change('match.minAssociations', '1');
    expect(t.xml()).toContain('min-associations="1"');
    t.change('match.leftMax', '0');
    expect(t.xml().match(/match-max="0"/g)?.length).toBe(5);
    t.change('match.rightMax', '1');
    expect(t.xml().match(/match-max="0"/g)?.length).toBe(2);
    fireEvent.click(t.control('match.shuffle'));
    expect(t.xml()).toContain('shuffle="true"');
  });

  it('the table of the choices has a head for every column of numbers (walkthrough 8)', () => {
    setup('match');
    const heads = [...document.querySelectorAll('.qe-props-items thead th[scope="col"]')].map(
      (th) => th.textContent,
    );
    expect(heads).toEqual(['Used at most', 'Used at least', 'Group', 'Fixed']);
  });

  it('[asi-3.0.1:qti-simple-match-set] Attributes of the lists: id goes to the left or the right qti-simple-match-set', () => {
    const t = setup('match');
    const lists = '[data-attributes-of="qti-simple-match-set"]';
    t.change('page.attr.id', 'left-list', lists);
    expect(t.xml()).toMatch(/<qti-simple-match-set[^>]* id="left-list"/);
    t.change('page.attr.scope', '1', lists);
    t.change('page.attr.id', 'right-list', lists);
    const sets = t.xml().match(/<qti-simple-match-set[^>]*>/g) ?? [];
    expect(sets[0]).toContain('id="left-list"');
    expect(sets[1]).toContain('id="right-list"');
  });

  it('the author-set maximum stops following, and the button follows again', () => {
    const t = setup('match');
    t.change('match.maxAssociations', '1');
    t.view.rerender(t.ui());
    const follow = document.querySelector<HTMLButtonElement>('[data-follow-items]');
    expect(follow).not.toBeNull();
    fireEvent.click(follow as HTMLButtonElement);
    expect(t.xml()).toContain('max-associations="2"');
  });

  it('table with checkboxes (class) and the top-left text', () => {
    const t = setup('match');
    // The Look section is collapsed but rendered.
    fireEvent.click(t.control('match.tabular'));
    expect(t.xml()).toContain('class="qti-match-tabular"');
    t.view.rerender(t.ui());
    t.change('match.firstHeader', 'Plant');
    expect(t.xml()).toContain('data-first-column-header="Plant"');
    t.view.rerender(t.ui());
    fireEvent.click(t.control('match.tabular'));
    expect(t.xml()).not.toContain('qti-match-tabular');
  });

  it('per item: can be used, must be used, only with', () => {
    const t = setup('match');
    const max = document.querySelectorAll<HTMLInputElement>('[data-control-id="match.itemMax"]')[0];
    const min = document.querySelectorAll<HTMLInputElement>('[data-control-id="match.itemMin"]')[0];
    const group = document.querySelectorAll<HTMLInputElement>(
      '[data-control-id="match.itemGroup"]',
    )[0];
    if (!max || !min || !group) throw new Error('no item controls');
    fireEvent.change(max, { target: { value: '3' } });
    expect(t.xml()).toContain('identifier="LeftA" match-max="3"');
    fireEvent.change(
      document.querySelectorAll<HTMLInputElement>('[data-control-id="match.itemMin"]')[0] ?? min,
      { target: { value: '1' } },
    );
    expect(t.xml()).toContain('match-min="1"');
    fireEvent.change(
      document.querySelectorAll<HTMLInputElement>('[data-control-id="match.itemGroup"]')[0] ??
        group,
      { target: { value: 'g1' } },
    );
    expect(t.xml()).toContain('match-group="g1"');
  });
});

describe('Associate Properties set the XML', () => {
  it('each item at most one pair or several, max associations, shuffle', () => {
    const t = setup('associate');
    t.change('associate.eachMax', '0');
    expect(t.xml().match(/match-max="0"/g)?.length).toBe(4);
    t.change('associate.maxAssociations', '3');
    expect(t.xml()).toContain('max-associations="3"');
    fireEvent.click(t.control('associate.shuffle'));
    expect(t.xml()).toContain('shuffle="true"');
  });
});
