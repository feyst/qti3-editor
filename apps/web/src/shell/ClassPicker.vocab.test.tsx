// @vitest-environment jsdom
import {
  createPageEditor,
  selectionInfo,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { TextSelection } from '@tiptap/pm/state';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ShellContextProvider } from './context';
import { editorT } from './editorTexts';
import { PageProperties } from './PageProperties';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

/**
 * Properties > Look > All style classes (search) offers every token of the class vocabulary
 * (vocab§1, one row per token in the coverage matrix): ticking it writes it into `class` of the
 * paragraph, ticking it again takes it away. Patterns (`qti-layout-col-*`) are shown but not
 * ticked: the real classes (`qti-layout-col6`) are rows of their own.
 * One test per row, the title is the row id so the coverage test finds it; a new
 * `vocabulary-class` row in `spec/coverage/inhoud.json` needs a line here.
 */
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" time-dependent="false" xml:lang="en">
<qti-item-body><p>Text</p></qti-item-body></qti-assessment-item>`;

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

let mount: HTMLElement;
let editor: PageEditor;
let ui: () => React.ReactNode;
let view: ReturnType<typeof render>;

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
  mount = document.createElement('div');
  document.body.append(mount);
  editor = createPageEditor(mount, {
    item: parseItem(xml),
    t: editorT,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  let at = -1;
  editor.view.state.doc.descendants((node, pos) => {
    if (node.type.name === 'paragraph' && at < 0) at = pos + 1;
    return at < 0;
  });
  editor.view.dispatch(
    editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, at)),
  );
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.store.getState().newItem();
  const context = {
    ...runtime.context,
    controller: { page: { editor: () => editor } },
  } as unknown as typeof runtime.context;
  ui = () => {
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
  view = render(ui(), { wrapper: ({ children }) => wrapper({ children }) });
});

afterAll(() => {
  cleanup();
  editor.destroy();
  mount.remove();
});

/** The list shows what the search finds (at most 40): search for the token itself. */
const box = (token: string): HTMLInputElement => {
  const search = document.querySelector<HTMLInputElement>('[data-class-search]');
  if (!search) throw new Error('no class search');
  if (search.value !== token) {
    fireEvent.change(search, { target: { value: token } });
    view.rerender(ui());
  }
  const el = document.querySelector<HTMLInputElement>(
    `.qe-page-classlist [data-class-token="${token}"]`,
  );
  if (!el) throw new Error(`no checkbox for ${token}`);
  return el;
};
const classOf = (): string =>
  /<p(?: class="([^"]*)")?>/.exec(serializeItem(editor.currentItem()))?.[1] ?? '';

function tick(token: string): void {
  expect(classOf().split(' ')).not.toContain(token);
  fireEvent.click(box(token));
  view.rerender(ui());
  expect(classOf().split(' ')).toContain(token);
  fireEvent.click(box(token));
  view.rerender(ui());
  expect(classOf().split(' ')).not.toContain(token);
}

const pattern = (token: string): void => {
  expect(box(token).disabled).toBe(true);
};

describe('the class picker offers every class of the vocabulary', () => {
  it('[vocab:qti-align-center] ticks into class and unticks again', () => {
    tick('qti-align-center');
  });
  it('[vocab:qti-align-left] ticks into class and unticks again', () => {
    tick('qti-align-left');
  });
  it('[vocab:qti-align-right] ticks into class and unticks again', () => {
    tick('qti-align-right');
  });
  it('[vocab:qti-bordered] ticks into class and unticks again', () => {
    tick('qti-bordered');
  });
  it('[vocab:qti-display-block] ticks into class and unticks again', () => {
    tick('qti-display-block');
  });
  it('[vocab:qti-display-flex] ticks into class and unticks again', () => {
    tick('qti-display-flex');
  });
  it('[vocab:qti-display-grid] ticks into class and unticks again', () => {
    tick('qti-display-grid');
  });
  it('[vocab:qti-display-inherit] ticks into class and unticks again', () => {
    tick('qti-display-inherit');
  });
  it('[vocab:qti-display-inline] ticks into class and unticks again', () => {
    tick('qti-display-inline');
  });
  it('[vocab:qti-display-inline-block] ticks into class and unticks again', () => {
    tick('qti-display-inline-block');
  });
  it('[vocab:qti-display-inline-flex] ticks into class and unticks again', () => {
    tick('qti-display-inline-flex');
  });
  it('[vocab:qti-display-inline-grid] ticks into class and unticks again', () => {
    tick('qti-display-inline-grid');
  });
  it('[vocab:qti-display-list-item] ticks into class and unticks again', () => {
    tick('qti-display-list-item');
  });
  it('[vocab:qti-display-table] ticks into class and unticks again', () => {
    tick('qti-display-table');
  });
  it('[vocab:qti-display-table-cell] ticks into class and unticks again', () => {
    tick('qti-display-table-cell');
  });
  it('[vocab:qti-display-table-row] ticks into class and unticks again', () => {
    tick('qti-display-table-row');
  });
  it('[vocab:qti-flex-direction-column] ticks into class and unticks again', () => {
    tick('qti-flex-direction-column');
  });
  it('[vocab:qti-flex-direction-row] ticks into class and unticks again', () => {
    tick('qti-flex-direction-row');
  });
  it('[vocab:qti-flex-grow-0] ticks into class and unticks again', () => {
    tick('qti-flex-grow-0');
  });
  it('[vocab:qti-flex-grow-1] ticks into class and unticks again', () => {
    tick('qti-flex-grow-1');
  });
  it('[vocab:qti-float-clear-both] ticks into class and unticks again', () => {
    tick('qti-float-clear-both');
  });
  it('[vocab:qti-float-clear-left] ticks into class and unticks again', () => {
    tick('qti-float-clear-left');
  });
  it('[vocab:qti-float-clear-right] ticks into class and unticks again', () => {
    tick('qti-float-clear-right');
  });
  it('[vocab:qti-float-clearfix] ticks into class and unticks again', () => {
    tick('qti-float-clearfix');
  });
  it('[vocab:qti-float-left] ticks into class and unticks again', () => {
    tick('qti-float-left');
  });
  it('[vocab:qti-float-none] ticks into class and unticks again', () => {
    tick('qti-float-none');
  });
  it('[vocab:qti-float-right] ticks into class and unticks again', () => {
    tick('qti-float-right');
  });
  it('[vocab:qti-fullwidth] ticks into class and unticks again', () => {
    tick('qti-fullwidth');
  });
  it('[vocab:qti-height-0] ticks into class and unticks again', () => {
    tick('qti-height-0');
  });
  it('[vocab:qti-height-0p5] ticks into class and unticks again', () => {
    tick('qti-height-0p5');
  });
  it('[vocab:qti-height-1] ticks into class and unticks again', () => {
    tick('qti-height-1');
  });
  it('[vocab:qti-height-1-2] ticks into class and unticks again', () => {
    tick('qti-height-1-2');
  });
  it('[vocab:qti-height-1-3] ticks into class and unticks again', () => {
    tick('qti-height-1-3');
  });
  it('[vocab:qti-height-1-4] ticks into class and unticks again', () => {
    tick('qti-height-1-4');
  });
  it('[vocab:qti-height-1-5] ticks into class and unticks again', () => {
    tick('qti-height-1-5');
  });
  it('[vocab:qti-height-1-6] ticks into class and unticks again', () => {
    tick('qti-height-1-6');
  });
  it('[vocab:qti-height-10] ticks into class and unticks again', () => {
    tick('qti-height-10');
  });
  it('[vocab:qti-height-11] ticks into class and unticks again', () => {
    tick('qti-height-11');
  });
  it('[vocab:qti-height-12] ticks into class and unticks again', () => {
    tick('qti-height-12');
  });
  it('[vocab:qti-height-14] ticks into class and unticks again', () => {
    tick('qti-height-14');
  });
  it('[vocab:qti-height-16] ticks into class and unticks again', () => {
    tick('qti-height-16');
  });
  it('[vocab:qti-height-1p5] ticks into class and unticks again', () => {
    tick('qti-height-1p5');
  });
  it('[vocab:qti-height-2] ticks into class and unticks again', () => {
    tick('qti-height-2');
  });
  it('[vocab:qti-height-2-3] ticks into class and unticks again', () => {
    tick('qti-height-2-3');
  });
  it('[vocab:qti-height-2-4] ticks into class and unticks again', () => {
    tick('qti-height-2-4');
  });
  it('[vocab:qti-height-2-5] ticks into class and unticks again', () => {
    tick('qti-height-2-5');
  });
  it('[vocab:qti-height-2-6] ticks into class and unticks again', () => {
    tick('qti-height-2-6');
  });
  it('[vocab:qti-height-20] ticks into class and unticks again', () => {
    tick('qti-height-20');
  });
  it('[vocab:qti-height-24] ticks into class and unticks again', () => {
    tick('qti-height-24');
  });
  it('[vocab:qti-height-28] ticks into class and unticks again', () => {
    tick('qti-height-28');
  });
  it('[vocab:qti-height-2p5] ticks into class and unticks again', () => {
    tick('qti-height-2p5');
  });
  it('[vocab:qti-height-3] ticks into class and unticks again', () => {
    tick('qti-height-3');
  });
  it('[vocab:qti-height-3-4] ticks into class and unticks again', () => {
    tick('qti-height-3-4');
  });
  it('[vocab:qti-height-3-5] ticks into class and unticks again', () => {
    tick('qti-height-3-5');
  });
  it('[vocab:qti-height-3-6] ticks into class and unticks again', () => {
    tick('qti-height-3-6');
  });
  it('[vocab:qti-height-32] ticks into class and unticks again', () => {
    tick('qti-height-32');
  });
  it('[vocab:qti-height-36] ticks into class and unticks again', () => {
    tick('qti-height-36');
  });
  it('[vocab:qti-height-3p5] ticks into class and unticks again', () => {
    tick('qti-height-3p5');
  });
  it('[vocab:qti-height-4] ticks into class and unticks again', () => {
    tick('qti-height-4');
  });
  it('[vocab:qti-height-4-5] ticks into class and unticks again', () => {
    tick('qti-height-4-5');
  });
  it('[vocab:qti-height-4-6] ticks into class and unticks again', () => {
    tick('qti-height-4-6');
  });
  it('[vocab:qti-height-40] ticks into class and unticks again', () => {
    tick('qti-height-40');
  });
  it('[vocab:qti-height-44] ticks into class and unticks again', () => {
    tick('qti-height-44');
  });
  it('[vocab:qti-height-48] ticks into class and unticks again', () => {
    tick('qti-height-48');
  });
  it('[vocab:qti-height-5] ticks into class and unticks again', () => {
    tick('qti-height-5');
  });
  it('[vocab:qti-height-5-6] ticks into class and unticks again', () => {
    tick('qti-height-5-6');
  });
  it('[vocab:qti-height-52] ticks into class and unticks again', () => {
    tick('qti-height-52');
  });
  it('[vocab:qti-height-56] ticks into class and unticks again', () => {
    tick('qti-height-56');
  });
  it('[vocab:qti-height-6] ticks into class and unticks again', () => {
    tick('qti-height-6');
  });
  it('[vocab:qti-height-60] ticks into class and unticks again', () => {
    tick('qti-height-60');
  });
  it('[vocab:qti-height-64] ticks into class and unticks again', () => {
    tick('qti-height-64');
  });
  it('[vocab:qti-height-7] ticks into class and unticks again', () => {
    tick('qti-height-7');
  });
  it('[vocab:qti-height-72] ticks into class and unticks again', () => {
    tick('qti-height-72');
  });
  it('[vocab:qti-height-8] ticks into class and unticks again', () => {
    tick('qti-height-8');
  });
  it('[vocab:qti-height-80] ticks into class and unticks again', () => {
    tick('qti-height-80');
  });
  it('[vocab:qti-height-9] ticks into class and unticks again', () => {
    tick('qti-height-9');
  });
  it('[vocab:qti-height-96] ticks into class and unticks again', () => {
    tick('qti-height-96');
  });
  it('[vocab:qti-height-auto] ticks into class and unticks again', () => {
    tick('qti-height-auto');
  });
  it('[vocab:qti-height-full] ticks into class and unticks again', () => {
    tick('qti-height-full');
  });
  it('[vocab:qti-height-px] ticks into class and unticks again', () => {
    tick('qti-height-px');
  });
  it('[vocab:qti-hidden] ticks into class and unticks again', () => {
    tick('qti-hidden');
  });
  it('[vocab:qti-input-width-4] ticks into class and unticks again', () => {
    tick('qti-input-width-4');
  });
  it('[vocab:qti-italic] ticks into class and unticks again', () => {
    tick('qti-italic');
  });
  it('[vocab:qti-layout-col-*] is shown as a pattern and cannot be ticked', () => {
    pattern('qti-layout-col-*');
  });
  it('[vocab:qti-layout-col1] ticks into class and unticks again', () => {
    tick('qti-layout-col1');
  });
  it('[vocab:qti-layout-col10] ticks into class and unticks again', () => {
    tick('qti-layout-col10');
  });
  it('[vocab:qti-layout-col11] ticks into class and unticks again', () => {
    tick('qti-layout-col11');
  });
  it('[vocab:qti-layout-col12] ticks into class and unticks again', () => {
    tick('qti-layout-col12');
  });
  it('[vocab:qti-layout-col2] ticks into class and unticks again', () => {
    tick('qti-layout-col2');
  });
  it('[vocab:qti-layout-col3] ticks into class and unticks again', () => {
    tick('qti-layout-col3');
  });
  it('[vocab:qti-layout-col4] ticks into class and unticks again', () => {
    tick('qti-layout-col4');
  });
  it('[vocab:qti-layout-col5] ticks into class and unticks again', () => {
    tick('qti-layout-col5');
  });
  it('[vocab:qti-layout-col6] ticks into class and unticks again', () => {
    tick('qti-layout-col6');
  });
  it('[vocab:qti-layout-col7] ticks into class and unticks again', () => {
    tick('qti-layout-col7');
  });
  it('[vocab:qti-layout-col8] ticks into class and unticks again', () => {
    tick('qti-layout-col8');
  });
  it('[vocab:qti-layout-col9] ticks into class and unticks again', () => {
    tick('qti-layout-col9');
  });
  it('[vocab:qti-layout-offset-*] is shown as a pattern and cannot be ticked', () => {
    pattern('qti-layout-offset-*');
  });
  it('[vocab:qti-layout-offset1] ticks into class and unticks again', () => {
    tick('qti-layout-offset1');
  });
  it('[vocab:qti-layout-offset10] ticks into class and unticks again', () => {
    tick('qti-layout-offset10');
  });
  it('[vocab:qti-layout-offset11] ticks into class and unticks again', () => {
    tick('qti-layout-offset11');
  });
  it('[vocab:qti-layout-offset2] ticks into class and unticks again', () => {
    tick('qti-layout-offset2');
  });
  it('[vocab:qti-layout-offset3] ticks into class and unticks again', () => {
    tick('qti-layout-offset3');
  });
  it('[vocab:qti-layout-offset4] ticks into class and unticks again', () => {
    tick('qti-layout-offset4');
  });
  it('[vocab:qti-layout-offset5] ticks into class and unticks again', () => {
    tick('qti-layout-offset5');
  });
  it('[vocab:qti-layout-offset6] ticks into class and unticks again', () => {
    tick('qti-layout-offset6');
  });
  it('[vocab:qti-layout-offset7] ticks into class and unticks again', () => {
    tick('qti-layout-offset7');
  });
  it('[vocab:qti-layout-offset8] ticks into class and unticks again', () => {
    tick('qti-layout-offset8');
  });
  it('[vocab:qti-layout-offset9] ticks into class and unticks again', () => {
    tick('qti-layout-offset9');
  });
  it('[vocab:qti-layout-row] ticks into class and unticks again', () => {
    tick('qti-layout-row');
  });
  it('[vocab:qti-list-style-type-arabic-indic] ticks into class and unticks again', () => {
    tick('qti-list-style-type-arabic-indic');
  });
  it('[vocab:qti-list-style-type-armenian] ticks into class and unticks again', () => {
    tick('qti-list-style-type-armenian');
  });
  it('[vocab:qti-list-style-type-bengali] ticks into class and unticks again', () => {
    tick('qti-list-style-type-bengali');
  });
  it('[vocab:qti-list-style-type-cambodian] ticks into class and unticks again', () => {
    tick('qti-list-style-type-cambodian');
  });
  it('[vocab:qti-list-style-type-circle] ticks into class and unticks again', () => {
    tick('qti-list-style-type-circle');
  });
  it('[vocab:qti-list-style-type-cjk-earthly-branch] ticks into class and unticks again', () => {
    tick('qti-list-style-type-cjk-earthly-branch');
  });
  it('[vocab:qti-list-style-type-cjk-heavenly-stem] ticks into class and unticks again', () => {
    tick('qti-list-style-type-cjk-heavenly-stem');
  });
  it('[vocab:qti-list-style-type-cjk-ideographic] ticks into class and unticks again', () => {
    tick('qti-list-style-type-cjk-ideographic');
  });
  it('[vocab:qti-list-style-type-decimal] ticks into class and unticks again', () => {
    tick('qti-list-style-type-decimal');
  });
  it('[vocab:qti-list-style-type-decimal-leading-zero] ticks into class and unticks again', () => {
    tick('qti-list-style-type-decimal-leading-zero');
  });
  it('[vocab:qti-list-style-type-devanagari] ticks into class and unticks again', () => {
    tick('qti-list-style-type-devanagari');
  });
  it('[vocab:qti-list-style-type-disc] ticks into class and unticks again', () => {
    tick('qti-list-style-type-disc');
  });
  it('[vocab:qti-list-style-type-ethiopic-halehame] ticks into class and unticks again', () => {
    tick('qti-list-style-type-ethiopic-halehame');
  });
  it('[vocab:qti-list-style-type-ethiopic-halehame-am] ticks into class and unticks again', () => {
    tick('qti-list-style-type-ethiopic-halehame-am');
  });
  it('[vocab:qti-list-style-type-ethiopic-halehame-ti-er] ticks into class and unticks again', () => {
    tick('qti-list-style-type-ethiopic-halehame-ti-er');
  });
  it('[vocab:qti-list-style-type-ethiopic-halehame-ti-et] ticks into class and unticks again', () => {
    tick('qti-list-style-type-ethiopic-halehame-ti-et');
  });
  it('[vocab:qti-list-style-type-georgian] ticks into class and unticks again', () => {
    tick('qti-list-style-type-georgian');
  });
  it('[vocab:qti-list-style-type-gujarati] ticks into class and unticks again', () => {
    tick('qti-list-style-type-gujarati');
  });
  it('[vocab:qti-list-style-type-gurmukhi] ticks into class and unticks again', () => {
    tick('qti-list-style-type-gurmukhi');
  });
  it('[vocab:qti-list-style-type-hangul] ticks into class and unticks again', () => {
    tick('qti-list-style-type-hangul');
  });
  it('[vocab:qti-list-style-type-hangul-consonant] ticks into class and unticks again', () => {
    tick('qti-list-style-type-hangul-consonant');
  });
  it('[vocab:qti-list-style-type-hebrew] ticks into class and unticks again', () => {
    tick('qti-list-style-type-hebrew');
  });
  it('[vocab:qti-list-style-type-hiragana] ticks into class and unticks again', () => {
    tick('qti-list-style-type-hiragana');
  });
  it('[vocab:qti-list-style-type-hiragana-iroha] ticks into class and unticks again', () => {
    tick('qti-list-style-type-hiragana-iroha');
  });
  it('[vocab:qti-list-style-type-kannada] ticks into class and unticks again', () => {
    tick('qti-list-style-type-kannada');
  });
  it('[vocab:qti-list-style-type-katakana] ticks into class and unticks again', () => {
    tick('qti-list-style-type-katakana');
  });
  it('[vocab:qti-list-style-type-katakana-iroha] ticks into class and unticks again', () => {
    tick('qti-list-style-type-katakana-iroha');
  });
  it('[vocab:qti-list-style-type-khmer] ticks into class and unticks again', () => {
    tick('qti-list-style-type-khmer');
  });
  it('[vocab:qti-list-style-type-korean-hangul-formal] ticks into class and unticks again', () => {
    tick('qti-list-style-type-korean-hangul-formal');
  });
  it('[vocab:qti-list-style-type-korean-hanja-formal] ticks into class and unticks again', () => {
    tick('qti-list-style-type-korean-hanja-formal');
  });
  it('[vocab:qti-list-style-type-korean-hanja-informal] ticks into class and unticks again', () => {
    tick('qti-list-style-type-korean-hanja-informal');
  });
  it('[vocab:qti-list-style-type-lao] ticks into class and unticks again', () => {
    tick('qti-list-style-type-lao');
  });
  it('[vocab:qti-list-style-type-lower-alpha] ticks into class and unticks again', () => {
    tick('qti-list-style-type-lower-alpha');
  });
  it('[vocab:qti-list-style-type-lower-armenian] ticks into class and unticks again', () => {
    tick('qti-list-style-type-lower-armenian');
  });
  it('[vocab:qti-list-style-type-lower-greek] ticks into class and unticks again', () => {
    tick('qti-list-style-type-lower-greek');
  });
  it('[vocab:qti-list-style-type-lower-latin] ticks into class and unticks again', () => {
    tick('qti-list-style-type-lower-latin');
  });
  it('[vocab:qti-list-style-type-lower-roman] ticks into class and unticks again', () => {
    tick('qti-list-style-type-lower-roman');
  });
  it('[vocab:qti-list-style-type-malayalam] ticks into class and unticks again', () => {
    tick('qti-list-style-type-malayalam');
  });
  it('[vocab:qti-list-style-type-mongolian] ticks into class and unticks again', () => {
    tick('qti-list-style-type-mongolian');
  });
  it('[vocab:qti-list-style-type-myanmar] ticks into class and unticks again', () => {
    tick('qti-list-style-type-myanmar');
  });
  it('[vocab:qti-list-style-type-none] ticks into class and unticks again', () => {
    tick('qti-list-style-type-none');
  });
  it('[vocab:qti-list-style-type-oriya] ticks into class and unticks again', () => {
    tick('qti-list-style-type-oriya');
  });
  it('[vocab:qti-list-style-type-persian] ticks into class and unticks again', () => {
    tick('qti-list-style-type-persian');
  });
  it('[vocab:qti-list-style-type-simp-chinese-formal] ticks into class and unticks again', () => {
    tick('qti-list-style-type-simp-chinese-formal');
  });
  it('[vocab:qti-list-style-type-simp-chinese-informal] ticks into class and unticks again', () => {
    tick('qti-list-style-type-simp-chinese-informal');
  });
  it('[vocab:qti-list-style-type-square] ticks into class and unticks again', () => {
    tick('qti-list-style-type-square');
  });
  it('[vocab:qti-list-style-type-telugu] ticks into class and unticks again', () => {
    tick('qti-list-style-type-telugu');
  });
  it('[vocab:qti-list-style-type-thai] ticks into class and unticks again', () => {
    tick('qti-list-style-type-thai');
  });
  it('[vocab:qti-list-style-type-tibetan] ticks into class and unticks again', () => {
    tick('qti-list-style-type-tibetan');
  });
  it('[vocab:qti-list-style-type-trad-chinese-formal] ticks into class and unticks again', () => {
    tick('qti-list-style-type-trad-chinese-formal');
  });
  it('[vocab:qti-list-style-type-trad-chinese-informal] ticks into class and unticks again', () => {
    tick('qti-list-style-type-trad-chinese-informal');
  });
  it('[vocab:qti-list-style-type-upper-alpha] ticks into class and unticks again', () => {
    tick('qti-list-style-type-upper-alpha');
  });
  it('[vocab:qti-list-style-type-upper-armenian] ticks into class and unticks again', () => {
    tick('qti-list-style-type-upper-armenian');
  });
  it('[vocab:qti-list-style-type-upper-latin] ticks into class and unticks again', () => {
    tick('qti-list-style-type-upper-latin');
  });
  it('[vocab:qti-list-style-type-upper-roman] ticks into class and unticks again', () => {
    tick('qti-list-style-type-upper-roman');
  });
  it('[vocab:qti-list-style-type-urdu] ticks into class and unticks again', () => {
    tick('qti-list-style-type-urdu');
  });
  it('[vocab:qti-margin-0] ticks into class and unticks again', () => {
    tick('qti-margin-0');
  });
  it('[vocab:qti-margin-1] ticks into class and unticks again', () => {
    tick('qti-margin-1');
  });
  it('[vocab:qti-margin-2] ticks into class and unticks again', () => {
    tick('qti-margin-2');
  });
  it('[vocab:qti-margin-3] ticks into class and unticks again', () => {
    tick('qti-margin-3');
  });
  it('[vocab:qti-margin-4] ticks into class and unticks again', () => {
    tick('qti-margin-4');
  });
  it('[vocab:qti-margin-5] ticks into class and unticks again', () => {
    tick('qti-margin-5');
  });
  it('[vocab:qti-margin-auto] ticks into class and unticks again', () => {
    tick('qti-margin-auto');
  });
  it('[vocab:qti-margin-b-0] ticks into class and unticks again', () => {
    tick('qti-margin-b-0');
  });
  it('[vocab:qti-margin-b-1] ticks into class and unticks again', () => {
    tick('qti-margin-b-1');
  });
  it('[vocab:qti-margin-b-2] ticks into class and unticks again', () => {
    tick('qti-margin-b-2');
  });
  it('[vocab:qti-margin-b-3] ticks into class and unticks again', () => {
    tick('qti-margin-b-3');
  });
  it('[vocab:qti-margin-b-4] ticks into class and unticks again', () => {
    tick('qti-margin-b-4');
  });
  it('[vocab:qti-margin-b-5] ticks into class and unticks again', () => {
    tick('qti-margin-b-5');
  });
  it('[vocab:qti-margin-b-auto] ticks into class and unticks again', () => {
    tick('qti-margin-b-auto');
  });
  it('[vocab:qti-margin-e-0] ticks into class and unticks again', () => {
    tick('qti-margin-e-0');
  });
  it('[vocab:qti-margin-e-1] ticks into class and unticks again', () => {
    tick('qti-margin-e-1');
  });
  it('[vocab:qti-margin-e-2] ticks into class and unticks again', () => {
    tick('qti-margin-e-2');
  });
  it('[vocab:qti-margin-e-3] ticks into class and unticks again', () => {
    tick('qti-margin-e-3');
  });
  it('[vocab:qti-margin-e-4] ticks into class and unticks again', () => {
    tick('qti-margin-e-4');
  });
  it('[vocab:qti-margin-e-5] ticks into class and unticks again', () => {
    tick('qti-margin-e-5');
  });
  it('[vocab:qti-margin-e-auto] ticks into class and unticks again', () => {
    tick('qti-margin-e-auto');
  });
  it('[vocab:qti-margin-s-0] ticks into class and unticks again', () => {
    tick('qti-margin-s-0');
  });
  it('[vocab:qti-margin-s-1] ticks into class and unticks again', () => {
    tick('qti-margin-s-1');
  });
  it('[vocab:qti-margin-s-2] ticks into class and unticks again', () => {
    tick('qti-margin-s-2');
  });
  it('[vocab:qti-margin-s-3] ticks into class and unticks again', () => {
    tick('qti-margin-s-3');
  });
  it('[vocab:qti-margin-s-4] ticks into class and unticks again', () => {
    tick('qti-margin-s-4');
  });
  it('[vocab:qti-margin-s-5] ticks into class and unticks again', () => {
    tick('qti-margin-s-5');
  });
  it('[vocab:qti-margin-s-auto] ticks into class and unticks again', () => {
    tick('qti-margin-s-auto');
  });
  it('[vocab:qti-margin-t-0] ticks into class and unticks again', () => {
    tick('qti-margin-t-0');
  });
  it('[vocab:qti-margin-t-1] ticks into class and unticks again', () => {
    tick('qti-margin-t-1');
  });
  it('[vocab:qti-margin-t-2] ticks into class and unticks again', () => {
    tick('qti-margin-t-2');
  });
  it('[vocab:qti-margin-t-3] ticks into class and unticks again', () => {
    tick('qti-margin-t-3');
  });
  it('[vocab:qti-margin-t-4] ticks into class and unticks again', () => {
    tick('qti-margin-t-4');
  });
  it('[vocab:qti-margin-t-5] ticks into class and unticks again', () => {
    tick('qti-margin-t-5');
  });
  it('[vocab:qti-margin-t-auto] ticks into class and unticks again', () => {
    tick('qti-margin-t-auto');
  });
  it('[vocab:qti-margin-x-0] ticks into class and unticks again', () => {
    tick('qti-margin-x-0');
  });
  it('[vocab:qti-margin-x-1] ticks into class and unticks again', () => {
    tick('qti-margin-x-1');
  });
  it('[vocab:qti-margin-x-2] ticks into class and unticks again', () => {
    tick('qti-margin-x-2');
  });
  it('[vocab:qti-margin-x-3] ticks into class and unticks again', () => {
    tick('qti-margin-x-3');
  });
  it('[vocab:qti-margin-x-4] ticks into class and unticks again', () => {
    tick('qti-margin-x-4');
  });
  it('[vocab:qti-margin-x-5] ticks into class and unticks again', () => {
    tick('qti-margin-x-5');
  });
  it('[vocab:qti-margin-x-auto] ticks into class and unticks again', () => {
    tick('qti-margin-x-auto');
  });
  it('[vocab:qti-margin-y-0] ticks into class and unticks again', () => {
    tick('qti-margin-y-0');
  });
  it('[vocab:qti-margin-y-1] ticks into class and unticks again', () => {
    tick('qti-margin-y-1');
  });
  it('[vocab:qti-margin-y-2] ticks into class and unticks again', () => {
    tick('qti-margin-y-2');
  });
  it('[vocab:qti-margin-y-3] ticks into class and unticks again', () => {
    tick('qti-margin-y-3');
  });
  it('[vocab:qti-margin-y-4] ticks into class and unticks again', () => {
    tick('qti-margin-y-4');
  });
  it('[vocab:qti-margin-y-5] ticks into class and unticks again', () => {
    tick('qti-margin-y-5');
  });
  it('[vocab:qti-margin-y-auto] ticks into class and unticks again', () => {
    tick('qti-margin-y-auto');
  });
  it('[vocab:qti-padding-0] ticks into class and unticks again', () => {
    tick('qti-padding-0');
  });
  it('[vocab:qti-padding-1] ticks into class and unticks again', () => {
    tick('qti-padding-1');
  });
  it('[vocab:qti-padding-2] ticks into class and unticks again', () => {
    tick('qti-padding-2');
  });
  it('[vocab:qti-padding-3] ticks into class and unticks again', () => {
    tick('qti-padding-3');
  });
  it('[vocab:qti-padding-4] ticks into class and unticks again', () => {
    tick('qti-padding-4');
  });
  it('[vocab:qti-padding-5] ticks into class and unticks again', () => {
    tick('qti-padding-5');
  });
  it('[vocab:qti-padding-b-0] ticks into class and unticks again', () => {
    tick('qti-padding-b-0');
  });
  it('[vocab:qti-padding-b-1] ticks into class and unticks again', () => {
    tick('qti-padding-b-1');
  });
  it('[vocab:qti-padding-b-2] ticks into class and unticks again', () => {
    tick('qti-padding-b-2');
  });
  it('[vocab:qti-padding-b-3] ticks into class and unticks again', () => {
    tick('qti-padding-b-3');
  });
  it('[vocab:qti-padding-b-4] ticks into class and unticks again', () => {
    tick('qti-padding-b-4');
  });
  it('[vocab:qti-padding-b-5] ticks into class and unticks again', () => {
    tick('qti-padding-b-5');
  });
  it('[vocab:qti-padding-e-0] ticks into class and unticks again', () => {
    tick('qti-padding-e-0');
  });
  it('[vocab:qti-padding-e-1] ticks into class and unticks again', () => {
    tick('qti-padding-e-1');
  });
  it('[vocab:qti-padding-e-2] ticks into class and unticks again', () => {
    tick('qti-padding-e-2');
  });
  it('[vocab:qti-padding-e-3] ticks into class and unticks again', () => {
    tick('qti-padding-e-3');
  });
  it('[vocab:qti-padding-e-4] ticks into class and unticks again', () => {
    tick('qti-padding-e-4');
  });
  it('[vocab:qti-padding-e-5] ticks into class and unticks again', () => {
    tick('qti-padding-e-5');
  });
  it('[vocab:qti-padding-s-0] ticks into class and unticks again', () => {
    tick('qti-padding-s-0');
  });
  it('[vocab:qti-padding-s-1] ticks into class and unticks again', () => {
    tick('qti-padding-s-1');
  });
  it('[vocab:qti-padding-s-2] ticks into class and unticks again', () => {
    tick('qti-padding-s-2');
  });
  it('[vocab:qti-padding-s-3] ticks into class and unticks again', () => {
    tick('qti-padding-s-3');
  });
  it('[vocab:qti-padding-s-4] ticks into class and unticks again', () => {
    tick('qti-padding-s-4');
  });
  it('[vocab:qti-padding-s-5] ticks into class and unticks again', () => {
    tick('qti-padding-s-5');
  });
  it('[vocab:qti-padding-t-0] ticks into class and unticks again', () => {
    tick('qti-padding-t-0');
  });
  it('[vocab:qti-padding-t-1] ticks into class and unticks again', () => {
    tick('qti-padding-t-1');
  });
  it('[vocab:qti-padding-t-2] ticks into class and unticks again', () => {
    tick('qti-padding-t-2');
  });
  it('[vocab:qti-padding-t-3] ticks into class and unticks again', () => {
    tick('qti-padding-t-3');
  });
  it('[vocab:qti-padding-t-4] ticks into class and unticks again', () => {
    tick('qti-padding-t-4');
  });
  it('[vocab:qti-padding-t-5] ticks into class and unticks again', () => {
    tick('qti-padding-t-5');
  });
  it('[vocab:qti-padding-x-0] ticks into class and unticks again', () => {
    tick('qti-padding-x-0');
  });
  it('[vocab:qti-padding-x-1] ticks into class and unticks again', () => {
    tick('qti-padding-x-1');
  });
  it('[vocab:qti-padding-x-2] ticks into class and unticks again', () => {
    tick('qti-padding-x-2');
  });
  it('[vocab:qti-padding-x-3] ticks into class and unticks again', () => {
    tick('qti-padding-x-3');
  });
  it('[vocab:qti-padding-x-4] ticks into class and unticks again', () => {
    tick('qti-padding-x-4');
  });
  it('[vocab:qti-padding-x-5] ticks into class and unticks again', () => {
    tick('qti-padding-x-5');
  });
  it('[vocab:qti-padding-y-0] ticks into class and unticks again', () => {
    tick('qti-padding-y-0');
  });
  it('[vocab:qti-padding-y-1] ticks into class and unticks again', () => {
    tick('qti-padding-y-1');
  });
  it('[vocab:qti-padding-y-2] ticks into class and unticks again', () => {
    tick('qti-padding-y-2');
  });
  it('[vocab:qti-padding-y-3] ticks into class and unticks again', () => {
    tick('qti-padding-y-3');
  });
  it('[vocab:qti-padding-y-4] ticks into class and unticks again', () => {
    tick('qti-padding-y-4');
  });
  it('[vocab:qti-padding-y-5] ticks into class and unticks again', () => {
    tick('qti-padding-y-5');
  });
  it('[vocab:qti-text-combine-upright-all] ticks into class and unticks again', () => {
    tick('qti-text-combine-upright-all');
  });
  it('[vocab:qti-text-indent-0] ticks into class and unticks again', () => {
    tick('qti-text-indent-0');
  });
  it('[vocab:qti-text-indent-0p5] ticks into class and unticks again', () => {
    tick('qti-text-indent-0p5');
  });
  it('[vocab:qti-text-indent-1] ticks into class and unticks again', () => {
    tick('qti-text-indent-1');
  });
  it('[vocab:qti-text-indent-12] ticks into class and unticks again', () => {
    tick('qti-text-indent-12');
  });
  it('[vocab:qti-text-indent-16] ticks into class and unticks again', () => {
    tick('qti-text-indent-16');
  });
  it('[vocab:qti-text-indent-1p5] ticks into class and unticks again', () => {
    tick('qti-text-indent-1p5');
  });
  it('[vocab:qti-text-indent-2] ticks into class and unticks again', () => {
    tick('qti-text-indent-2');
  });
  it('[vocab:qti-text-indent-20] ticks into class and unticks again', () => {
    tick('qti-text-indent-20');
  });
  it('[vocab:qti-text-indent-24] ticks into class and unticks again', () => {
    tick('qti-text-indent-24');
  });
  it('[vocab:qti-text-indent-28] ticks into class and unticks again', () => {
    tick('qti-text-indent-28');
  });
  it('[vocab:qti-text-indent-2p5] ticks into class and unticks again', () => {
    tick('qti-text-indent-2p5');
  });
  it('[vocab:qti-text-indent-3] ticks into class and unticks again', () => {
    tick('qti-text-indent-3');
  });
  it('[vocab:qti-text-indent-32] ticks into class and unticks again', () => {
    tick('qti-text-indent-32');
  });
  it('[vocab:qti-text-indent-3p5] ticks into class and unticks again', () => {
    tick('qti-text-indent-3p5');
  });
  it('[vocab:qti-text-indent-4] ticks into class and unticks again', () => {
    tick('qti-text-indent-4');
  });
  it('[vocab:qti-text-indent-5] ticks into class and unticks again', () => {
    tick('qti-text-indent-5');
  });
  it('[vocab:qti-text-indent-6] ticks into class and unticks again', () => {
    tick('qti-text-indent-6');
  });
  it('[vocab:qti-text-indent-7] ticks into class and unticks again', () => {
    tick('qti-text-indent-7');
  });
  it('[vocab:qti-text-indent-8] ticks into class and unticks again', () => {
    tick('qti-text-indent-8');
  });
  it('[vocab:qti-text-indent-px] ticks into class and unticks again', () => {
    tick('qti-text-indent-px');
  });
  it('[vocab:qti-text-orientation-upright] ticks into class and unticks again', () => {
    tick('qti-text-orientation-upright');
  });
  it('[vocab:qti-underline] ticks into class and unticks again', () => {
    tick('qti-underline');
  });
  it('[vocab:qti-valign-baseline] ticks into class and unticks again', () => {
    tick('qti-valign-baseline');
  });
  it('[vocab:qti-valign-bottom] ticks into class and unticks again', () => {
    tick('qti-valign-bottom');
  });
  it('[vocab:qti-valign-middle] ticks into class and unticks again', () => {
    tick('qti-valign-middle');
  });
  it('[vocab:qti-valign-top] ticks into class and unticks again', () => {
    tick('qti-valign-top');
  });
  it('[vocab:qti-well] ticks into class and unticks again', () => {
    tick('qti-well');
  });
  it('[vocab:qti-width-0] ticks into class and unticks again', () => {
    tick('qti-width-0');
  });
  it('[vocab:qti-width-0p5] ticks into class and unticks again', () => {
    tick('qti-width-0p5');
  });
  it('[vocab:qti-width-1] ticks into class and unticks again', () => {
    tick('qti-width-1');
  });
  it('[vocab:qti-width-1-12] ticks into class and unticks again', () => {
    tick('qti-width-1-12');
  });
  it('[vocab:qti-width-1-2] ticks into class and unticks again', () => {
    tick('qti-width-1-2');
  });
  it('[vocab:qti-width-1-3] ticks into class and unticks again', () => {
    tick('qti-width-1-3');
  });
  it('[vocab:qti-width-1-4] ticks into class and unticks again', () => {
    tick('qti-width-1-4');
  });
  it('[vocab:qti-width-1-5] ticks into class and unticks again', () => {
    tick('qti-width-1-5');
  });
  it('[vocab:qti-width-1-6] ticks into class and unticks again', () => {
    tick('qti-width-1-6');
  });
  it('[vocab:qti-width-10] ticks into class and unticks again', () => {
    tick('qti-width-10');
  });
  it('[vocab:qti-width-10-12] ticks into class and unticks again', () => {
    tick('qti-width-10-12');
  });
  it('[vocab:qti-width-11] ticks into class and unticks again', () => {
    tick('qti-width-11');
  });
  it('[vocab:qti-width-11-12] ticks into class and unticks again', () => {
    tick('qti-width-11-12');
  });
  it('[vocab:qti-width-12] ticks into class and unticks again', () => {
    tick('qti-width-12');
  });
  it('[vocab:qti-width-14] ticks into class and unticks again', () => {
    tick('qti-width-14');
  });
  it('[vocab:qti-width-16] ticks into class and unticks again', () => {
    tick('qti-width-16');
  });
  it('[vocab:qti-width-1p5] ticks into class and unticks again', () => {
    tick('qti-width-1p5');
  });
  it('[vocab:qti-width-2] ticks into class and unticks again', () => {
    tick('qti-width-2');
  });
  it('[vocab:qti-width-2-12] ticks into class and unticks again', () => {
    tick('qti-width-2-12');
  });
  it('[vocab:qti-width-2-3] ticks into class and unticks again', () => {
    tick('qti-width-2-3');
  });
  it('[vocab:qti-width-2-4] ticks into class and unticks again', () => {
    tick('qti-width-2-4');
  });
  it('[vocab:qti-width-2-5] ticks into class and unticks again', () => {
    tick('qti-width-2-5');
  });
  it('[vocab:qti-width-2-6] ticks into class and unticks again', () => {
    tick('qti-width-2-6');
  });
  it('[vocab:qti-width-20] ticks into class and unticks again', () => {
    tick('qti-width-20');
  });
  it('[vocab:qti-width-24] ticks into class and unticks again', () => {
    tick('qti-width-24');
  });
  it('[vocab:qti-width-28] ticks into class and unticks again', () => {
    tick('qti-width-28');
  });
  it('[vocab:qti-width-2p5] ticks into class and unticks again', () => {
    tick('qti-width-2p5');
  });
  it('[vocab:qti-width-3] ticks into class and unticks again', () => {
    tick('qti-width-3');
  });
  it('[vocab:qti-width-3-12] ticks into class and unticks again', () => {
    tick('qti-width-3-12');
  });
  it('[vocab:qti-width-3-4] ticks into class and unticks again', () => {
    tick('qti-width-3-4');
  });
  it('[vocab:qti-width-3-5] ticks into class and unticks again', () => {
    tick('qti-width-3-5');
  });
  it('[vocab:qti-width-3-6] ticks into class and unticks again', () => {
    tick('qti-width-3-6');
  });
  it('[vocab:qti-width-32] ticks into class and unticks again', () => {
    tick('qti-width-32');
  });
  it('[vocab:qti-width-36] ticks into class and unticks again', () => {
    tick('qti-width-36');
  });
  it('[vocab:qti-width-3p5] ticks into class and unticks again', () => {
    tick('qti-width-3p5');
  });
  it('[vocab:qti-width-4] ticks into class and unticks again', () => {
    tick('qti-width-4');
  });
  it('[vocab:qti-width-4-12] ticks into class and unticks again', () => {
    tick('qti-width-4-12');
  });
  it('[vocab:qti-width-4-5] ticks into class and unticks again', () => {
    tick('qti-width-4-5');
  });
  it('[vocab:qti-width-4-6] ticks into class and unticks again', () => {
    tick('qti-width-4-6');
  });
  it('[vocab:qti-width-40] ticks into class and unticks again', () => {
    tick('qti-width-40');
  });
  it('[vocab:qti-width-44] ticks into class and unticks again', () => {
    tick('qti-width-44');
  });
  it('[vocab:qti-width-48] ticks into class and unticks again', () => {
    tick('qti-width-48');
  });
  it('[vocab:qti-width-5] ticks into class and unticks again', () => {
    tick('qti-width-5');
  });
  it('[vocab:qti-width-5-12] ticks into class and unticks again', () => {
    tick('qti-width-5-12');
  });
  it('[vocab:qti-width-5-6] ticks into class and unticks again', () => {
    tick('qti-width-5-6');
  });
  it('[vocab:qti-width-52] ticks into class and unticks again', () => {
    tick('qti-width-52');
  });
  it('[vocab:qti-width-56] ticks into class and unticks again', () => {
    tick('qti-width-56');
  });
  it('[vocab:qti-width-6] ticks into class and unticks again', () => {
    tick('qti-width-6');
  });
  it('[vocab:qti-width-6-12] ticks into class and unticks again', () => {
    tick('qti-width-6-12');
  });
  it('[vocab:qti-width-60] ticks into class and unticks again', () => {
    tick('qti-width-60');
  });
  it('[vocab:qti-width-64] ticks into class and unticks again', () => {
    tick('qti-width-64');
  });
  it('[vocab:qti-width-7] ticks into class and unticks again', () => {
    tick('qti-width-7');
  });
  it('[vocab:qti-width-7-12] ticks into class and unticks again', () => {
    tick('qti-width-7-12');
  });
  it('[vocab:qti-width-72] ticks into class and unticks again', () => {
    tick('qti-width-72');
  });
  it('[vocab:qti-width-8] ticks into class and unticks again', () => {
    tick('qti-width-8');
  });
  it('[vocab:qti-width-8-12] ticks into class and unticks again', () => {
    tick('qti-width-8-12');
  });
  it('[vocab:qti-width-80] ticks into class and unticks again', () => {
    tick('qti-width-80');
  });
  it('[vocab:qti-width-9] ticks into class and unticks again', () => {
    tick('qti-width-9');
  });
  it('[vocab:qti-width-9-12] ticks into class and unticks again', () => {
    tick('qti-width-9-12');
  });
  it('[vocab:qti-width-96] ticks into class and unticks again', () => {
    tick('qti-width-96');
  });
  it('[vocab:qti-width-auto] ticks into class and unticks again', () => {
    tick('qti-width-auto');
  });
  it('[vocab:qti-width-full] ticks into class and unticks again', () => {
    tick('qti-width-full');
  });
  it('[vocab:qti-width-px] ticks into class and unticks again', () => {
    tick('qti-width-px');
  });
  it('[vocab:qti-writing-mode-horizontal-tb] ticks into class and unticks again', () => {
    tick('qti-writing-mode-horizontal-tb');
  });
  it('[vocab:qti-writing-mode-vertical-lr] ticks into class and unticks again', () => {
    tick('qti-writing-mode-vertical-lr');
  });
  it('[vocab:qti-writing-mode-vertical-rl] ticks into class and unticks again', () => {
    tick('qti-writing-mode-vertical-rl');
  });
  it('[vocab:qti-writing-mode-vertical-tb] ticks into class and unticks again', () => {
    tick('qti-writing-mode-vertical-tb');
  });
});
