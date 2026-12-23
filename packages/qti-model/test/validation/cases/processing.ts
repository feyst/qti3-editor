import {
  body,
  bv,
  choiceInt,
  correct,
  item,
  outc,
  resp,
  rp,
  setOut,
  tmpl,
  v,
  test,
  type RuleCase,
} from '../builders';

const base = (decls: string, rules: string, attrs = ''): string =>
  item(
    resp('RESPONSE', 'single', 'identifier', correct('A')) +
      outc() +
      decls +
      body(choiceInt()) +
      rp(rules, attrs),
  );
const cond = (expr: string, then = ''): string =>
  `<qti-response-condition><qti-response-if>${expr}${then}</qti-response-if></qti-response-condition>`;
const isNull = `<qti-is-null>${v('RESPONSE')}</qti-is-null>`;
const score = (expr: string): string => setOut('SCORE', expr);
const value = (id: string, base: string | null, card: string, inner: string): string =>
  `<qti-outcome-declaration identifier="${id}" cardinality="${card}"${base ? ` base-type="${base}"` : ''}>${inner}</qti-outcome-declaration>`;

export const processingCases: RuleCase[] = [
  // DECL, VAL, MAP, OUT, OUTCOME, TIME
  {
    rule: 'DECL-01',
    polarity: 'positive',
    name: 'unique, unreserved identifiers',
    xml: base('', ''),
  },
  {
    rule: 'DECL-01',
    polarity: 'negative',
    name: 'duplicate across kinds, and a reserved name',
    xml: item(resp('X') + outc('X') + outc('numAttempts', 'integer')),
    expect: ['duplicate', 'reserved'],
  },
  {
    rule: 'DECL-02',
    polarity: 'positive',
    name: 'record without base type, single with',
    xml: item(resp('R1', 'record', null) + resp('R2')),
  },
  {
    rule: 'DECL-02',
    polarity: 'negative',
    name: 'record with base type; single without',
    xml: item(resp('R1', 'record', 'string') + resp('R2', 'single', null)),
    expect: ['base-type-not-allowed', 'base-type-required'],
  },
  {
    rule: 'VAL-01',
    polarity: 'positive',
    name: 'valid values of several types',
    xml: item(
      resp('R1', 'single', 'integer', correct('5')) +
        resp('R2', 'single', 'point', correct('3 4')) +
        resp('R3', 'multiple', 'directedPair', correct('a b', 'c d')) +
        resp('R4', 'single', 'boolean', correct('true')),
    ),
  },
  {
    rule: 'VAL-01',
    polarity: 'negative',
    name: 'invalid integer, invalid point, two values for single',
    xml: item(
      resp('R1', 'single', 'integer', correct('5.5')) +
        resp('R2', 'single', 'point', correct('3')) +
        resp('R3', 'single', 'string', correct('a', 'b')),
    ),
    expect: ['invalid-value', 'invalid-value', 'wrong-count'],
  },
  {
    rule: 'VAL-01',
    polarity: 'negative',
    name: 'record value without field-identifier; field attributes outside a record',
    xml: item(
      resp('R1', 'record', null, correct('1')) +
        resp(
          'R2',
          'single',
          'string',
          '<qti-correct-response><qti-value field-identifier="f">x</qti-value></qti-correct-response>',
        ),
    ),
    expect: ['record-attributes-missing', 'record-attributes-unexpected'],
  },
  {
    rule: 'MAP-01',
    polarity: 'positive',
    name: 'mapping on a string with distinct keys; area mapping on a point',
    xml: item(
      resp(
        'R1',
        'single',
        'string',
        '<qti-mapping default-value="0"><qti-map-entry map-key="a" mapped-value="1"/><qti-map-entry map-key="b" mapped-value="1"/></qti-mapping>',
      ) +
        resp(
          'R2',
          'single',
          'point',
          '<qti-area-mapping default-value="0"><qti-area-map-entry shape="rect" coords="0,0,1,1" mapped-value="1"/></qti-area-mapping>',
        ),
    ),
  },
  {
    rule: 'MAP-01',
    polarity: 'negative',
    name: 'two answers that differ only in capitals, without case-sensitive (QTI 2.x text_entry example)',
    xml: item(
      resp(
        'R1',
        'single',
        'string',
        '<qti-mapping default-value="0"><qti-map-entry map-key="York" mapped-value="1"/><qti-map-entry map-key="york" mapped-value="0.5"/></qti-mapping>',
      ),
    ),
    expect: ['duplicate-map-key'],
  },
  {
    rule: 'MAP-01',
    polarity: 'negative',
    name: 'mapping on a file, area mapping on a string, duplicate key, bad key',
    xml: item(
      resp(
        'R1',
        'single',
        'file',
        '<qti-mapping default-value="0"><qti-map-entry map-key="a" mapped-value="1"/></qti-mapping>',
      ) +
        resp(
          'R2',
          'single',
          'string',
          '<qti-area-mapping default-value="0"><qti-area-map-entry shape="rect" coords="0,0,1,1" mapped-value="1"/></qti-area-mapping>',
        ) +
        resp(
          'R3',
          'single',
          'integer',
          '<qti-mapping default-value="0"><qti-map-entry map-key="1" mapped-value="1"/><qti-map-entry map-key="1" mapped-value="1"/><qti-map-entry map-key="x" mapped-value="1"/></qti-mapping>',
        ),
    ),
    expect: [
      'mapping-base-type',
      'area-mapping-needs-point',
      'duplicate-map-key',
      'invalid-map-key',
    ],
  },
  {
    rule: 'MAP-01',
    polarity: 'negative',
    name: 'mapping on a float is a warning',
    xml: item(
      resp(
        'R1',
        'single',
        'float',
        '<qti-mapping default-value="0"><qti-map-entry map-key="1.5" mapped-value="1"/></qti-mapping>',
      ),
    ),
    expect: ['mapping-float'],
    severities: ['warning'],
  },
  {
    rule: 'OUT-01',
    polarity: 'positive',
    name: 'SCORE float, PASSED boolean',
    xml: item(outc('SCORE') + outc('MAXSCORE') + outc('PASSED', 'boolean')),
  },
  {
    rule: 'OUT-01',
    polarity: 'negative',
    name: 'SCORE integer, PASSED string/multiple',
    xml: item(outc('SCORE', 'integer') + outc('PASSED', 'string', 'multiple')),
    expect: ['score-not-float', 'passed-not-boolean', 'passed-not-single'],
  },
  {
    rule: 'OUT-01',
    polarity: 'deviation',
    name: 'SCORE as integer stays an error although official examples do it (MUST be float)',
    xml: item(outc('SCORE', 'integer')),
    expect: ['score-not-float'],
  },
  {
    rule: 'OUTCOME-01',
    polarity: 'positive',
    name: 'mastery within the normal range',
    xml: item(
      outc(
        'SCORE',
        'float',
        'single',
        '',
        'normal-minimum="0" normal-maximum="10" mastery-value="5"',
      ),
    ),
  },
  {
    rule: 'OUTCOME-01',
    polarity: 'negative',
    name: 'mastery above the maximum',
    xml: item(outc('SCORE', 'float', 'single', '', 'normal-maximum="10" mastery-value="11"')),
    expect: ['above-maximum'],
  },
  {
    rule: 'OUTCOME-01',
    polarity: 'negative',
    name: 'mastery below an explicit minimum',
    xml: item(outc('SCORE', 'float', 'single', '', 'normal-minimum="0" mastery-value="-1"')),
    expect: ['below-minimum'],
  },
  {
    rule: 'OUTCOME-01',
    polarity: 'deviation',
    name: 'no normal-minimum means no minimum (info§4.5.8 gives no default; the 0.0 is only in the XSD): a negative mastery value is fine',
    xml: item(outc('SCORE', 'float', 'single', '', 'mastery-value="-1"')),
    expect: [],
  },
  {
    rule: 'TIME-01',
    polarity: 'positive',
    name: 'duration in a time-dependent item',
    xml: item(outc() + rp(score(v('duration'))), 'time-dependent="true"').replace(
      'time-dependent="false" time-dependent="true"',
      'time-dependent="true"',
    ),
  },
  {
    rule: 'TIME-01',
    polarity: 'negative',
    name: 'duration in an item that is not time-dependent',
    xml: item(outc() + rp(setOut('SCORE', v('duration')))),
    expect: ['duration-needs-time-dependent'],
  },
  // RP / EXPR
  {
    rule: 'RP-01',
    polarity: 'positive',
    name: 'item response processing without test-level expressions',
    xml: base('', score(bv('float', '1'))),
  },
  {
    rule: 'RP-01',
    polarity: 'negative',
    name: 'outcome-maximum in item response processing',
    xml: base('', score('<qti-outcome-maximum outcome-identifier="X"/>')),
    expect: ['test-level-expression'],
  },
  {
    rule: 'EXPR-02',
    polarity: 'positive',
    name: 'no test-level expressions in response processing',
    xml: base('', score(bv('float', '1'))),
  },
  {
    rule: 'EXPR-02',
    polarity: 'negative',
    name: 'number-correct in response processing',
    xml: base('', setOut('N', '<qti-number-correct/>')),
    expect: ['test-level-expression'],
  },
  {
    rule: 'EXPR-02',
    polarity: 'deviation',
    name: 'the three expressions that RP-01 reports are not reported twice',
    xml: base('', score('<qti-outcome-maximum outcome-identifier="X"/>')),
    expect: [],
  },
  {
    rule: 'RP-02',
    polarity: 'positive',
    name: 'float into a float outcome; completionStatus is implicit',
    xml: base(
      '',
      score(bv('float', '1')) + setOut('completionStatus', bv('identifier', 'completed')),
    ),
  },
  {
    rule: 'RP-02',
    polarity: 'negative',
    name: 'undeclared outcome, and an integer into a float outcome',
    xml: base('', setOut('NOPE', bv('float', '1')) + score(bv('integer', '1'))),
    expect: ['undeclared', 'type-mismatch'],
  },
  {
    rule: 'RP-02',
    polarity: 'negative',
    name: 'lookup without table, and with the wrong input type',
    xml: base(
      value(
        'L',
        'string',
        'single',
        '<qti-match-table default-value="x"><qti-match-table-entry source-value="1" target-value="y"/></qti-match-table>',
      ),
      `<qti-lookup-outcome-value identifier="SCORE">${bv('integer', '1')}</qti-lookup-outcome-value><qti-lookup-outcome-value identifier="L">${bv('string', 'a')}</qti-lookup-outcome-value>`,
    ),
    expect: ['no-lookup-table', 'lookup-input-type'],
  },
  {
    rule: 'DECL-03',
    polarity: 'positive',
    name: 'declared and built-in variables, a response with a mapping',
    xml: item(
      resp(
        'R',
        'single',
        'identifier',
        '<qti-mapping default-value="0"><qti-map-entry map-key="A" mapped-value="1"/></qti-mapping>',
      ) +
        outc() +
        body(choiceInt().replace('RESPONSE', 'R')) +
        rp(
          score(
            `<qti-sum>${v('SCORE')}${v('duration')}${v('numAttempts')}<qti-map-response identifier="R"/><qti-default identifier="SCORE"/><qti-correct identifier="R"/></qti-sum>`,
          ),
        ),
    ),
  },
  {
    rule: 'DECL-03',
    polarity: 'positive',
    name: 'QTI_CONTEXT is built in and a context declaration is declared',
    xml: base(
      '<qti-context-declaration identifier="CTX" cardinality="single" base-type="float"/>',
      score(`<qti-sum>${v('CTX')}${v('QTI_CONTEXT')}</qti-sum>`),
    ),
  },
  {
    rule: 'DECL-03',
    polarity: 'negative',
    name: 'undeclared variable, a variable that is no response, a response without mapping',
    xml: base(
      '',
      score(
        `<qti-sum>${v('NOPE')}<qti-correct identifier="SCORE"/><qti-map-response identifier="RESPONSE"/><qti-map-response-point identifier="MISSING"/></qti-sum>`,
      ),
    ),
    expect: ['undeclared', 'not-a-response', 'no-mapping', 'undeclared'],
  },
  {
    rule: 'DECL-03',
    polarity: 'negative',
    name: 'in a test: an identifier without a dot must be a test declaration or built in',
    xml: test(
      `<qti-outcome-declaration identifier="T" cardinality="single" base-type="float"/><qti-outcome-processing><qti-set-outcome-value identifier="T"><qti-sum>${v('gone')}${v('i1.SCORE')}${v('duration')}</qti-sum></qti-set-outcome-value></qti-outcome-processing>`,
    ),
    expect: ['undeclared'],
  },
  {
    rule: 'RP-03',
    polarity: 'positive',
    name: 'boolean condition',
    xml: base('', cond(isNull, score(bv('float', '0')))),
  },
  {
    rule: 'RP-03',
    polarity: 'negative',
    name: 'condition that is a float',
    xml: base('', cond(bv('float', '1'), score(bv('float', '0')))),
    expect: ['not-boolean'],
  },
  {
    rule: 'EXPR-01',
    polarity: 'positive',
    name: 'typed operands',
    xml: base(
      '',
      cond(`<qti-gt>${bv('float', '1')}${bv('float', '2')}</qti-gt>`, score(bv('float', '0'))),
    ),
  },
  {
    rule: 'EXPR-01',
    polarity: 'negative',
    name: 'boolean operand of a numeric operator; wrong operand count',
    xml: base(
      '',
      score(`<qti-sum>${isNull}</qti-sum>`) +
        score(`<qti-subtract>${bv('float', '1')}</qti-subtract>`),
    ),
    expect: ['operand-type', 'operand-count'],
  },
  {
    rule: 'EXPR-01',
    polarity: 'negative',
    name: 'match of different base types',
    xml: base('', cond(`<qti-match>${v('RESPONSE')}${bv('integer', '1')}</qti-match>`)),
    expect: ['operand-mismatch'],
  },
  {
    rule: 'EXPR-03',
    polarity: 'positive',
    name: 'match on identifiers',
    xml: base(
      '',
      cond(`<qti-match>${v('RESPONSE')}<qti-correct identifier="RESPONSE"/></qti-match>`),
    ),
  },
  {
    rule: 'EXPR-03',
    polarity: 'negative',
    name: 'match on floats is a warning, on durations an error',
    xml: base(
      '',
      cond(`<qti-match>${bv('float', '1')}${bv('float', '1')}</qti-match>`) +
        cond(`<qti-match>${v('duration')}${v('duration')}</qti-match>`),
    ),
    expect: ['float-operand', 'duration-operand'],
    severities: ['warning', 'error'],
  },
  {
    rule: 'EXPR-03',
    polarity: 'negative',
    name: 'standard match template on a float or duration RESPONSE (info§2.5.1#RPTemplate)',
    xml: item(
      resp('RESPONSE', 'single', 'float', correct('3.15')) +
        outc() +
        rp('', 'template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"'),
    ),
    expect: ['float-operand'],
    severities: ['warning'],
  },
  {
    rule: 'EXPR-03',
    polarity: 'negative',
    name: 'CC2_match template on a duration RESPONSE is an error',
    xml: item(
      resp('RESPONSE', 'single', 'duration', correct('3')) +
        outc() +
        rp('', 'template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/CC2_match.xml"'),
    ),
    expect: ['duration-operand'],
    severities: ['error'],
  },
  {
    rule: 'EXPR-03',
    polarity: 'positive',
    name: 'standard match template on an identifier RESPONSE',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        outc() +
        rp('', 'template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"'),
    ),
  },
  {
    rule: 'EXPR-04',
    polarity: 'positive',
    name: 'figures 3, n 1, number-repeats 2, pattern without anchors',
    xml: base(
      '',
      score(
        `<qti-round-to rounding-mode="significantFigures" figures="3">${bv('float', '1')}</qti-round-to>`,
      ) + cond(`<qti-pattern-match pattern="[a-z]+">${bv('string', 'a')}</qti-pattern-match>`),
    ),
  },
  {
    rule: 'EXPR-04',
    polarity: 'negative',
    name: 'figures 0, index 0, repeats 0',
    xml: base(
      '',
      score(
        `<qti-round-to rounding-mode="significantFigures" figures="0">${bv('float', '1')}</qti-round-to>`,
      ) +
        score(`<qti-index n="0">${v('X')}</qti-index>`) +
        score(`<qti-repeat number-repeats="0">${bv('integer', '1')}</qti-repeat>`),
    ),
    expect: ['figures-out-of-range', 'index-out-of-range', 'repeats-out-of-range'],
  },
  {
    rule: 'EXPR-04',
    polarity: 'negative',
    name: 'anchors in pattern-match are a warning',
    xml: base(
      '',
      cond(`<qti-pattern-match pattern="^abc$">${bv('string', 'a')}</qti-pattern-match>`),
    ),
    expect: ['regex-anchor'],
    severities: ['warning'],
  },
  {
    rule: 'EXPR-04',
    polarity: 'positive',
    name: 'tolerance with an absolute mode, and an exact comparison without tolerance',
    xml: base(
      '',
      score(
        `<qti-equal tolerance-mode="absolute" tolerance="0.5">${bv('float', '1')}${bv('float', '1')}</qti-equal>`,
      ) + score(`<qti-equal>${bv('float', '1')}${bv('float', '1')}</qti-equal>`),
    ),
  },
  {
    rule: 'EXPR-04',
    polarity: 'negative',
    name: 'absolute or relative tolerance mode without a tolerance (info§5.46.2)',
    xml: base(
      '',
      score(
        `<qti-equal tolerance-mode="absolute">${bv('float', '1')}${bv('float', '1')}</qti-equal>`,
      ) +
        score(
          `<qti-equal tolerance-mode="relative">${bv('float', '1')}${bv('float', '1')}</qti-equal>`,
        ),
    ),
    expect: ['tolerance-missing', 'tolerance-missing'],
  },
  {
    rule: 'EXPR-04',
    polarity: 'negative',
    name: 'more than two tolerance values, and a negative one; a template reference is left to TPL-02',
    xml: base(
      '',
      score(
        `<qti-equal tolerance-mode="absolute" tolerance="1 2 3">${bv('float', '1')}${bv('float', '1')}</qti-equal>`,
      ) +
        score(
          `<qti-equal tolerance-mode="absolute" tolerance="-1">${bv('float', '1')}${bv('float', '1')}</qti-equal>`,
        ) +
        score(
          `<qti-equal tolerance-mode="absolute" tolerance="{T}">${bv('float', '1')}${bv('float', '1')}</qti-equal>`,
        ),
    ),
    expect: ['tolerance-count', 'tolerance-negative'],
  },
  {
    rule: 'OUTCOME-01',
    polarity: 'negative',
    name: 'normal-maximum 0 is not a positive magnitude (impl§3.5), only a warning',
    xml: item(outc('SCORE', 'float', 'single', '', 'normal-maximum="0"')),
    expect: ['maximum-not-positive'],
    severities: ['warning'],
  },
  {
    rule: 'RPT-01',
    polarity: 'positive',
    name: 'match_correct with correct response and SCORE',
    xml: base(
      '',
      '',
      'template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"',
    ).replace(
      '<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml">',
      '<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml">',
    ),
  },
  {
    rule: 'RPT-01',
    polarity: 'negative',
    name: 'map_response without mapping, and no SCORE',
    xml: item(resp() + body(choiceInt()) + rp('', 'template="map_response"')),
    expect: ['no-score', 'needs-mapping'],
  },
  {
    rule: 'RPT-01',
    polarity: 'negative',
    name: 'template without RESPONSE',
    xml: item(outc() + rp('', 'template="match_correct"')),
    expect: ['no-response'],
  },
  {
    rule: 'RPT-01',
    polarity: 'negative',
    name: 'SCORE that is not a float; match_correct without correct response',
    xml: item(resp() + outc('SCORE', 'integer') + rp('', 'template="match_correct"')),
    expect: ['score-type', 'needs-correct-response'],
  },
  {
    rule: 'RPT-01',
    polarity: 'negative',
    name: 'map_response_point on a response that is not a point',
    xml: item(resp() + outc() + rp('', 'template="map_response_point"')),
    expect: ['needs-point-area-mapping'],
  },
  {
    rule: 'RPT-01',
    polarity: 'positive',
    name: 'correct response set by template processing',
    xml: item(
      resp() +
        outc() +
        '<qti-template-processing><qti-set-correct-response identifier="RESPONSE">' +
        bv('identifier', 'A') +
        '</qti-set-correct-response></qti-template-processing>' +
        rp('', 'template="match_correct"'),
    ),
  },
  {
    rule: 'RPT-02',
    polarity: 'positive',
    name: 'template only',
    xml: base('', '', 'template="match_correct"'),
  },
  {
    rule: 'RPT-02',
    polarity: 'negative',
    name: 'template and own rules',
    xml: base('', score(bv('float', '1')), 'template="match_correct"'),
    expect: ['template-and-rules'],
    severities: ['warning'],
  },
  {
    rule: 'TPL-01',
    polarity: 'positive',
    name: 'set-template-value on a template variable',
    xml: item(
      tmpl('N') +
        '<qti-template-processing><qti-set-template-value identifier="N">' +
        bv('integer', '1') +
        '</qti-set-template-value></qti-template-processing>',
    ),
  },
  {
    rule: 'TPL-01',
    polarity: 'negative',
    name: 'set-template-value on an outcome, on an undeclared variable, and with a wrong type',
    xml: item(
      outc() +
        tmpl('N') +
        `<qti-template-processing><qti-set-template-value identifier="SCORE">${bv('float', '1')}</qti-set-template-value><qti-set-template-value identifier="NOPE">${bv('integer', '1')}</qti-set-template-value><qti-set-template-value identifier="N">${bv('float', '1')}</qti-set-template-value></qti-template-processing>`,
    ),
    expect: ['wrong-kind', 'undeclared', 'type-mismatch'],
  },
  {
    rule: 'TPL-02',
    polarity: 'positive',
    name: 'variable reference to an integer template variable; literal number',
    xml: item(
      tmpl('N') +
        `<qti-template-processing><qti-set-template-value identifier="N"><qti-random-integer min="1" max="N"/></qti-set-template-value><qti-set-template-value identifier="N"><qti-random-integer min="1" max="9"/></qti-set-template-value></qti-template-processing>`,
    ),
  },
  {
    rule: 'TPL-02',
    polarity: 'negative',
    name: 'undeclared variable, float variable for an integer attribute, container variable',
    xml: item(
      tmpl('F', 'float') +
        tmpl('M', 'integer', 'multiple') +
        `<qti-template-processing><qti-set-template-value identifier="F"><qti-random-integer min="Q" max="F"/></qti-set-template-value><qti-set-template-value identifier="F"><qti-random-integer min="M" max="9"/></qti-set-template-value></qti-template-processing>`,
    ),
    expect: ['undeclared', 'wrong-base-type', 'not-single'],
  },
  {
    rule: 'TPL-03',
    polarity: 'positive',
    name: 'a constraint directly in the template processing',
    xml: item(
      tmpl('N') +
        '<qti-template-processing><qti-set-template-value identifier="N"><qti-random-integer min="1" max="9"/></qti-set-template-value><qti-template-constraint><qti-gt><qti-variable identifier="N"/><qti-base-value base-type="integer">3</qti-base-value></qti-gt></qti-template-constraint></qti-template-processing>',
    ),
  },
  {
    rule: 'TPL-03',
    polarity: 'negative',
    name: 'a constraint inside a template-if and inside a template-else',
    xml: item(
      tmpl('N') +
        '<qti-template-processing><qti-template-condition><qti-template-if><qti-is-null><qti-variable identifier="N"/></qti-is-null><qti-template-constraint><qti-gt><qti-variable identifier="N"/><qti-base-value base-type="integer">3</qti-base-value></qti-gt></qti-template-constraint></qti-template-if><qti-template-else><qti-template-constraint><qti-gt><qti-variable identifier="N"/><qti-base-value base-type="integer">3</qti-base-value></qti-gt></qti-template-constraint></qti-template-else></qti-template-condition></qti-template-processing>',
    ),
    expect: ['nested', 'nested'],
  },
  {
    rule: 'TPL-03',
    polarity: 'deviation',
    name: 'a constraint may occur anywhere directly in the template processing, also after a condition (info§5.150)',
    xml: item(
      tmpl('N') +
        '<qti-template-processing><qti-template-condition><qti-template-if><qti-is-null><qti-variable identifier="N"/></qti-is-null><qti-set-template-value identifier="N"><qti-random-integer min="1" max="9"/></qti-set-template-value></qti-template-if></qti-template-condition><qti-template-constraint><qti-gt><qti-variable identifier="N"/><qti-base-value base-type="integer">3</qti-base-value></qti-gt></qti-template-constraint></qti-template-processing>',
    ),
  },
  {
    rule: 'FB-01',
    polarity: 'positive',
    name: 'feedback outcome that is set',
    xml: item(
      outc('F', 'identifier') +
        body(
          '<qti-feedback-block outcome-identifier="F" identifier="a" show-hide="show"><qti-content-body><p>x</p></qti-content-body></qti-feedback-block>',
        ) +
        rp(setOut('F', bv('identifier', 'a'))),
    ),
  },
  {
    rule: 'FB-01',
    polarity: 'negative',
    name: 'feedback outcome that is never set, and one set to another identifier',
    xml: item(
      outc('F', 'identifier') +
        outc('G', 'identifier') +
        body(
          '<qti-feedback-block outcome-identifier="F" identifier="a" show-hide="show"><qti-content-body><p>x</p></qti-content-body></qti-feedback-block><qti-feedback-block outcome-identifier="G" identifier="a" show-hide="show"><qti-content-body><p>x</p></qti-content-body></qti-feedback-block>',
        ) +
        rp(setOut('G', bv('identifier', 'b'))),
    ),
    expect: ['never-set', 'identifier-never-set'],
    severities: ['warning', 'warning'],
  },
  {
    rule: 'FB-01',
    polarity: 'positive',
    name: 'a mark appended with qti-multiple(FEEDBACK, base-value) counts as set (ADR 0029 2b)',
    xml: item(
      outc('FEEDBACK', 'identifier', 'multiple') +
        body(
          '<qti-feedback-block outcome-identifier="FEEDBACK" identifier="Q1_RIGHT" show-hide="show"><qti-content-body><p>x</p></qti-content-body></qti-feedback-block>',
        ) +
        rp(
          setOut(
            'FEEDBACK',
            '<qti-multiple><qti-variable identifier="FEEDBACK"/><qti-base-value base-type="identifier">Q1_RIGHT</qti-base-value></qti-multiple>',
          ),
        ),
    ),
  },
  {
    rule: 'FB-01',
    polarity: 'positive',
    name: 'a container with a non-constant operand cannot be judged statically',
    xml: item(
      outc('FEEDBACK', 'identifier', 'multiple') +
        body(
          '<qti-feedback-block outcome-identifier="FEEDBACK" identifier="Q1_RIGHT" show-hide="show"><qti-content-body><p>x</p></qti-content-body></qti-feedback-block>',
        ) +
        rp(
          setOut(
            'FEEDBACK',
            '<qti-multiple><qti-variable identifier="FEEDBACK"/><qti-variable identifier="OTHER"/></qti-multiple>',
          ),
        ),
    ),
  },
  {
    rule: 'FB-01',
    polarity: 'negative',
    name: 'a mark that is never appended: only other marks are set through qti-multiple',
    xml: item(
      outc('FEEDBACK', 'identifier', 'multiple') +
        body(
          '<qti-feedback-block outcome-identifier="FEEDBACK" identifier="Q1_RIGHT" show-hide="show"><qti-content-body><p>x</p></qti-content-body></qti-feedback-block>',
        ) +
        rp(
          setOut(
            'FEEDBACK',
            '<qti-multiple><qti-variable identifier="FEEDBACK"/><qti-base-value base-type="identifier">Q1_WRONG</qti-base-value></qti-multiple>',
          ),
        ),
    ),
    expect: ['identifier-never-set'],
    severities: ['warning'],
  },
  {
    rule: 'ADAPT-01',
    polarity: 'positive',
    name: 'adaptive item that completes',
    xml: item(
      outc('completionStatus', 'identifier').replace(
        '<qti-outcome-declaration',
        '<qti-outcome-declaration',
      ) + rp(setOut('completionStatus', bv('identifier', 'completed'))),
      'adaptive="true"',
    ),
  },
  {
    rule: 'ADAPT-01',
    polarity: 'negative',
    name: 'adaptive item that never completes',
    xml: item(outc() + rp(score(bv('float', '1'))), 'adaptive="true"'),
    expect: ['no-completed'],
    severities: ['warning'],
  },
  {
    rule: 'TPL-04',
    polarity: 'positive',
    name: 'a template variable and constants are read',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        outc() +
        tmpl('N') +
        body(choiceInt()) +
        '<qti-template-processing><qti-set-template-value identifier="N"><qti-sum><qti-variable identifier="N"/><qti-base-value base-type="integer">1</qti-base-value></qti-sum></qti-set-template-value></qti-template-processing>',
    ),
  },
  {
    rule: 'TPL-04',
    polarity: 'negative',
    name: 'response, outcome, context and built-in variables, and a mapping, are read',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        outc() +
        tmpl('N') +
        body(choiceInt()) +
        '<qti-template-processing><qti-set-template-value identifier="N"><qti-sum><qti-variable identifier="SCORE"/><qti-variable identifier="RESPONSE"/><qti-variable identifier="QTI_CONTEXT"/><qti-variable identifier="numAttempts"/><qti-map-response identifier="RESPONSE"/></qti-sum></qti-set-template-value></qti-template-processing>',
    ),
    expect: [
      'not-a-template-variable',
      'not-a-template-variable',
      'not-a-template-variable',
      'not-a-template-variable',
      'not-a-template-variable',
    ],
  },
  {
    rule: 'TPL-04',
    polarity: 'negative',
    name: 'an attribute reference to a response or outcome variable, and in a pattern (info§9.3.1/9.3.3/9.3.4)',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        outc() +
        tmpl('N') +
        body(choiceInt()) +
        '<qti-template-processing><qti-set-template-value identifier="N"><qti-random-integer min="SCORE" max="RESPONSE"/></qti-set-template-value><qti-set-template-value identifier="N"><qti-pattern-match pattern="{numAttempts}x"><qti-base-value base-type="string">a</qti-base-value></qti-pattern-match></qti-set-template-value></qti-template-processing>',
    ),
    expect: ['not-a-template-variable', 'not-a-template-variable', 'not-a-template-variable'],
  },
  {
    rule: 'TPL-04',
    polarity: 'positive',
    name: 'near miss: attribute references to template variables, a number, and an undeclared name (TPL-02)',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        outc() +
        tmpl('N') +
        tmpl('M') +
        body(choiceInt()) +
        '<qti-template-processing><qti-set-template-value identifier="N"><qti-random-integer min="M" max="9"/></qti-set-template-value><qti-set-template-value identifier="N"><qti-pattern-match pattern="{M}x"><qti-base-value base-type="string">a</qti-base-value></qti-pattern-match></qti-set-template-value><qti-set-template-value identifier="N"><qti-random-integer min="GONE" max="9"/></qti-set-template-value></qti-template-processing>',
    ),
  },
  {
    rule: 'TPL-04',
    polarity: 'positive',
    name: 'near miss: the same attribute reference to an outcome outside template processing',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        outc() +
        body(choiceInt()) +
        '<qti-response-processing><qti-set-outcome-value identifier="SCORE"><qti-round-to figures="SCORE"><qti-base-value base-type="float">1.5</qti-base-value></qti-round-to></qti-set-outcome-value></qti-response-processing>',
    ),
  },
  {
    rule: 'TPL-04',
    polarity: 'deviation',
    name: 'an undeclared variable is DECL-03, and qti-correct is not reported (info§6.50 does not say)',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        outc() +
        tmpl('N') +
        body(choiceInt()) +
        '<qti-template-processing><qti-set-template-value identifier="N"><qti-sum><qti-variable identifier="UNKNOWN"/><qti-correct identifier="RESPONSE"/></qti-sum></qti-set-template-value></qti-template-processing>',
    ),
  },
];
