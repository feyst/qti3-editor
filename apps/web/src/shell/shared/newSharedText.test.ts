// The language of a new shared text (walkthrough H6; info§4.3 qti-assessment-stimulus/@xml:lang).
import { cp, parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { packageLanguage } from './newSharedText';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (n: number, lang?: string) =>
  parseItem(
    `<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Q" adaptive="false" time-dependent="false"${lang ? ` xml:lang="${lang}"` : ''}><qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`,
  );

describe('packageLanguage: the language a new shared text takes', () => {
  it('is the language most questions are written in', () => {
    const p = cp.createPackage({ identifier: 'P' });
    cp.addItem(p, item(1, 'en-GB'), { path: 'items/q1.xml' });
    cp.addItem(p, item(2, 'nl'), { path: 'items/q2.xml' });
    cp.addItem(p, item(3, 'en-GB'), { path: 'items/q3.xml' });
    cp.addItem(p, item(4), { path: 'items/q4.xml' });
    expect(packageLanguage(p)).toBe('en-GB');
  });
  it('without a language on the questions: none', () => {
    const p = cp.createPackage({ identifier: 'P' });
    cp.addItem(p, item(1), { path: 'items/q1.xml' });
    expect(packageLanguage(p)).toBeUndefined();
  });
});
