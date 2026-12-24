// ADR 0068: a `caption` and a `figcaption` hold flow content (info§5.25, info§5.54: the XSD gives them what a `td`
// has, e.g. `details`). The form a caption was read in is the form it is written in: bare text stays bare, a
// `<p>` stays a `<p>`, text next to `details` stays next to it. The bytes of the caption do not change.
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { initialDoc, writeItem } from '../src/view/itemBridge';
import { validateXsd } from './helpers';

const wrap = (body: string): string => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="c1" title="Captions" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body>${body}</qti-item-body>
</qti-assessment-item>`;

const DETAILS = '<details><summary>More</summary><p>Hidden words.</p></details>';

const FORMS: Array<[string, string]> = [
  ['bare text', 'Caption'],
  ['bare text with a mark', 'A <strong>bold</strong> caption'],
  ['one paragraph', '<p>Caption</p>'],
  ['one paragraph with an id', '<p id="p1">Caption</p>'],
  ['empty', ''],
  ['details only', DETAILS],
  ['text and details side by side', `Caption${DETAILS}`],
  ['text, details and text', `Before${DETAILS}After`],
  ['paragraph and details', `<p>Caption</p>${DETAILS}`],
  ['two paragraphs', '<p>One</p><p>Two</p>'],
];

const bodies: Array<[string, string, string]> = FORMS.flatMap(([name, inner]) => [
  [
    `figcaption, ${name}`,
    'figcaption',
    `<figure><img src="a.png" alt="A"/><figcaption>${inner}</figcaption></figure>`,
  ],
  [
    `caption, ${name}`,
    'caption',
    `<table><caption>${inner}</caption><tbody><tr><td>1</td></tr></tbody></table>`,
  ],
]);

const roundTrip = (xml: string): string => {
  const item = parseItem(xml);
  return serializeItem(writeItem(item, initialDoc(item, {})));
};

describe('[info§5.25][info§5.54] a caption is written in the form it was read in', () => {
  it.each(bodies)('%s: the bytes do not change', async (_name, _tag, body) => {
    const xml = wrap(body);
    const once = serializeItem(parseItem(xml));
    expect(roundTrip(xml)).toBe(once);
    const result = (await validateXsd({ item: once }))['item'];
    expect(result?.errors ?? []).toEqual([]);
  });

  it('a caption read as bare text is not turned into a paragraph, and the other way round', () => {
    expect(
      roundTrip(
        wrap('<figure><img src="a.png" alt="A"/><figcaption>Caption</figcaption></figure>'),
      ),
    ).toContain('<figcaption>Caption</figcaption>');
    expect(
      roundTrip(
        wrap('<figure><img src="a.png" alt="A"/><figcaption><p>Caption</p></figcaption></figure>'),
      ),
    ).toContain('<figcaption><p>Caption</p></figcaption>');
  });

  it('an imported question inside a caption stays where it was (the editor refuses to make one, ADR 0068)', () => {
    const question =
      '<qti-choice-interaction max-choices="1" response-identifier="RESPONSE"><qti-simple-choice identifier="A">One</qti-simple-choice></qti-choice-interaction>';
    for (const body of [
      `<figure><img src="a.png" alt="A"/><figcaption>Caption${question}</figcaption></figure>`,
      `<table><caption>Caption${question}</caption><tbody><tr><td>1</td></tr></tbody></table>`,
    ])
      expect(roundTrip(wrap(body))).toContain(`Caption${question}`);
  });
});
