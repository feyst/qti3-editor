/**
 * A broken rule of an invalid 2.x source is left out on its own: the other rules stay, and a marker
 * at the end of the item keeps the original (corpus: docs/team/corpus2x-2026-12-25.md). Response
 * processing: info§5 ResponseProcessing, its rules are a choice of `qti-response-condition`,
 * `qti-set-outcome-value` and others.
 */
import { describe, expect, it } from 'vitest';
import { parseXml, type XmlElement } from '@qti3-editor/qti-model';
import {
  convertQti2,
  IMPORT_MARKER_CLASS,
  IMPORT_ORIGINAL_CLASS,
  type ConvertResult,
} from '../src';
import { validateXsd } from './helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqti_v2p2';
const DECL = ['A', 'B', 'SCORE']
  .map((id) => `<outcomeDeclaration identifier="${id}" cardinality="single" baseType="float"/>`)
  .join('');
const item = (rest: string, body = '<p>x</p>') =>
  `<assessmentItem xmlns="${NS}" identifier="i" title="t" adaptive="false" timeDependent="false">${DECL}<itemBody>${body}</itemBody>${rest}</assessmentItem>`;
const set = (id: string, v: string) => `<setOutcomeValue identifier="${id}">${v}</setOutcomeValue>`;
const one = '<baseValue baseType="float">1</baseValue>';
// `index` without its `n`
const broken = set('B', `<index><variable identifier="A"/>${one}</index>`);

const all = (el: XmlElement, name: string): XmlElement[] => [
  ...(el.name === name ? [el] : []),
  ...el.children.flatMap((c) => (c.kind === 'element' ? all(c, name) : [])),
];
const textOf = (el: XmlElement): string =>
  el.children
    .map((c) => (c.kind === 'text' ? c.value : c.kind === 'element' ? textOf(c) : ''))
    .join('');
const rootOf = (r: ConvertResult) => parseXml(r.output ?? '').root;
const marked = (r: ConvertResult, cls: string) =>
  [...all(rootOf(r), 'div'), ...all(rootOf(r), 'pre')].filter((e) => e.attributes['class'] === cls);
const valid = async (r: ConvertResult) => {
  const v = await validateXsd({ doc: r.output ?? '' }, 'asi-3.0.1');
  expect(v['doc']?.errors).toEqual([]);
};

describe('a broken rule', () => {
  it('is left out alone, with a marker that keeps the original', async () => {
    const r = convertQti2(
      item(
        `<responseProcessing>${set('A', one)}${broken}${set('SCORE', one)}</responseProcessing>`,
      ),
      { markerText: () => 'Left out.' },
    );
    const rp = all(rootOf(r), 'qti-response-processing')[0] as XmlElement;
    expect(all(rp, 'qti-set-outcome-value').map((e) => e.attributes['identifier'])).toEqual([
      'A',
      'SCORE',
    ]);
    const [marker] = marked(r, IMPORT_MARKER_CLASS);
    expect(marker && textOf(marker)).toContain('Left out.');
    const [original] = marked(r, IMPORT_ORIGINAL_CLASS);
    expect(original && textOf(original)).toMatch(
      /<setOutcomeValue[^>]* identifier="B">[\s\S]*<index>/,
    );
    expect(original && textOf(original)).not.toContain('identifier="SCORE"');
    expect(
      r.report.messages.some((m) => m.code === 'import.unusable' && m.level === 'warning'),
    ).toBe(true);
    await valid(r);
  });

  it('takes the processing along when no rule is left, and keeps every original', async () => {
    const r = convertQti2(item(`<responseProcessing>${broken}${broken}</responseProcessing>`));
    expect(all(rootOf(r), 'qti-response-processing')).toEqual([]);
    expect(marked(r, IMPORT_MARKER_CLASS)).toHaveLength(1);
    const [original] = marked(r, IMPORT_ORIGINAL_CLASS);
    expect(original && textOf(original).match(/<index>/g)).toHaveLength(2);
    await valid(r);
  });
});

describe('other corpus leftovers', () => {
  it('warns when a value with spaces becomes one identifier', () => {
    // tao choice_multiple_chocolade.xml
    const choices = ['C01', 'C02']
      .map((id) => `<simpleChoice identifier="${id}">${id}</simpleChoice>`)
      .join('');
    const r = convertQti2(
      item(
        `<responseProcessing>${set('A', '<baseValue baseType="identifier">C01 C02</baseValue>')}</responseProcessing>`,
        `<choiceInteraction responseIdentifier="R" maxChoices="2">${choices}</choiceInteraction>`,
      ),
    );
    const m = r.report.messages.find((x) => x.code === 'import.identifier-renamed');
    expect([m?.level, m?.variant]).toEqual(['warning', 'spaces']);
  });

  it('keeps the question of a picture interaction without a picture readable', async () => {
    // corespring 663934/parcc.xml
    const r = convertQti2(
      item(
        '',
        '<selectPointInteraction responseIdentifier="R" maxChoices="1"><prompt>Plot <em>two</em> points.</prompt></selectPointInteraction>',
      ),
    );
    const [marker] = marked(r, IMPORT_MARKER_CLASS);
    const shown = marker && {
      ...marker,
      children: marker.children.filter((c) => c.kind !== 'element' || c.name !== 'pre'),
    };
    expect(shown && textOf(shown)).toContain('Plot two points.');
    await valid(r);
  });
});
