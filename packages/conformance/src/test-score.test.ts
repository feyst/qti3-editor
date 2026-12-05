import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseXml, rp, serializeXml, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect } from 'vitest';
import { expectValidQti, skipWithoutSpec, specTest } from './index';

/**
 * The standard test score of the test composer (ADR 0046 decision 3): the written output must be
 * valid against the ASI XSD (libxml2), and the committed reference example must be read back as
 * the settings it was written from. Set `UPDATE_EXAMPLE=1` to rewrite the example.
 */
const DIR = join(__dirname, '../../../docs/besluiten/voorbeelden');
const EXAMPLE = join(DIR, '0046-toetsscore.xml');

const settings: rp.TestScoreSettings = {
  kind: 'percent',
  weighted: true,
  categories: ['geography'],
  feedback: [
    {
      threshold: 70,
      identifier: 'FB_70',
      title: 'Good',
      access: 'atEnd',
      partId: null,
      showHide: 'show',
    },
    {
      threshold: 40,
      identifier: 'FB_40',
      title: 'Almost there',
      access: 'atEnd',
      partId: null,
      showHide: 'show',
    },
  ],
};

function build(): XmlElement {
  let t = parseXml(readFileSync(join(DIR, '0037-sectiescore-sprong.xml'), 'utf8')).root;
  // the section score from 0037 stays; the test score becomes the standard one of the composer
  t.attributes['identifier'] = 'test-score';
  t.attributes['title'] = 'Standard test score';
  t = rp.setItemWeight(t, 'q01', 2);
  const refs: XmlElement[] = [];
  const walk = (e: XmlElement): void => {
    for (const c of e.children) {
      if (c.kind !== 'element') continue;
      if (c.name === 'qti-assessment-item-ref') refs.push(c);
      walk(c);
    }
  };
  walk(t);
  if (refs[0]) refs[0].attributes['category'] = 'geography';
  return rp.writeTestScore(t, settings);
}

describe.skipIf(skipWithoutSpec('xsd'))('standard test score is XSD-valid', () => {
  specTest(
    ['info§2.11.2.7', 'info§7.39.1'],
    'written output with weights, percent, category and feedback validates',
    async () => {
      const xml = serializeXml({
        declaration: { version: '1.0', encoding: 'UTF-8' },
        prologue: [],
        root: build(),
        epilogue: [],
      });
      await expectValidQti(xml);
    },
  );

  specTest(
    ['info§2.11.2.7', 'info§7.39.1'],
    'the committed reference example validates and reads back as its settings',
    async () => {
      if (process.env['UPDATE_EXAMPLE'] === '1' || !existsSync(EXAMPLE)) {
        writeFileSync(
          EXAMPLE,
          serializeXml({
            declaration: { version: '1.0', encoding: 'UTF-8' },
            prologue: [],
            root: build(),
            epilogue: [],
          }),
        );
      }
      const xml = readFileSync(EXAMPLE, 'utf8');
      await expectValidQti(xml);
      expect(rp.readTestScore(parseXml(xml).root)).toEqual(settings);
      expect(rp.findSectionScores(parseXml(xml).root).map((s) => s.outcome)).toEqual(['SCORE_S_A']);
    },
  );
});
