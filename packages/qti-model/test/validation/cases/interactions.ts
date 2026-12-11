import { body, choice, choiceInt, correct, item, outc, resp, type RuleCase } from '../builders';

const ch3 = choice('A') + choice('B') + choice('C');
const ci = (attrs: string, card = 'single', base = 'identifier', choices = ch3): string =>
  item(resp('RESPONSE', card, base) + body(choiceInt(attrs, choices)));
const assoc = (tag: string, attrs: string, card: string, base = 'pair', inner = ''): string =>
  item(
    resp('RESPONSE', card, base) +
      body(`<${tag} response-identifier="RESPONSE" ${attrs}>${inner}</${tag}>`),
  );
const sac = (id: string, attrs: string): string =>
  `<qti-simple-associable-choice identifier="${id}" ${attrs}>x</qti-simple-associable-choice>`;
const order = (attrs: string, choices = ch3): string =>
  item(
    resp('RESPONSE', 'ordered') +
      body(
        `<qti-order-interaction response-identifier="RESPONSE" ${attrs}>${choices}</qti-order-interaction>`,
      ),
  );
const hot = (shape: string, coords = '0,0,10,10', id = 'h1'): string =>
  `<qti-hotspot-choice identifier="${id}" shape="${shape}" coords="${coords}"/>`;
const hotItem = (hotspots: string): string =>
  item(
    resp() +
      body(
        `<qti-hotspot-interaction response-identifier="RESPONSE"><object type="image/png" data="a.png" width="10" height="10"/>${hotspots}</qti-hotspot-interaction>`,
      ),
  );
const text = (attrs = '', card = 'single', base = 'string', extended = false): string =>
  item(
    resp('RESPONSE', card, base) +
      body(
        extended
          ? `<qti-extended-text-interaction response-identifier="RESPONSE" ${attrs}/>`
          : `<qti-text-entry-interaction response-identifier="RESPONSE" ${attrs}/>`,
      ),
  );
const pci = (attrs: string, inner = ''): string =>
  item(
    resp() +
      '<qti-context-declaration identifier="C1" cardinality="single" base-type="string"/><qti-template-declaration identifier="T1" cardinality="single" base-type="integer"/>' +
      body(
        `<qti-portable-custom-interaction response-identifier="RESPONSE" custom-interaction-type-identifier="x" ${attrs}>${inner}</qti-portable-custom-interaction>`,
      ),
  );

const inl = (attrs: string): string =>
  item(
    resp() +
      body(
        `<qti-inline-choice-interaction response-identifier="RESPONSE" ${attrs}><qti-inline-choice identifier="A">a</qti-inline-choice></qti-inline-choice-interaction>`,
      ),
  );

export const interactionCases: RuleCase[] = [
  // MINMAX
  {
    rule: 'MINMAX-01',
    polarity: 'positive',
    name: 'max 0 means unlimited; max 3 >= min 2',
    xml: ci('max-choices="3" min-choices="2"', 'multiple'),
  },
  {
    rule: 'MINMAX-01',
    polarity: 'negative',
    name: 'max-choices below min-choices',
    xml: ci('max-choices="1" min-choices="2"', 'multiple'),
    expect: ['max-below-min'],
  },
  {
    rule: 'MINMAX-01',
    polarity: 'negative',
    name: 'min-choices above the XSD default max of 1',
    xml: ci('min-choices="2"'),
    expect: ['max-below-min'],
  },
  {
    rule: 'MINMAX-02',
    polarity: 'positive',
    name: 'max-associations 0',
    xml: assoc(
      'qti-associate-interaction',
      'max-associations="0" min-associations="2"',
      'multiple',
      'pair',
      '<qti-simple-associable-choice identifier="A" match-max="1">a</qti-simple-associable-choice>',
    ),
  },
  {
    rule: 'MINMAX-02',
    polarity: 'negative',
    name: 'max-associations below min-associations',
    xml: assoc(
      'qti-associate-interaction',
      'max-associations="1" min-associations="3"',
      'multiple',
      'pair',
      '<qti-simple-associable-choice identifier="A" match-max="1">a</qti-simple-associable-choice>',
    ),
    expect: ['max-below-min'],
  },
  {
    rule: 'MINMAX-03',
    polarity: 'positive',
    name: 'match-max 0 means unlimited',
    xml: assoc(
      'qti-associate-interaction',
      'max-associations="1"',
      'single',
      'pair',
      sac('A', 'match-max="0" match-min="2"'),
    ),
  },
  {
    rule: 'MINMAX-03',
    polarity: 'negative',
    name: 'match-max below match-min',
    xml: assoc(
      'qti-associate-interaction',
      'max-associations="1"',
      'single',
      'pair',
      sac('A', 'match-max="1" match-min="2"'),
    ),
    expect: ['max-below-min'],
  },
  {
    rule: 'MINMAX-04',
    polarity: 'positive',
    name: 'max-plays 2, min-plays 1',
    xml: item(
      resp('RESPONSE', 'single', 'integer') +
        body(
          '<qti-media-interaction response-identifier="RESPONSE" autostart="false" min-plays="1" max-plays="2"><video src="a.mp4"/></qti-media-interaction>',
        ),
    ),
  },
  {
    rule: 'MINMAX-04',
    polarity: 'negative',
    name: 'max-plays below min-plays',
    xml: item(
      resp('RESPONSE', 'single', 'integer') +
        body(
          '<qti-media-interaction response-identifier="RESPONSE" autostart="false" min-plays="3" max-plays="2"><video src="a.mp4"/></qti-media-interaction>',
        ),
    ),
    expect: ['max-below-min'],
  },
  {
    rule: 'MINMAX-04',
    polarity: 'deviation',
    name: 'max-plays 0 with min-plays 1: valid, warning for literal Schematron validators',
    xml: item(
      resp('RESPONSE', 'single', 'integer') +
        body(
          '<qti-media-interaction response-identifier="RESPONSE" autostart="false" min-plays="1" max-plays="0"><video src="a.mp4"/></qti-media-interaction>',
        ),
    ),
    expect: ['literal-schematron'],
    severities: ['warning'],
  },
  {
    rule: 'MINMAX-05',
    polarity: 'positive',
    name: 'upper above lower',
    xml: item(
      resp('RESPONSE', 'single', 'integer') +
        body(
          '<qti-slider-interaction response-identifier="RESPONSE" lower-bound="0" upper-bound="10"/>',
        ),
    ),
  },
  {
    rule: 'MINMAX-05',
    polarity: 'negative',
    name: 'upper below lower',
    xml: item(
      resp('RESPONSE', 'single', 'integer') +
        body(
          '<qti-slider-interaction response-identifier="RESPONSE" lower-bound="10" upper-bound="0"/>',
        ),
    ),
    expect: ['upper-below-lower'],
  },
  // STRID, BIND
  {
    rule: 'STRID-01',
    polarity: 'positive',
    name: 'different string identifier',
    xml: item(
      resp('RESPONSE', 'single', 'integer') +
        resp('S', 'single', 'string') +
        body('<qti-text-entry-interaction response-identifier="RESPONSE" string-identifier="S"/>'),
    ),
  },
  {
    rule: 'STRID-01',
    polarity: 'negative',
    name: 'string identifier equals response identifier',
    xml: text('string-identifier="RESPONSE"'),
    expect: ['same-as-response'],
  },
  { rule: 'BIND-01', polarity: 'positive', name: 'declared response', xml: ci('') },
  {
    rule: 'BIND-01',
    polarity: 'negative',
    name: 'response without declaration',
    xml: item(body(choiceInt())),
    expect: ['undeclared'],
  },
  {
    rule: 'BIND-02',
    polarity: 'positive',
    name: 'choice with identifier/multiple',
    xml: ci('max-choices="2"', 'multiple'),
  },
  {
    rule: 'BIND-02',
    polarity: 'negative',
    name: 'choice bound to a float response',
    xml: ci('', 'single', 'float'),
    expect: ['wrong-base-type'],
  },
  {
    rule: 'BIND-02',
    polarity: 'negative',
    name: 'order bound to a single response',
    xml: item(
      resp('RESPONSE', 'single') +
        body(
          `<qti-order-interaction response-identifier="RESPONSE">${ch3}</qti-order-interaction>`,
        ),
    ),
    expect: ['wrong-cardinality'],
  },
  {
    rule: 'BIND-02',
    polarity: 'deviation',
    name: 'text entry with a record response and no other text declaration: warning, base type not demanded',
    xml: text('', 'record', null as unknown as string),
    expect: ['literal-schematron'],
    severities: ['warning'],
  },
  {
    rule: 'BIND-03',
    polarity: 'positive',
    name: 'max-choices 2 with multiple',
    xml: ci('max-choices="2"', 'multiple'),
  },
  {
    rule: 'BIND-03',
    polarity: 'negative',
    name: 'max-choices 0 with single',
    xml: ci('max-choices="0"'),
    expect: ['needs-multiple'],
  },
  {
    rule: 'BIND-03',
    polarity: 'negative',
    name: 'max-associations 2 with single (an association interaction has max-associations)',
    xml: item(
      resp('RESPONSE', 'single', 'pair') +
        body(
          '<qti-associate-interaction response-identifier="RESPONSE" max-associations="2"><qti-simple-associable-choice identifier="A" match-max="1">A</qti-simple-associable-choice><qti-simple-associable-choice identifier="B" match-max="1">B</qti-simple-associable-choice></qti-associate-interaction>',
        ),
    ),
    expect: ['needs-multiple'],
  },
  {
    rule: 'BIND-03',
    polarity: 'negative',
    name: 'two gaps with single',
    xml: item(
      resp('RESPONSE', 'single', 'directedPair') +
        body(
          '<qti-gap-match-interaction response-identifier="RESPONSE"><qti-gap-text identifier="W" match-max="1">w</qti-gap-text><p><qti-gap identifier="G1"/><qti-gap identifier="G2"/></p></qti-gap-match-interaction>',
        ),
    ),
    expect: ['gaps-need-multiple'],
  },
  {
    rule: 'BIND-04',
    polarity: 'positive',
    name: 'one interaction per response, all used',
    xml: ci(''),
  },
  {
    rule: 'BIND-04',
    polarity: 'negative',
    name: 'two interactions on one response, one unused declaration',
    xml: item(resp() + resp('NOTUSED') + body(choiceInt() + choiceInt())),
    expect: ['unused', 'duplicate'],
    severities: ['warning', 'error'],
  },
  // ORDER, POS, STR
  {
    rule: 'ORDER-01',
    polarity: 'positive',
    name: 'min 2 and max 3 of three choices',
    xml: order('min-choices="2" max-choices="3"'),
  },
  {
    rule: 'ORDER-01',
    polarity: 'negative',
    name: 'min above the number of choices, and max above it too',
    xml: order('min-choices="4" max-choices="5"'),
    expect: ['min-out-of-range', 'max-out-of-range'],
  },
  {
    rule: 'ORDER-01',
    polarity: 'negative',
    name: 'max without min is ignored',
    xml: order('max-choices="2"'),
    expect: ['max-ignored'],
    severities: ['warning'],
  },
  {
    rule: 'POS-01',
    polarity: 'positive',
    name: 'min-choices 1',
    xml: item(
      resp('RESPONSE', 'multiple', 'point') +
        body(
          '<qti-position-object-interaction response-identifier="RESPONSE" min-choices="1" max-choices="2"><object type="image/png" data="a.png" width="1" height="1"/></qti-position-object-interaction>',
        ),
    ),
  },
  {
    rule: 'POS-01',
    polarity: 'negative',
    name: 'min-choices 0',
    xml: item(
      resp('RESPONSE', 'single', 'point') +
        body(
          '<qti-position-object-interaction response-identifier="RESPONSE" min-choices="0"><object type="image/png" data="a.png" width="1" height="1"/></qti-position-object-interaction>',
        ),
    ),
    expect: ['min-below-one'],
  },
  {
    rule: 'STR-01',
    polarity: 'positive',
    name: 'multiple response with max-strings',
    xml: text('max-strings="3" min-strings="1"', 'multiple', 'string', true),
  },
  {
    rule: 'STR-01',
    polarity: 'negative',
    name: 'multiple response without max-strings',
    xml: text('', 'multiple', 'string', true),
    expect: ['max-strings-required'],
  },
  {
    rule: 'STR-01',
    polarity: 'negative',
    name: 'min-strings above max-strings',
    xml: text('max-strings="1" min-strings="2"', 'multiple', 'string', true),
    expect: ['min-above-max'],
  },
  // HOT, COORDS
  {
    rule: 'HOT-01',
    polarity: 'positive',
    name: 'default hotspot last',
    xml: hotItem(hot('rect', '0,0,5,5', 'a') + hot('default', '0,0,100%,100%', 'b')),
  },
  {
    rule: 'HOT-01',
    polarity: 'negative',
    name: 'default hotspot not last',
    xml: hotItem(hot('default', '0,0,100%,100%', 'a') + hot('rect', '0,0,5,5', 'b')),
    expect: ['default-not-last'],
  },
  {
    rule: 'HOT-01',
    polarity: 'negative',
    name: 'default hotspot in a graphic gap match',
    xml: item(
      resp('RESPONSE', 'multiple', 'directedPair') +
        body(
          '<qti-graphic-gap-match-interaction response-identifier="RESPONSE"><object type="image/png" data="a.png" width="1" height="1"/><qti-gap-img identifier="G" match-max="1"><object type="image/png" data="b.png" width="1" height="1"/></qti-gap-img><qti-associable-hotspot identifier="h" match-max="1" shape="default" coords="0,0,1,1"/></qti-graphic-gap-match-interaction>',
        ),
    ),
    expect: ['default-in-graphic-gap-match'],
  },
  {
    rule: 'COORDS-01',
    polarity: 'positive',
    name: 'rect, circle, closed poly and percentages',
    xml: hotItem(
      hot('rect', '0,0,50%,50%', 'a') +
        hot('circle', '5,5,3', 'b') +
        hot('poly', '0,0,5,0,5,5,0,0', 'c'),
    ),
  },
  {
    rule: 'COORDS-01',
    polarity: 'negative',
    name: 'rect with three values, non-numeric value, poly with odd count',
    xml: hotItem(
      hot('rect', '0,0,5', 'a') + hot('rect', '0,x,5,5', 'b') + hot('poly', '0,0,5,0,5', 'c'),
    ),
    expect: ['wrong-count', 'bad-value', 'wrong-count'],
  },
  {
    rule: 'COORDS-01',
    polarity: 'negative',
    name: 'open polygon and ellipse give warnings',
    xml: hotItem(hot('poly', '0,0,5,0,5,5', 'a') + hot('ellipse', '5,5,3,2', 'b')),
    expect: ['poly-not-closed', 'ellipse-deprecated'],
    severities: ['warning', 'warning'],
  },
  {
    rule: 'COORDS-01',
    polarity: 'negative',
    name: 'a percentage in an area map entry is only a warning (ADR 0030)',
    xml: item(
      resp(
        'RESPONSE',
        'single',
        'point',
        '<qti-area-mapping default-value="0"><qti-area-map-entry shape="rect" coords="0,0,50%,50%" mapped-value="1"/></qti-area-mapping>',
      ) +
        body(
          '<qti-select-point-interaction response-identifier="RESPONSE" max-choices="1"><object type="image/png" data="a.png" width="10" height="10"/></qti-select-point-interaction>',
        ),
    ),
    expect: ['percent-in-area-map'],
    severities: ['warning'],
  },
  {
    rule: 'COORDS-01',
    polarity: 'deviation',
    name: 'default shape may carry the whole-image coordinates (not counted)',
    xml: hotItem(hot('default', '0,0,100%,100%')),
    expect: [],
  },
  {
    rule: 'INLINE-01',
    polarity: 'positive',
    name: 'required and min-choices agree',
    xml: inl('required="true" min-choices="1"'),
  },
  {
    rule: 'INLINE-01',
    polarity: 'negative',
    name: 'min-choices 2',
    xml: inl('min-choices="2"'),
    expect: ['min-above-one'],
  },
  {
    rule: 'INLINE-01',
    polarity: 'negative',
    name: 'required true with min-choices 0 is a warning',
    xml: inl('required="true" min-choices="0"'),
    expect: ['required-min-mismatch'],
    severities: ['warning'],
  },
  // PCI
  {
    rule: 'PCI-01',
    polarity: 'positive',
    name: 'context variable declared or QTI_CONTEXT',
    xml: pci(
      'module="m"',
      '<qti-context-variable identifier="C1"/><qti-context-variable identifier="QTI_CONTEXT"/>',
    ),
  },
  {
    rule: 'PCI-01',
    polarity: 'negative',
    name: 'context variable not declared',
    xml: pci('module="m"', '<qti-context-variable identifier="NOPE"/>'),
    expect: ['undeclared'],
  },
  {
    rule: 'PCI-02',
    polarity: 'negative',
    name: 'template variable not declared',
    xml: pci('module="m"', '<qti-template-variable template-identifier="NOPE"/>'),
    expect: ['undeclared'],
  },
  {
    rule: 'PCI-02',
    polarity: 'positive',
    name: 'PCI without template variables',
    xml: pci('module="m"'),
  },
  {
    rule: 'PCI-02',
    polarity: 'deviation',
    name: 'declared template variable: valid, warning for literal Schematron validators',
    xml: pci('module="m"', '<qti-template-variable template-identifier="T1"/>'),
    expect: ['literal-schematron'],
    severities: ['warning'],
  },
  { rule: 'PCI-03', polarity: 'positive', name: 'PCI with module', xml: pci('module="m"') },
  {
    rule: 'PCI-03',
    polarity: 'negative',
    name: 'PCI without module and without interaction modules',
    xml: pci(''),
    expect: ['no-module'],
  },
  // ensure unused imports are used
  {
    rule: 'BIND-01',
    polarity: 'positive',
    name: 'outcome declarations do not matter',
    xml: item(resp('RESPONSE', 'single', 'identifier', correct('A')) + outc() + body(choiceInt())),
  },
  // VOCAB-01
  {
    rule: 'VOCAB-01',
    polarity: 'positive',
    name: 'valid media player attributes: a list, none alone, decimals',
    xml: item(
      resp('RESPONSE', 'single', 'integer') +
        body(
          '<qti-media-interaction response-identifier="RESPONSE" autostart="false" data-qti-media-player-controls="play rewind captions" data-qti-media-player-pause-delay="0" data-qti-media-player-pause-duration="1.5" data-qti-media-player-pause-count="2"><video src="a.mp4"/></qti-media-interaction>',
        ),
    ),
  },
  {
    rule: 'VOCAB-01',
    polarity: 'positive',
    name: 'none and default each stand alone',
    xml: item(
      resp('RESPONSE', 'single', 'integer') +
        resp('R2', 'single', 'integer') +
        body(
          '<qti-media-interaction response-identifier="RESPONSE" autostart="false" data-qti-media-player-controls="none"><video src="a.mp4"/></qti-media-interaction><qti-media-interaction response-identifier="R2" autostart="false" data-qti-media-player-controls="default"><video src="a.mp4"/></qti-media-interaction>',
        ),
    ),
  },
  {
    rule: 'VOCAB-01',
    polarity: 'negative',
    name: 'unknown or combined controls, negative delay, zero duration, zero count',
    xml: item(
      resp('RESPONSE', 'single', 'integer') +
        resp('R2', 'single', 'integer') +
        body(
          '<qti-media-interaction response-identifier="RESPONSE" autostart="false" data-qti-media-player-controls="none play" data-qti-media-player-pause-delay="-1" data-qti-media-player-pause-duration="0" data-qti-media-player-pause-count="0"><video src="a.mp4"/></qti-media-interaction><qti-media-interaction response-identifier="R2" autostart="false" data-qti-media-player-controls="Play"><video src="a.mp4"/></qti-media-interaction>',
        ),
    ),
    expect: ['invalid-value', 'invalid-value', 'invalid-value', 'invalid-value', 'invalid-value'],
    severities: ['warning', 'warning', 'warning', 'warning', 'warning'],
  },
];
