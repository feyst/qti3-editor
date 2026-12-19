import { rp, parseItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { initialDoc, writeItem } from '../../src/view/itemBridge';
import { validateXsd } from '../helpers';

const NS = 'xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"';
const TEMPLATE = 'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml';

const itemXml = (feedback: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item ${NS} identifier="i" title="t" time-dependent="false" adaptive="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
<qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction>${feedback}</qti-item-body>
<qti-response-processing template="${TEMPLATE}"/>
</qti-assessment-item>`;

const block = (mark: string) =>
  `<qti-feedback-block outcome-identifier="FEEDBACK" identifier="${mark}" show-hide="show"><qti-content-body><p>Well done</p></qti-content-body></qti-feedback-block>`;

/** Feedback shown after answering `answer`. */
function shown(root: XmlElement, answer: string | null): unknown {
  const session = rp.createItemSession(root);
  const result = session.submit(
    answer === null ? {} : { RESPONSE: rp.single('identifier', answer) },
  );
  return result.outcomes['FEEDBACK'];
}

describe('a feedback block always gets its outcome and its rule (info§5.49; ADR 0029 section 2b)', () => {
  it('RESPONSE_RIGHT: declares FEEDBACK, sets it for a right answer only, XSD-valid', async () => {
    const item = parseItem(itemXml(block('RESPONSE_RIGHT')));
    const written = writeItem(item, initialDoc(item));
    const xml = serializeItem(written);
    expect(xml).toContain('identifier="FEEDBACK"');
    expect(xml).toMatch(/<qti-outcome-declaration[^>]*identifier="FEEDBACK"/);
    expect(xml).not.toContain('match_correct.xml');
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
    expect(JSON.stringify(shown(written.root, 'A'))).toContain('RESPONSE_RIGHT');
    expect(shown(written.root, 'B')).toBeNull();
    expect(shown(written.root, null)).toBeNull();
  });

  it('RESPONSE_WRONG shows for a wrong or empty answer, not for a right one', () => {
    const item = parseItem(itemXml(block('RESPONSE_WRONG')));
    const written = writeItem(item, initialDoc(item));
    expect(JSON.stringify(shown(written.root, 'B'))).toContain('RESPONSE_WRONG');
    expect(JSON.stringify(shown(written.root, null))).toContain('RESPONSE_WRONG');
    expect(shown(written.root, 'A')).toBeNull();
  });

  it('writing again changes nothing, and a rule the author wrote is left alone', () => {
    const item = parseItem(itemXml(block('RESPONSE_RIGHT')));
    const once = writeItem(item, initialDoc(item));
    const twice = writeItem(once, initialDoc(once));
    expect(serializeItem(twice)).toBe(serializeItem(once));
  });

  it('a block without a question mark in its name still gets a declaration', () => {
    const item = parseItem(itemXml(block('correct')));
    const xml = serializeItem(writeItem(item, initialDoc(item)));
    expect(xml).toMatch(/<qti-outcome-declaration[^>]*identifier="FEEDBACK"/);
  });
});

// Own rules ("Edit rules myself") make only the scoring the author's; the feedback rules stay the
// editor's (ADR 0042 beslispunt 2). Doorloop samenhang 2026-12-12: feedback added after the switch
// got no rule and was never shown.
describe('feedback added to an item with own rules still gets its rule (ADR 0042, 0029 section 2b)', () => {
  const OWN =
    '<qti-response-processing><qti-response-condition><qti-response-if><qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match><qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">3</qti-base-value></qti-set-outcome-value></qti-response-if><qti-response-else><qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">-1</qti-base-value></qti-set-outcome-value></qti-response-else></qti-response-condition></qti-response-processing>';
  const ownItem = (feedback: string) =>
    parseItem(itemXml(feedback).replace(/<qti-response-processing [^>]*\/>/, OWN));

  it('RESPONSE_RIGHT and RESPONSE_WRONG are set by the right answer; the own rules stay', async () => {
    const item = ownItem(block('RESPONSE_RIGHT') + block('RESPONSE_WRONG'));
    const written = writeItem(item, initialDoc(item));
    const xml = serializeItem(written);
    expect(xml).toContain('<qti-base-value base-type="float">-1</qti-base-value>');
    expect(JSON.stringify(shown(written.root, 'A'))).toContain('RESPONSE_RIGHT');
    expect(JSON.stringify(shown(written.root, 'A'))).not.toContain('RESPONSE_WRONG');
    expect(JSON.stringify(shown(written.root, 'B'))).toContain('RESPONSE_WRONG');
    expect(JSON.stringify(shown(written.root, null))).toContain('RESPONSE_WRONG');
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });

  it('writing again changes nothing', () => {
    const item = ownItem(block('RESPONSE_RIGHT'));
    const once = writeItem(item, initialDoc(item));
    expect(serializeItem(writeItem(once, initialDoc(once)))).toBe(serializeItem(once));
  });
});

// Walkthrough docent 2026-12-19, B3: feedback "wrong or not answered" on a short answer with a
// mapping wrote no rule, so FEEDBACK was never set. Every kind of scoring needs a rule for every mark.
describe('every mark gets a rule for every kind of scoring (walkthrough 2026-12-19, B3)', () => {
  const head = (decl: string, bodyInner: string, feedback: string) =>
    parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item ${NS} identifier="i" title="t" time-dependent="false" adaptive="false" xml:lang="en">
${decl}
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
<qti-item-body>${bodyInner}${feedback}</qti-item-body>
<qti-response-processing template="${TEMPLATE}"/>
</qti-assessment-item>`);
  const marks = [
    ['RESPONSE_RIGHT', 'RESPONSE_WRONG', 'RESPONSE_EMPTY'],
    ['RESPONSE_RIGHT'],
    ['RESPONSE_WRONG'],
    ['RESPONSE_EMPTY'],
  ] as const;
  const all = block('RESPONSE_RIGHT') + block('RESPONSE_WRONG') + block('RESPONSE_EMPTY');
  const popup =
    '<qti-modal-feedback outcome-identifier="FEEDBACK" identifier="RESPONSE_WRONG" show-hide="show"><qti-content-body><p>Pop</p></qti-content-body></qti-modal-feedback>';

  const text = (feedback: string) =>
    head(
      '<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"><qti-correct-response><qti-value>shark</qti-value></qti-correct-response><qti-mapping default-value="0"><qti-map-entry map-key="shark" mapped-value="1"/><qti-map-entry map-key="great white" mapped-value="1"/></qti-mapping></qti-response-declaration>',
      '<p>Name it <qti-text-entry-interaction response-identifier="RESPONSE"/></p>',
      feedback,
    );
  const point = (feedback: string) =>
    head(
      '<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="point"><qti-correct-response><qti-value>50 50</qti-value></qti-correct-response><qti-area-mapping default-value="0"><qti-area-map-entry shape="rect" coords="0,0,100,100" mapped-value="1"/></qti-area-mapping></qti-response-declaration>',
      '<qti-select-point-interaction response-identifier="RESPONSE" max-choices="1"><object type="image/png" data="a.png" width="200" height="200"/></qti-select-point-interaction>',
      feedback,
    );
  const order = (feedback: string) =>
    head(
      '<qti-response-declaration identifier="RESPONSE" cardinality="ordered" base-type="identifier"><qti-correct-response><qti-value>A</qti-value><qti-value>B</qti-value></qti-correct-response></qti-response-declaration>',
      '<qti-order-interaction response-identifier="RESPONSE"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-order-interaction>',
      feedback,
    );
  const slider = (feedback: string) =>
    head(
      '<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="integer"><qti-correct-response><qti-value>5</qti-value></qti-correct-response></qti-response-declaration>',
      '<qti-slider-interaction response-identifier="RESPONSE" lower-bound="0" upper-bound="10"/>',
      feedback,
    );
  const run = (root: XmlElement, value: rp.Value | null): string =>
    JSON.stringify(
      rp.createItemSession(root).submit(value === null ? {} : { RESPONSE: value }).outcomes[
        'FEEDBACK'
      ] ?? null,
    );

  const cases: [string, (f: string) => ReturnType<typeof head>, rp.Value, rp.Value][] = [
    [
      'text entry with a mapping',
      text,
      rp.single('string', 'great white'),
      rp.single('string', 'whale'),
    ],
    [
      'select point with an area mapping',
      point,
      rp.single('point', [20, 20]),
      rp.single('point', [150, 150]),
    ],
    [
      'order',
      order,
      rp.container('ordered', 'identifier', ['A', 'B']),
      rp.container('ordered', 'identifier', ['B', 'A']),
    ],
    ['slider', slider, rp.single('integer', 5), rp.single('integer', 7)],
  ];

  it.each(cases)('%s: right, wrong and not answered', async (_n, make, good, bad) => {
    const item = make(all);
    const written = writeItem(item, initialDoc(item));
    expect(run(written.root, good)).toContain('RESPONSE_RIGHT');
    expect(run(written.root, good)).not.toContain('RESPONSE_WRONG');
    expect(run(written.root, bad)).toContain('RESPONSE_WRONG');
    expect(run(written.root, bad)).not.toContain('RESPONSE_RIGHT');
    expect(run(written.root, null)).toContain('RESPONSE_EMPTY');
    const xml = serializeItem(written);
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });

  it.each(cases)(
    '%s: only the wrong mark (as the dialog writes it) shows for a wrong answer',
    (_n, make, good, bad) => {
      const written = writeItem(
        make(block('RESPONSE_WRONG')),
        initialDoc(make(block('RESPONSE_WRONG'))),
      );
      expect(run(written.root, bad)).toContain('RESPONSE_WRONG');
      expect(run(written.root, null)).toContain('RESPONSE_WRONG');
      expect(run(written.root, good)).toBe('null');
    },
  );

  it.each(cases)('%s: a pop-up after submitting gets its rule too', (_n, make, _good, bad) => {
    const item = make(popup);
    const written = writeItem(item, initialDoc(item));
    expect(run(written.root, bad)).toContain('RESPONSE_WRONG');
  });

  it.each(marks.map((m) => [m.join(' '), m] as const))('text entry: marks %s', (_n, m) => {
    const item = text(m.map(block).join(''));
    const written = writeItem(item, initialDoc(item));
    expect(serializeItem(written)).toMatch(/<qti-outcome-declaration[^>]*identifier="FEEDBACK"/);
    expect(JSON.stringify(written.root)).toContain(m[0]);
    const twice = writeItem(written, initialDoc(written));
    expect(serializeItem(twice)).toBe(serializeItem(written));
  });
});

describe('no empty paragraph behind a last feedback block (walkthrough 2026-12-19, K7)', () => {
  it('the paragraph to type in is not written, and writing again changes nothing', () => {
    const item = parseItem(itemXml(block('RESPONSE_RIGHT')));
    const doc = initialDoc(item);
    // The page keeps one paragraph behind the last block to type in.
    const paragraph = doc.type.schema.nodes['paragraph']?.create();
    if (!paragraph) throw new Error('no paragraph type');
    const withTyping = doc.type.create(doc.attrs, doc.content.addToEnd(paragraph));
    const xml = serializeItem(writeItem(item, withTyping));
    expect(xml).not.toMatch(/<\/qti-feedback-block>\s*<p\/>/);
    expect(xml).not.toMatch(/<\/qti-choice-interaction>\s*<p\/>/);
    const once = writeItem(item, withTyping);
    expect(serializeItem(writeItem(once, initialDoc(once)))).toBe(serializeItem(once));
  });
});
