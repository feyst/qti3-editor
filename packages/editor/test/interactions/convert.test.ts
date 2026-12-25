// @vitest-environment jsdom
import { parseItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { undo } from '@tiptap/pm/history';
import type { Node as PMNode } from '@tiptap/pm/model';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../../src/view/createPageEditor';
import {
  convert,
  conversionOptions,
  conversionRows,
  type Source,
} from '../../src/view/interactions/convert';
import { kindById } from '../../src/view/interactions/registry';
import '../../src/view/interactions';
import type { PageEditor, PageEditorCallbacks } from '../../src/view/types';
import { CONVERT_TEXTS } from '../../src/view/interactions/texts-convert';
import { validateXsd } from '../helpers';

const announced: string[] = [];
const t = (key: string, params?: Record<string, string | number>) =>
  params ? `${key} ${JSON.stringify(params)}` : key;
const callbacks: PageEditorCallbacks = {
  announce: (x) => announced.push(x),
  status: () => undefined,
  onChange: () => undefined,
  onSelection: () => undefined,
  onPasteReport: () => undefined,
  requestDialog: () => undefined,
  requestBlockMenu: () => undefined,
  requestLeave: () => undefined,
};

function open(body: string, declarations = ''): PageEditor {
  const item = parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" time-dependent="false" xml:lang="en">
${declarations}
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
<qti-item-body>${body}</qti-item-body>
<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`);
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  return createPageEditor(mount, {
    item,
    t,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
}

const decl = (type: string, base: string, values: string[] = []) =>
  `<qti-response-declaration identifier="RESPONSE" cardinality="${type}" base-type="${base}">${
    values.length
      ? `<qti-correct-response>${values.map((v) => `<qti-value>${v}</qti-value>`).join('')}</qti-correct-response>`
      : ''
  }</qti-response-declaration>`;

const CHOICE = `<qti-choice-interaction response-identifier="RESPONSE" shuffle="false" max-choices="1"><qti-prompt>Which pigment?</qti-prompt><qti-simple-choice identifier="A">Xanthophyll</qti-simple-choice><qti-simple-choice identifier="B">Chlorophyll</qti-simple-choice><qti-simple-choice identifier="C">Carotene</qti-simple-choice></qti-choice-interaction>`;
const ORDER = `<qti-order-interaction response-identifier="RESPONSE" shuffle="true"><qti-prompt>Order</qti-prompt><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice><qti-simple-choice identifier="C">c</qti-simple-choice></qti-order-interaction>`;
const MATCH = `<qti-match-interaction response-identifier="RESPONSE" shuffle="false" max-associations="2"><qti-prompt>Match</qti-prompt><qti-simple-match-set><qti-simple-associable-choice identifier="L1" match-max="1">Bean</qti-simple-associable-choice><qti-simple-associable-choice identifier="L2" match-max="1">Cactus</qti-simple-associable-choice></qti-simple-match-set><qti-simple-match-set><qti-simple-associable-choice identifier="R1" match-max="0">Sun</qti-simple-associable-choice><qti-simple-associable-choice identifier="R2" match-max="0">Dry</qti-simple-associable-choice></qti-simple-match-set></qti-match-interaction>`;
const ASSOC = `<qti-associate-interaction response-identifier="RESPONSE" shuffle="false" max-associations="2"><qti-prompt>Pairs</qti-prompt><qti-simple-associable-choice identifier="I1" match-max="1">Sun</qti-simple-associable-choice><qti-simple-associable-choice identifier="I2" match-max="1">Light</qti-simple-associable-choice><qti-simple-associable-choice identifier="I3" match-max="1">Dark</qti-simple-associable-choice><qti-simple-associable-choice identifier="I4" match-max="1">Night</qti-simple-associable-choice></qti-associate-interaction>`;
const INLINE = `<p>The pigment is <qti-inline-choice-interaction response-identifier="RESPONSE" shuffle="false"><qti-inline-choice identifier="A">green</qti-inline-choice><qti-inline-choice identifier="B">red</qti-inline-choice></qti-inline-choice-interaction> in leaves.</p>`;
const TEXT = `<p>The capital is <qti-text-entry-interaction response-identifier="RESPONSE" expected-length="8" pattern-mask="[a-z]+"/>.</p>`;
const EXTENDED = `<qti-extended-text-interaction response-identifier="RESPONSE" expected-lines="8" format="plain" class="qti-counter-up"><qti-prompt>Explain why.</qti-prompt></qti-extended-text-interaction>`;
const HOTTEXT = `<qti-hottext-interaction response-identifier="RESPONSE" max-choices="1"><p>Green <qti-hottext identifier="H1">leaves</qti-hottext> and <qti-hottext identifier="H2">stems</qti-hottext>.</p></qti-hottext-interaction>`;
const GAP = `<qti-gap-match-interaction response-identifier="RESPONSE" shuffle="false" max-associations="1"><qti-gap-text identifier="W1" match-max="1">leaves</qti-gap-text><p>Green <qti-gap identifier="G1"/>.</p></qti-gap-match-interaction>`;

const objectAt = (page: PageEditor): { node: PMNode; pos: number } => {
  const all: { node: PMNode; pos: number }[] = [];
  page.view.state.doc.descendants((node, pos) => {
    if (
      [
        'interaction',
        'interaction_inline',
        'hottext_interaction',
        'gap_match_interaction',
      ].includes(node.type.name)
    )
      all.push({ node, pos });
    return true;
  });
  const first = all[0];
  if (!first) throw new Error('no object');
  return first;
};

const change = (page: PageEditor, to: string) => {
  const { pos } = objectAt(page);
  return page.run('interaction.changeType', { pos, to });
};

const xmlOf = (page: PageEditor) => serializeItem(page.currentItem());
const valid = async (page: PageEditor) => {
  const result = await validateXsd({ item: xmlOf(page) });
  expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
};
const values = (xml: string) =>
  [...xml.matchAll(/<qti-value>([^<]*)<\/qti-value>/g)].map((m) => m[1]);

/** Ctrl+Z puts the document, the key and the declaration back. */
const undoesTo = (page: PageEditor, before: string) => {
  undo(page.view.state, page.view.dispatch);
  expect(xmlOf(page)).toBe(before);
};

describe('change question type: the rules of interacties.md section 3', () => {
  it('choice to order: the current order is the key, the order is shuffled and to be checked', async () => {
    const page = open(CHOICE, decl('single', 'identifier', ['B']));
    const before = xmlOf(page);
    expect(change(page, 'order').ok).toBe(true);
    const xml = xmlOf(page);
    expect(xml).toContain('<qti-order-interaction');
    expect(xml).toContain('cardinality="ordered"');
    expect(values(xml).filter((v) => /^[ABC]$/.test(v ?? ''))).toEqual(['A', 'B', 'C']);
    expect(xml).toContain('shuffle="true"');
    expect(xml).not.toContain('max-choices');
    expect(objectAt(page).node.attrs['editor']).toMatchObject({ checkOrder: true });
    expect(announced.at(-1)).toContain('editor.convert.typeChanged');
    await valid(page);
    undoesTo(page, before);
  });

  it('order to choice: the key is empty, one answer', async () => {
    const page = open(ORDER, decl('ordered', 'identifier', ['C', 'A', 'B']));
    const before = xmlOf(page);
    expect(change(page, 'choice').ok).toBe(true);
    const xml = xmlOf(page);
    expect(xml).toContain('<qti-choice-interaction');
    expect(xml).toContain('max-choices="1"');
    expect(xml).toContain('cardinality="single"');
    expect(xml).not.toContain('qti-correct-response');
    // The rows are shown in the order of the key, so that is the order of the answers.
    expect(xml.indexOf('identifier="C"')).toBeLessThan(xml.indexOf('identifier="A"'));
    await valid(page);
    undoesTo(page, before);
  });

  it('choice to dropdown: the prompt becomes the sentence, the key stays; not with two correct answers', async () => {
    const page = open(CHOICE, decl('single', 'identifier', ['B']));
    const before = xmlOf(page);
    expect(change(page, 'inline-choice').ok).toBe(true);
    const xml = xmlOf(page);
    expect(xml).toContain('<p>Which pigment? <qti-inline-choice-interaction');
    expect(xml).toContain('<qti-inline-choice identifier="B">Chlorophyll</qti-inline-choice>');
    expect(values(xml)).toContain('B');
    expect(objectAt(page).node.type.name).toBe('interaction_inline');
    await valid(page);
    undoesTo(page, before);

    const two = open(
      CHOICE.replace('max-choices="1"', 'max-choices="2"'),
      decl('multiple', 'identifier', ['A', 'B']),
    );
    const result = change(two, 'inline-choice');
    expect(result).toMatchObject({
      ok: false,
      reasonKey: 'editor.convert.no.choice-inline-choice',
    });
  });

  it('dropdown to choice: the sentence stays with …, the question follows', async () => {
    const page = open(INLINE, decl('single', 'identifier', ['B']));
    const before = xmlOf(page);
    expect(change(page, 'choice').ok).toBe(true);
    const xml = xmlOf(page);
    expect(xml).toContain('<p>The pigment is … in leaves.</p><qti-choice-interaction');
    expect(xml).toContain('<qti-simple-choice identifier="B">red</qti-simple-choice>');
    expect(values(xml)).toContain('B');
    await valid(page);
    undoesTo(page, before);
  });

  it('selectable words to choice: the text is the prompt, the words are the answers, the key stays', async () => {
    const page = open(HOTTEXT, decl('single', 'identifier', ['H2']));
    const before = xmlOf(page);
    expect(change(page, 'choice').ok).toBe(true);
    const xml = xmlOf(page);
    expect(xml).toContain('<qti-prompt>Green leaves and stems.</qti-prompt>');
    expect(xml).toContain('<qti-simple-choice identifier="H1">leaves</qti-simple-choice>');
    expect(values(xml)).toContain('H2');
    await valid(page);
    undoesTo(page, before);
  });

  it('choice to match: answers become the left items, two empty right items, no key', async () => {
    const page = open(CHOICE, decl('single', 'identifier', ['B']));
    const before = xmlOf(page);
    expect(change(page, 'match').ok).toBe(true);
    const xml = xmlOf(page);
    expect(xml).toContain('<qti-match-interaction');
    expect(xml).toContain('max-associations="3"');
    expect(xml).toContain('cardinality="multiple"');
    expect(xml).toContain('base-type="directedPair"');
    expect(xml).not.toContain('qti-correct-response');
    expect(xml.match(/match-max="0"/g)?.length).toBe(2);
    await valid(page);
    undoesTo(page, before);
  });

  it('match to associate: one list, the pairs stay', async () => {
    const page = open(MATCH, decl('multiple', 'directedPair', ['L1 R1', 'L2 R2']));
    const before = xmlOf(page);
    expect(change(page, 'associate').ok).toBe(true);
    const xml = xmlOf(page);
    expect(xml).toContain('<qti-associate-interaction');
    expect(xml).toContain('base-type="pair"');
    expect(xml).toContain('max-associations="2"');
    expect(values(xml).filter((v) => v?.includes(' '))).toEqual(['L1 R1', 'L2 R2']);
    await valid(page);
    undoesTo(page, before);
  });

  it('associate to match: per pair first item left, partner right; the rest left; the pairs stay', async () => {
    const page = open(ASSOC, decl('multiple', 'pair', ['I1 I2', 'I3 I4']));
    const before = xmlOf(page);
    expect(change(page, 'match').ok).toBe(true);
    const xml = xmlOf(page);
    expect(xml).toContain('<qti-match-interaction');
    expect(xml).toContain('base-type="directedPair"');
    expect(values(xml).filter((v) => v?.includes(' '))).toEqual(['I1 I2', 'I3 I4']);
    // Right items can be used by several left items.
    expect(xml.match(/match-max="0"/g)?.length).toBe(2);
    await valid(page);
    undoesTo(page, before);
  });

  it('associate to match: a pair that cannot keep a direction is dropped and said so', () => {
    const page = open(ASSOC, decl('multiple', 'pair', ['I1 I2', 'I2 I3', 'I1 I3']));
    const { node } = objectAt(page);
    const options = conversionOptions(node);
    expect(options.find((o) => o.to === 'match')).toMatchObject({ possible: true, dropped: 1 });
  });

  it('answer box to long answer: the sentence stays, the answers go, length and pattern stay', async () => {
    const page = open(TEXT, decl('single', 'string', ['paris']));
    const before = xmlOf(page);
    expect(change(page, 'extended-text').ok).toBe(true);
    const xml = xmlOf(page);
    expect(xml).toContain('<p>The capital is ….</p><qti-extended-text-interaction');
    expect(xml).toContain('expected-length="8"');
    expect(xml).toContain('pattern-mask="[a-z]+"');
    expect(xml).not.toContain('qti-correct-response');
    await valid(page);
    undoesTo(page, before);
  });

  it('answer box with a mapping: the mapping goes with the answers', async () => {
    const mapping = `<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"><qti-correct-response><qti-value>paris</qti-value></qti-correct-response><qti-mapping default-value="0"><qti-map-entry map-key="paris" mapped-value="1"/><qti-map-entry map-key="lutetia" mapped-value="1"/></qti-mapping></qti-response-declaration>`;
    const page = open(TEXT, mapping);
    expect(change(page, 'extended-text').ok).toBe(true);
    expect(xmlOf(page)).not.toContain('qti-mapping');
    await valid(page);
  });

  it('long answer to answer box: the prompt is the sentence; lines, counter and format go', async () => {
    const page = open(EXTENDED, decl('single', 'string'));
    const before = xmlOf(page);
    expect(change(page, 'text-entry').ok).toBe(true);
    const xml = xmlOf(page);
    expect(xml).toContain('<p>Explain why. <qti-text-entry-interaction');
    expect(xml).not.toContain('expected-lines');
    expect(xml).not.toContain('qti-counter-up');
    expect(xml).not.toContain('format=');
    await valid(page);
    undoesTo(page, before);
  });
});

describe('what is not possible says why, and nothing changes', () => {
  const source = (body: string): Source => {
    const page = open(body, decl('single', 'identifier'));
    const { node } = objectAt(page);
    return {
      xml: node.attrs['xml'] as XmlElement,
      key: [],
      state: {},
    };
  };

  it('choice to selectable words', () => {
    expect(convert(source(CHOICE), 'hottext')).toEqual({
      ok: false,
      reasonKey: 'editor.convert.no.choice-hottext',
    });
  });

  it('match and gap match are not turned into each other', () => {
    const page = open(GAP, decl('single', 'directedPair'));
    const { node } = objectAt(page);
    const options = conversionOptions(node);
    expect(options.every((o) => !o.possible)).toBe(true);
    expect(options.find((o) => o.to === 'match')?.reasonKey).toBe(
      'editor.convert.no.gap-match-match',
    );
    const m = open(MATCH, decl('multiple', 'directedPair'));
    expect(conversionOptions(objectAt(m).node).find((o) => o.to === 'gap-match')?.reasonKey).toBe(
      'editor.convert.no.match-gap-match',
    );
  });

  it('a refused change leaves the document alone', () => {
    const page = open(CHOICE, decl('single', 'identifier', ['B']));
    const before = xmlOf(page);
    expect(change(page, 'hottext')).toMatchObject({ ok: false });
    expect(xmlOf(page)).toBe(before);
  });

  it('the command without a target asks for the dialog', () => {
    const requests: unknown[] = [];
    const page = open(CHOICE, decl('single', 'identifier'));
    const mutable = callbacks as { requestDialog: PageEditorCallbacks['requestDialog'] };
    const original = mutable.requestDialog;
    mutable.requestDialog = (r) => requests.push(r);
    page.run('interaction.changeType', { pos: objectAt(page).pos });
    mutable.requestDialog = original;
    expect(requests).toEqual([{ kind: 'changeType', pos: objectAt(page).pos }]);
  });
});

describe('the table of the dialog', () => {
  it('has text for every row of every rule, and every kind has a name', () => {
    for (const rule of Object.keys(
      Object.fromEntries(
        [
          'choice-order',
          'order-choice',
          'choice-inline-choice',
          'inline-choice-choice',
          'hottext-choice',
          'choice-match',
          'match-associate',
          'associate-match',
          'text-entry-extended-text',
          'extended-text-text-entry',
        ].map((r) => [r, 1]),
      ),
    )) {
      const rows = conversionRows(rule);
      expect(rows.length, rule).toBeGreaterThan(0);
      for (const row of rows) {
        for (const key of [row.what, row.after, row.why])
          expect(CONVERT_TEXTS[key], key).toBeTruthy();
      }
    }
    for (const id of [
      'choice',
      'order',
      'match',
      'associate',
      'gap-match',
      'hottext',
      'inline-choice',
      'text-entry',
      'extended-text',
    ])
      expect(kindById(id), id).toBeDefined();
  });
});
