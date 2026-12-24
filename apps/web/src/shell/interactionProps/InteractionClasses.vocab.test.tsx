// @vitest-environment jsdom
import {
  createPageEditor,
  selectionInfo,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { NodeSelection } from '@tiptap/pm/state';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ShellContextProvider } from '../context';
import { editorT } from '../editorTexts';
import { PageProperties } from '../PageProperties';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';

/**
 * Properties > Layout classes of an interaction (vocab§1.2, the table "Interaction classes"):
 * every class the vocabulary names for the interaction is a choice that writes it into `class` of
 * the interaction itself, and taking the choice away removes it again. One test per class and
 * interaction; the title carries the row id of the coverage matrix.
 */
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (body: string): string => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" time-dependent="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="identifier"/>
<qti-item-body>${body}</qti-item-body></qti-assessment-item>`;

const BODIES: Record<string, string> = {
  'qti-text-entry-interaction':
    '<p>Answer <qti-text-entry-interaction response-identifier="RESPONSE"/></p>',
  'qti-extended-text-interaction':
    '<qti-extended-text-interaction response-identifier="RESPONSE"/>',
  'qti-inline-choice-interaction':
    '<p>Pick <qti-inline-choice-interaction response-identifier="RESPONSE"><qti-inline-choice identifier="A">a</qti-inline-choice></qti-inline-choice-interaction></p>',
  'qti-choice-interaction':
    '<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction>',
  'qti-order-interaction':
    '<qti-order-interaction response-identifier="RESPONSE"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-order-interaction>',
  'qti-match-interaction':
    '<qti-match-interaction response-identifier="RESPONSE" max-associations="2"><qti-simple-match-set><qti-simple-associable-choice identifier="A" match-max="1">a</qti-simple-associable-choice></qti-simple-match-set><qti-simple-match-set><qti-simple-associable-choice identifier="X" match-max="1">x</qti-simple-associable-choice></qti-simple-match-set></qti-match-interaction>',
  'qti-gap-match-interaction':
    '<qti-gap-match-interaction response-identifier="RESPONSE"><qti-gap-text identifier="G1" match-max="1">one</qti-gap-text><blockquote><p>Text <qti-gap identifier="g1"/> here.</p></blockquote></qti-gap-match-interaction>',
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

interface Rig {
  readonly editor: PageEditor;
  readonly view: ReturnType<typeof render>;
  readonly ui: () => React.ReactNode;
  readonly mount: HTMLElement;
}

function rig(element: string, body?: string): Rig {
  const mount = document.createElement('div');
  document.body.append(mount);
  const editor = createPageEditor(mount, {
    item: parseItem(item(body ?? BODIES[element] ?? '')),
    t: editorT,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  let at = -1;
  editor.view.state.doc.descendants((node, pos) => {
    if (
      at < 0 &&
      (node.type.name === 'interaction' ||
        node.type.name === 'interaction_inline' ||
        node.type.name === 'gap_match_interaction')
    )
      at = pos;
    return at < 0;
  });
  editor.view.dispatch(
    editor.view.state.tr.setSelection(NodeSelection.create(editor.view.state.doc, at)),
  );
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
  return { editor, view, ui, mount };
}

const classOf = (r: Rig, element: string): string => {
  const out = serializeItem(r.editor.currentItem());
  const tag = new RegExp(`<${element}(?:[^>"]|"[^"]*")*>`).exec(out)?.[0] ?? '';
  return /\sclass="([^"]*)"/.exec(tag)?.[1] ?? '';
};

/** Chooses `token` in its group (or ticks the flag), then takes it away again. */
function tick(r: Rig, element: string, control: string, token: string): void {
  const el = document.querySelector<HTMLInputElement | HTMLSelectElement>(
    `[data-control-id="${control}"]`,
  );
  if (!el) throw new Error(`no control ${control}`);
  const flag = el instanceof HTMLInputElement;
  expect(classOf(r, element).split(' ')).not.toContain(token);
  if (flag) fireEvent.click(el);
  else fireEvent.change(el, { target: { value: token } });
  r.view.rerender(r.ui());
  expect(classOf(r, element).split(' ')).toContain(token);
  const again = document.querySelector<HTMLInputElement | HTMLSelectElement>(
    `[data-control-id="${control}"]`,
  ) as HTMLInputElement | HTMLSelectElement;
  if (flag) fireEvent.click(again);
  else fireEvent.change(again, { target: { value: '' } });
  r.view.rerender(r.ui());
  expect(classOf(r, element).split(' ')).not.toContain(token);
}

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});

describe('choice: the classes of the vocabulary', () => {
  let r: Rig;
  beforeAll(() => {
    r = rig('qti-choice-interaction');
  });
  afterAll(() => {
    cleanup();
    r.editor.destroy();
    r.mount.remove();
  });
  it('[vocab:qti-labels-none] choice: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-choice-interaction', 'ixclass.labels', 'qti-labels-none');
  });
  it('[vocab:qti-labels-decimal] choice: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-choice-interaction', 'ixclass.labels', 'qti-labels-decimal');
  });
  it('[vocab:qti-labels-lower-alpha] choice: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-choice-interaction', 'ixclass.labels', 'qti-labels-lower-alpha');
  });
  it('[vocab:qti-labels-upper-alpha] choice: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-choice-interaction', 'ixclass.labels', 'qti-labels-upper-alpha');
  });
  it('[vocab:qti-labels-cjk-ideographic] choice: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-choice-interaction', 'ixclass.labels', 'qti-labels-cjk-ideographic');
  });
  it('[vocab:qti-labels-suffix-none] choice: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-choice-interaction', 'ixclass.suffix', 'qti-labels-suffix-none');
  });
  it('[vocab:qti-labels-suffix-period] choice: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-choice-interaction', 'ixclass.suffix', 'qti-labels-suffix-period');
  });
  it('[vocab:qti-labels-suffix-parenthesis] choice: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-choice-interaction', 'ixclass.suffix', 'qti-labels-suffix-parenthesis');
  });
  it('[vocab:qti-orientation-horizontal] choice: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-choice-interaction', 'ixclass.orientation', 'qti-orientation-horizontal');
  });
  it('[vocab:qti-orientation-vertical] choice: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-choice-interaction', 'ixclass.orientation', 'qti-orientation-vertical');
  });
  it('[vocab:qti-input-control-hidden] choice: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-choice-interaction', 'ixclass.inputControl', 'qti-input-control-hidden');
  });
  it('[vocab:qti-choices-stacking-1] choice: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-choice-interaction', 'ixclass.stacking', 'qti-choices-stacking-1');
  });
  it('[vocab:qti-choices-stacking-2] choice: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-choice-interaction', 'ixclass.stacking', 'qti-choices-stacking-2');
  });
  it('[vocab:qti-choices-stacking-3] choice: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-choice-interaction', 'ixclass.stacking', 'qti-choices-stacking-3');
  });
  it('[vocab:qti-choices-stacking-4] choice: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-choice-interaction', 'ixclass.stacking', 'qti-choices-stacking-4');
  });
  it('[vocab:qti-choices-stacking-5] choice: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-choice-interaction', 'ixclass.stacking', 'qti-choices-stacking-5');
  });
  it('[vocab:qti-writing-orientation-vertical-lr] choice: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-choice-interaction', 'ixclass.writing', 'qti-writing-orientation-vertical-lr');
  });
  it('[vocab:qti-writing-orientation-vertical-rl] choice: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-choice-interaction', 'ixclass.writing', 'qti-writing-orientation-vertical-rl');
  });
});

describe('answer box: the classes of the vocabulary', () => {
  let r: Rig;
  beforeAll(() => {
    r = rig('qti-text-entry-interaction');
  });
  afterAll(() => {
    cleanup();
    r.editor.destroy();
    r.mount.remove();
  });
  it('[vocab:qti-writing-orientation-vertical-lr] answer box: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-text-entry-interaction', 'ixclass.writing', 'qti-writing-orientation-vertical-lr');
  });
  it('[vocab:qti-writing-orientation-vertical-rl] answer box: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-text-entry-interaction', 'ixclass.writing', 'qti-writing-orientation-vertical-rl');
  });
});

describe('long answer: the classes of the vocabulary', () => {
  let r: Rig;
  beforeAll(() => {
    r = rig('qti-extended-text-interaction');
  });
  afterAll(() => {
    cleanup();
    r.editor.destroy();
    r.mount.remove();
  });
  it('[vocab:qti-writing-orientation-vertical-lr] long answer: ticks into the class of the interaction and takes it away again', () => {
    tick(
      r,
      'qti-extended-text-interaction',
      'ixclass.writing',
      'qti-writing-orientation-vertical-lr',
    );
  });
  it('[vocab:qti-writing-orientation-vertical-rl] long answer: ticks into the class of the interaction and takes it away again', () => {
    tick(
      r,
      'qti-extended-text-interaction',
      'ixclass.writing',
      'qti-writing-orientation-vertical-rl',
    );
  });
});

describe('order: the classes of the vocabulary', () => {
  let r: Rig;
  beforeAll(() => {
    r = rig('qti-order-interaction');
  });
  afterAll(() => {
    cleanup();
    r.editor.destroy();
    r.mount.remove();
  });
  it('[vocab:qti-orientation-horizontal] order: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-order-interaction', 'ixclass.orientation', 'qti-orientation-horizontal');
  });
  it('[vocab:qti-orientation-vertical] order: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-order-interaction', 'ixclass.orientation', 'qti-orientation-vertical');
  });
  it('[vocab:qti-choices-top] order: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-order-interaction', 'ixclass.placement', 'qti-choices-top');
  });
  it('[vocab:qti-choices-bottom] order: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-order-interaction', 'ixclass.placement', 'qti-choices-bottom');
  });
  it('[vocab:qti-choices-left] order: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-order-interaction', 'ixclass.placement', 'qti-choices-left');
  });
  it('[vocab:qti-choices-right] order: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-order-interaction', 'ixclass.placement', 'qti-choices-right');
  });
});

describe('match: the classes of the vocabulary', () => {
  let r: Rig;
  beforeAll(() => {
    r = rig('qti-match-interaction');
  });
  afterAll(() => {
    cleanup();
    r.editor.destroy();
    r.mount.remove();
  });
  it('[vocab:qti-choices-top] match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-match-interaction', 'ixclass.placement', 'qti-choices-top');
  });
  it('[vocab:qti-choices-bottom] match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-match-interaction', 'ixclass.placement', 'qti-choices-bottom');
  });
  it('[vocab:qti-choices-left] match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-match-interaction', 'ixclass.placement', 'qti-choices-left');
  });
  it('[vocab:qti-choices-right] match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-match-interaction', 'ixclass.placement', 'qti-choices-right');
  });
  it('[vocab:qti-header-hidden] match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-match-interaction', 'ixclass.headerHidden', 'qti-header-hidden');
  });
});

describe('gap match: the classes of the vocabulary', () => {
  let r: Rig;
  beforeAll(() => {
    r = rig('qti-gap-match-interaction');
  });
  afterAll(() => {
    cleanup();
    r.editor.destroy();
    r.mount.remove();
  });
  it('[vocab:qti-gap-placement] gap match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-gap-match-interaction', 'ixclass.gapPlacement', 'qti-gap-placement');
  });
  it('[vocab:qti-choices-top] gap match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-gap-match-interaction', 'ixclass.placement', 'qti-choices-top');
  });
  it('[vocab:qti-choices-bottom] gap match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-gap-match-interaction', 'ixclass.placement', 'qti-choices-bottom');
  });
  it('[vocab:qti-choices-left] gap match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-gap-match-interaction', 'ixclass.placement', 'qti-choices-left');
  });
  it('[vocab:qti-choices-right] gap match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-gap-match-interaction', 'ixclass.placement', 'qti-choices-right');
  });
  it('[vocab:qti-input-width-1] gap match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-gap-match-interaction', 'ixclass.inputWidth', 'qti-input-width-1');
  });
  it('[vocab:qti-input-width-2] gap match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-gap-match-interaction', 'ixclass.inputWidth', 'qti-input-width-2');
  });
  it('[vocab:qti-input-width-3] gap match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-gap-match-interaction', 'ixclass.inputWidth', 'qti-input-width-3');
  });
  it('[vocab:qti-input-width-4] gap match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-gap-match-interaction', 'ixclass.inputWidth', 'qti-input-width-4');
  });
  it('[vocab:qti-input-width-6] gap match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-gap-match-interaction', 'ixclass.inputWidth', 'qti-input-width-6');
  });
  it('[vocab:qti-input-width-10] gap match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-gap-match-interaction', 'ixclass.inputWidth', 'qti-input-width-10');
  });
  it('[vocab:qti-input-width-15] gap match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-gap-match-interaction', 'ixclass.inputWidth', 'qti-input-width-15');
  });
  it('[vocab:qti-input-width-20] gap match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-gap-match-interaction', 'ixclass.inputWidth', 'qti-input-width-20');
  });
  it('[vocab:qti-input-width-25] gap match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-gap-match-interaction', 'ixclass.inputWidth', 'qti-input-width-25');
  });
  it('[vocab:qti-input-width-30] gap match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-gap-match-interaction', 'ixclass.inputWidth', 'qti-input-width-30');
  });
  it('[vocab:qti-input-width-35] gap match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-gap-match-interaction', 'ixclass.inputWidth', 'qti-input-width-35');
  });
  it('[vocab:qti-input-width-40] gap match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-gap-match-interaction', 'ixclass.inputWidth', 'qti-input-width-40');
  });
  it('[vocab:qti-input-width-45] gap match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-gap-match-interaction', 'ixclass.inputWidth', 'qti-input-width-45');
  });
  it('[vocab:qti-input-width-50] gap match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-gap-match-interaction', 'ixclass.inputWidth', 'qti-input-width-50');
  });
  it('[vocab:qti-input-width-72] gap match: ticks into the class of the interaction and takes it away again', () => {
    tick(r, 'qti-gap-match-interaction', 'ixclass.inputWidth', 'qti-input-width-72');
  });
});

describe('answer box: Box width writes the width classes', () => {
  let r: Rig;
  beforeAll(() => {
    r = rig('qti-text-entry-interaction');
  });
  afterAll(() => {
    cleanup();
    r.editor.destroy();
    r.mount.remove();
  });
  it('[vocab:qti-input-width-1] answer box: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-text-entry-interaction', 'textEntry.width', 'qti-input-width-1');
  });
  it('[vocab:qti-input-width-2] answer box: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-text-entry-interaction', 'textEntry.width', 'qti-input-width-2');
  });
  it('[vocab:qti-input-width-3] answer box: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-text-entry-interaction', 'textEntry.width', 'qti-input-width-3');
  });
  it('[vocab:qti-input-width-4] answer box: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-text-entry-interaction', 'textEntry.width', 'qti-input-width-4');
  });
  it('[vocab:qti-input-width-6] answer box: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-text-entry-interaction', 'textEntry.width', 'qti-input-width-6');
  });
  it('[vocab:qti-input-width-10] answer box: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-text-entry-interaction', 'textEntry.width', 'qti-input-width-10');
  });
  it('[vocab:qti-input-width-15] answer box: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-text-entry-interaction', 'textEntry.width', 'qti-input-width-15');
  });
  it('[vocab:qti-input-width-20] answer box: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-text-entry-interaction', 'textEntry.width', 'qti-input-width-20');
  });
  it('[vocab:qti-input-width-25] answer box: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-text-entry-interaction', 'textEntry.width', 'qti-input-width-25');
  });
  it('[vocab:qti-input-width-30] answer box: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-text-entry-interaction', 'textEntry.width', 'qti-input-width-30');
  });
  it('[vocab:qti-input-width-35] answer box: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-text-entry-interaction', 'textEntry.width', 'qti-input-width-35');
  });
  it('[vocab:qti-input-width-40] answer box: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-text-entry-interaction', 'textEntry.width', 'qti-input-width-40');
  });
  it('[vocab:qti-input-width-45] answer box: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-text-entry-interaction', 'textEntry.width', 'qti-input-width-45');
  });
  it('[vocab:qti-input-width-50] answer box: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-text-entry-interaction', 'textEntry.width', 'qti-input-width-50');
  });
  it('[vocab:qti-input-width-72] answer box: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-text-entry-interaction', 'textEntry.width', 'qti-input-width-72');
  });
});

describe('dropdown: Box width writes the width classes', () => {
  let r: Rig;
  beforeAll(() => {
    r = rig('qti-inline-choice-interaction');
  });
  afterAll(() => {
    cleanup();
    r.editor.destroy();
    r.mount.remove();
  });
  it('[vocab:qti-input-width-1] dropdown: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-inline-choice-interaction', 'inlineChoice.width', 'qti-input-width-1');
  });
  it('[vocab:qti-input-width-2] dropdown: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-inline-choice-interaction', 'inlineChoice.width', 'qti-input-width-2');
  });
  it('[vocab:qti-input-width-3] dropdown: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-inline-choice-interaction', 'inlineChoice.width', 'qti-input-width-3');
  });
  it('[vocab:qti-input-width-4] dropdown: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-inline-choice-interaction', 'inlineChoice.width', 'qti-input-width-4');
  });
  it('[vocab:qti-input-width-6] dropdown: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-inline-choice-interaction', 'inlineChoice.width', 'qti-input-width-6');
  });
  it('[vocab:qti-input-width-10] dropdown: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-inline-choice-interaction', 'inlineChoice.width', 'qti-input-width-10');
  });
  it('[vocab:qti-input-width-15] dropdown: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-inline-choice-interaction', 'inlineChoice.width', 'qti-input-width-15');
  });
  it('[vocab:qti-input-width-20] dropdown: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-inline-choice-interaction', 'inlineChoice.width', 'qti-input-width-20');
  });
  it('[vocab:qti-input-width-25] dropdown: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-inline-choice-interaction', 'inlineChoice.width', 'qti-input-width-25');
  });
  it('[vocab:qti-input-width-30] dropdown: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-inline-choice-interaction', 'inlineChoice.width', 'qti-input-width-30');
  });
  it('[vocab:qti-input-width-35] dropdown: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-inline-choice-interaction', 'inlineChoice.width', 'qti-input-width-35');
  });
  it('[vocab:qti-input-width-40] dropdown: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-inline-choice-interaction', 'inlineChoice.width', 'qti-input-width-40');
  });
  it('[vocab:qti-input-width-45] dropdown: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-inline-choice-interaction', 'inlineChoice.width', 'qti-input-width-45');
  });
  it('[vocab:qti-input-width-50] dropdown: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-inline-choice-interaction', 'inlineChoice.width', 'qti-input-width-50');
  });
  it('[vocab:qti-input-width-72] dropdown: Box width ticks into the class and takes it away again', () => {
    tick(r, 'qti-inline-choice-interaction', 'inlineChoice.width', 'qti-input-width-72');
  });
});

/** The opening tag of the interaction as written. */
const tagOf = (r: Rig, element: string): string => {
  const out = serializeItem(r.editor.currentItem());
  return new RegExp(`<${element}(?:[^>"]|"[^"]*")*>`).exec(out)?.[0] ?? '';
};

// info§5.30.4 (choice) and info§5.97.4 (order): `orientation`; ADR 0011: the class and the
// attribute say the same; info§5.57.6 and §5.97.7: `data-choices-container-width`.
describe.each(['qti-choice-interaction', 'qti-order-interaction'])(
  '%s: Answers go writes the attribute and the class together',
  (element) => {
    let r: Rig;
    beforeAll(() => {
      r = rig(element);
    });
    afterAll(() => {
      cleanup();
      r.editor.destroy();
      r.mount.remove();
    });
    const select = (): HTMLSelectElement =>
      document.querySelector<HTMLSelectElement>(
        '[data-control-id="ixclass.orientation"]',
      ) as HTMLSelectElement;
    it(`[asi-3.0.1:${element}/@orientation] one choice sets orientation and qti-orientation-*, and clears both`, () => {
      fireEvent.change(select(), { target: { value: 'qti-orientation-horizontal' } });
      r.view.rerender(r.ui());
      expect(tagOf(r, element)).toContain('orientation="horizontal"');
      expect(classOf(r, element).split(' ')).toContain('qti-orientation-horizontal');
      fireEvent.change(select(), { target: { value: 'qti-orientation-vertical' } });
      r.view.rerender(r.ui());
      expect(tagOf(r, element)).toContain('orientation="vertical"');
      expect(classOf(r, element)).toBe('qti-orientation-vertical');
      fireEvent.change(select(), { target: { value: '' } });
      r.view.rerender(r.ui());
      expect(tagOf(r, element)).not.toContain('orientation=');
      expect(classOf(r, element)).toBe('');
    });
  },
);

describe.each(['qti-gap-match-interaction', 'qti-order-interaction'])(
  '%s: the width of the answer box',
  (element) => {
    let r: Rig;
    beforeAll(() => {
      r = rig(element);
    });
    afterAll(() => {
      cleanup();
      r.editor.destroy();
      r.mount.remove();
    });
    it(`[asi-3.0.1:${element}/@data-choices-container-width] whole pixels are written, anything else is not`, () => {
      const field = (): HTMLInputElement =>
        document.querySelector<HTMLInputElement>(
          '[data-control-id="ix.choicesWidth"]',
        ) as HTMLInputElement;
      fireEvent.change(field(), { target: { value: '120' } });
      fireEvent.blur(field());
      r.view.rerender(r.ui());
      expect(tagOf(r, element)).toContain('data-choices-container-width="120"');
      fireEvent.change(field(), { target: { value: 'wide' } });
      fireEvent.blur(field());
      r.view.rerender(r.ui());
      expect(tagOf(r, element)).toContain('data-choices-container-width="120"');
      fireEvent.change(field(), { target: { value: '' } });
      fireEvent.blur(field());
      r.view.rerender(r.ui());
      expect(tagOf(r, element)).not.toContain('data-choices-container-width');
    });
  },
);

describe('order: labels and suffixes', () => {
  let r: Rig;
  beforeAll(() => {
    r = rig('qti-order-interaction');
  });
  afterAll(() => {
    cleanup();
    r.editor.destroy();
    r.mount.remove();
  });
  for (const t of ['none', 'decimal', 'lower-alpha', 'upper-alpha']) {
    it(`[vocab:qti-labels-${t}] [vocab§1.2.9.1] order: ticks into the class of the interaction and takes it away again`, () => {
      tick(r, 'qti-order-interaction', 'ixclass.labels', `qti-labels-${t}`);
    });
  }
  for (const t of ['none', 'period', 'parenthesis']) {
    it(`[vocab:qti-labels-suffix-${t}] [vocab§1.2.9.2] order: ticks into the class of the interaction and takes it away again`, () => {
      tick(r, 'qti-order-interaction', 'ixclass.suffix', `qti-labels-suffix-${t}`);
    });
  }
  it('[vocab§1.2.9.1] order: offers no CJK label', () => {
    expect(
      document.querySelector(
        '[data-control-id="ixclass.labels"] [value="qti-labels-cjk-ideographic"]',
      ),
    ).toBeNull();
  });
});

describe('dropdown: vertical writing', () => {
  let r: Rig;
  beforeAll(() => {
    r = rig('qti-inline-choice-interaction');
  });
  afterAll(() => {
    cleanup();
    r.editor.destroy();
    r.mount.remove();
  });
  it('[vocab:qti-writing-orientation-vertical-rl] [vocab§1.2.7.3] dropdown: ticks into the class of the interaction and takes it away again', () => {
    tick(
      r,
      'qti-inline-choice-interaction',
      'ixclass.writing',
      'qti-writing-orientation-vertical-rl',
    );
  });
  it('[vocab§1.2.7.3] dropdown: offers only vertical-rl, the one the specification describes', () => {
    const el = document.querySelector('[data-control-id="ixclass.writing"]');
    const values = [...(el?.querySelectorAll('option') ?? [])].map((o) => o.getAttribute('value'));
    expect(values).not.toContain('qti-writing-orientation-vertical-lr');
    expect(values).toContain('qti-writing-orientation-vertical-rl');
  });
});

describe('dropdown: a vertical-lr class that was read stays', () => {
  let r: Rig;
  beforeAll(() => {
    r = rig(
      'qti-inline-choice-interaction',
      '<p>Pick <qti-inline-choice-interaction class="qti-writing-orientation-vertical-lr" response-identifier="RESPONSE"><qti-inline-choice identifier="A">a</qti-inline-choice></qti-inline-choice-interaction></p>',
    );
  });
  afterAll(() => {
    cleanup();
    r.editor.destroy();
    r.mount.remove();
  });
  it('[vocab§1.2.7.3] dropdown: the class stays in @class, also when vertical-rl is chosen', () => {
    expect(classOf(r, 'qti-inline-choice-interaction')).toBe('qti-writing-orientation-vertical-lr');
    const el = document.querySelector('[data-control-id="ixclass.writing"]') as HTMLSelectElement;
    fireEvent.change(el, { target: { value: 'qti-writing-orientation-vertical-rl' } });
    r.view.rerender(r.ui());
    expect(classOf(r, 'qti-inline-choice-interaction').split(' ').sort()).toEqual([
      'qti-writing-orientation-vertical-lr',
      'qti-writing-orientation-vertical-rl',
    ]);
  });
});
