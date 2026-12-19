import {
  body,
  choice,
  choiceInt,
  correct,
  item,
  outc,
  resp,
  rp,
  setOut,
  stimulus,
  tmpl,
  bv,
  itemRef,
  part,
  section,
  test,
  type RuleCase,
} from '../builders';

const ch3 = choice('A') + choice('B') + choice('C');
const ci = (choices = ch3, declInner = ''): string =>
  item(resp('RESPONSE', 'single', 'identifier', declInner) + body(choiceInt('', choices)));
const orderItem = (choices: string): string =>
  item(
    resp('RESPONSE', 'ordered', 'identifier', correct('A')) +
      body(
        `<qti-order-interaction response-identifier="RESPONSE">${choices}</qti-order-interaction>`,
      ),
  );
const hotspot = (n: number): string =>
  item(
    resp('RESPONSE', 'single', 'identifier', correct('h1')) +
      body(
        `<qti-hotspot-interaction response-identifier="RESPONSE"><object type="image/png" data="a.png" width="10" height="10"/>${Array.from(
          { length: n },
          (_, i) =>
            `<qti-hotspot-choice identifier="h${String(i + 1)}" shape="rect" coords="0,0,10,10"/>`,
        ).join('')}</qti-hotspot-interaction>`,
      ),
  );
const graphicOrder = (n: number): string =>
  item(
    resp('RESPONSE', 'ordered', 'identifier', correct('h1')) +
      body(
        `<qti-graphic-order-interaction response-identifier="RESPONSE"><object type="image/png" data="a.png" width="10" height="10"/>${Array.from(
          { length: n },
          (_, i) =>
            `<qti-hotspot-choice identifier="h${String(i + 1)}" shape="rect" coords="0,0,10,10"/>`,
        ).join('')}</qti-graphic-order-interaction>`,
      ),
  );
const gapMatch =
  '<qti-gap-match-interaction response-identifier="G"><qti-gap-text identifier="W1" match-max="1">a</qti-gap-text><qti-gap-text identifier="W2" match-max="1">b</qti-gap-text><blockquote><p>x <qti-gap identifier="G1"/> y <qti-gap identifier="G2"/></p></blockquote></qti-gap-match-interaction>';
const scored = (max: number): string =>
  item(outc('SCORE', 'float', 'single', '', `normal-maximum="${String(max)}"`));
const jump = (outcome: string, op: string, value: number, target: string): string =>
  `<qti-branch-rule target="${target}"><qti-${op}><qti-variable identifier="${outcome}"/><qti-base-value base-type="float">${String(value)}</qti-base-value></qti-${op}></qti-branch-rule>`;
const printed = (id: string): string => `<p>Score: <qti-printed-variable identifier="${id}"/></p>`;

export const authoringCases: RuleCase[] = [
  // AUTH-01
  {
    rule: 'AUTH-01',
    polarity: 'positive',
    name: 'choice with a correct response; extended text needs none',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        resp('R2', 'single', 'string') +
        body(choiceInt() + '<qti-extended-text-interaction response-identifier="R2"/>'),
    ),
  },
  {
    rule: 'AUTH-01',
    polarity: 'negative',
    name: 'choice without correct response or mapping',
    xml: ci(),
    expect: ['no-correct-response'],
    severities: ['warning'],
  },
  {
    rule: 'AUTH-01',
    polarity: 'positive',
    name: 'a mapping is enough',
    xml: ci(
      ch3,
      '<qti-mapping default-value="0"><qti-map-entry map-key="A" mapped-value="1"/></qti-mapping>',
    ),
  },
  {
    rule: 'AUTH-01',
    polarity: 'deviation',
    name: 'with a standard template the missing correct response is RPT-01, not this rule',
    xml: item(
      resp() +
        outc() +
        body(choiceInt()) +
        rp('', 'template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"'),
    ),
    expect: [],
  },
  // AUTH-02
  {
    rule: 'AUTH-02',
    polarity: 'positive',
    name: 'choices with text or a picture',
    xml: ci(
      choice('A') +
        '<qti-simple-choice identifier="B"><img src="a.png" alt="a"/></qti-simple-choice>',
      correct('A'),
    ),
  },
  {
    rule: 'AUTH-02',
    polarity: 'negative',
    name: 'empty choice',
    xml: ci('<qti-simple-choice identifier="A">  </qti-simple-choice>' + choice('B'), correct('B')),
    expect: ['empty-choice'],
    severities: ['warning'],
  },
  {
    rule: 'AUTH-02',
    polarity: 'positive',
    name: 'a choice with only a printed variable, directly or inside a template element',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        outc('PRODUCT', 'integer') +
        resp('R2', 'single', 'identifier', correct('X')) +
        body(
          '<qti-choice-interaction response-identifier="RESPONSE"><qti-simple-choice identifier="A"><qti-printed-variable identifier="PRODUCT"/></qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction><p><qti-inline-choice-interaction response-identifier="R2"><qti-inline-choice identifier="X"><qti-template-inline template-identifier="T" identifier="i" show-hide="show"><qti-printed-variable identifier="PRODUCT"/></qti-template-inline></qti-inline-choice><qti-inline-choice identifier="Y">y</qti-inline-choice></qti-inline-choice-interaction></p>',
        ),
    ),
  },
  {
    rule: 'AUTH-02',
    polarity: 'negative',
    name: 'a choice with only an empty template element is empty',
    xml: ci(
      '<qti-simple-choice identifier="A"><qti-template-inline template-identifier="T" identifier="i" show-hide="show"> </qti-template-inline></qti-simple-choice>' +
        choice('B'),
      correct('B'),
    ),
    expect: ['empty-choice'],
    severities: ['warning'],
  },
  // AUTH-03
  {
    rule: 'AUTH-03',
    polarity: 'positive',
    name: 'order with two choices',
    xml: orderItem(choice('A') + choice('B')),
  },
  {
    rule: 'AUTH-03',
    polarity: 'negative',
    name: 'order with one choice',
    xml: orderItem(choice('A')),
    expect: ['too-few-choices'],
    severities: ['warning'],
  },
  {
    rule: 'AUTH-03',
    polarity: 'negative',
    name: 'graphic order with one choice',
    xml: graphicOrder(1),
    expect: ['too-few-choices'],
    severities: ['warning'],
  },
  {
    rule: 'AUTH-03',
    polarity: 'positive',
    name: 'graphic order with two choices',
    xml: graphicOrder(2),
  },
  // AUTH-04
  {
    rule: 'AUTH-04',
    polarity: 'positive',
    name: 'choice and hotspot interactions with several choices',
    xml: hotspot(2),
  },
  {
    rule: 'AUTH-04',
    polarity: 'negative',
    name: 'choice interaction with one choice',
    xml: ci(choice('A'), correct('A')),
    expect: ['single-choice'],
    severities: ['note'],
  },
  {
    rule: 'AUTH-04',
    polarity: 'negative',
    name: 'hotspot interaction with one choice',
    xml: hotspot(1),
    expect: ['single-choice'],
    severities: ['note'],
  },
  // AUTH-05
  {
    rule: 'AUTH-05',
    polarity: 'positive',
    name: 'SCORE with response processing',
    xml: item(outc() + rp('')),
  },
  {
    rule: 'AUTH-05',
    polarity: 'negative',
    name: 'SCORE without response processing',
    xml: item(outc()),
    expect: ['score-never-set'],
    severities: ['warning'],
  },
  {
    rule: 'AUTH-05',
    polarity: 'deviation',
    name: 'external-scored: the score is set outside the item',
    xml: item(outc('SCORE', 'float', 'single', '', 'external-scored="human"')),
    expect: [],
  },
  {
    rule: 'AUTH-05',
    polarity: 'negative',
    name: 'only a question a person scores, SCORE not marked external-scored',
    xml: item(
      resp('RESPONSE', 'single', 'string') +
        outc() +
        body('<qti-extended-text-interaction response-identifier="RESPONSE"/>'),
    ),
    expect: ['scored-by-person'],
    severities: ['warning'],
  },
  // AUTH-06
  {
    rule: 'AUTH-06',
    polarity: 'positive',
    name: 'printed outcome that response processing sets',
    xml: item(
      resp() +
        outc('SCORE') +
        outc('POINTS', 'integer') +
        body(printed('POINTS')) +
        rp(setOut('POINTS', bv('integer', '1'))),
    ),
  },
  {
    rule: 'AUTH-06',
    polarity: 'positive',
    name: 'printed outcome with a default value, or scored externally',
    xml: item(
      outc(
        'A1',
        'integer',
        'single',
        '<qti-default-value><qti-value>3</qti-value></qti-default-value>',
      ) +
        outc('A2', 'float', 'single', '', 'external-scored="human"') +
        body(printed('A1') + printed('A2')),
    ),
  },
  {
    rule: 'AUTH-06',
    polarity: 'deviation',
    name: 'SCORE is set by a standard response processing template',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        outc() +
        body(choiceInt() + printed('SCORE')) +
        rp('', 'template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"'),
    ),
    expect: [],
  },
  {
    rule: 'AUTH-06',
    polarity: 'negative',
    name: 'printed outcome that is never set',
    xml: item(outc('POINTS', 'integer') + body(printed('POINTS')) + rp('')),
    expect: ['never-set'],
    severities: ['error'],
  },
  // AUTH-07
  {
    rule: 'AUTH-07',
    polarity: 'positive',
    name: 'item body with text, and stimulus body with a picture',
    xml: item(body('<p>Question</p>')),
  },
  {
    rule: 'AUTH-07',
    polarity: 'positive',
    name: 'stimulus body with a picture',
    xml: stimulus('<p><img src="a.png" alt="a"/></p>'),
  },
  {
    rule: 'AUTH-07',
    polarity: 'negative',
    name: 'item body with only empty paragraphs',
    xml: item(body('<p/><div> </div><p><br/></p>')),
    expect: ['empty-body'],
    severities: ['error'],
  },
  {
    rule: 'AUTH-07',
    polarity: 'negative',
    name: 'empty stimulus body',
    xml: stimulus('<p/>'),
    expect: ['empty-body'],
    severities: ['error'],
  },
  // AUTH-08
  {
    rule: 'AUTH-08',
    polarity: 'positive',
    name: 'feedback with text',
    xml: item(
      outc('FEEDBACK', 'identifier') +
        body('<p>Q</p>') +
        '<qti-modal-feedback outcome-identifier="FEEDBACK" identifier="f" show-hide="show" title="t"><qti-content-body><p>Well done</p></qti-content-body></qti-modal-feedback>',
    ),
  },
  {
    rule: 'AUTH-08',
    polarity: 'negative',
    name: 'empty modal feedback and empty feedback block',
    xml: item(
      outc('FEEDBACK', 'identifier') +
        body(
          '<p>Q</p><qti-feedback-block outcome-identifier="FEEDBACK" identifier="f" show-hide="show"><qti-content-body><p/></qti-content-body></qti-feedback-block>',
        ) +
        '<qti-modal-feedback outcome-identifier="FEEDBACK" identifier="f" show-hide="show" title="t"><qti-content-body><p> </p></qti-content-body></qti-modal-feedback>',
    ),
    expect: ['empty-feedback', 'empty-feedback'],
    severities: ['warning', 'warning'],
  },
  {
    rule: 'AUTH-08',
    polarity: 'positive',
    name: 'feedback with only an end-attempt interaction (a button) is not empty (ADR 0025)',
    xml: item(
      outc('FEEDBACK', 'identifier') +
        body(
          '<p>Q</p><qti-feedback-block outcome-identifier="FEEDBACK" identifier="f" show-hide="show"><qti-content-body><qti-end-attempt-interaction response-identifier="HINT" title="Show solution"/></qti-content-body></qti-feedback-block>',
        ),
    ),
  },
  // AUTH-09
  {
    rule: 'AUTH-09',
    polarity: 'positive',
    name: 'hotspots with hotspot-label, aria-label or aria-labelledby',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('h1')) +
        body(
          '<qti-hotspot-interaction response-identifier="RESPONSE"><object type="image/png" data="a.png" width="10" height="10"/><qti-hotspot-choice identifier="h1" shape="rect" coords="0,0,10,10" hotspot-label="Head"/><qti-hotspot-choice identifier="h2" shape="rect" coords="0,0,10,10" aria-label="Arm"/><qti-hotspot-choice identifier="h3" shape="rect" coords="0,0,10,10" aria-labelledby="x"/></qti-hotspot-interaction>',
        ),
    ),
  },
  {
    rule: 'AUTH-09',
    polarity: 'negative',
    name: 'hotspot-choice and associable-hotspot without a label',
    xml: item(
      resp('RESPONSE', 'directedPair', 'directedPair') +
        body(
          '<qti-graphic-associate-interaction response-identifier="RESPONSE"><object type="image/png" data="a.png" width="10" height="10"/><qti-associable-hotspot identifier="a" match-max="1" shape="rect" coords="0,0,5,5" hotspot-label=""/></qti-graphic-associate-interaction>',
        ) +
        '<qti-hotspot-choice identifier="z" shape="rect" coords="0,0,1,1"/>',
    ),
    expect: ['no-label', 'no-label'],
    severities: ['warning', 'warning'],
  },
  // AUTH-10
  {
    rule: 'AUTH-10',
    polarity: 'positive',
    name: 'correct order differs from document order, or the order is shuffled',
    xml: item(
      resp('RESPONSE', 'ordered', 'identifier', correct('B', 'A', 'C')) +
        body(
          `<qti-order-interaction response-identifier="RESPONSE">${ch3}</qti-order-interaction>`,
        ),
    ),
  },
  {
    rule: 'AUTH-10',
    polarity: 'positive',
    name: 'document order equals the answer, but shuffle is true',
    xml: item(
      resp('RESPONSE', 'ordered', 'identifier', correct('A', 'B', 'C')) +
        body(
          `<qti-order-interaction response-identifier="RESPONSE" shuffle="true">${ch3}</qti-order-interaction>`,
        ),
    ),
  },
  {
    rule: 'AUTH-10',
    polarity: 'negative',
    name: 'order without shuffle whose answer is the document order',
    xml: item(
      resp('RESPONSE', 'ordered', 'identifier', correct('A', 'B', 'C')) +
        body(
          `<qti-order-interaction response-identifier="RESPONSE">${ch3}</qti-order-interaction>`,
        ),
    ),
    expect: ['document-order-is-answer'],
    severities: ['warning'],
  },
  {
    rule: 'AUTH-10',
    polarity: 'negative',
    name: 'graphic order whose answer is the document order (prefix of two)',
    xml: item(
      resp('RESPONSE', 'ordered', 'identifier', correct('h1', 'h2')) +
        body(
          `<qti-graphic-order-interaction response-identifier="RESPONSE"><object type="image/png" data="a.png" width="10" height="10"/>${[
            'h1',
            'h2',
            'h3',
          ]
            .map((id) => `<qti-hotspot-choice identifier="${id}" shape="rect" coords="0,0,1,1"/>`)
            .join('')}</qti-graphic-order-interaction>`,
        ),
    ),
    expect: ['document-order-is-answer'],
    severities: ['warning'],
  },
  {
    rule: 'AUTH-10',
    polarity: 'negative',
    name: 'shuffle true but every choice fixed shuffles nothing',
    xml: item(
      resp('RESPONSE', 'ordered', 'identifier', correct('A', 'B')) +
        body(
          '<qti-order-interaction response-identifier="RESPONSE" shuffle="true"><qti-simple-choice identifier="A" fixed="true">A</qti-simple-choice><qti-simple-choice identifier="B" fixed="true">B</qti-simple-choice></qti-order-interaction>',
        ),
    ),
    expect: ['document-order-is-answer'],
    severities: ['warning'],
  },
  // AUTH-11
  {
    rule: 'AUTH-11',
    polarity: 'positive',
    name: 'correct response within max-choices, and gap match without max-associations',
    xml: item(
      resp('RESPONSE', 'multiple', 'identifier', correct('A', 'B')) +
        resp('G', 'multiple', 'directedPair', correct('W1 G1', 'W2 G2')) +
        body(
          `<qti-choice-interaction response-identifier="RESPONSE" max-choices="2">${ch3}</qti-choice-interaction>` +
            gapMatch,
        ),
    ),
  },
  {
    rule: 'AUTH-11',
    polarity: 'negative',
    name: 'more values than max-choices (default 1), fewer than min-choices',
    xml: item(
      resp('RESPONSE', 'multiple', 'identifier', correct('A', 'B')) +
        resp('R2', 'multiple', 'identifier', correct('A')) +
        body(
          `<qti-choice-interaction response-identifier="RESPONSE">${ch3}</qti-choice-interaction><qti-choice-interaction response-identifier="R2" min-choices="2" max-choices="3">${ch3}</qti-choice-interaction>`,
        ),
    ),
    expect: ['too-many-values', 'too-few-values'],
    severities: ['error', 'error'],
  },
  {
    rule: 'AUTH-11',
    polarity: 'negative',
    name: 'more pairs than max-associations',
    xml: item(
      resp('RESPONSE', 'multiple', 'pair', correct('A B', 'A C')) +
        body(
          '<qti-associate-interaction response-identifier="RESPONSE" max-associations="1"><qti-simple-associable-choice identifier="A" match-max="2">A</qti-simple-associable-choice><qti-simple-associable-choice identifier="B" match-max="1">B</qti-simple-associable-choice><qti-simple-associable-choice identifier="C" match-max="1">C</qti-simple-associable-choice></qti-associate-interaction>',
        ),
    ),
    expect: ['too-many-values'],
  },
  {
    rule: 'AUTH-11',
    polarity: 'negative',
    name: 'a choice is used in more pairs than its match-max',
    xml: item(
      resp('RESPONSE', 'multiple', 'pair', correct('A B', 'A C')) +
        body(
          '<qti-associate-interaction response-identifier="RESPONSE" max-associations="2"><qti-simple-associable-choice identifier="A" match-max="1">A</qti-simple-associable-choice><qti-simple-associable-choice identifier="B" match-max="1">B</qti-simple-associable-choice><qti-simple-associable-choice identifier="C" match-max="1">C</qti-simple-associable-choice></qti-associate-interaction>',
        ),
    ),
    expect: ['match-max-exceeded'],
  },
  {
    rule: 'AUTH-11',
    polarity: 'negative',
    name: 'one gap with two choices',
    xml: item(resp('G', 'multiple', 'directedPair', correct('W1 G1', 'W2 G1')) + body(gapMatch)),
    expect: ['gap-reused'],
  },
  {
    rule: 'AUTH-11',
    polarity: 'positive',
    name: 'graphic gap match: two choices on one area with match-max 2, no max-associations (info§5.60)',
    xml: item(
      resp('G', 'multiple', 'directedPair', correct('W1 H1', 'W2 H1', 'W1 H2')) +
        body(
          '<qti-graphic-gap-match-interaction response-identifier="G"><object type="image/png" data="a.png" width="10" height="10"/><qti-gap-img identifier="W1" match-max="0"><img src="a.png" alt="a" width="1" height="1"/></qti-gap-img><qti-gap-img identifier="W2" match-max="1"><img src="a.png" alt="b" width="1" height="1"/></qti-gap-img><qti-associable-hotspot identifier="H1" match-max="2" shape="rect" coords="0,0,5,5"/><qti-associable-hotspot identifier="H2" match-max="0" shape="rect" coords="5,5,9,9"/></qti-graphic-gap-match-interaction>',
        ),
    ),
  },
  {
    rule: 'AUTH-11',
    polarity: 'negative',
    name: 'graphic gap match: an area used more often than its match-max',
    xml: item(
      resp('G', 'multiple', 'directedPair', correct('W1 H1', 'W2 H1')) +
        body(
          '<qti-graphic-gap-match-interaction response-identifier="G"><object type="image/png" data="a.png" width="10" height="10"/><qti-gap-img identifier="W1" match-max="1"><img src="a.png" alt="a" width="1" height="1"/></qti-gap-img><qti-gap-img identifier="W2" match-max="1"><img src="a.png" alt="b" width="1" height="1"/></qti-gap-img><qti-associable-hotspot identifier="H1" match-max="1" shape="rect" coords="0,0,5,5"/></qti-graphic-gap-match-interaction>',
        ),
    ),
    expect: ['match-max-exceeded'],
  },
  {
    rule: 'AUTH-11',
    polarity: 'positive',
    name: 'a valid directed pair refers to a choice and a gap in the right order',
    xml: item(resp('G', 'multiple', 'directedPair', correct('W1 G1')) + body(gapMatch)),
  },
  {
    rule: 'AUTH-11',
    polarity: 'negative',
    name: 'reversed pair and unknown identifier',
    xml: item(resp('G', 'multiple', 'directedPair', correct('G1 W1', 'W2 G9')) + body(gapMatch)),
    expect: ['unknown-or-reversed', 'unknown-or-reversed'],
    severities: ['error', 'error'],
  },
  // AUTH-12
  {
    rule: 'AUTH-12',
    polarity: 'positive',
    name: 'human scored with a scorer rubric, with candidate and scorer, or machine scored',
    xml: item(
      outc('SCORE', 'float', 'single', '', 'external-scored="human"') +
        body('<p>Q</p><qti-rubric-block view="scorer"><p>Award 1 point</p></qti-rubric-block>'),
    ),
  },
  {
    rule: 'AUTH-12',
    polarity: 'positive',
    name: 'rubric visible to candidate and scorer counts',
    xml: item(
      outc('SCORE', 'float', 'single', '', 'external-scored="human"') +
        body(
          '<p>Q</p><qti-rubric-block view="candidate scorer"><p>Award 1 point</p></qti-rubric-block>',
        ),
    ),
  },
  {
    rule: 'AUTH-12',
    polarity: 'positive',
    name: 'externalMachine needs no scorer rubric',
    xml: item(
      outc('SCORE', 'float', 'single', '', 'external-scored="externalMachine"') + body('<p>Q</p>'),
    ),
  },
  {
    rule: 'AUTH-12',
    polarity: 'negative',
    name: 'human scored without a scorer rubric',
    xml: item(
      outc('SCORE', 'float', 'single', '', 'external-scored="human"') +
        body('<p>Q</p><qti-rubric-block view="candidate"><p>Hint</p></qti-rubric-block>'),
    ),
    expect: ['no-scorer-rubric'],
    severities: ['note'],
  },
  // AUTH-10 (ADR 0030)
  {
    rule: 'AUTH-10',
    polarity: 'positive',
    name: 'document order equals the answer, but the author kept it (data-qte-keep-order)',
    xml: item(
      resp('RESPONSE', 'ordered', 'identifier', correct('A', 'B', 'C')) +
        body(
          `<qti-order-interaction response-identifier="RESPONSE" data-qte-keep-order="true">${ch3}</qti-order-interaction>`,
        ),
    ),
  },
  // AUTH-13
  {
    rule: 'AUTH-13',
    polarity: 'positive',
    name: 'the key point lies in an area with a positive value; overlap: the first area wins',
    xml: item(
      resp(
        'RESPONSE',
        'single',
        'point',
        correct('10 10') +
          '<qti-area-mapping default-value="0"><qti-area-map-entry shape="rect" coords="0,0,50,50" mapped-value="1"/><qti-area-map-entry shape="rect" coords="0,0,100,100" mapped-value="0"/></qti-area-mapping>',
      ) +
        body(
          '<qti-select-point-interaction response-identifier="RESPONSE" max-choices="1"><object type="image/png" data="a.png" width="100" height="100"/></qti-select-point-interaction>',
        ),
    ),
  },
  {
    rule: 'AUTH-13',
    polarity: 'positive',
    name: 'areas with percentages cannot be checked without an image size',
    xml: item(
      resp(
        'RESPONSE',
        'single',
        'point',
        correct('90 90') +
          '<qti-area-mapping default-value="0"><qti-area-map-entry shape="rect" coords="0,0,50%,50%" mapped-value="1"/></qti-area-mapping>',
      ) +
        body(
          '<qti-select-point-interaction response-identifier="RESPONSE" max-choices="1"><object type="image/png" data="a.png"/></qti-select-point-interaction>',
        ),
    ),
  },
  {
    rule: 'AUTH-13',
    polarity: 'negative',
    name: 'key point in no area, and in a first area with value 0',
    xml: item(
      resp(
        'RESPONSE',
        'multiple',
        'point',
        correct('90 90', '10 10') +
          '<qti-area-mapping default-value="0"><qti-area-map-entry shape="rect" coords="0,0,50,50" mapped-value="0"/><qti-area-map-entry shape="rect" coords="0,0,60,60" mapped-value="1"/></qti-area-mapping>',
      ) +
        body(
          '<qti-select-point-interaction response-identifier="RESPONSE" max-choices="2"><object type="image/png" data="a.png"/></qti-select-point-interaction>',
        ),
    ),
    expect: ['key-outside-areas', 'key-outside-areas'],
    severities: ['warning', 'warning'],
  },
  // AUTH-14
  {
    rule: 'AUTH-14',
    polarity: 'positive',
    name: 'not-drawn marker absent, empty or false',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('h1')) +
        body(
          '<qti-hotspot-interaction response-identifier="RESPONSE"><object type="image/png" data="a.png" width="10" height="10"/><qti-hotspot-choice identifier="h1" shape="rect" coords="0,0,1,1" hotspot-label="a" data-qte-not-drawn="false"/><qti-hotspot-choice identifier="h2" shape="rect" coords="0,0,1,1" hotspot-label="b" data-qte-not-drawn=""/></qti-hotspot-interaction>',
        ),
    ),
  },
  {
    rule: 'AUTH-14',
    polarity: 'negative',
    name: 'placeholder hotspot and select point with placeholder positions',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('h1')) +
        resp(
          'P',
          'single',
          'point',
          '<qti-area-mapping default-value="0"><qti-area-map-entry shape="rect" coords="0,0,1,1" mapped-value="1"/></qti-area-mapping>',
        ) +
        body(
          '<qti-hotspot-interaction response-identifier="RESPONSE"><object type="image/png" data="a.png" width="10" height="10"/><qti-hotspot-choice identifier="h1" shape="rect" coords="0,0,1,1" hotspot-label="a" data-qte-not-drawn="true"/></qti-hotspot-interaction><qti-select-point-interaction response-identifier="P" max-choices="1" data-qte-not-drawn="1"><object type="image/png" data="a.png" width="10" height="10"/></qti-select-point-interaction>',
        ),
    ),
    expect: ['not-drawn', 'not-drawn'],
    severities: ['error', 'error'],
  },
  {
    rule: 'AUTH-13',
    polarity: 'positive',
    name: 'percentage area is resolved against the image size (50% of 200 is 100)',
    xml: item(
      resp(
        'RESPONSE',
        'single',
        'point',
        correct('90 40') +
          '<qti-area-mapping default-value="0"><qti-area-map-entry shape="rect" coords="0,0,50%,50%" mapped-value="1"/></qti-area-mapping>',
      ) +
        body(
          '<qti-select-point-interaction response-identifier="RESPONSE" max-choices="1"><object type="image/png" data="a.png" width="200" height="100"/></qti-select-point-interaction>',
        ),
    ),
  },
  {
    rule: 'AUTH-13',
    polarity: 'negative',
    name: 'key point outside a percentage area once the image size is known',
    xml: item(
      resp(
        'RESPONSE',
        'single',
        'point',
        correct('90 40') +
          '<qti-area-mapping default-value="0"><qti-area-map-entry shape="rect" coords="0,0,25%,25%" mapped-value="1"/></qti-area-mapping>',
      ) +
        body(
          '<qti-select-point-interaction response-identifier="RESPONSE" max-choices="1"><object type="image/png" data="a.png" width="200" height="100"/></qti-select-point-interaction>',
        ),
    ),
    expect: ['key-outside-areas'],
    severities: ['warning'],
  },
  // AUTH-11 (d)
  {
    rule: 'AUTH-11',
    polarity: 'positive',
    name: 'required gap and match-min choice are used in the key',
    xml: item(
      resp('G', 'multiple', 'directedPair', correct('W1 G1', 'W2 G2')) +
        body(
          '<qti-gap-match-interaction response-identifier="G"><qti-gap-text identifier="W1" match-max="1" match-min="1">a</qti-gap-text><qti-gap-text identifier="W2" match-max="1">b</qti-gap-text><blockquote><p>x <qti-gap identifier="G1" required="true"/> y <qti-gap identifier="G2"/></p></blockquote></qti-gap-match-interaction>',
        ),
    ),
  },
  {
    rule: 'AUTH-11',
    polarity: 'negative',
    name: 'required gap and match-min choice missing from the key',
    xml: item(
      resp('G', 'multiple', 'directedPair', correct('W2 G2')) +
        body(
          '<qti-gap-match-interaction response-identifier="G"><qti-gap-text identifier="W1" match-max="1" match-min="1">a</qti-gap-text><qti-gap-text identifier="W2" match-max="1">b</qti-gap-text><blockquote><p>x <qti-gap identifier="G1" required="true"/> y <qti-gap identifier="G2"/></p></blockquote></qti-gap-match-interaction>',
        ),
    ),
    expect: ['required-not-in-key', 'required-not-in-key'],
    severities: ['error', 'error'],
  },
  // AUTH-16
  {
    rule: 'AUTH-16',
    polarity: 'positive',
    name: 'item with xml:lang, also the deliberate empty one; stimulus with xml:lang',
    xml: item('', 'xml:lang="nl"'),
  },
  {
    rule: 'AUTH-16',
    polarity: 'positive',
    name: 'empty xml:lang means unknown on purpose',
    xml: item('', 'xml:lang=""'),
  },
  {
    rule: 'AUTH-16',
    polarity: 'negative',
    name: 'item and stimulus without xml:lang',
    xml: item(''),
    expect: ['no-language'],
    severities: ['warning'],
  },
  {
    rule: 'AUTH-16',
    polarity: 'negative',
    name: 'keyword-translation entry without xml:lang; other supports and entries with a language are left alone',
    xml: item(
      '<qti-catalog-info><qti-catalog id="c1">' +
        '<qti-card support="keyword-translation"><qti-card-entry xml:lang="en"><qti-html-content><p>a</p></qti-html-content></qti-card-entry><qti-card-entry><qti-html-content><p>b</p></qti-html-content></qti-card-entry></qti-card>' +
        '<qti-card support="glossary-on-screen"><qti-card-entry><qti-html-content><p>c</p></qti-html-content></qti-card-entry></qti-card>' +
        '<qti-card support="keyword-translation" xml:lang="fr"><qti-card-entry><qti-html-content><p>d</p></qti-html-content></qti-card-entry></qti-card>' +
        '</qti-catalog></qti-catalog-info>',
      'xml:lang="nl"',
    ),
    expect: ['translation-without-language'],
    severities: ['warning'],
  },
  // AUTH-17
  {
    rule: 'AUTH-17',
    polarity: 'positive',
    name: 'key set by template processing, derived from the shown random value',
    xml: item(
      tmpl('P', 'float') +
        resp('R', 'single', 'float') +
        '<qti-template-processing><qti-set-template-value identifier="P"><qti-random-float min="1" max="5"/></qti-set-template-value><qti-set-correct-response identifier="R"><qti-variable identifier="P"/></qti-set-correct-response></qti-template-processing>' +
        body(
          '<p><qti-printed-variable identifier="P"/> <qti-text-entry-interaction response-identifier="R"/></p>',
        ),
    ),
  },
  {
    rule: 'AUTH-17',
    polarity: 'positive',
    name: 'fixed key but response processing reads a template variable, or a mapping as key, or no randomness',
    xml: item(
      tmpl('P', 'float') +
        resp('R', 'single', 'float', correct('3')) +
        resp(
          'M',
          'single',
          'float',
          '<qti-mapping default-value="0"><qti-map-entry map-key="1" mapped-value="1"/></qti-mapping>',
        ) +
        '<qti-template-processing><qti-set-template-value identifier="P"><qti-random-float min="1" max="5"/></qti-set-template-value></qti-template-processing>' +
        body(
          '<p><qti-printed-variable identifier="P"/> <qti-text-entry-interaction response-identifier="R"/><qti-text-entry-interaction response-identifier="M"/></p>',
        ) +
        rp(
          '<qti-response-condition><qti-response-if><qti-equal tolerance-mode="exact"><qti-variable identifier="R"/><qti-variable identifier="P"/></qti-equal></qti-response-if></qti-response-condition>',
        ),
    ),
  },
  {
    rule: 'AUTH-17',
    polarity: 'positive',
    name: 'nothing random: the fixed key is fine',
    xml: item(
      tmpl('P', 'float') +
        resp('R', 'single', 'float', correct('3')) +
        '<qti-template-processing><qti-set-template-value identifier="P"><qti-base-value base-type="float">2</qti-base-value></qti-set-template-value></qti-template-processing>' +
        body(
          '<p><qti-printed-variable identifier="P"/> <qti-text-entry-interaction response-identifier="R"/></p>',
        ),
    ),
  },
  {
    rule: 'AUTH-17',
    polarity: 'negative',
    name: 'random value shown, fixed key, response processing reads no template variable (per response)',
    xml: item(
      tmpl('P', 'float') +
        resp('R', 'single', 'float', correct('3')) +
        '<qti-template-processing><qti-set-template-value identifier="P"><qti-round-to rounding-mode="decimalPlaces" figures="2"><qti-random-float min="1" max="5"/></qti-round-to></qti-set-template-value></qti-template-processing>' +
        body(
          '<p><qti-printed-variable identifier="P"/> <qti-text-entry-interaction response-identifier="R"/></p>',
        ) +
        rp(
          '<qti-response-condition><qti-response-if><qti-equal-rounded rounding-mode="decimalPlaces" figures="2"><qti-correct identifier="R"/><qti-variable identifier="R"/></qti-equal-rounded></qti-response-if></qti-response-condition>',
        ),
    ),
    expect: ['fixed-key'],
    severities: ['warning'],
  },
  // AUTH-18
  {
    rule: 'AUTH-18',
    polarity: 'positive',
    name: 'same identifier in two interactions with different template variables, or one interaction',
    xml: item(
      resp('R1', 'single', 'identifier') +
        resp('R2', 'single', 'identifier') +
        body(
          '<qti-choice-interaction response-identifier="R1"><qti-simple-choice identifier="A" template-identifier="T1">a</qti-simple-choice></qti-choice-interaction>' +
            '<qti-choice-interaction response-identifier="R2"><qti-simple-choice identifier="A" template-identifier="T2">a</qti-simple-choice><qti-simple-choice identifier="B" template-identifier="T2">b</qti-simple-choice></qti-choice-interaction>',
        ),
    ),
  },
  {
    rule: 'AUTH-18',
    polarity: 'negative',
    name: 'same identifier and template variable in two interactions: reported on both choices',
    xml: item(
      resp('R1', 'single', 'identifier') +
        resp('R2', 'single', 'identifier') +
        body(
          '<qti-choice-interaction response-identifier="R1"><qti-simple-choice identifier="A" template-identifier="T">a</qti-simple-choice></qti-choice-interaction>' +
            '<qti-choice-interaction response-identifier="R2"><qti-simple-choice identifier="A" template-identifier="T">a</qti-simple-choice></qti-choice-interaction>',
        ),
    ),
    expect: ['shared-visibility', 'shared-visibility'],
    severities: ['warning', 'warning'],
  },
  // AUTH-19
  {
    rule: 'AUTH-19',
    polarity: 'positive',
    name: 'loop on the interaction (true or 1), loop false on the file, no loop at all',
    xml: item(
      resp('R', 'single', 'integer') +
        body(
          '<qti-media-interaction response-identifier="R" loop="true" autostart="false"><audio loop="loop"><source src="a.mp3" type="audio/mpeg"/></audio></qti-media-interaction>' +
            '<qti-media-interaction response-identifier="R" loop="1" autostart="false"><audio loop="true"><source src="a.mp3" type="audio/mpeg"/></audio></qti-media-interaction>' +
            '<qti-media-interaction response-identifier="R"  autostart="false"><audio loop="false"><source src="a.mp3" type="audio/mpeg"/></audio></qti-media-interaction>',
        ),
    ),
  },
  {
    rule: 'AUTH-19',
    polarity: 'negative',
    name: 'the file loops, the interaction does not (missing, false or 0)',
    xml: item(
      resp('R', 'single', 'integer') +
        body(
          '<qti-media-interaction response-identifier="R"  autostart="false"><audio loop="true"><source src="a.mp3" type="audio/mpeg"/></audio></qti-media-interaction>' +
            '<qti-media-interaction response-identifier="R" loop="false" autostart="false"><audio loop="loop"><source src="a.mp3" type="audio/mpeg"/></audio></qti-media-interaction>' +
            '<qti-media-interaction response-identifier="R" loop="0" autostart="false"><audio loop="true"><source src="a.mp3" type="audio/mpeg"/></audio></qti-media-interaction>',
        ),
    ),
    expect: ['media-loops', 'media-loops', 'media-loops'],
    severities: ['warning', 'warning', 'warning'],
  },
  // AUTH-15
  {
    rule: 'AUTH-15',
    polarity: 'positive',
    name: 'every gap has a word, or is required (that is AUTH-11)',
    xml: item(
      resp('G', 'multiple', 'directedPair', correct('W1 G1')) +
        body(
          '<qti-gap-match-interaction response-identifier="G"><qti-gap-text identifier="W1" match-max="1">a</qti-gap-text><qti-gap-text identifier="W2" match-max="1">b</qti-gap-text><blockquote><p>x <qti-gap identifier="G1"/> y <qti-gap identifier="G2" required="true"/></p></blockquote></qti-gap-match-interaction>',
        ),
    ),
  },
  {
    rule: 'AUTH-15',
    polarity: 'positive',
    name: 'no key: AUTH-01 reports it; graphic gap match may leave areas empty',
    xml: item(resp('G', 'multiple', 'directedPair') + body(gapMatch)),
  },
  {
    rule: 'AUTH-15',
    polarity: 'negative',
    name: 'a gap that no pair targets, by correct response or positive mapping',
    xml: item(
      resp('G', 'multiple', 'directedPair', correct('W1 G1')) +
        resp(
          'G2',
          'multiple',
          'directedPair',
          '<qti-mapping default-value="0"><qti-map-entry map-key="W1 G1" mapped-value="1"/><qti-map-entry map-key="W2 G2" mapped-value="0"/></qti-mapping>',
        ) +
        body(gapMatch) +
        '<qti-gap-match-interaction response-identifier="G2"><qti-gap-text identifier="W1" match-max="1">a</qti-gap-text><qti-gap-text identifier="W2" match-max="1">b</qti-gap-text><p><qti-gap identifier="G1"/> <qti-gap identifier="G2"/></p></qti-gap-match-interaction>',
    ),
    expect: ['gap-without-word', 'gap-without-word'],
    severities: ['warning', 'warning'],
  },
  // INC-01
  {
    rule: 'INC-01',
    polarity: 'positive',
    name: 'an include with parse="xml" or without parse',
    xml: stimulus(
      '<div xmlns:xi="http://www.w3.org/2001/XInclude"><xi:include href="a.xml"/><xi:include href="b.xml" parse="xml"/></div>',
    ),
  },
  {
    rule: 'INC-01',
    polarity: 'negative',
    name: 'an include with xpointer and one with parse="text"',
    xml: stimulus(
      '<div xmlns:xi="http://www.w3.org/2001/XInclude"><xi:include href="a.xml" xpointer="x"/><xi:include href="b.xml" parse="text"/></div>',
    ),
    expect: ['xpointer', 'parse-text'],
    severities: ['error', 'error'],
  },
  {
    rule: 'INC-01',
    polarity: 'deviation',
    name: 'only xpointer and parse="text" are refused (info§2.12); an include with a fallback is left alone',
    xml: stimulus(
      '<div xmlns:xi="http://www.w3.org/2001/XInclude"><xi:include href="a.xml#part"><xi:fallback><p>x</p></xi:fallback></xi:include></div>',
    ),
  },
  // STIM-02
  {
    rule: 'STIM-02',
    polarity: 'positive',
    name: 'a placement that names a stimulus reference of the item',
    xml: item(
      '<qti-assessment-stimulus-ref identifier="r1" href="s.xml"/>' +
        resp('RESPONSE', 'single', 'identifier', correct('A')) +
        body('<div data-stimulus-idref="r1"/>' + choiceInt()),
    ),
  },
  {
    rule: 'STIM-02',
    polarity: 'negative',
    name: 'an item placement that names no reference, and an empty one',
    xml: item(
      '<qti-assessment-stimulus-ref identifier="r1" href="s.xml"/>' +
        resp('RESPONSE', 'single', 'identifier', correct('A')) +
        body('<div data-stimulus-idref="s1"/><div data-stimulus-idref=""/>' + choiceInt()),
    ),
    expect: ['no-reference', 'no-reference'],
    severities: ['warning', 'warning'],
  },
  {
    rule: 'STIM-02',
    polarity: 'negative',
    name: 'a placement in a stimulus has no stimulus reference to point at',
    xml: stimulus('<div data-stimulus-idref="r1"/>'),
    expect: ['not-in-item'],
    severities: ['warning'],
  },
  // AUTH-21
  {
    rule: 'AUTH-21',
    polarity: 'positive',
    name: 'attribute and class agree, only one of them, or a class that is no orientation',
    xml: item(
      resp('R', 'single', 'identifier', correct('A')) +
        body(
          '<qti-choice-interaction response-identifier="R" orientation="horizontal" class="qti-orientation-horizontal">' +
            ch3 +
            '</qti-choice-interaction>' +
            '<qti-choice-interaction response-identifier="R" class="qti-orientation-vertical">' +
            ch3 +
            '</qti-choice-interaction>' +
            '<qti-choice-interaction response-identifier="R" orientation="vertical" class="other">' +
            ch3 +
            '</qti-choice-interaction>',
        ),
    ),
  },
  {
    rule: 'AUTH-21',
    polarity: 'negative',
    name: 'the class names the other direction than the attribute, on a choice and an order interaction',
    xml: item(
      resp('R', 'single', 'identifier', correct('A')) +
        body(
          '<qti-choice-interaction response-identifier="R" orientation="horizontal" class="x qti-orientation-vertical">' +
            ch3 +
            '</qti-choice-interaction>' +
            '<qti-order-interaction response-identifier="R" orientation="vertical" class="qti-orientation-horizontal">' +
            ch3 +
            '</qti-order-interaction>',
        ),
    ),
    expect: ['conflict', 'conflict'],
    severities: ['warning', 'warning'],
  },
  // AUTH-22
  {
    rule: 'AUTH-22',
    polarity: 'positive',
    name: 'the score can be reached: all items counted, the best two of three, a condition in a later section',
    pkg: {
      files: {
        'imsmanifest.xml':
          '<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"/>',
        'a.xml': scored(1),
        'b.xml': scored(2),
        'c.xml': scored(1),
        't.xml': test(
          part(
            section(
              itemRef('a', 'a.xml') +
                itemRef('b', 'b.xml', jump('SCORE_s1', 'gte', 3, 's2')) +
                itemRef('c', 'c.xml'),
              's1',
            ) +
              section(
                itemRef('c2', 'c.xml', jump('SCORE_s1', 'gt', 3, 'EXIT_TEST')) +
                  itemRef('d', 'a.xml'),
                's2',
              ),
          ),
        ),
      },
    },
    target: 't.xml',
  },
  {
    rule: 'AUTH-22',
    polarity: 'negative',
    name: 'the score cannot be reached at that point (first item only, a choice of one, a condition on the second item)',
    pkg: {
      files: {
        'imsmanifest.xml':
          '<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"/>',
        'a.xml': scored(1),
        'b.xml': scored(2),
        't.xml': test(
          part(
            section(
              itemRef('a', 'a.xml', jump('SCORE_s1', 'gte', 2, 's2')) + itemRef('b', 'b.xml'),
              's1',
            ) +
              section(
                '<qti-selection select="1"/>' +
                  itemRef('c', 'a.xml', jump('SCORE_s2', 'equal', 2, 'EXIT_TEST')) +
                  itemRef('d', 'b.xml'),
                's2',
              ) +
              section(
                itemRef('e', 'a.xml') +
                  itemRef(
                    'f',
                    'b.xml',
                    '<qti-pre-condition><qti-gt><qti-variable identifier="SCORE_s3"/><qti-base-value base-type="float">1</qti-base-value></qti-gt></qti-pre-condition>',
                  ),
                's3',
              ),
          ),
        ),
      },
    },
    target: 't.xml',
    expect: ['never-true', 'never-true', 'never-true'],
    severities: ['warning', 'warning', 'warning'],
  },
  {
    rule: 'AUTH-22',
    polarity: 'deviation',
    name: 'an item without a known maximum, or a weight, says nothing',
    pkg: {
      files: {
        'imsmanifest.xml':
          '<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"/>',
        'a.xml': item(outc('SCORE')),
        'w.xml': scored(1),
        't.xml': test(
          part(
            section(itemRef('a', 'a.xml', jump('SCORE_s1', 'gte', 5, 's2')), 's1') +
              section(
                '<qti-assessment-item-ref identifier="w" href="w.xml"><qti-weight identifier="W" value="2"/></qti-assessment-item-ref>' +
                  itemRef('x', 'w.xml', jump('SCORE_s2', 'gte', 5, 'EXIT_TEST')),
                's2',
              ),
          ),
        ),
      },
    },
    target: 't.xml',
  },
  // AUTH-20
  {
    rule: 'AUTH-20',
    polarity: 'positive',
    name: 'plain content in a shared text',
    xml: stimulus('<div><p>text <em>more</em></p></div>'),
  },
  {
    rule: 'AUTH-20',
    polarity: 'negative',
    name: 'an interaction, a printed variable and a feedback block nested in a shared text',
    xml: stimulus(
      '<div><qti-choice-interaction response-identifier="R"/></div><p><qti-printed-variable identifier="X"/></p><div><qti-feedback-block outcome-identifier="O" identifier="a" show-hide="show"><p>x<qti-printed-variable identifier="X"/></p></qti-feedback-block></div>',
    ),
    expect: ['question-element', 'question-element', 'question-element'],
    severities: ['warning', 'warning', 'warning'],
  },
  {
    rule: 'AUTH-20',
    polarity: 'deviation',
    name: 'an element at the top level of the body is an XSD error and gets no second report',
    xml: stimulus('<qti-printed-variable identifier="X"/>'),
  },
];
