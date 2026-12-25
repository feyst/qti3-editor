// @vitest-environment jsdom
import {
  createPageEditor,
  selectionInfo,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { createItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { NodeSelection } from '@tiptap/pm/state';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ShellContextProvider } from './context';
import { editorT } from './editorTexts';
import { interactionElementOf } from './interactionProps';
import { PageAccessibility, PageProperties } from './PageProperties';
import { hiddenOf, partReasonOf, questionOfControl } from './searchKinds';
import { KINDS } from './searchReach.data';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

/**
 * The other half of the Alt+Q reach (searchReach.test.ts says which control a query gives): that
 * control is in the side panel of a new question of that kind, or a rule of `searchKinds` says what
 * makes it show. Without this a hit can lead nowhere while the search itself stays right.
 */

/** The kind of the Insert menu per element. */
const INSERT: Readonly<Record<string, string>> = {
  'qti-choice-interaction': 'choice',
  'qti-text-entry-interaction': 'text-entry',
  'qti-extended-text-interaction': 'extended-text',
  'qti-inline-choice-interaction': 'inline-choice',
  'qti-order-interaction': 'order',
  'qti-match-interaction': 'match',
  'qti-associate-interaction': 'associate',
  'qti-gap-match-interaction': 'gap-match',
  'qti-hottext-interaction': 'hottext',
  'qti-hotspot-interaction': 'hotspot',
  'qti-select-point-interaction': 'select-point',
  'qti-position-object-stage': 'position-object',
  'qti-graphic-order-interaction': 'graphic-order',
  'qti-graphic-associate-interaction': 'graphic-associate',
  'qti-graphic-gap-match-interaction': 'graphic-gap-match',
  'qti-portable-custom-interaction': 'pci',
  'qti-drawing-interaction': 'drawing',
  'qti-upload-interaction': 'upload',
  'qti-slider-interaction': 'slider',
  'qti-end-attempt-interaction': 'end-attempt',
};

const ARGS = {
  src: 'images/plant.png',
  alt: 'A plant',
  width: 600,
  height: 380,
  module: 'myModule',
  typeIdentifier: 'urn:example.com:pci:thing',
};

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

/** The control ids of the Properties and Accessibility tabs of a new question, folds opened. */
function controlsOf(element: string): Set<string> {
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
  cleanups.push(() => {
    editor.destroy();
    mount.remove();
  });
  editor.run('insert.interaction', { kind: INSERT[element], ...ARGS });
  let at = -1;
  editor.view.state.doc.descendants((node, pos) => {
    const name = interactionElementOf(node);
    if (at < 0 && name?.startsWith(element.replace('-stage', ''))) at = pos;
    return at < 0;
  });
  if (at < 0) throw new Error(`no ${element} was inserted`);
  editor.view.dispatch(
    editor.view.state.tr.setSelection(NodeSelection.create(editor.view.state.doc, at)),
  );
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.store.getState().newItem();
  runtime.store.getState().update(id, (d) => {
    d.page.selection = selectionInfo(editor.view.state);
  });
  const doc = activeDoc(runtime.store.getState());
  if (!doc) throw new Error('no doc');
  const context = {
    ...runtime.context,
    controller: { page: { editor: () => editor } },
  } as unknown as typeof runtime.context;
  render(
    <ShellContextProvider value={context}>
      <PageProperties doc={doc} />
      <PageAccessibility doc={doc} />
    </ShellContextProvider>,
    { wrapper: ({ children }) => wrapper({ children }) },
  );
  for (let round = 0; round < 2; round += 1)
    for (const fold of document.querySelectorAll('button[aria-expanded="false"]'))
      fireEvent.click(fold);
  return new Set(
    [...document.querySelectorAll('[data-control-id]')].map(
      (el) => el.getAttribute('data-control-id') ?? '',
    ),
  );
}

describe('The setting Alt+Q gives is there (ADR 0008)', () => {
  it.each(KINDS)('$kind: every setting of the question can be reached', ({ element, wants }) => {
    if (element === null) throw new Error('a kind without an element');
    const there = controlsOf(element);
    const unreachable = wants.flatMap(([, attribute, controls]) => {
      const own = controls.filter(
        (id) => questionOfControl(id) === element || id.startsWith('ixclass.'),
      );
      // A setting of the document, the picture or the package is not in the question's panel.
      if (own.length === 0) return [];
      const reached = own.some((id) => {
        if (there.has(id)) return true;
        const hidden = hiddenOf(id);
        if (!hidden) return false;
        // Either the control that shows it is there, or the search says what to choose first.
        return hidden.reveal === null || there.has(hidden.reveal) || partReasonOf(id) !== undefined;
      });
      return reached ? [] : [`${attribute}: ${own.join(', ')}`];
    });
    expect(unreachable).toEqual([]);
  });
});

describe('A new question says that "close enough" can be set (walkthrough Properties K6)', () => {
  it.each(['qti-select-point-interaction', 'qti-position-object-stage'])('%s', (element) => {
    controlsOf(element);
    const hints = [...document.querySelectorAll('.qe-empty, .qe-hint')].map((el) => el.textContent);
    expect(hints.join('\n')).toContain('close enough');
  });
});
