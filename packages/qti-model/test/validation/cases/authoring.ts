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
  bv,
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
];
