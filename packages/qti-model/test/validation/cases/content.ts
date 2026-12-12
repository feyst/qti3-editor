import {
  basicItem,
  body,
  choice,
  choiceInt,
  correct,
  item,
  outc,
  part,
  resp,
  section,
  itemRef,
  stimulus,
  test,
  type RuleCase,
} from '../builders';

const gm = (inner: string, resp2 = 'RESPONSE'): string =>
  `<qti-gap-match-interaction response-identifier="${resp2}"><qti-gap-text identifier="W1" match-max="1">w</qti-gap-text>${inner}</qti-gap-match-interaction>`;

export const contentCases: RuleCase[] = [
  // EXT-01
  {
    rule: 'EXT-01',
    polarity: 'positive',
    name: 'data-* attribute on an element with extension attributes',
    xml: item(body('<p data-x="1">t</p>')),
  },
  {
    rule: 'EXT-01',
    polarity: 'negative',
    name: 'attribute that is not data-*',
    xml: item(body('<p foo="1">t</p>')),
    expect: ['not-data-attribute'],
  },
  {
    rule: 'EXT-01',
    polarity: 'deviation',
    name: 'data- with capitals or nothing after it (added to the Schematron)',
    xml: item(body('<p data-Foo="1" data-="2">t</p>')),
    expect: ['invalid-data-attribute', 'invalid-data-attribute'],
  },
  // NEST-01
  {
    rule: 'NEST-01',
    polarity: 'positive',
    name: 'two interactions side by side',
    xml: item(body(choiceInt() + '<qti-text-entry-interaction response-identifier="R2"/>')),
  },
  {
    rule: 'NEST-01',
    polarity: 'negative',
    name: 'interaction inside the prompt of another',
    xml: item(
      body(
        `<qti-choice-interaction response-identifier="RESPONSE"><qti-prompt><qti-text-entry-interaction response-identifier="R2"/></qti-prompt>${choice('A')}</qti-choice-interaction>`,
      ),
    ),
    expect: ['nested'],
  },
  {
    rule: 'NEST-01',
    polarity: 'deviation',
    name: 'applies uniformly, also for pairs the typo-ridden source patterns miss (inline choice in order)',
    xml: item(
      body(
        `<qti-order-interaction response-identifier="RESPONSE"><qti-prompt><qti-inline-choice-interaction response-identifier="R2"><qti-inline-choice identifier="X">x</qti-inline-choice></qti-inline-choice-interaction></qti-prompt>${choice('A')}</qti-order-interaction>`,
      ),
    ),
    expect: ['nested'],
  },
  // SCOPE-01
  {
    rule: 'SCOPE-01',
    polarity: 'positive',
    name: 'gap inside gap match, hottext inside hottext interaction',
    xml: item(
      body(
        gm('<p><qti-gap identifier="G1"/></p>') +
          '<qti-hottext-interaction response-identifier="R2"><p><qti-hottext identifier="H1">x</qti-hottext></p></qti-hottext-interaction>',
      ),
    ),
  },
  {
    rule: 'SCOPE-01',
    polarity: 'negative',
    name: 'gap in plain text',
    xml: item(body('<p><qti-gap identifier="G1"/></p>')),
    expect: ['gap-outside-gap-match'],
  },
  {
    rule: 'SCOPE-01',
    polarity: 'negative',
    name: 'hottext in plain text',
    xml: item(body('<p><qti-hottext identifier="H1">x</qti-hottext></p>')),
    expect: ['hottext-outside-hottext'],
  },
  {
    rule: 'SCOPE-01',
    polarity: 'negative',
    name: 'hottext inside hottext',
    xml: item(
      body(
        '<qti-hottext-interaction response-identifier="R2"><p><qti-hottext identifier="H1">a<qti-hottext identifier="H2">b</qti-hottext></qti-hottext>c</p></qti-hottext-interaction>',
      ),
    ),
    expect: ['hottext-in-hottext'],
  },
  // RUBRIC-01
  {
    rule: 'RUBRIC-01',
    polarity: 'positive',
    name: 'one rubric block',
    xml: item(
      body(
        '<qti-rubric-block view="scorer" use="x"><qti-content-body><p>r</p></qti-content-body></qti-rubric-block>',
      ),
    ),
  },
  {
    rule: 'RUBRIC-01',
    polarity: 'negative',
    name: 'rubric block inside a rubric block',
    xml: item(
      body(
        '<qti-rubric-block view="scorer" use="x"><qti-content-body><qti-rubric-block view="scorer" use="x"><qti-content-body><p>r</p></qti-content-body></qti-rubric-block></qti-content-body></qti-rubric-block>',
      ),
    ),
    expect: ['nested'],
  },
  // SHOW-02 (rubric block, modal feedback and test feedback, info§5.120, §5.93, §5.157)
  {
    rule: 'SHOW-02',
    polarity: 'negative',
    name: 'interaction in a rubric block of an item, also inside a div',
    xml: item(
      body(
        '<qti-rubric-block view="scorer" use="x"><qti-content-body><div><qti-text-entry-interaction response-identifier="R"/></div></qti-content-body></qti-rubric-block>',
      ),
    ),
    expect: ['interaction-in-rubric'],
  },
  {
    rule: 'SHOW-02',
    polarity: 'negative',
    name: 'interaction in a rubric block of a section',
    xml: test(
      part(
        section(
          '<qti-rubric-block view="scorer" use="x"><qti-content-body><qti-text-entry-interaction response-identifier="R"/></qti-content-body></qti-rubric-block>' +
            itemRef('a'),
        ),
      ),
    ),
    expect: ['interaction-in-rubric'],
  },
  {
    rule: 'SHOW-02',
    polarity: 'negative',
    name: 'interaction in modal feedback',
    xml: item(
      outc('F', 'identifier') +
        body('<p>x</p>') +
        '<qti-modal-feedback outcome-identifier="F" identifier="a" show-hide="show"><qti-content-body><qti-text-entry-interaction response-identifier="R"/></qti-content-body></qti-modal-feedback>',
    ),
    expect: ['interaction-in-modal-feedback'],
  },
  {
    rule: 'SHOW-02',
    polarity: 'negative',
    name: 'interaction in test feedback',
    xml: test(
      part(section(itemRef('a'))) +
        '<qti-test-feedback outcome-identifier="F" identifier="a" access="atEnd" show-hide="show"><qti-content-body><qti-text-entry-interaction response-identifier="R"/></qti-content-body></qti-test-feedback>',
    ),
    expect: ['interaction-in-test-feedback'],
  },
  {
    rule: 'SHOW-02',
    polarity: 'positive',
    name: 'modal feedback and test feedback with text only',
    xml: test(
      part(section(itemRef('a'))) +
        '<qti-test-feedback outcome-identifier="F" identifier="a" access="atEnd" show-hide="show"><qti-content-body><p>x</p></qti-content-body></qti-test-feedback>',
    ),
  },
  // ARIA
  {
    rule: 'ARIA-01',
    polarity: 'positive',
    name: 'source without role',
    xml: item(body('<video src="a.mp4"><source src="a.mp4" type="video/mp4"/></video>')),
  },
  {
    rule: 'ARIA-01',
    polarity: 'negative',
    name: 'source with role',
    xml: item(
      body('<video src="a.mp4"><source src="a.mp4" type="video/mp4" role="presentation"/></video>'),
    ),
    expect: ['role-on-source'],
  },
  {
    rule: 'ARIA-02',
    polarity: 'positive',
    name: 'h1 with role heading',
    xml: item(body('<h1 role="heading">t</h1>')),
  },
  {
    rule: 'ARIA-02',
    polarity: 'negative',
    name: 'h1 with role button',
    xml: item(body('<h1 role="button">t</h1>')),
    expect: ['role-on-h1'],
  },
  {
    rule: 'ARIA-02',
    polarity: 'deviation',
    name: 'only h1 is restricted: h2 with role button is left alone',
    xml: item(body('<h2 role="button">t</h2>')),
    expect: [],
  },
  // LABEL-01
  {
    rule: 'LABEL-01',
    polarity: 'positive',
    name: 'label with tool-name and tool-version',
    xml: item(body('<p label="x">t</p>'), 'tool-name="t" tool-version="1"'),
  },
  {
    rule: 'LABEL-01',
    polarity: 'negative',
    name: 'label without tool-name and tool-version',
    xml: item(body('<p label="x">t</p>')),
    expect: ['missing-tool-name', 'missing-tool-version'],
  },
  {
    rule: 'ALT-01',
    polarity: 'positive',
    name: 'decorative image: empty alt without marker',
    xml: item(body('<p><img src="a.png" alt=""/></p>')),
  },
  {
    rule: 'ALT-01',
    polarity: 'negative',
    name: 'image saved as not yet described',
    xml: item(body('<p><img src="a.png" alt="" data-qte-needs-description="true"/></p>')),
    expect: ['needs-description'],
  },
  {
    rule: 'ALT-01',
    polarity: 'negative',
    name: 'alt with text and a leftover marker still counts',
    xml: item(body('<p><img src="a.png" alt="A cat" data-qte-needs-description="true"/></p>')),
    expect: ['needs-description'],
  },
  {
    rule: 'ALT-01',
    polarity: 'negative',
    name: 'image inside a gap image',
    xml: item(
      body(
        '<qti-gap-match-interaction response-identifier="R"><qti-gap-img identifier="G" match-max="1"><img src="a.png" alt="" data-qte-needs-description="true"/></qti-gap-img></qti-gap-match-interaction>',
      ),
    ),
    expect: ['needs-description'],
  },
  {
    rule: 'LABEL-01',
    polarity: 'positive',
    name: 'label on the item, on a printed variable and on a digital material needs no tool-name',
    xml: item(
      outc() +
        body('<p><qti-printed-variable identifier="SCORE" label="tip"/></p>') +
        '<qti-companion-materials-info><qti-digital-material label="Table" mime-type="text/html"><qti-file-href>t.html</qti-file-href></qti-digital-material></qti-companion-materials-info>',
      'label="Readable name"',
    ),
  },
  {
    rule: 'LABEL-01',
    polarity: 'positive',
    name: 'label on a track (visible caption name, ADR 0024) needs no tool-name',
    xml: item(
      body(
        '<p><video src="a.mp4" width="10" height="10"><track src="a.vtt" kind="captions" srclang="nl" label="Nederlands"/></video></p>',
      ),
    ),
  },
  // LANG-01
  {
    rule: 'LANG-01',
    polarity: 'positive',
    name: 'lang equal to xml:lang (case-insensitive)',
    xml: item(body('<p lang="nl-NL" xml:lang="nl-nl">t</p>')),
  },
  {
    rule: 'LANG-01',
    polarity: 'negative',
    name: 'lang differs from xml:lang',
    xml: item(body('<p lang="nl" xml:lang="en">t</p>')),
    expect: ['conflict'],
    severities: ['warning'],
  },
  // SSML-01
  {
    rule: 'SSML-01',
    polarity: 'positive',
    name: 'valid data-ssml',
    xml: item(body('<p data-ssml="{&quot;sub&quot;:{&quot;alias&quot;:&quot;a&quot;}}">t</p>')),
  },
  {
    rule: 'SSML-01',
    polarity: 'negative',
    name: 'not JSON',
    xml: item(body('<p data-ssml="nope">t</p>')),
    expect: ['not-json'],
  },
  {
    rule: 'SSML-01',
    polarity: 'negative',
    name: 'unknown key, missing alias and bad enum',
    xml: item(
      body(
        '<p data-ssml="{&quot;x&quot;:{},&quot;sub&quot;:{},&quot;say-as&quot;:{&quot;interpret-as&quot;:&quot;nope&quot;}}">t</p>',
      ),
    ),
    expect: ['unknown-key', 'missing-field', 'bad-field-value'],
  },
  {
    rule: 'SSML-01',
    polarity: 'negative',
    name: 'not an object, member not an object, unknown field',
    xml: item(
      body(
        '<p data-ssml="[1]">a</p><p data-ssml="{&quot;sub&quot;:&quot;x&quot;}">b</p><p data-ssml="{&quot;sub&quot;:{&quot;alias&quot;:&quot;a&quot;,&quot;zzz&quot;:1}}">c</p>',
      ),
    ),
    expect: ['not-object', 'not-object-member', 'unknown-field'],
  },
  // IDREF-01
  {
    rule: 'IDREF-01',
    polarity: 'positive',
    name: 'aria-labelledby refers to an id',
    xml: item(body('<p id="a">t</p><p aria-labelledby="a">u</p>')),
  },
  {
    rule: 'IDREF-01',
    polarity: 'negative',
    name: 'aria-labelledby to nothing, duplicate id',
    xml: item(body('<p id="a">t</p><p id="a" aria-labelledby="zz a">u</p>')),
    expect: ['duplicate-id', 'dangling'],
  },
  {
    rule: 'IDREF-01',
    polarity: 'deviation',
    name: 'dangling IDREF that libxml2 does not catch: text entry response-identifier without declaration',
    xml: item(body('<qti-text-entry-interaction response-identifier="NOPE"/>')),
    expect: ['dangling'],
  },
  // CAT-04
  {
    rule: 'CAT-04',
    polarity: 'positive',
    name: 'entries with text, with an element, or with a file; a file reference in a card entry is read by CAT-03',
    xml: item(
      body('<p>t</p>') +
        '<qti-catalog-info><qti-catalog id="c1"><qti-card support="glossary-on-screen"><qti-card-entry xml:lang="en"><qti-html-content>tekst</qti-html-content></qti-card-entry><qti-card-entry xml:lang="nl"><qti-html-content><p>x</p></qti-html-content></qti-card-entry><qti-card-entry><qti-file-href>a.png</qti-file-href></qti-card-entry></qti-card></qti-catalog></qti-catalog-info>',
    ),
  },
  {
    rule: 'CAT-04',
    polarity: 'negative',
    name: 'a card without entries, an entry with only whitespace and an entry with an empty file reference',
    xml: item(
      body('<p>t</p>') +
        '<qti-catalog-info><qti-catalog id="c1"><qti-card support="spoken"/><qti-card support="glossary-on-screen"><qti-card-entry xml:lang="en"><qti-html-content>  </qti-html-content></qti-card-entry><qti-card-entry><qti-file-href> </qti-file-href></qti-card-entry></qti-card></qti-catalog></qti-catalog-info>',
    ),
    expect: ['empty-card', 'empty-entry', 'empty-entry'],
    severities: ['warning', 'warning', 'warning'],
  },
  // TTS-01
  {
    rule: 'TTS-01',
    polarity: 'positive',
    name: 'same value, more suppression (all under one reader, both readers combined), and no attribute',
    xml: item(
      body(
        '<div data-qti-suppress-tts="screen-reader"><p data-qti-suppress-tts="all">a</p><p data-qti-suppress-tts="screen-reader">b</p><p>c</p></div>',
      ),
    ),
  },
  {
    rule: 'TTS-01',
    polarity: 'negative',
    name: 'a value that does not cover an enclosing suppression: screen-reader under all, reader under another reader, and a middle all that does not save the innermost',
    xml: item(
      body(
        '<div data-qti-suppress-tts="all"><p data-qti-suppress-tts="screen-reader">a</p></div>' +
          '<div data-qti-suppress-tts="computer-read-aloud"><p data-qti-suppress-tts="screen-reader">b</p></div>' +
          '<div data-qti-suppress-tts="computer-read-aloud"><div data-qti-suppress-tts="all"><p data-qti-suppress-tts="screen-reader">c</p></div></div>',
      ),
    ),
    expect: ['conflict', 'conflict', 'conflict'],
    severities: ['warning', 'warning', 'warning'],
  },
  // CAT
  {
    rule: 'CAT-01',
    polarity: 'positive',
    name: 'data-catalog-idref to an existing catalog',
    xml: item(
      '<qti-catalog-info><qti-catalog id="c1"/></qti-catalog-info>' +
        body('<p data-catalog-idref="c1">t</p>'),
    ),
  },
  {
    rule: 'CAT-01',
    polarity: 'negative',
    name: 'data-catalog-idref to nothing',
    xml: item(body('<p data-catalog-idref="c1">t</p>')),
    expect: ['no-catalog'],
  },
  {
    rule: 'CAT-02',
    polarity: 'positive',
    name: 'distinct supports, one default',
    xml: item(
      '<qti-catalog-info><qti-catalog id="c1"><qti-card support="a"><qti-card-entry default="true"><p>x</p></qti-card-entry></qti-card></qti-catalog></qti-catalog-info>' +
        body('<p>t</p>'),
    ),
  },
  {
    rule: 'CAT-02',
    polarity: 'negative',
    name: 'duplicate support and two defaults',
    xml: item(
      '<qti-catalog-info><qti-catalog id="c1"><qti-card support="a"><qti-card-entry default="true"><p>x</p></qti-card-entry><qti-card-entry default="true"><p>y</p></qti-card-entry></qti-card><qti-card support="a"><qti-card-entry><p>z</p></qti-card-entry></qti-card></qti-catalog></qti-catalog-info>' +
        body('<p>t</p>'),
    ),
    expect: ['multiple-defaults', 'duplicate-support'],
  },
  // PV-01, SHOW
  {
    rule: 'PV-01',
    polarity: 'positive',
    name: 'printed variable of an outcome',
    xml: item(outc('SCORE') + body('<p><qti-printed-variable identifier="SCORE"/></p>')),
  },
  {
    rule: 'PV-01',
    polarity: 'negative',
    name: 'printed variable of a response',
    xml: item(resp() + body('<p><qti-printed-variable identifier="RESPONSE"/></p>')),
    expect: ['not-printable'],
  },
  {
    rule: 'PV-01',
    polarity: 'negative',
    name: 'printed variable that is not declared',
    xml: item(body('<p><qti-printed-variable identifier="X"/></p>')),
    expect: ['undeclared'],
  },
  {
    rule: 'SHOW-01',
    polarity: 'positive',
    name: 'feedback on an identifier outcome',
    xml: item(
      outc('F', 'identifier') +
        body(
          '<qti-feedback-block outcome-identifier="F" identifier="a" show-hide="show"><qti-content-body><p>x</p></qti-content-body></qti-feedback-block>',
        ),
    ),
  },
  {
    rule: 'SHOW-01',
    polarity: 'negative',
    name: 'feedback on an undeclared and on a float outcome',
    xml: item(
      outc('S', 'float') +
        body(
          '<qti-feedback-block outcome-identifier="X" identifier="a" show-hide="show"><qti-content-body><p>x</p></qti-content-body></qti-feedback-block><qti-feedback-block outcome-identifier="S" identifier="a" show-hide="show"><qti-content-body><p>x</p></qti-content-body></qti-feedback-block>',
        ),
    ),
    expect: ['undeclared', 'wrong-base-type'],
  },
  {
    rule: 'SHOW-01',
    polarity: 'negative',
    name: 'feedback on a record outcome',
    xml: item(
      outc('F', null, 'record') +
        body(
          '<qti-feedback-block outcome-identifier="F" identifier="a" show-hide="show"><qti-content-body><p>x</p></qti-content-body></qti-feedback-block>',
        ),
    ),
    expect: ['wrong-cardinality'],
  },
  {
    rule: 'SHOW-02',
    polarity: 'positive',
    name: 'interaction in feedback of an adaptive item',
    xml: item(
      outc('F', 'identifier') +
        body(
          '<qti-feedback-block outcome-identifier="F" identifier="a" show-hide="show"><qti-content-body><qti-text-entry-interaction response-identifier="R"/></qti-content-body></qti-feedback-block>',
        ),
      'adaptive="true"',
    ),
  },
  {
    rule: 'SHOW-02',
    polarity: 'negative',
    name: 'interaction in feedback of a non-adaptive item',
    xml: item(
      outc('F', 'identifier') +
        body(
          '<qti-feedback-block outcome-identifier="F" identifier="a" show-hide="show"><qti-content-body><qti-text-entry-interaction response-identifier="R"/></qti-content-body></qti-feedback-block>',
        ),
    ),
    expect: ['interaction-in-feedback'],
  },
  {
    rule: 'SHOW-02',
    polarity: 'negative',
    name: 'interaction in a template block, even when adaptive',
    xml: item(
      tmplDecl() +
        body(
          '<qti-template-block template-identifier="T" identifier="a" show-hide="show"><qti-content-body><qti-text-entry-interaction response-identifier="R"/></qti-content-body></qti-template-block>',
        ),
      'adaptive="true"',
    ),
    expect: ['interaction-in-template'],
  },
  // stimulus is scanned too
  {
    rule: 'NEST-01',
    polarity: 'positive',
    name: 'stimulus without interactions',
    xml: stimulus('<p>x</p>'),
  },
  // keep helper imports used
  { rule: 'ID-01', polarity: 'positive', name: 'distinct choice identifiers', xml: basicItem() },
  {
    rule: 'ID-01',
    polarity: 'negative',
    name: 'duplicate choice identifier and a clash with a variable',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        outc() +
        body(choiceInt('', choice('A') + choice('A') + choice('SCORE'))),
    ),
    expect: ['duplicate', 'clashes-with-variable'],
  },
];

function tmplDecl(): string {
  return '<qti-template-declaration identifier="T" cardinality="single" base-type="identifier"/>';
}
