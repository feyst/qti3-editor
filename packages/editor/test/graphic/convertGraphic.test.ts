// @vitest-environment jsdom
import { parseItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { undo } from '@tiptap/pm/history';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../../src/view/createPageEditor';
import { conversionOptions } from '../../src/view/interactions/convert';
import '../../src/view/interactions';
import type { PageEditor, PageEditorCallbacks } from '../../src/view/types';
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

const IMG = '<img src="images/plant.png" alt="A plant" width="600" height="380"/>';
const AREAS = (name: string) => `
  <${name} identifier="A1" shape="rect" coords="20,40,120,120" hotspot-label="Flower"/>
  <${name} identifier="A2" shape="circle" coords="300,100,40" hotspot-label="Leaves"/>
  <${name} identifier="A3" shape="rect" coords="236,266,366,356" hotspot-label="Roots"/>`;

function open(kind: 'hotspot' | 'order' | 'associate', correct: string): PageEditor {
  const element = {
    hotspot: [
      'qti-hotspot-interaction',
      'qti-hotspot-choice',
      'single',
      'identifier',
      ' max-choices="1"',
    ],
    order: ['qti-graphic-order-interaction', 'qti-hotspot-choice', 'ordered', 'identifier', ''],
    associate: [
      'qti-graphic-associate-interaction',
      'qti-associable-hotspot',
      'multiple',
      'pair',
      ' max-associations="1"',
    ],
  }[kind] as [string, string, string, string, string];
  const [tag, choice, card, base, extra] = element;
  const areas =
    kind === 'associate'
      ? AREAS(choice).replaceAll('hotspot-label', 'match-max="1" hotspot-label')
      : AREAS(choice);
  const item = parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" time-dependent="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="${card}" base-type="${base}">
  <qti-correct-response>${correct}</qti-correct-response>
</qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
<qti-item-body><${tag} response-identifier="RESPONSE"${extra}><qti-prompt>Which?</qti-prompt>${IMG}${areas}</${tag}></qti-item-body>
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

const objectOf = (page: PageEditor) => {
  let found: {
    pos: number;
    xml: XmlElement;
    key: string[];
    state: Record<string, unknown>;
  } | null = null;
  page.view.state.doc.descendants((n, pos) => {
    if (n.type.name === 'interaction')
      found = {
        pos,
        xml: n.attrs['xml'] as XmlElement,
        key: n.attrs['key'] as string[],
        state: n.attrs['editor'] as Record<string, unknown>,
      };
    return true;
  });
  if (!found) throw new Error('no object');
  return found as { pos: number; xml: XmlElement; key: string[]; state: Record<string, unknown> };
};

const convertTo = (page: PageEditor, to: string) =>
  page.run('interaction.changeType', { pos: objectOf(page).pos, to });

const valid = async (page: PageEditor) => {
  const text = serializeItem(page.currentItem());
  const result = await validateXsd({ item: text });
  expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  return text;
};

describe('graphic conversions (grafisch.md 4.5)', () => {
  it('hotspot to graphic order: the areas stay, the rows become the key, valid XML', async () => {
    const page = open('hotspot', '<qti-value>A2</qti-value>');
    expect(convertTo(page, 'graphic-order').ok).toBe(true);
    const now = objectOf(page);
    expect(now.xml.name).toBe('qti-graphic-order-interaction');
    expect(now.key).toEqual(['A1', 'A2', 'A3']);
    expect(now.state['checkOrder']).toBe(true);
    const text = await valid(page);
    expect(text).toContain('cardinality="ordered"');
    expect(text).toContain('hotspot-label="Roots"');
    expect(text).not.toContain('max-choices');
  });

  it('hotspot to graphic associate: match-max 1 on every area, max-associations 1, no key', async () => {
    const page = open('hotspot', '<qti-value>A2</qti-value>');
    expect(convertTo(page, 'graphic-associate').ok).toBe(true);
    const now = objectOf(page);
    expect(now.xml.name).toBe('qti-graphic-associate-interaction');
    expect(now.key).toEqual([]);
    const text = await valid(page);
    expect(text).toContain('cardinality="multiple"');
    expect(text).toContain('base-type="pair"');
    expect(text.match(/match-max="1"/g)?.length).toBe(3);
    expect(text).toContain('max-associations="1"');
    expect(text).not.toContain('qti-correct-response');
  });

  it('hotspot to select point: correct areas become scoring areas with an interior point', async () => {
    const page = open('hotspot', '<qti-value>A2</qti-value>');
    expect(convertTo(page, 'select-point').ok).toBe(true);
    const now = objectOf(page);
    expect(now.xml.name).toBe('qti-select-point-interaction');
    expect(now.key).toEqual(['300 100']);
    const text = await valid(page);
    expect(text).toContain('base-type="point"');
    expect(text).toContain('<qti-area-map-entry');
    expect(text).toContain('coords="300,100,40"');
    expect(text).not.toContain('hotspot-label');
    expect(text.match(/qti-area-map-entry /g)?.length).toBe(1);
  });

  it('graphic order to hotspot and graphic associate, graphic associate to hotspot and graphic order', async () => {
    for (const [from, correct, to, name] of [
      [
        'order',
        '<qti-value>A2</qti-value><qti-value>A1</qti-value>',
        'hotspot',
        'qti-hotspot-interaction',
      ],
      [
        'order',
        '<qti-value>A2</qti-value><qti-value>A1</qti-value>',
        'graphic-associate',
        'qti-graphic-associate-interaction',
      ],
      ['associate', '<qti-value>A1 A2</qti-value>', 'hotspot', 'qti-hotspot-interaction'],
      [
        'associate',
        '<qti-value>A1 A2</qti-value>',
        'graphic-order',
        'qti-graphic-order-interaction',
      ],
    ] as const) {
      const page = open(from, correct);
      expect(convertTo(page, to).ok, `${from} to ${to}`).toBe(true);
      expect(objectOf(page).xml.name).toBe(name);
      const text = await valid(page);
      if (to === 'hotspot') expect(text).toContain('max-choices="1"');
      expect(text).not.toContain('match-group');
    }
  });

  it('one transaction: Ctrl+Z gives back the old object and its declaration', async () => {
    const page = open('hotspot', '<qti-value>A2</qti-value>');
    const before = serializeItem(page.currentItem());
    convertTo(page, 'graphic-order');
    expect(serializeItem(page.currentItem())).not.toBe(before);
    undo(page.view.state, page.view.dispatch);
    expect(objectOf(page).xml.name).toBe('qti-hotspot-interaction');
    expect(serializeItem(page.currentItem())).toBe(before);
  });

  it('says what happened in one announcement', () => {
    announced.length = 0;
    const page = open('hotspot', '<qti-value>A2</qti-value>');
    convertTo(page, 'graphic-associate');
    expect(announced.at(-1)).toContain('editor.convert.changed');
  });

  it('is not possible, with a reason, to or from gap match and position object, and from select point', () => {
    const page = open('hotspot', '<qti-value>A2</qti-value>');
    const node = page.view.state.doc.nodeAt(objectOf(page).pos);
    if (!node) throw new Error('no node');
    const options = new Map(conversionOptions(node).map((o) => [o.to, o]));
    expect(options.get('graphic-gap-match')).toMatchObject({
      possible: false,
      reasonKey: 'editor.convert.no.graphic-gap-match',
    });
    expect(options.get('position-object')).toMatchObject({
      possible: false,
      reasonKey: 'editor.convert.no.graphic-position',
    });
    // Not into a text question either.
    expect(options.get('choice')?.possible).toBe(false);
    expect(options.get('graphic-order')?.possible).toBe(true);
    expect(options.get('select-point')?.possible).toBe(true);

    // From select point: nothing.
    convertTo(page, 'select-point');
    const sp = page.view.state.doc.nodeAt(objectOf(page).pos);
    if (!sp) throw new Error('no node');
    for (const o of conversionOptions(sp)) {
      expect(o.possible, o.to).toBe(false);
    }
    expect(conversionOptions(sp).find((o) => o.to === 'hotspot')?.reasonKey).toBe(
      'editor.convert.no.graphic-select-point',
    );
  });
});
