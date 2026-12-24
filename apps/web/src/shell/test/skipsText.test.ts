// What a jump skips, in the words of the outline (ADR 0046 §5; info§2.8.3.2 branch rule): each
// section that is skipped as a whole with its own items, each other item by its name (walkthrough
// branch rules 24 Dec, K5).
import { testOutline } from '@qti3-editor/editor';
import { describe, expect, it } from 'vitest';
import '../editorTexts';
import { skipsText } from './format';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const ref = (id: string) =>
  `<qti-assessment-item-ref identifier="${id}" href="../items/${id}.xml"/>`;
const section = (id: string, title: string, items: string[]) =>
  `<qti-assessment-section identifier="${id}" title="${title}" visible="true">${items.map(ref).join('')}</qti-assessment-section>`;
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="planets" title="Planets">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    ${section('S1', 'Start', ['hot'])}
    ${section('S2', 'Extra', ['c1', 'c2'])}
    ${section('S3', 'Wrap up', ['red', 'ringed', 'far', 'cold', 'small', 'last'])}
  </qti-test-part>
</qti-assessment-test>`;
const TITLES: Record<string, string> = {
  '../items/red.xml': 'Red planet',
  '../items/ringed.xml': 'Ringed planet',
  '../items/far.xml': 'Far planet',
  '../items/cold.xml': 'Cold planet',
  '../items/small.xml': 'Small planet',
};

describe('skipsText', () => {
  const doc = testOutline.readTestDocument(TEST);
  const hot = testOutline.pathOfIdentifier(doc, 'hot');
  const skips = (target: string) => {
    if (!hot) throw new Error('no path');
    return skipsText(testOutline.ruleSkips(doc, hot, target, (href) => TITLES[href]));
  };

  it('counts the items of a skipped section with that section, and names the item skipped next to it', () => {
    expect(skips('ringed')).toBe('Skips: Extra (2 items), Red planet');
  });

  it('a section skipped as a whole stands alone; nothing skipped says so', () => {
    expect(skips('S3')).toBe('Skips: Extra (2 items)');
    expect(skips('S2')).toBe('Skips nothing');
  });

  it('names at most three items; more are counted', () => {
    expect(skips('cold')).toBe('Skips: Extra (2 items), Red planet, Ringed planet, Far planet');
    expect(skips('last')).toBe('Skips: Extra (2 items), Red planet, Ringed planet, 3 more items');
  });
});
