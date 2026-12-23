import { describe, expect, it } from 'vitest';
import { parseDocument, serializeXml } from '../../src';
import { applyFix, fixesFor, formatFix, validate } from '../../src/validation';
import {
  body,
  buildPackage,
  bv,
  choice,
  choiceInt,
  correct,
  item,
  outc,
  resp,
  rp,
  setOut,
  tmpl,
} from './builders';

const problemsOf = (xml: string, rule: string, variant?: string) =>
  validate(parseDocument(xml), { only: [rule] }).filter(
    (p) => variant === undefined || p.messageKey === `validation.${rule}.${variant}`,
  );

/** Applies fix `fixId` to the first problem of `rule`; the problem must be gone, the input untouched. */
function fixes(xml: string, rule: string, fixId: string, input?: string, variant?: string) {
  const doc = parseDocument(xml);
  const before = serializeXml(doc);
  const problem = validate(doc, { only: [rule] }).find(
    (p) => variant === undefined || p.messageKey === `validation.${rule}.${variant}`,
  );
  if (!problem) throw new Error(`no ${rule} problem in the fixture`);
  const offered = fixesFor(doc, problem).map((f) => f.id);
  const result = applyFix(doc, problem, fixId, input);
  expect(serializeXml(doc), 'input document is never changed').toBe(before);
  return { offered, result, after: serializeXml(result.document), problem };
}

const L = 'xml:lang="en"';
const withLang = (inner: string, attrs = ''): string => item(inner, `${L} ${attrs}`);

describe('fixes per rule (design 11 C, finding 9)', () => {
  it('[info§5.69#Data_Img] ALT-01: describe the picture, or mark it as decoration', () => {
    const xml = withLang(
      body('<p><img src="a.png" alt="" data-qte-needs-description="true"/></p>'),
    );
    const d = fixes(xml, 'ALT-01', 'save-description', ' A cat ');
    expect(d.offered).toEqual(['save-description', 'decorative']);
    expect(d.after).toContain('alt="A cat"');
    expect(d.after).not.toContain('data-qte-needs-description');
    expect(problemsOf(d.after, 'ALT-01')).toEqual([]);
    const empty = fixes(xml, 'ALT-01', 'save-description', '  ');
    expect(empty.result.error?.code).toBe('fix.ALT-01.need-description');
    const deco = fixes(xml, 'ALT-01', 'decorative');
    expect(problemsOf(deco.after, 'ALT-01')).toEqual([]);
    expect(deco.after).toContain('alt=""');
  });

  it('[info§5.93] MINMAX-01: lower the most or raise the least', () => {
    const xml = withLang(
      resp('RESPONSE', 'multiple', 'identifier', correct('A')) +
        body(choiceInt('min-choices="3" max-choices="1"')),
    );
    expect(fixes(xml, 'MINMAX-01', 'lower-max').after).toContain('max-choices="3"');
    expect(fixes(xml, 'MINMAX-01', 'raise-min').after).toContain('min-choices="1"');
    for (const id of ['lower-max', 'raise-min'])
      expect(problemsOf(fixes(xml, 'MINMAX-01', id).after, 'MINMAX-01')).toEqual([]);
  });

  it('[info§5.93] fix order (ADR 0052): the fix that fits the answer type first, one that makes a new error last', () => {
    const single = withLang(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        body(choiceInt('min-choices="3" max-choices="1"')),
    );
    // "Lower the most" to 3 would give a single response that allows 3 choices (BIND-03).
    const a = fixes(single, 'MINMAX-01', 'raise-min');
    expect(a.offered).toEqual(['raise-min', 'lower-max']);
    expect(problemsOf(a.after, 'BIND-03')).toEqual([]);
    expect(problemsOf(fixes(single, 'MINMAX-01', 'lower-max').after, 'BIND-03')).toHaveLength(1);
    const multiple = withLang(
      resp('RESPONSE', 'multiple', 'identifier', correct('A')) +
        body(choiceInt('min-choices="3" max-choices="1"')),
    );
    expect(fixes(multiple, 'MINMAX-01', 'lower-max').offered).toEqual(['lower-max', 'raise-min']);
  });

  it('[info§5.132.1#DataCharacteristic_SimpleChoice.Attr_identifier] ID-01: an identifier of its own', () => {
    const xml = withLang(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        body(choiceInt('', choice('A') + choice('A'))),
    );
    const d = fixes(xml, 'ID-01', 'new-identifier');
    expect(problemsOf(d.after, 'ID-01')).toEqual([]);
    expect(d.after).toContain('identifier="choice-1"');
  });

  it('[info§5.132] AUTH-02 and AUTH-08: remove the empty choice or feedback', () => {
    const emptyChoice = withLang(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        body(choiceInt('', choice('A') + '<qti-simple-choice identifier="B"/>')),
    );
    expect(problemsOf(emptyChoice, 'AUTH-02')).toHaveLength(1);
    const a = fixes(emptyChoice, 'AUTH-02', 'remove');
    expect(problemsOf(a.after, 'AUTH-02')).toEqual([]);
    const emptyFb = withLang(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        outc('FB', 'identifier') +
        body(
          choiceInt() +
            '<qti-feedback-block outcome-identifier="FB" identifier="x"><qti-content-body/></qti-feedback-block>',
        ),
    );
    expect(problemsOf(emptyFb, 'AUTH-08')).toHaveLength(1);
    const b = fixes(emptyFb, 'AUTH-08', 'remove');
    expect(problemsOf(b.after, 'AUTH-08')).toEqual([]);
    expect(b.after).not.toContain('qti-feedback-block');
  });

  it('[info§4.5.10#RootCharacteristic_OutcomeDeclaration.Attr_external-scored] AUTH-05: mark SCORE as scored by a person (only for questions a person scores)', () => {
    const xml = withLang(
      resp('RESPONSE', 'single', 'string') +
        outc() +
        body('<qti-extended-text-interaction response-identifier="RESPONSE"/>'),
    );
    const d = fixes(xml, 'AUTH-05', 'mark-scored-by-person', undefined, 'scored-by-person');
    expect(d.offered).toEqual(['mark-scored-by-person']);
    expect(d.after).toMatch(/<qti-outcome-declaration[^>]*external-scored="human"/);
    expect(problemsOf(d.after, 'AUTH-05')).toEqual([]);
    // A question with a key may never get the marker from a fix: the author decides there.
    const keyed = withLang(
      resp('RESPONSE', 'single', 'identifier', correct('A')) + outc() + body(choiceInt()),
    );
    const p = validate(parseDocument(keyed), { only: ['AUTH-05'] })[0];
    expect(p?.messageKey).toBe('validation.AUTH-05.score-never-set');
    expect(p && fixesFor(parseDocument(keyed), p)).toEqual([]);
  });

  it('[bind-3.0.1#SchematronRules] ARIA-02: take the role off', () => {
    const xml = withLang(body('<h1 role="button">x</h1>'));
    const d = fixes(xml, 'ARIA-02', 'remove-role');
    expect(problemsOf(d.after, 'ARIA-02')).toEqual([]);
    expect(d.after).not.toContain('role=');
  });

  it('[info§4.5.9] OUTCOME-01: move the mastery value into the range, or take it off', () => {
    const xml = withLang(
      outc(
        'SCORE',
        'float',
        'single',
        '',
        'normal-minimum="0" normal-maximum="5" mastery-value="9"',
      ),
    );
    const move = fixes(xml, 'OUTCOME-01', 'move-into-range');
    expect(move.after).toContain('mastery-value="5"');
    expect(problemsOf(move.after, 'OUTCOME-01')).toEqual([]);
    const off = fixes(xml, 'OUTCOME-01', 'remove-mastery');
    expect(off.after).not.toContain('mastery-value');
    expect(formatFix(fixesFor(parseDocument(xml), move.problem)[0] as never)).toBe('Make it 5');
  });

  it('[info§4.1.9] EXT-01: lang becomes xml:lang, or the attribute goes', () => {
    const xml = item(body('<p>x</p>'), 'lang="nl"');
    const d = fixes(xml, 'EXT-01', 'lang-to-xml-lang');
    expect(d.offered).toEqual(['lang-to-xml-lang', 'remove-attribute']);
    expect(d.after).toContain('xml:lang="nl"');
    expect(problemsOf(d.after, 'EXT-01')).toEqual([]);
    const off = fixes(xml, 'EXT-01', 'remove-attribute');
    expect(problemsOf(off.after, 'EXT-01')).toEqual([]);
  });

  it('[info§4.1.4#RootCharacteristic_AssessmentItem.Attr_language] AUTH-16: set the language of the question', () => {
    const xml = item(body('<p>x</p>'));
    const d = fixes(xml, 'AUTH-16', 'set-language', 'nl', 'no-language');
    expect(d.after).toContain('xml:lang="nl"');
    expect(problemsOf(d.after, 'AUTH-16')).toEqual([]);
    expect(fixes(xml, 'AUTH-16', 'set-language', '', 'no-language').result.error?.code).toBe(
      'fix.AUTH-16.need-language',
    );
  });

  it('[info§5.132] BIND-03: allow one choice, or let the answer hold several', () => {
    const xml = withLang(
      resp('RESPONSE', 'single', 'identifier', correct('A')) + body(choiceInt('max-choices="2"')),
    );
    const one = fixes(xml, 'BIND-03', 'one-choice');
    expect(problemsOf(one.after, 'BIND-03')).toEqual([]);
    const many = fixes(xml, 'BIND-03', 'make-multiple');
    expect(many.after).toContain('cardinality="multiple"');
    expect(problemsOf(many.after, 'BIND-03')).toEqual([]);
  });

  it('[info§5.93#Data_ModalFeedback] FB-01: show the feedback for a value the rules do assign', () => {
    const xml = withLang(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        outc('FB', 'identifier') +
        body(
          choiceInt() +
            '<qti-feedback-block outcome-identifier="FB" identifier="BAD"><qti-content-body><p>x</p></qti-content-body></qti-feedback-block>',
        ) +
        rp(
          '<qti-set-outcome-value identifier="FB"><qti-base-value base-type="identifier">GOOD</qti-base-value></qti-set-outcome-value>',
        ),
    );
    const d = fixes(xml, 'FB-01', 'show-when-GOOD', undefined, 'identifier-never-set');
    expect(d.offered).toEqual(['show-when-GOOD']);
    expect(d.after).toContain('identifier="GOOD"');
    expect(problemsOf(d.after, 'FB-01')).toEqual([]);
  });

  it('a rule without fixes, or a path that no longer resolves, gives none', () => {
    const noFix = validate(parseDocument(withLang(body('<p>x</p>'))), { only: ['AUTH-01'] })[0];
    const doc = parseDocument(withLang(body('<p>x</p>')));
    if (noFix) expect(fixesFor(doc, noFix)).toEqual([]);
    const aria = validate(parseDocument(withLang(body('<h1 role="button">x</h1>'))), {
      only: ['ARIA-02'],
    })[0];
    expect(aria).toBeDefined();
    if (!aria) return;
    expect(fixesFor(doc, aria)).toEqual([]);
    expect(applyFix(doc, aria, 'remove-role').error?.code).toBe('fix.gone');
    expect(applyFix(doc, aria, 'remove-role').document).toBe(doc);
  });
});

describe('PKG-07 fix: remove a foreign element from file metadata', () => {
  const CP = 'http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1';
  const manifest = `<manifest xmlns="${CP}" identifier="m"><organizations/><resources><resource identifier="a" type="imsqti_item_xmlv3p0" href="a.xml"><file href="a.xml"><metadata><x:one xmlns:x="urn:e"/><x:two xmlns:x="urn:e"/></metadata></file></resource></resources></manifest>`;

  it('[impl§6] removes exactly the element of the problem, one at a time, leaving the input untouched', () => {
    const first = fixes(manifest, 'PKG-07', 'remove');
    expect(first.offered).toEqual(['remove']);
    expect(first.after).not.toContain('x:one');
    expect(first.after).toContain('x:two');
    const second = fixes(first.after, 'PKG-07', 'remove');
    expect(second.after).not.toContain('x:two');
    expect(problemsOf(second.after, 'PKG-07')).toEqual([]);
  });
});

describe('INC-01 fix: take xpointer or parse off an include', () => {
  const xml = `<qti-assessment-stimulus xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" xmlns:xi="http://www.w3.org/2001/XInclude" identifier="s" title="S"><qti-stimulus-body><div><xi:include href="a.xml" xpointer="x"/><xi:include href="b.xml" parse="text"/></div></qti-stimulus-body></qti-assessment-stimulus>`;

  it('[info§2.12#Main2p12] removes the attribute of the problem and keeps the include', () => {
    const first = fixes(xml, 'INC-01', 'remove-attribute');
    expect(first.offered).toEqual(['remove-attribute']);
    expect(first.after).not.toContain('xpointer');
    expect(first.after).toContain('parse="text"');
    const second = fixes(first.after, 'INC-01', 'remove-attribute');
    expect(second.after).not.toContain('parse=');
    expect(second.after).toContain('b.xml');
    expect(problemsOf(second.after, 'INC-01')).toEqual([]);
  });
});

describe('AUTH-21 fix: use the orientation attribute (ADR 0011)', () => {
  const xml = withLang(
    '<qti-response-declaration identifier="R" cardinality="single" base-type="identifier"/><qti-item-body><qti-choice-interaction response-identifier="R" orientation="horizontal" class="x qti-orientation-vertical"><qti-simple-choice identifier="A">a</qti-simple-choice></qti-choice-interaction></qti-item-body>',
  );

  it('[info§5.30.4#DataCharacteristic_ChoiceInteraction.Attr_orientation] makes the class follow the attribute and keeps other classes', () => {
    const first = fixes(xml, 'AUTH-21', 'use-orientation-attribute');
    expect(first.offered).toEqual(['use-orientation-attribute']);
    expect(first.after).toContain('orientation="horizontal"');
    expect(first.after).toContain('class="x qti-orientation-horizontal"');
    expect(first.after).not.toContain('qti-orientation-vertical');
    expect(problemsOf(first.after, 'AUTH-21')).toEqual([]);
  });
});

describe('DETAILS-01 (info§5.42, ADR 0055): put a details that the parent does not take in a div', () => {
  const DETAILS = '<details><summary>s</summary><p>t</p></details>';

  it('[info§5.42#Data_Details] wraps a details in the item body and leaves the rest in place', () => {
    const { offered, result, after } = fixes(
      item(body(`<p>a</p>${DETAILS}<p>b</p>`)),
      'DETAILS-01',
      'wrap-in-div',
    );
    expect(offered).toEqual(['wrap-in-div']);
    expect(result.error).toBeUndefined();
    expect(after).toContain(`<p>a</p><div>${DETAILS}</div><p>b</p>`);
    expect(problemsOf(after, 'DETAILS-01')).toHaveLength(0);
  });

  it('[info§5.42#Data_Details] in a paragraph the only fix moves it after the paragraph, in a div in the item body', () => {
    const { offered, result, after } = fixes(
      item(body(`<p>x${DETAILS}y</p><p>z</p>`)),
      'DETAILS-01',
      'move-after-block',
    );
    expect(offered).toEqual(['move-after-block']);
    expect(result.error).toBeUndefined();
    expect(after).toContain(`<p>xy</p><div>${DETAILS}</div><p>z</p>`);
    expect(problemsOf(after, 'DETAILS-01')).toHaveLength(0);
  });

  it('[info§5.42#Data_Details] in an inline element it moves after the block; no div where the parent takes details', () => {
    const { after } = fixes(
      item(body(`<div><p>a<em>b${DETAILS}</em></p></div>`)),
      'DETAILS-01',
      'move-after-block',
    );
    expect(after).toContain(`<div><p>a<em>b</em></p>${DETAILS}</div>`);
    expect(problemsOf(after, 'DETAILS-01')).toHaveLength(0);
  });
});

describe('DECL-04 (info§4.1.12, §4.1.13): remove a declaration nothing reads', () => {
  const A = basicBody();
  function basicBody(): string {
    return (
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
      outc('SCORE') +
      outc('POINTS', 'integer') +
      tmpl('N') +
      body(choiceInt()) +
      rp(setOut('SCORE', bv('float', '1')))
    );
  }
  const itemXml = (): string => item(A);
  const problemFor = (doc: ReturnType<typeof parseDocument>, variant: string) => {
    const p = validate(doc, { only: ['DECL-04'] }).find(
      (x) => x.messageKey === `validation.DECL-04.${variant}`,
    );
    if (!p) throw new Error(`no ${variant}`);
    return p;
  };
  const testXml = (inner: string): string =>
    `<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="t1" title="T"><qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="s1" title="S" visible="true"><qti-assessment-item-ref identifier="q1" href="a.xml">${inner.split('|')[0] ?? ''}</qti-assessment-item-ref></qti-assessment-section></qti-test-part>${inner.split('|')[1] ?? ''}</qti-assessment-test>`;
  const withTest = (inner: string) => {
    const pkg = buildPackage({
      files: { 'imsmanifest.xml': '<manifest/>', 'a.xml': itemXml(), 't.xml': testXml(inner) },
    });
    return { pkg, doc: pkg.documents?.get('a.xml') as ReturnType<typeof parseDocument> };
  };

  it('[info§4.1.13] a template variable nothing reads can go, without a package', () => {
    const doc = parseDocument(itemXml());
    const problem = problemFor(doc, 'unused-template');
    const [fix] = fixesFor(doc, problem);
    expect(fix).toMatchObject({ id: 'remove-declaration' });
    expect(fix?.blocked).toBeUndefined();
    const after = serializeXml(applyFix(doc, problem, 'remove-declaration').document);
    expect(after).not.toContain('identifier="N"');
    expect(problemsOf(after, 'DECL-04', 'unused-template')).toHaveLength(0);
  });

  it('[info§4.1.13] a template variable that the item body reads gets a reason, not a fix', () => {
    const xml = item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        outc('SCORE') +
        tmpl('N') +
        body(`${choiceInt()}<p><qti-printed-variable identifier="N"/></p>`) +
        rp(setOut('SCORE', bv('float', '1'))),
    );
    const doc = parseDocument(xml);
    const [fix] = fixesFor(doc, problemFor(doc, 'unused-template'));
    expect(fix?.blocked?.reasonKey).toBe('fix.DECL-04.reason.read-in-item');
    expect(
      applyFix(doc, problemFor(doc, 'unused-template'), 'remove-declaration').error?.code,
    ).toBe('fix.blocked');
  });

  it('[info§4.1.12] an outcome without package context is always blocked: a test may read it', () => {
    const doc = parseDocument(itemXml());
    const problem = problemFor(doc, 'unused-outcome');
    const [fix] = fixesFor(doc, problem);
    expect(fix?.blocked?.reasonKey).toBe('fix.DECL-04.reason.needs-package');
    expect(applyFix(doc, problem, 'remove-declaration').error?.code).toBe('fix.blocked');
  });

  it('[info§4.1.12] with the package, an outcome that no test reads can go, in one step', () => {
    const { pkg, doc } = withTest('|');
    const problem = problemFor(doc, 'unused-outcome');
    const ctx = { package: pkg, documentPath: 'a.xml' };
    const [fix] = fixesFor(doc, problem, ctx);
    expect(fix).toMatchObject({ id: 'remove-declaration' });
    expect(fix?.blocked).toBeUndefined();
    const result = applyFix(doc, problem, 'remove-declaration', undefined, ctx);
    const after = serializeXml(result.document);
    expect(after).not.toContain('identifier="POINTS"');
    expect(problemsOf(after, 'DECL-04', 'unused-outcome')).toHaveLength(0);
  });

  it.each([
    [
      'a variable mapping',
      '<qti-variable-mapping source-identifier="POINTS" target-identifier="X"/>|',
    ],
    [
      'an outcome processing reading q1.POINTS',
      '|<qti-outcome-processing><qti-set-outcome-value identifier="X"><qti-variable identifier="q1.POINTS"/></qti-set-outcome-value></qti-outcome-processing>',
    ],
    [
      'test variables over the items',
      '|<qti-outcome-processing><qti-set-outcome-value identifier="X"><qti-sum><qti-test-variables variable-identifier="POINTS"/></qti-sum></qti-set-outcome-value></qti-outcome-processing>',
    ],
  ])('[info§4.1.12] %s in a test of the package: a reason naming the test, no fix', (_n, inner) => {
    const { pkg, doc } = withTest(inner);
    const problem = problemFor(doc, 'unused-outcome');
    const ctx = { package: pkg, documentPath: 'a.xml' };
    const [fix] = fixesFor(doc, problem, ctx);
    expect(fix?.blocked?.reasonKey).toBe('fix.DECL-04.reason.read-by-test');
    expect(fix?.blocked?.params['tests']).toBe('t.xml');
    expect(applyFix(doc, problem, 'remove-declaration', undefined, ctx).error?.code).toBe(
      'fix.blocked',
    );
  });
});

describe('CHILD-01 Move templates to the end', () => {
  const MODULES =
    '<qti-interaction-modules><qti-interaction-module id="m" primary-path="a.js"/></qti-interaction-modules>';
  const pci = (markup: string): string =>
    item(
      body(
        `<qti-portable-custom-interaction response-identifier="RESPONSE" custom-interaction-type-identifier="urn:x" module="m">${MODULES}<qti-interaction-markup>${markup}</qti-interaction-markup></qti-portable-custom-interaction>`,
      ),
    );

  it('[asi-3.0.1:template | info§5.144] a template before a div goes after it and the order is accepted', () => {
    const xml = pci('<template><b>x</b></template><div>a</div><p>b</p>');
    expect(problemsOf(xml, 'CHILD-01')).toHaveLength(1);
    const after = fixes(xml, 'CHILD-01', 'move-templates-to-end');
    expect(after.after).toContain('<div>a</div><p>b</p><template><b>x</b></template>');
  });

  it('is not offered when moving the templates does not fix the order', () => {
    const doc = parseDocument(item(body('<p>x</p>') + resp()));
    const problem = validate(doc, { only: ['CHILD-01'] })[0];
    expect(problem).toBeDefined();
    expect(fixesFor(doc, problem as never)).toEqual([]);
  });
});
