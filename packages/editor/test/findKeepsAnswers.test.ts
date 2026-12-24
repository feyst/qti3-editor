// @vitest-environment jsdom
// Replace in one question writes the item that the page's Find returns. That item must be the one Save
// would write: the correct answers set on the page are in its declarations (info§7.7, §7.46; ADR 0061).
import { parseItem, replaceMatches, serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../src/view/createPageEditor';
import type { PageEditorCallbacks } from '../src/view/types';

const item = (correct: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="k" title="K" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">${correct}</qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <p>Which river is the longest in the Netherlands?</p>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-simple-choice identifier="A">The Rhine</qti-simple-choice>
      <qti-simple-choice identifier="B">The Meuse</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
</qti-assessment-item>`;

function editor(xml: string) {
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
    item: parseItem(xml),
    t: (key: string) => key,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
}

/** Mark correct on the page: the key is editor state of the question. */
function mark(page: ReturnType<typeof editor>, id: string): void {
  let at = -1;
  page.view.state.doc.descendants((n, pos) => {
    if (n.type.name === 'interaction') at = pos;
    return true;
  });
  page.setNodeAttrs(at, { key: [id] });
}

const correct = (xml: string) => /<qti-correct-response>\s*<qti-value>(\w+)</.exec(xml)?.[1];

function replaceAll(page: ReturnType<typeof editor>): string {
  const found = page.find('Netherlands');
  const done = replaceMatches(
    found.item,
    found.matches.map((m) => m.match),
    'Holland',
    'Netherlands',
  );
  expect(done.replaced).toBe(1);
  return serializeItem(done.doc);
}

describe('Find on the page keeps the correct answers', () => {
  it('keeps an answer marked correct since the item was opened', () => {
    const page = editor(item(''));
    mark(page, 'A');
    const xml = replaceAll(page);
    expect(xml).toContain('Holland');
    expect(correct(xml)).toBe('A');
  });

  it('does not bring back the answer that was correct when the item was opened', () => {
    const page = editor(
      item('<qti-correct-response><qti-value>B</qti-value></qti-correct-response>'),
    );
    mark(page, 'A');
    expect(correct(replaceAll(page))).toBe('A');
  });
});
