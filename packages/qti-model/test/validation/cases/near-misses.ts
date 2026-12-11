import {
  body,
  correct,
  item,
  outc,
  resp,
  stimulus,
  tmpl,
  type PackageSpec,
  type RuleCase,
} from '../builders';
import { authoringCases } from './authoring';
import { contentCases } from './content';
import { interactionCases } from './interactions';
import { packageCases } from './package';
import { processingCases } from './processing';
import { testCases } from './tests';

/**
 * Near-miss cases: for a negative case that bundles several variants (or whose nearest positive case
 * is far away), a positive case that is the same document with exactly the defect repaired. The
 * negative case is the starting point; each edit must change something, so the near miss cannot
 * drift away from the document that triggers the rule.
 */
type Edit = readonly [from: string, to: string];

const base: readonly RuleCase[] = [
  ...contentCases,
  ...interactionCases,
  ...processingCases,
  ...testCases,
  ...packageCases,
  ...authoringCases,
];

const apply = (text: string, edits: readonly Edit[], where: string): string =>
  edits.reduce((t, [from, to]) => {
    if (!t.includes(from)) throw new Error(`near miss ${where}: "${from}" not found`);
    return t.replace(from, to);
  }, text);

function near(rule: string, negativeName: string, edits: readonly Edit[]): RuleCase {
  const n = base.find(
    (c) => c.rule === rule && c.polarity === 'negative' && c.name === negativeName,
  );
  if (!n) throw new Error(`near miss: no negative case ${rule} "${negativeName}"`);
  const name = `near miss of "${negativeName}": the defect repaired`;
  const where = `${rule} ${negativeName}`;
  if (n.xml !== undefined)
    return { rule, polarity: 'positive', name, xml: apply(n.xml, edits, where) };
  const files: Record<string, string> = { ...(n.pkg?.files ?? {}) };
  for (const [from, to] of edits) {
    const key = Object.keys(files).find((k) => (files[k] ?? '').includes(from));
    if (!key) throw new Error(`near miss ${where}: "${from}" not found`);
    files[key] = (files[key] ?? '').replace(from, to);
  }
  const pkg: PackageSpec = { files };
  return { rule, polarity: 'positive', name, pkg, ...(n.target ? { target: n.target } : {}) };
}

const full = (rule: string, negativeName: string, xml: string): RuleCase => ({
  rule,
  polarity: 'positive',
  name: `near miss of "${negativeName}": the defect repaired`,
  xml,
});

const gapIn = (inner: string): string =>
  `<qti-gap-match-interaction response-identifier="R"><qti-gap-text identifier="W" match-max="1">w</qti-gap-text>${inner}</qti-gap-match-interaction>`;

export const nearMissCases: readonly RuleCase[] = [
  near('NEST-01', 'interaction inside the prompt of another', [
    ['<qti-text-entry-interaction response-identifier="R2"/>', '<b>x</b>'],
  ]),
  near('SCOPE-01', 'gap in plain text', [
    ['<p><qti-gap identifier="G1"/></p>', gapIn('<p><qti-gap identifier="G1"/></p>')],
  ]),
  near('SCOPE-01', 'hottext in plain text', [
    [
      '<p><qti-hottext identifier="H1">x</qti-hottext></p>',
      '<qti-hottext-interaction response-identifier="R"><p><qti-hottext identifier="H1">x</qti-hottext></p></qti-hottext-interaction>',
    ],
  ]),
  near('SCOPE-01', 'hottext inside hottext', [
    [
      '<qti-hottext identifier="H1">a<qti-hottext identifier="H2">b</qti-hottext></qti-hottext>',
      '<qti-hottext identifier="H1">ab</qti-hottext>',
    ],
  ]),
  near('ALT-01', 'image inside a gap image', [
    ['alt="" data-qte-needs-description="true"', 'alt="A cat"'],
  ]),
  full(
    'TTS-01',
    'a value that does not cover an enclosing suppression: screen-reader under all, reader under another reader, and a middle all that does not save the innermost',
    item(
      body(
        '<div data-qti-suppress-tts="screen-reader"><p data-qti-suppress-tts="all">a</p></div>' +
          '<div data-qti-suppress-tts="computer-read-aloud"><p data-qti-suppress-tts="computer-read-aloud">b</p></div>' +
          '<div data-qti-suppress-tts="computer-read-aloud"><div data-qti-suppress-tts="all"><p data-qti-suppress-tts="all">c</p></div></div>',
      ),
    ),
  ),
  full(
    'PV-01',
    'printed variable of a response',
    item(outc('SCORE', 'integer') + body('<p><qti-printed-variable identifier="SCORE"/></p>')),
  ),
  near('SHOW-01', 'feedback on an undeclared and on a float outcome', [
    ['outcome-identifier="X"', 'outcome-identifier="S"'],
    ['base-type="float"', 'base-type="identifier"'],
  ]),
  near('SHOW-02', 'interaction in a template block, even when adaptive', [
    ['<qti-text-entry-interaction response-identifier="R"/>', '<p>x</p>'],
  ]),
  near('BIND-03', 'two gaps with single', [['cardinality="single"', 'cardinality="multiple"']]),
  near('HOT-01', 'default hotspot in a graphic gap match', [['shape="default"', 'shape="rect"']]),
  near('COORDS-01', 'a percentage in an area map entry is only a warning (ADR 0030)', [
    ['coords="0,0,50%,50%"', 'coords="0,0,5,5"'],
  ]),
  near('DECL-01', 'duplicate across kinds, and a reserved name', [
    ['<qti-outcome-declaration identifier="X"', '<qti-outcome-declaration identifier="Y"'],
    ['identifier="numAttempts"', 'identifier="attempts"'],
  ]),
  near('VAL-01', 'record value without field-identifier; field attributes outside a record', [
    ['<qti-value field-identifier="f">x', '<qti-value>x'],
    ['<qti-value>1<', '<qti-value field-identifier="f" base-type="integer">1<'],
  ]),
  near('MAP-01', 'mapping on a file, area mapping on a string, duplicate key, bad key', [
    ['base-type="file"', 'base-type="string"'],
    ['base-type="string"><qti-area-mapping', 'base-type="point"><qti-area-mapping'],
    [
      '<qti-map-entry map-key="1" mapped-value="1"/><qti-map-entry map-key="1" mapped-value="1"/><qti-map-entry map-key="x" mapped-value="1"/>',
      '<qti-map-entry map-key="1" mapped-value="1"/>',
    ],
  ]),
  near('MAP-01', 'mapping on a float is a warning', [
    ['base-type="float"', 'base-type="integer"'],
    ['map-key="1.5"', 'map-key="2"'],
  ]),
  near('DECL-03', 'in a test: an identifier without a dot must be a test declaration or built in', [
    ['<qti-variable identifier="gone"/>', '<qti-variable identifier="T"/>'],
  ]),
  near('RPT-01', 'template without RESPONSE', [
    [
      '<qti-outcome-declaration',
      resp('RESPONSE', 'single', 'identifier', correct('A')) + '<qti-outcome-declaration',
    ],
  ]),
  full(
    'TPL-01',
    'set-template-value on an outcome, on an undeclared variable, and with a wrong type',
    item(
      outc() +
        tmpl('N') +
        '<qti-template-processing><qti-set-template-value identifier="N"><qti-base-value base-type="integer">1</qti-base-value></qti-set-template-value></qti-template-processing>',
    ),
  ),
  near(
    'TPL-02',
    'undeclared variable, float variable for an integer attribute, container variable',
    [
      ['min="Q" max="F"', 'min="1" max="9"'],
      ['min="M" max="9"', 'min="2" max="9"'],
    ],
  ),
  near('TEST-03', 'select 3 of 2 children; two required with select 1', [
    ['select="3"', 'select="2"'],
    ['href="d.xml" required="true"', 'href="d.xml"'],
  ]),
  near('TEST-06', 'allow-skipping in a simultaneous part; min-time in a non-linear part', [
    ['submission-mode="simultaneous"', 'submission-mode="individual"'],
    ['navigation-mode="nonlinear"', 'navigation-mode="linear"'],
  ]),
  near('TEST-07', 'weight that the item ref does not have', [
    ['weight-identifier="Z"', 'weight-identifier="W"'],
  ]),
  near('STIM-01', 'duplicate stimulus ref identifier', [
    ['identifier="r1" href="t.xml"', 'identifier="r2" href="t.xml"'],
  ]),
  near('TEST-08', 'section with only a rubric block', [
    [
      '</qti-rubric-block></qti-assessment-section>',
      '</qti-rubric-block><qti-assessment-item-ref identifier="a" href="a.xml"/></qti-assessment-section>',
    ],
  ]),
  near('AUTH-04', 'choice interaction with one choice', [
    [
      '</qti-simple-choice></qti-choice-interaction>',
      '</qti-simple-choice><qti-simple-choice identifier="B">B</qti-simple-choice></qti-choice-interaction>',
    ],
  ]),
  near('AUTH-06', 'printed outcome that is never set', [
    [
      '<qti-response-processing ></qti-response-processing>',
      '<qti-response-processing ><qti-set-outcome-value identifier="POINTS"><qti-base-value base-type="integer">1</qti-base-value></qti-set-outcome-value></qti-response-processing>',
    ],
  ]),
  full('AUTH-07', 'empty stimulus body', stimulus('<p>text</p>')),
  near('AUTH-09', 'hotspot-choice and associable-hotspot without a label', [
    ['hotspot-label=""', 'hotspot-label="a"'],
    [
      '<qti-hotspot-choice identifier="z" ',
      '<qti-hotspot-choice identifier="z" hotspot-label="z" ',
    ],
  ]),
  near('AUTH-10', 'graphic order whose answer is the document order (prefix of two)', [
    [
      '<qti-value>h1</qti-value><qti-value>h2</qti-value>',
      '<qti-value>h2</qti-value><qti-value>h1</qti-value>',
    ],
  ]),
  near('AUTH-11', 'more values than max-choices (default 1), fewer than min-choices', [
    [
      '<qti-choice-interaction response-identifier="RESPONSE">',
      '<qti-choice-interaction response-identifier="RESPONSE" max-choices="2">',
    ],
    ['min-choices="2" max-choices="3"', 'min-choices="1" max-choices="3"'],
  ]),
  near('AUTH-11', 'more pairs than max-associations', [
    ['max-associations="1"', 'max-associations="2"'],
  ]),
  near('AUTH-11', 'a choice is used in more pairs than its match-max', [
    ['identifier="A" match-max="1"', 'identifier="A" match-max="2"'],
  ]),
  near('AUTH-14', 'placeholder hotspot and select point with placeholder positions', [
    [' data-qte-not-drawn="true"', ''],
    [' data-qte-not-drawn="1"', ''],
  ]),
  near(
    'AUTH-16',
    'keyword-translation entry without xml:lang; other supports and entries with a language are left alone',
    [
      [
        '<qti-card-entry><qti-html-content><p>b</p>',
        '<qti-card-entry xml:lang="en"><qti-html-content><p>b</p>',
      ],
    ],
  ),
  near('AUTH-15', 'a gap that no pair targets, by correct response or positive mapping', [
    ['<qti-value>W1 G1</qti-value>', '<qti-value>W1 G1</qti-value><qti-value>W2 G2</qti-value>'],
    ['map-key="W2 G2" mapped-value="0"', 'map-key="W2 G2" mapped-value="1"'],
  ]),
  full(
    'STIM-02',
    'a placement in a stimulus has no stimulus reference to point at',
    item(
      '<qti-assessment-stimulus-ref identifier="r1" href="s.xml"/>' +
        body('<div data-stimulus-idref="r1"/>'),
    ),
  ),
  near(
    'AUTH-20',
    'an interaction, a printed variable and a feedback block nested in a shared text',
    [
      [
        '<qti-stimulus-body><div><qti-choice-interaction response-identifier="R"/></div><p><qti-printed-variable identifier="X"/></p><div><qti-feedback-block outcome-identifier="O" identifier="a" show-hide="show"><p>x<qti-printed-variable identifier="X"/></p></qti-feedback-block></div></qti-stimulus-body>',
        '<qti-stimulus-body><div><p>x</p></div></qti-stimulus-body>',
      ],
    ],
  ),
];
