// @vitest-environment jsdom
/* eslint-disable @typescript-eslint/restrict-template-expressions -- numbers in generated test XML */
// A big item stays quick to type in: the item is written once per state of the page (the shell asks
// for it several times per render), and writing and checking it do not grow with the square of the
// number of questions (info§2.4: the declarations follow the interactions of the item body).
import { parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { loadFactor } from '../../qti-model/test/helpers/load-factor';
import { createPageEditor } from '../src/view/createPageEditor';
import type { PageEditorCallbacks } from '../src/view/types';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const QUESTIONS = 50;

function bigItem(): string {
  let decls = '';
  let body = '';
  for (let q = 1; q <= QUESTIONS; q += 1) {
    decls += `<qti-response-declaration identifier="R${q}" cardinality="single" base-type="identifier"/>`;
    for (let i = 0; i < 4; i += 1)
      body += `<p>Paragraph ${q}.${i} of the text about the river.</p>`;
    body += `<qti-choice-interaction response-identifier="R${q}" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction>`;
  }
  return `<qti-assessment-item xmlns="${NS}" identifier="big" title="Big" adaptive="false" time-dependent="false" xml:lang="en">${decls}<qti-item-body>${body}</qti-item-body></qti-assessment-item>`;
}

function editor() {
  const noop = () => undefined;
  const callbacks: PageEditorCallbacks = {
    announce: noop,
    status: noop,
    onChange: noop,
    onSelection: noop,
    onPasteReport: noop,
    requestDialog: noop,
    requestBlockMenu: noop,
    requestLeave: noop,
  };
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  return createPageEditor(mount, {
    item: parseItem(bigItem()),
    t: (key: string) => key,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
}

const bodyOf = (item: ReturnType<ReturnType<typeof editor>['currentItem']>) =>
  item.root.children.find((c) => c.kind === 'element' && c.name === 'qti-item-body');

describe('[info§2.4] a big item', () => {
  it('[info§2.4] is written once per state of the page, and each caller gets its own list', () => {
    const page = editor();
    const first = page.currentItem();
    const second = page.currentItem();
    expect(bodyOf(second)).toBe(bodyOf(first));
    expect(second.root.children).not.toBe(first.root.children);
    page.view.dispatch(page.view.state.tr.insertText('x', 1));
    expect(bodyOf(page.currentItem())).not.toBe(bodyOf(first));
  });

  it('[info§2.4] writes and checks 50 questions among 200 paragraphs within the budget', () => {
    const page = editor();
    const factor = loadFactor();
    const start = performance.now();
    for (let i = 0; i < 10; i += 1) {
      page.view.dispatch(page.view.state.tr.insertText('x', 1));
      page.currentItem();
    }
    page.problems();
    expect(performance.now() - start).toBeLessThan(600 * factor);
  }, 30_000);
});
