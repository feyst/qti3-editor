// xml:lang on content, interaction and test elements (ADR 0016 §1, info§5.20.4 BaseSequenceXBase.Attr_language):
// the editor writes `lang` only, but a read `xml:lang` is kept as it is (matrix rows `<element>/@xml:lang`).
// An item and a test that carry it go through the page model as the editor does (initialDoc, writeItem;
// readTestDocument, writeTestDocument) and come out unchanged and XSD-valid (ASI 3.0.1). Changing the
// language of an element through Properties writes `lang` and drops the old `xml:lang` (ADR 0016 §1).
import { getAttribute, parseItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { testOutline as T } from '../src';
import { initialDoc, writeItem } from '../src/view/itemBridge';
import { validateXsd } from './helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const L = ' xml:lang="de"';

/** Every element of the matrix with a `xml:lang` row (BaseSequenceXBase and BaseSequence types). */
const BODY = `
<p${L}>Plain <a${L} href="x.html">a</a> <abbr${L}>ab</abbr> <acronym${L}>ac</acronym> <b${L}>b</b> <bdi${L}>bdi</bdi> <bdo${L} dir="rtl">bdo</bdo> <big${L}>big</big> <cite${L}>cite</cite> <code${L}>code</code> <dfn${L}>dfn</dfn> <em${L}>em</em> <i${L}>i</i> <kbd${L}>kbd</kbd> <label${L}>label</label> <q${L}>q</q> <samp${L}>samp</samp> <small${L}>small</small> <span${L}>span</span> <strong${L}>strong</strong> <sub${L}>sub</sub> <sup${L}>sup</sup> <tt${L}>tt</tt> <var${L}>var</var></p>
<h1${L}>h1</h1><h2${L}>h2</h2><h3${L}>h3</h3><h4${L}>h4</h4><h5${L}>h5</h5><h6${L}>h6</h6>
<pre${L}>pre</pre><address${L}>address</address>
<div${L}><p>div</p><details${L}><summary${L}>summary</summary><p>details</p></details></div>
<article${L}><p>article</p></article><aside${L}><p>aside</p></aside><section${L}><p>section</p></section>
<header${L}><p>header</p></header><footer${L}><p>footer</p></footer><nav${L}><p>nav</p></nav>
<blockquote${L}><p>quote</p></blockquote>
<ul${L}><li${L}>one</li></ul><ol${L}><li>two</li></ol>
<dl${L}><dt${L}>term</dt><dd${L}>description</dd></dl>
<table${L}><caption${L}>caption</caption><colgroup${L}><col/></colgroup><thead${L}><tr${L}><th${L}>h</th></tr></thead><tbody${L}><tr><td${L}>c</td></tr></tbody><tfoot${L}><tr><td>f</td></tr></tfoot></table>
<figure${L}><img src="a.png" alt="a"/><figcaption${L}>figcaption</figcaption></figure>
<p><object${L} data="a.png" type="image/png">object</object></p>
<audio${L} src="a.mp3"/><video${L} src="v.mp4"/>
<p><picture${L}><source srcset="a.png"/><img src="a.png" alt="a"/></picture></p>
<p><ruby${L}><rb${L}>x</rb><rp${L}>(</rp><rt${L}>y</rt><rp>)</rp><rtc${L}><rt>z</rt></rtc></ruby></p>
<qti-rubric-block${L} view="scorer" use="scoring"><qti-content-body><qti-template-block${L} template-identifier="T" show-hide="show" identifier="tb"><qti-content-body><p>template block</p></qti-content-body></qti-template-block><p><qti-template-inline${L} template-identifier="T" show-hide="show" identifier="ti">template inline</qti-template-inline></p></qti-content-body></qti-rubric-block>
<qti-template-block${L} template-identifier="T" show-hide="show" identifier="tb2"><qti-content-body><p>in the body</p><qti-feedback-block${L} outcome-identifier="FEEDBACK" identifier="fb3" show-hide="show"><qti-content-body><p>feedback in a template block</p></qti-content-body></qti-feedback-block></qti-content-body></qti-template-block>
<p>Text <qti-template-inline${L} template-identifier="T" show-hide="show" identifier="ti2">inline</qti-template-inline></p>
<qti-choice-interaction response-identifier="R1" max-choices="1"><qti-prompt${L}>prompt</qti-prompt><qti-simple-choice${L} identifier="A">A</qti-simple-choice><qti-simple-choice identifier="B">B</qti-simple-choice></qti-choice-interaction>
<qti-associate-interaction response-identifier="R2" max-associations="1"><qti-simple-associable-choice${L} identifier="X" match-max="1">X</qti-simple-associable-choice><qti-simple-associable-choice identifier="Y" match-max="1">Y</qti-simple-associable-choice></qti-associate-interaction>
<p>Pick <qti-inline-choice-interaction response-identifier="R3"><qti-label${L}>label</qti-label><qti-inline-choice${L} identifier="I1">one</qti-inline-choice><qti-inline-choice identifier="I2">two</qti-inline-choice></qti-inline-choice-interaction></p>
<qti-hottext-interaction response-identifier="R4" max-choices="1"><p>A <qti-hottext${L} identifier="H1">word</qti-hottext> and <qti-hottext identifier="H2">another</qti-hottext></p></qti-hottext-interaction>
<qti-graphic-gap-match-interaction response-identifier="R5"><img src="a.png" alt="a" width="100" height="100"/><qti-gap-img${L} identifier="G1" match-max="1"><img src="g.png" alt="g" width="10" height="10"/></qti-gap-img><qti-associable-hotspot identifier="AH1" match-max="1" shape="rect" coords="0,0,10,10"/></qti-graphic-gap-match-interaction>
<p>Value <qti-printed-variable${L} identifier="N"/> here</p>
<qti-feedback-block${L} outcome-identifier="FEEDBACK" identifier="fb" show-hide="show"><qti-content-body><p>feedback</p></qti-content-body></qti-feedback-block>
<p>Inline <qti-feedback-inline${L} outcome-identifier="FEEDBACK" identifier="fb" show-hide="show">fb</qti-feedback-inline></p>`;

const DECLS = `<qti-response-declaration identifier="R1" cardinality="single" base-type="identifier"/>
<qti-response-declaration identifier="R2" cardinality="multiple" base-type="pair"/>
<qti-response-declaration identifier="R3" cardinality="single" base-type="identifier"/>
<qti-response-declaration identifier="R4" cardinality="single" base-type="identifier"/>
<qti-response-declaration identifier="R5" cardinality="multiple" base-type="directedPair"/>
<qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>
<qti-template-declaration identifier="N" cardinality="single" base-type="float"/>`;
const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false" xml:lang="en">
${DECLS}
<qti-item-body>${BODY}</qti-item-body></qti-assessment-item>`;

/** The element names the matrix lists with a `xml:lang` row on the item side. */
const ELEMENTS = [...ITEM.matchAll(/<([a-z0-9-]+) xml:lang="de"/g)].map((m) => m[1] ?? '');

function walk(el: XmlElement, visit: (e: XmlElement) => void): void {
  visit(el);
  for (const c of el.children) if (c.kind === 'element') walk(c, visit);
}

const through = (xml: string): string => {
  const item = parseItem(xml);
  return serializeItem(writeItem(item, initialDoc(item)), { asiVersion: 'preserve' });
};

describe('xml:lang is read and kept on content and interaction elements (ADR 0016, info§5.20.4, ASI 3.0.1)', () => {
  const out = through(ITEM);
  const written = parseItem(out).root;

  it('lists 80 or more distinct elements', () => {
    expect(new Set(ELEMENTS).size).toBeGreaterThanOrEqual(80);
  });

  // Per context: the same element under another parent (a template block in a rubric block or in the
  // body, a feedback block in a template block) is a different matrix row and must keep xml:lang too.
  const contexts = (root: XmlElement): Map<string, { total: number; kept: number }> => {
    const found = new Map<string, { total: number; kept: number }>();
    const visit = (el: XmlElement, ancestors: string[]): void => {
      const parent = ancestors[ancestors.length - 1] ?? '';
      const inTemplate =
        el.name === 'qti-feedback-block' && ancestors.includes('qti-template-block');
      const key = `${inTemplate ? 'qti-feedback-block[TemplateBlockFeedbackBlockDType]' : el.name} in ${parent}`;
      if (getAttribute(el, 'xml:lang') !== undefined || ELEMENTS.includes(el.name)) {
        const entry = found.get(key) ?? { total: 0, kept: 0 };
        entry.total += 1;
        if (getAttribute(el, 'xml:lang') === 'de') entry.kept += 1;
        found.set(key, entry);
      }
      for (const c of el.children) if (c.kind === 'element') visit(c, [...ancestors, el.name]);
    };
    visit(root, []);
    return found;
  };
  const before = contexts(parseItem(ITEM).root);
  const after = contexts(written);
  const withLang = [...before].filter(([, v]) => v.kept > 0);

  it('covers the template and feedback contexts', () => {
    const keys = withLang.map(([k]) => k);
    expect(keys).toEqual(
      expect.arrayContaining([
        'qti-template-block in qti-content-body',
        'qti-template-inline in p',
        'qti-feedback-block[TemplateBlockFeedbackBlockDType] in qti-content-body',
      ]),
    );
  });

  it.each(
    withLang.map(([k, v]) => {
      const [name = '', parent = ''] = k.split(' in ');
      return [name, parent, k, v.kept] as const;
    }),
  )(
    '[asi-3.0.1:%s/@xml:lang] keeps xml:lang="de" under %s, as often as it was read, and no lang next to it',
    (_name, _parent, key, kept) => {
      expect(after.get(key)?.kept, key).toBe(kept);
    },
  );

  it('no element got a lang next to its xml:lang', () => {
    const bad: string[] = [];
    walk(written, (e) => {
      if (getAttribute(e, 'xml:lang') === 'de' && getAttribute(e, 'lang') !== undefined)
        bad.push(e.name);
    });
    expect(bad).toEqual([]);
  });

  it('the written item is XSD-valid', async () => {
    const result = await validateXsd({ item: out });
    expect(result['item']?.valid, `${result['item']?.errors.join('\n') ?? ''}\n${out}`).toBe(true);
  });
});

describe('xml:lang on the rubric block of a test and foreign attributes on selection and ordering', () => {
  const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" xmlns:ext="http://example.org/ext" identifier="t" title="T">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-rubric-block xml:lang="de" view="candidate"><qti-content-body><p>Read first.</p></qti-content-body></qti-rubric-block>
    <qti-assessment-section identifier="S" title="S" visible="true">
      <qti-selection select="1" ext:note="kept"/>
      <qti-ordering shuffle="true" ext:note="kept"/>
      <qti-assessment-item-ref identifier="q1" href="q1.xml"/>
      <qti-assessment-item-ref identifier="q2" href="q2.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;

  it('[asi-3.0.1:qti-rubric-block[TestRubricBlockDType]/@xml:lang] qti-rubric-block keeps xml:lang (info§5.160, info§5.20.4)', () => {
    const out = T.writeTestDocument(T.readTestDocument(TEST));
    expect(out).toMatch(/<qti-rubric-block[^>]*xml:lang="de"/);
  });

  it('[asi-3.0.1:qti-selection/@{##other}* | asi-3.0.1:qti-ordering/@{##other}*] qti-selection and qti-ordering keep an attribute of another namespace (info§10.1, ADR 0015)', () => {
    const out = T.writeTestDocument(T.readTestDocument(TEST));
    expect(out).toMatch(/<qti-selection[^>]*ext:note="kept"/);
    expect(out).toMatch(/<qti-ordering[^>]*ext:note="kept"/);
  });

  it('[asi-3.0.1] the written test is XSD-valid, also with xml:base (an attribute of another namespace the XSD declares) on selection and ordering', async () => {
    // A strict wildcard accepts only global attributes the schema knows; `ext:note` is kept but not XSD-valid.
    const known = TEST.replaceAll('ext:note="kept"', 'xml:base="http://example.org/"');
    const out = T.writeTestDocument(T.readTestDocument(known));
    expect(out).toMatch(/<qti-selection[^>]*xml:base="http:\/\/example.org\/"/);
    expect(out).toMatch(/<qti-ordering[^>]*xml:base="http:\/\/example.org\/"/);
    const result = await validateXsd({ test: out });
    expect(result['test']?.valid, `${result['test']?.errors.join('\n') ?? ''}\n${out}`).toBe(true);
  });
});
