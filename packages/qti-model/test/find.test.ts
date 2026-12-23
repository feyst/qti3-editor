import { describe, expect, it } from 'vitest';
import {
  findInDocument,
  findInPackage,
  parseXml,
  replaceInDocuments,
  replaceMatches,
  serializeXml,
  validate,
  type FindOptions,
  type XmlDocument,
} from '../src/index';
import { validateXsd } from './helpers/validate';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const LOC = `xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="${NS} https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd"`;

function item(body: string, extra = '', title = 'Item'): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" ${LOC} identifier="leerling" title="${title}" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string">
    <qti-correct-response><qti-value>leerling</qti-value></qti-correct-response>
    <qti-mapping default-value="0"><qti-map-entry map-key="leerling" mapped-value="1"/></qti-mapping>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
${body}
  </qti-item-body>${extra}
</qti-assessment-item>
`;
}

const doc = (xml: string): XmlDocument => parseXml(xml);
const find = (xml: string, q: string, o: FindOptions = {}) =>
  findInDocument(doc(xml), q, o).matches;
/** Without the correct response and map key of the fixture. */
const findText = (xml: string, q: string, o: FindOptions = {}) =>
  find(xml, q, o).filter((h) => h.kind !== 'readonly');
const replaceAll = (xml: string, q: string, by: string, o: FindOptions = {}) => {
  const d = doc(xml);
  const r = replaceMatches(d, findInDocument(d, q, o).matches, by, q, o);
  return { ...r, xml: serializeXml(r.doc) };
};

describe('find in the text of an item (ADR 0061)', () => {
  it('[info§5.79] finds across inline formatting, with the range in two text nodes', () => {
    const m = findText(item('<p>De lee<strong>rling</strong> leest.</p>'), 'leerling');
    expect(m).toHaveLength(1);
    const [hit] = m;
    expect(hit?.kind).toBe('text');
    expect(hit?.part).toBe('body');
    expect(hit?.text).toBe('leerling');
    expect(hit?.start.path.steps.at(-1)?.name).toBe('p');
    expect(hit?.end.path.steps.at(-1)?.name).toBe('strong');
    expect(hit?.start.offset).toBe(3);
    expect(hit?.end.offset).toBe(5);
    expect(hit?.before).toBe('De ');
    expect(hit?.after).toBe(' leest.');
  });

  it('[info§5.79] an object breaks a match: text on both sides of an image or interaction is not joined', () => {
    expect(findText(item('<p>lee<img src="a.png" alt="x"/>rling</p>'), 'leerling')).toHaveLength(0);
    expect(
      findText(
        item('<p>lee<qti-text-entry-interaction response-identifier="RESPONSE"/>rling</p>'),
        'leerling',
      ),
    ).toHaveLength(0);
  });

  it('[info§5.52] text in an inline object with its own text is a run of its own', () => {
    const x = item(
      '<p>lee<qti-feedback-inline outcome-identifier="SCORE" identifier="F" show-hide="show">rling goed</qti-feedback-inline></p>',
    );
    expect(findText(x, 'leerling')).toHaveLength(0);
    expect(findText(x, 'rling goed').map((h) => h.block.steps.at(-1)?.name)).toEqual([
      'qti-feedback-inline',
    ]);
  });

  it('[info§5.79] white space counts as one space; inside pre it is kept, and a space in the query finds any run', () => {
    expect(find(item('<p>de\n      opties</p>'), 'de opties')).toHaveLength(1);
    const pre = find(item('<pre>de\n  opties</pre>'), 'de opties');
    expect(pre.map((h) => h.text)).toEqual(['de\n  opties']);
    expect(find(item('<pre>de  opties</pre>'), 'de opties')).toHaveLength(1);
    expect(find(item('<p>deopties</p>'), 'de opties')).toHaveLength(0);
  });

  it('[info§5.79] options: case, whole word (also with accents), regular expression', () => {
    const x = item('<p>Leerling, leerlingen en één leerling-één.</p>');
    const find = findText;
    expect(find(x, 'leerling')).toHaveLength(3);
    expect(find(x, 'leerling', { matchCase: true })).toHaveLength(2);
    expect(find(x, 'leerling', { wholeWord: true })).toHaveLength(2);
    expect(find(x, 'één', { wholeWord: true })).toHaveLength(2);
    expect(find(x, 'leerling(en)?', { regex: true })).toHaveLength(3);
    const bad = findInDocument(doc(x), '(', { regex: true });
    expect(bad.matches).toHaveLength(0);
    expect(bad.messages[0]?.code).toBe('find.bad-pattern');
  });

  it('[info§5.30] identifiers, class and other attributes are not searched; text attributes are', () => {
    const x = item(
      '<p class="leerling" id="leerling">x</p><img src="leerling.png" alt="Een leerling"/>' +
        '<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-prompt>Welke leerling?</qti-prompt>' +
        '<qti-simple-choice identifier="leerling">De leerling</qti-simple-choice></qti-choice-interaction>',
    );
    const m = find(x, 'leerling');
    // Document order: the declaration comes before the body.
    expect(m.map((h) => [h.kind, h.attribute ?? h.text, h.part])).toEqual([
      ['readonly', 'leerling', 'scoring'],
      ['readonly', 'map-key', 'scoring'],
      ['attribute', 'alt', 'body'],
      ['text', 'leerling', 'body'],
      ['text', 'leerling', 'body'],
    ]);
    expect(m.map((h) => h.index)).toEqual([0, 1, 2, 3, 4]);
  });

  it('[info§5.30] kinds filters the matches, and index counts only what is returned', () => {
    const x = item('<p>De leerling</p><p><img src="a.png" alt="Een leerling"/></p>');
    const only = (kinds: NonNullable<FindOptions['kinds']>) =>
      find(x, 'leerling', { kinds }).map((h) => [h.kind, h.index]);
    expect(only(['text'])).toEqual([['text', 0]]);
    expect(only(['attribute', 'text'])).toEqual([
      ['text', 0],
      ['attribute', 1],
    ]);
    expect(only(['readonly'])).toEqual([
      ['readonly', 0],
      ['readonly', 1],
    ]);
    expect(only([])).toEqual([]);
    expect(find(x, 'leerling')).toHaveLength(4);
  });

  it('[info§4.1] the title of the item is a text attribute, part "title"', () => {
    const m = find(item('<p>x</p>', '', 'Toets voor de leerling'), 'leerling', { matchCase: true });
    const t = m.find((h) => h.part === 'title');
    expect(t).toMatchObject({ kind: 'attribute', attribute: 'title', text: 'leerling' });
    expect(t?.block.steps).toHaveLength(1);
  });

  it('[info§5.162] placeholder-text and the pattern-mask message are searched', () => {
    const x = item(
      '<p><qti-text-entry-interaction response-identifier="RESPONSE" placeholder-text="naam leerling" data-patternmask-message="Typ een leerling"/></p>',
    );
    // In the order of the source.
    expect(
      find(x, 'leerling')
        .filter((h) => h.kind === 'attribute')
        .map((h) => h.attribute),
    ).toEqual(['placeholder-text', 'data-patternmask-message']);
  });

  it('[info§5.93] [info§5.29] modal feedback and catalog cards are searched; MathML is not', () => {
    const extra = `
  <qti-modal-feedback outcome-identifier="SCORE" show-hide="show" identifier="F">Goed, leerling.</qti-modal-feedback>`;
    const x = item(
      '<p>a<math xmlns="http://www.w3.org/1998/Math/MathML"><mi>leerling</mi></math></p>',
      extra,
    );
    const m = find(x, 'leerling').filter((h) => h.kind !== 'readonly');
    expect(m.map((h) => h.part)).toEqual(['modal-feedback']);
  });

  it('[info§5.137] a stimulus body is searched', () => {
    const s = `<qti-assessment-stimulus xmlns="${NS}" identifier="s" title="Tekst"><qti-stimulus-body><p>Een leerling.</p></qti-stimulus-body></qti-assessment-stimulus>`;
    expect(find(s, 'leerling').map((h) => h.part)).toEqual(['stimulus-body']);
  });

  it('[info§4.4] [info§4.2] test, part and section titles and the rubric of a test', () => {
    const t = `<qti-assessment-test xmlns="${NS}" identifier="t" title="Toets leerling">
  <qti-test-part identifier="p" navigation-mode="linear" submission-mode="individual" title="Deel leerling">
    <qti-assessment-section identifier="s" title="Sectie leerling" visible="true">
      <qti-rubric-block view="candidate" use="instructions"><p>Lees, leerling.</p></qti-rubric-block>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;
    expect(find(t, 'leerling').map((h) => h.part)).toEqual(['title', 'title', 'title', 'rubric']);
  });
});

describe('replace (ADR 0061 §5)', () => {
  it('[info§5.79] the replacement takes the formatting of the first character; an emptied mark goes', () => {
    expect(
      replaceAll(item('<p>De lee<strong>rling</strong> leest.</p>'), 'leerling', 'student').xml,
    ).toContain('<p>De student leest.</p>');
    expect(replaceAll(item('<p>x<em>ab</em>cd</p>'), 'xab', 'Y').xml).toContain('<p>Ycd</p>');
    expect(replaceAll(item('<p><em>ab</em>cd</p>'), 'bc', 'X').xml).toContain(
      '<p><em>aX</em>d</p>',
    );
  });

  it('[info§5.79] several matches in one text node, back to front, one result per document', () => {
    const r = replaceAll(item('<p>a leerling, b leerling, c leerling</p>'), 'leerling', 'student');
    expect(r.xml).toContain('<p>a student, b student, c student</p>');
    expect(r.replaced).toBe(3);
  });

  it('[info§7.46] [info§7.21] correct responses and map keys are found but skipped as not replaceable', () => {
    const r = replaceAll(item('<p>De leerling</p>'), 'leerling', 'student');
    expect(r.replaced).toBe(1);
    expect(r.skipped.map((s) => [s.reason, s.match.attribute ?? s.match.text])).toEqual([
      ['not-replaceable', 'leerling'],
      ['not-replaceable', 'map-key'],
    ]);
    expect(r.xml).toContain('<qti-value>leerling</qti-value>');
    expect(r.xml).toContain('map-key="leerling"');
    expect(r.xml).toContain('identifier="leerling"');
  });

  it('[info§5.2] a text attribute is replaced in place', () => {
    const r = replaceAll(
      item('<p><img src="a.png" alt="Een leerling"/></p>'),
      'leerling',
      'student',
    );
    expect(r.xml).toContain('alt="Een student"');
  });

  it('[info§5.79] a stale match is skipped; nothing replaced keeps the same document', () => {
    const d1 = doc(item('<p>De leerling</p>'));
    const ms = findInDocument(d1, 'leerling').matches.filter((m) => m.kind === 'text');
    const d2 = doc(item('<p>De leraar</p>'));
    const r = replaceMatches(d2, ms, 'student', 'leerling');
    expect(r.replaced).toBe(0);
    expect(r.skipped.map((s) => s.reason)).toEqual(['stale']);
    expect(r.doc).toBe(d2);
  });

  it('[info§5.79] a character XML does not allow is refused', () => {
    const r = replaceAll(item('<p>De leerling</p>'), 'leerling', 'a\u0001b');
    expect(r.replaced).toBe(0);
    expect(r.skipped.filter((s) => s.reason === 'bad-character')).toHaveLength(1);
  });

  it('[info§5.79] elements outside the changed block are shared with the old document', () => {
    const d = doc(item('<p>De leerling</p><p>Ander</p>'));
    const r = replaceMatches(d, findInDocument(d, 'leerling').matches, 'student', 'leerling');
    expect(
      r.doc.root.children.find(
        (c) => c.kind === 'element' && c.name === 'qti-response-declaration',
      ),
    ).toBe(
      d.root.children.find((c) => c.kind === 'element' && c.name === 'qti-response-declaration'),
    );
    expect(serializeXml(d)).toContain('De leerling');
  });

  it('[info§5.79] regular expressions replace with groups', () => {
    const o = { regex: true };
    expect(replaceAll(item('<p>leerling 12</p>'), '(\\w+) (\\d+)', '$2 $1', o).xml).toContain(
      '<p>12 leerling</p>',
    );
  });

  it('[info§4.1] the result is XSD-valid and has no new problems', async () => {
    const src = item(
      '<p>De lee<strong>rling</strong> en <em>de</em> leerling.</p><p><img src="a.png" alt="leerling"/></p>',
      '',
      'leerling',
    );
    const before = validate(doc(src)).length;
    const r = replaceAll(src, 'leerling', 'student');
    expect(validate(doc(r.xml))).toHaveLength(before);
    const v = await validateXsd({ r: r.xml });
    expect(v['r']?.errors ?? []).toEqual([]);
  });
});

describe('find in a package (ADR 0061 §4)', () => {
  it('[info§4.1] yields matches in map order, with href and an index over all documents', () => {
    const docs = new Map([
      ['items/a.xml', doc(item('<p>leerling</p>'))],
      ['items/b.xml', doc(item('<p>geen</p>'))],
      ['items/c.xml', doc(item('<p>leerling leerling</p>'))],
    ]);
    const m = [...findInPackage(docs, 'leerling')].filter((h) => h.kind === 'text');
    expect(m.map((h) => h.href)).toEqual(['items/a.xml', 'items/c.xml', 'items/c.xml']);
    const all = [...findInPackage(docs, 'leerling')];
    expect(all.map((h) => h.index)).toEqual(all.map((_, i) => i));
  });

  it('[info§4.1] Replace All over the package: only changed documents come back, the rest is shared', () => {
    const a = doc(item('<p>leerling</p>'));
    const b = doc(item('<p>geen</p>'));
    const c = doc(item('<p>leerling leerling</p>'));
    const docs = new Map([
      ['items/a.xml', a],
      ['items/b.xml', b],
      ['items/c.xml', c],
    ]);
    const matches = [...findInPackage(docs, 'leerling')];
    const stray = { ...matches[0], href: 'items/gone.xml' } as (typeof matches)[number];
    const r = replaceInDocuments(docs, [...matches, stray], 'student', 'leerling');
    expect([...r.documents.keys()]).toEqual(['items/a.xml', 'items/c.xml']);
    expect(r.replaced).toBe(3);
    expect(serializeXml(r.documents.get('items/c.xml') ?? c)).toContain('<p>student student</p>');
    expect(r.skipped.filter((s) => s.reason === 'not-replaceable')).toHaveLength(6);
    expect(r.skipped.filter((s) => s.reason === 'stale')).toHaveLength(1);
    expect(docs.get('items/a.xml')).toBe(a);
  });
});

// Replace keeps the capitals of the word that was found, as Word does with Match case off.
describe('keepCase', () => {
  const run = (body: string, by: string, o: FindOptions = {}) => {
    const d = parseXml(item(body));
    const opts = { keepCase: true, ...o };
    const r = replaceMatches(d, findInDocument(d, 'colour', opts).matches, by, 'colour', opts);
    return serializeXml(r.doc);
  };
  it('a capital at the start stays, all capitals stay, lower case stays as given', () => {
    const out = run('<p>Colour colour COLOUR</p>', 'color');
    expect(out).toContain('<p>Color color COLOR</p>');
  });
  it('is off with Match case', () => {
    expect(run('<p>colour</p>', 'Color', { matchCase: true })).toContain('<p>Color</p>');
    expect(run('<p>Colour</p>', 'color', { matchCase: true })).not.toContain('<p>Color</p>');
  });
});
