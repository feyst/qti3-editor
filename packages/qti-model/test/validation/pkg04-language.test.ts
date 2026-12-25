import { describe, expect, it } from 'vitest';
import { parseDocument } from '../../src';
import { validate } from '../../src/validation';

const manifest = (strings: string) =>
  parseDocument(
    `<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1" xmlns:lom="http://ltsc.ieee.org/xsd/LOM" identifier="M"><organizations/><resources><resource identifier="I1" type="imsqti_item_xmlv3p0" href="q1.xml"><metadata><lom:lom><lom:general><lom:title>${strings}</lom:title></lom:general></lom:lom></metadata><file href="q1.xml"/></resource></resources></manifest>`,
  );
const item = (lang: string, title: string) =>
  parseDocument(
    `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q1" title="${title}" adaptive="false" time-dependent="false" xml:lang="${lang}"><qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`,
  );
const string = (lang: string, text: string) =>
  `<lom:string language="${lang}">${text}</lom:string>`;

const found = (lang: string, title: string, strings: string) =>
  validate(item(lang, title), {
    only: ['PKG-04'],
    package: { manifest: manifest(strings), entries: [] },
    documentPath: 'q1.xml',
  }).map((p) => p.params['metadata']);

describe('[md§2.7] PKG-04 compares the label title in the language of the item', () => {
  const both = string('en', 'Colours') + string('nl', 'Kleuren');

  it('takes the string of the item language, else of its primary language', () => {
    expect(found('nl', 'Kleuren', both)).toEqual([]);
    expect(found('nl-NL', 'Kleuren', both)).toEqual([]);
    expect(found('nl', 'Colours', both)).toEqual(['Kleuren']);
  });

  it('takes the first string when the label has none in that language', () => {
    expect(found('fr', 'Couleurs', both)).toEqual(['Colours']);
  });
});
