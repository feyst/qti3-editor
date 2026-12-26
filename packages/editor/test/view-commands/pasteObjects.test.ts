// @vitest-environment jsdom
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { writeItem } from '../../src/view/itemBridge';
import { harness, type Harness } from './harness';

const HEAD =
  '<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" adaptive="false" time-dependent="false" xml:lang="en">';

const CHOICE = (extra = '') => `${HEAD}
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>B</qti-value></qti-correct-response></qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
<qti-item-body><p>Before</p><qti-choice-interaction id="q1" response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">one</qti-simple-choice><qti-simple-choice identifier="B">two</qti-simple-choice></qti-choice-interaction><p>After</p>${extra}</qti-item-body>
<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/></qti-assessment-item>`;

const open = (xml: string): Harness => harness(parseItem(xml));
const xmlOf = (h: Harness): string => serializeItem(writeItem(h.item, h.view.state.doc));
const count = (text: string, part: RegExp): number => text.match(part)?.length ?? 0;

/** What the browser does on Ctrl+C: the HTML of the selection. */
const copy = (h: Harness): string => {
  const { dom } = h.view.serializeForClipboard(h.view.state.selection.content());
  return dom.innerHTML;
};
const cut = (h: Harness): string => {
  const html = copy(h);
  h.view.dispatch(h.view.state.tr.deleteSelection());
  return html;
};
function paste(h: Harness, html: string): void {
  const event = {
    clipboardData: { getData: (type: string) => (type === 'text/html' ? html : '') },
    preventDefault: () => undefined,
  } as unknown as ClipboardEvent;
  h.paste.plugin.props.handlePaste?.call(h.paste.plugin, h.view, event, null as never);
}
const find = (h: Harness, type: string): number => {
  let at = -1;
  h.view.state.doc.descendants((n, pos) => {
    if (at < 0 && n.type.name === type) at = pos;
  });
  return at;
};
const select = (h: Harness, type: string): void => {
  const { state } = h.view;
  h.view.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, find(h, type))));
};
const cursor = (h: Harness, from: number, to = from): void => {
  const { state } = h.view;
  h.view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, from, to)));
};
const atEnd = (h: Harness): void => {
  cursor(h, h.view.state.doc.content.size - 1);
};

describe('copy, cut and paste of what HTML has no form for', () => {
  it('[info§2.2.2.2] a question that is cut and pasted moves, with its answer and its variable', () => {
    const h = open(CHOICE());
    select(h, 'interaction');
    const html = cut(h);
    expect(xmlOf(h)).not.toContain('qti-choice-interaction');
    atEnd(h);
    paste(h, html);
    const xml = xmlOf(h);
    expect(xml.indexOf('After')).toBeLessThan(xml.indexOf('<qti-choice-interaction'));
    expect(count(xml, /<qti-choice-interaction/g)).toBe(1);
    expect(xml).toMatch(/<qti-choice-interaction[^>]*response-identifier="RESPONSE"/);
    expect(xml).toMatch(/<qti-response-declaration[^>]*identifier="RESPONSE"/);
    expect(xml).toContain('<qti-value>B</qti-value>');
    expect(h.announced.at(-1)).toBe('editor.page.cmd.pastedCopy');
    expect(h.reports.at(-1)).toBeNull();
  });

  it('[info§2.2.2.2] a copy of a question gets a response variable of its own, and no second id', () => {
    const h = open(CHOICE());
    select(h, 'interaction');
    const html = copy(h);
    atEnd(h);
    paste(h, html);
    atEnd(h);
    const xml = xmlOf(h);
    expect(count(xml, /<qti-choice-interaction/g)).toBe(2);
    expect(count(xml, /<qti-response-declaration/g)).toBe(2);
    expect(xml).toMatch(/<qti-choice-interaction[^>]*response-identifier="RESPONSE_2"/);
    expect(count(xml, /<qti-value>B<\/qti-value>/g)).toBe(2);
    expect(count(xml, /id="q1"/g)).toBe(1);
  });

  it('a question goes to another item', () => {
    const from = open(CHOICE());
    select(from, 'interaction');
    const html = copy(from);
    const to = harness();
    paste(to, html);
    const xml = xmlOf(to);
    expect(xml).toMatch(/<qti-choice-interaction[^>]*response-identifier="RESPONSE"/);
    expect(xml).toContain('<qti-value>B</qti-value>');
  });

  it('text with a formula keeps the formula', () => {
    const h = open(
      CHOICE('<p>so <math xmlns="http://www.w3.org/1998/Math/MathML"><mi>x</mi></math> it is</p>'),
    );
    const math = find(h, 'math');
    cursor(h, math - 1, math + 2);
    const html = copy(h);
    cursor(h, 1);
    paste(h, html);
    expect(count(xmlOf(h), /<mi>x<\/mi>/g)).toBe(2);
    expect(h.view.state.doc.child(0).childCount).toBe(3);
  });

  it('[impl§3.3] a question is not pasted in a question, and it is said', () => {
    const gap = `${HEAD}<qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="directedPair"/>
<qti-item-body><qti-gap-match-interaction response-identifier="RESPONSE" shuffle="false"><qti-gap-text identifier="W" match-max="1">w</qti-gap-text><p>Some <qti-gap identifier="G"/> text</p></qti-gap-match-interaction><p>x <qti-text-entry-interaction response-identifier="R2"/></p></qti-item-body></qti-assessment-item>`;
    const h = open(gap);
    select(h, 'interaction_inline');
    const html = copy(h);
    const before = xmlOf(h);
    cursor(h, find(h, 'gm_paragraph') + 2);
    paste(h, html);
    expect(xmlOf(h)).toBe(before);
    expect(h.announced.at(-1)).toBe('editor.page.cmd.pasteNotHere');
  });

  it('words of a gap match sentence are pasted as words, without a second question', () => {
    const gap = `${HEAD}<qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="directedPair"/>
<qti-item-body><qti-gap-match-interaction response-identifier="RESPONSE" shuffle="false"><qti-gap-text identifier="W" match-max="1">w</qti-gap-text><p>Some <qti-gap identifier="G"/> text</p></qti-gap-match-interaction><p>x</p></qti-item-body></qti-assessment-item>`;
    const h = open(gap);
    const p = find(h, 'gm_paragraph');
    cursor(h, p + 1, p + 5);
    const html = copy(h);
    atEnd(h);
    paste(h, html);
    expect(h.view.state.doc.lastChild?.textContent).toBe('xSome');
  });

  it('the HTML for other programs is the same as before, but for the mark', () => {
    const h = open(CHOICE());
    cursor(h, 1, 7);
    expect(copy(h)).not.toContain('data-qe-copy');
    select(h, 'interaction');
    expect(copy(h)).toMatch(/^<div class="qe-atom qe-interaction" data-qe-copy="[^"]+"/);
  });
});
