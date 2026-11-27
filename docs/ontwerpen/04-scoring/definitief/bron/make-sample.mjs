// Writes samples/every-expression.xml: an item whose custom response processing uses every one of the
// 64 expressions (spec-brief §4, groups A–G), every rule kind, all four declaration kinds, both lookup
// tables and xi:include. The rules are written as formulas here and turned into QTI with fn.js and
// model.js (the same code as the prototype); the prototype then *reads* the XML like any other file.
// Groups F (test level) and G (custom operator) are valid XML but give EXPR-02 / an extension warning.
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ctx = {};
vm.runInNewContext(readFileSync(path.join(here, 'fn.js'), 'utf8') + readFileSync(path.join(here, 'model.js'), 'utf8') + '\n;this.api = { parseFormula, exprXml, rulesXml };', ctx);
const { parseFormula, rulesXml } = ctx.api;
const strip = (n) => { delete n.s; delete n.e; delete n.paren; delete n.atSpan; delete n.fs; delete n.fe; delete n.idSpan; n.k.forEach(strip); return n; };
const F = (src) => strip(parseFormula(src));
let u = 0; const id = () => 'g' + u++;
const set = (o, src) => ({ u: id(), t: 'set', id: o, x: F(src) });
const frag = (...rules) => ({ u: id(), t: 'frag', rules });
const iff = (...br) => ({ u: id(), t: 'cond', br: br.map(([t, src, rules]) => ({ u: id(), t, x: src ? F(src) : null, rules })) });
const custom = { q: 'custom-operator', a: { class: 'org.example.Bonus' }, k: [], raw: '<qti-custom-operator xmlns:ex="https://example.org/qti-ext" class="org.example.Bonus" ex:mode="generous"><qti-variable identifier="OUT_FLOAT"/></qti-custom-operator>' };

const rules = [
  frag( // A — values
    set('SCORE', 'POINTS(RESPONSE_1)'),
    iff(['if', 'NOT(ISNULL(RESPONSE_4))', [set('SCORE', 'SCORE + AREAPOINTS(RESPONSE_4)')]]),
    set('OUT_FLOAT', 'RAND(min: 0, max: T_X) + PI() * E()'),
    set('OUT_INT', 'RANDBETWEEN(min: 1, max: T_N, step: 1)'),
    set('OUT_LIST', 'LIST(CORRECT(RESPONSE_1), DEFAULT(OUT_LIST))'),
    set('OUT_BOOL', 'AND(ISNULL(NULL()), VALUE("A B", pair) = VALUE("B A", pair))'),
  ),
  frag( // B — logic, with else-if and else
    iff(['if', 'AND(OR(OUT_BOOL, NOT(OUT_BOOL)), ANYN(TRUE, FALSE, OUT_BOOL, min: 1, max: 2))', [set('OUT_STR', '"logic"')]],
      ['else-if', 'OUT_BOOL', [set('OUT_STR', '"else-if"')]],
      ['else', null, [set('OUT_STR', '""')]]),
  ),
  frag( // C — compare
    set('OUT_BOOL', 'AND(EQUAL(CORRECT(RESPONSE_3), RESPONSE_3, tolerance-mode: absolute, tolerance: 0.5), EQUALROUNDED(RESPONSE_3, 3.5, rounding-mode: decimalPlaces, figures: 1), RESPONSE_3 < 4.0, RESPONSE_3 <= 4.0, RESPONSE_3 > 1.0, RESPONSE_3 >= 1.0, DURATIONLT(duration, VALUE("600", duration)), DURATIONGTE(duration, VALUE("0", duration)), STRINGMATCH(RESPONSE_2, "Paris", case-sensitive: false), PARTOF("ar", RESPONSE_2, case-sensitive: false), PATTERNMATCH(RESPONSE_2, pattern: "[A-Z][a-z]+"), INSIDE(RESPONSE_4, shape: circle, coords: "100,80,30"), RESPONSE_1 = CORRECT(RESPONSE_1))'),
  ),
  frag( // D — arithmetic
    set('OUT_INT', 'QUOTIENT(7, 2) + MOD(7, 2) + ROUND(2.5) + TRUNC(-2.7) + GCD(12, 18) + LCM(4, 6) + SIGN(-3.0) + FLOOR(2.7) + CEILING(2.1)'),
    set('OUT_FLOAT', 'TOFLOAT(OUT_INT) * 2.0 - 1.0 / 4.0 + 2.0 ^ 3.0'),
    set('OUT_TRIG', 'SUM(SIN(0.5), COS(0.5), TAN(0.5), SEC(0.5), CSC(0.5), COT(0.5), ASIN(0.5), ACOS(0.5), ATAN(0.5), ATAN2(1.0, 2.0), ASEC(2.0), ACSC(2.0), ACOT(2.0), SINH(0.5), COSH(0.5), TANH(0.5), SECH(0.5), CSCH(0.5), COTH(0.5), LOG(100.0), LN(E()), EXP(1.0), ABS(-2.0), DEGREES(PI()), RADIANS(180.0))'),
    set('OUT_FLOAT', 'AVERAGE(LIST(1.0, 2.0, 3.0)) + VAR.S(LIST(1.0, 2.0, 3.0)) + STDEV.S(LIST(1.0, 2.0, 3.0)) + VAR.P(LIST(1.0, 2.0, 3.0)) + STDEV.P(LIST(1.0, 2.0, 3.0))'),
    set('OUT_FLOAT', 'ROUNDTO(MIN(OUT_FLOAT, 10.0) + MAX(0.0, OUT_FLOAT), rounding-mode: significantFigures, figures: 3)'),
  ),
  frag( // E — lists
    set('OUT_ORD', 'ORDEREDLIST(3, 1, 2)'),
    set('OUT_ORD', 'REPEAT(INDEX(OUT_ORD, n: 1), 4, number-repeats: 2)'),
    set('OUT_INT', 'COUNT(OUT_LIST) + COUNT(OUT_ORD)'),
    set('OUT_BOOL', 'AND(ISIN(#MARS, OUT_LIST), CONTAINS(OUT_LIST, LIST(#MARS)), ISNULL(REMOVE(#MARS, LIST(#MARS))))'),
    set('OUT_ID', 'PICK(OUT_LIST)'),
    set('OUT_STR', 'FIELD(QTI_CONTEXT, field-identifier: candidateIdentifier)'),
    set('OUT_STR', 'CTX_SCHOOL'),
  ),
  frag( // F — test level only (EXPR-02 in an item)
    set('OUT_INT', 'NUMBERCORRECT() + NUMBERINCORRECT(section-identifier: S1) + NUMBERPRESENTED(include-category: core) + NUMBERRESPONDED(exclude-category: extra) + NUMBERSELECTED()'),
    set('OUT_FLOATS', 'LIST(OUTCOMEMAX(outcome-identifier: SCORE), OUTCOMEMIN(outcome-identifier: SCORE, weight-identifier: W), TESTVARIABLES(variable-identifier: SCORE, base-type: float), VARIABLE(SCORE, weight-identifier: W))'),
  ),
  frag( // G — extension
    { u: id(), t: 'set', id: 'OUT_FLOAT', x: custom },
  ),
  { u: id(), t: 'lookup', id: 'GRADE', x: F('SCORE') },
  { u: id(), t: 'lookup', id: 'LEVEL', x: F('OUT_INT') },
  { u: id(), t: 'include', raw: '<xi:include href="rules/shared-feedback.xml"/>' },
  iff(['if', 'OUT_BOOL', [{ u: id(), t: 'exit' }]]),
  set('OUT_STR', '"not reached when OUT_BOOL is true"'),
];

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" xmlns:xi="http://www.w3.org/2001/XInclude"
    xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
    xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd"
    identifier="every-expression" title="Every expression (reference)"
    adaptive="false" time-dependent="false" xml:lang="en">
  <qti-context-declaration identifier="CTX_SCHOOL" cardinality="single" base-type="string">
    <qti-default-value>
      <qti-value>Unknown school</qti-value>
    </qti-default-value>
  </qti-context-declaration>
  <qti-response-declaration identifier="RESPONSE_1" cardinality="multiple" base-type="identifier">
    <qti-default-value interpretation="Mars is ticked when the item opens">
      <qti-value>MARS</qti-value>
    </qti-default-value>
    <qti-correct-response interpretation="The two planets">
      <qti-value>MARS</qti-value>
      <qti-value>VENUS</qti-value>
    </qti-correct-response>
    <qti-mapping default-value="0" lower-bound="0" upper-bound="2">
      <qti-map-entry map-key="MARS" mapped-value="1"/>
      <qti-map-entry map-key="VENUS" mapped-value="1"/>
      <qti-map-entry map-key="MOON" mapped-value="-1"/>
    </qti-mapping>
  </qti-response-declaration>
  <qti-response-declaration identifier="RESPONSE_2" cardinality="single" base-type="string">
    <qti-correct-response>
      <qti-value>Paris</qti-value>
    </qti-correct-response>
    <qti-mapping default-value="0">
      <qti-map-entry map-key="Paris" mapped-value="1" case-sensitive="true"/>
      <qti-map-entry map-key="paris" mapped-value="0.5" case-sensitive="true"/>
    </qti-mapping>
  </qti-response-declaration>
  <qti-response-declaration identifier="RESPONSE_3" cardinality="single" base-type="float">
    <qti-correct-response>
      <qti-value>3.5</qti-value>
    </qti-correct-response>
  </qti-response-declaration>
  <qti-response-declaration identifier="RESPONSE_4" cardinality="single" base-type="point">
    <qti-correct-response>
      <qti-value>168 132</qti-value>
    </qti-correct-response>
    <qti-area-mapping default-value="0" lower-bound="0" upper-bound="1">
      <qti-area-map-entry shape="circle" coords="168,132,16" mapped-value="1"/>
      <qti-area-map-entry shape="poly" coords="130,110,220,110,220,170,130,170" mapped-value="0.5"/>
      <qti-area-map-entry shape="ellipse" coords="104,140,20,12" mapped-value="0"/>
      <qti-area-map-entry shape="default" coords="0,0,100%,100%" mapped-value="0"/>
    </qti-area-mapping>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-minimum="0" normal-maximum="3">
    <qti-default-value>
      <qti-value>0</qti-value>
    </qti-default-value>
  </qti-outcome-declaration>
  <qti-outcome-declaration identifier="MAXSCORE" cardinality="single" base-type="float">
    <qti-default-value>
      <qti-value>3</qti-value>
    </qti-default-value>
  </qti-outcome-declaration>
  <qti-outcome-declaration identifier="GRADE" cardinality="single" base-type="float" view="candidate tutor" interpretation="Grade from 1 to 10" long-interpretation="https://example.org/grading-scale" normal-minimum="1" normal-maximum="10" mastery-value="5.5">
    <qti-default-value interpretation="No grade yet">
      <qti-value>1</qti-value>
    </qti-default-value>
    <qti-interpolation-table default-value="1">
      <qti-interpolation-table-entry source-value="3" target-value="10"/>
      <qti-interpolation-table-entry source-value="2" target-value="7"/>
      <qti-interpolation-table-entry source-value="1" include-boundary="false" target-value="4"/>
    </qti-interpolation-table>
  </qti-outcome-declaration>
  <qti-outcome-declaration identifier="LEVEL" cardinality="single" base-type="float">
    <qti-match-table default-value="0">
      <qti-match-table-entry source-value="1" target-value="float"/>
    </qti-match-table>
  </qti-outcome-declaration>
  <qti-outcome-declaration identifier="ESSAY_SCORE" cardinality="single" base-type="float" view="scorer" external-scored="human" normal-maximum="2" variable-identifier-ref="RESPONSE_2"/>
  <qti-outcome-declaration identifier="OUT_BOOL" cardinality="single" base-type="boolean" view="author"/>
  <qti-outcome-declaration identifier="OUT_INT" cardinality="single" base-type="integer" view="author"/>
  <qti-outcome-declaration identifier="OUT_FLOAT" cardinality="single" base-type="float" view="author"/>
  <qti-outcome-declaration identifier="OUT_TRIG" cardinality="single" base-type="float" view="author"/>
  <qti-outcome-declaration identifier="OUT_STR" cardinality="single" base-type="string" view="author"/>
  <qti-outcome-declaration identifier="OUT_ID" cardinality="single" base-type="identifier" view="author"/>
  <qti-outcome-declaration identifier="OUT_LIST" cardinality="multiple" base-type="identifier" view="author">
    <qti-default-value>
      <qti-value>MARS</qti-value>
    </qti-default-value>
  </qti-outcome-declaration>
  <qti-outcome-declaration identifier="OUT_ORD" cardinality="ordered" base-type="integer" view="author"/>
  <qti-outcome-declaration identifier="OUT_FLOATS" cardinality="multiple" base-type="float" view="author"/>
  <qti-outcome-declaration identifier="OUT_REC" cardinality="record" view="author"/>
  <qti-template-declaration identifier="T_N" cardinality="single" base-type="integer" param-variable="true">
    <qti-default-value>
      <qti-value>6</qti-value>
    </qti-default-value>
  </qti-template-declaration>
  <qti-template-declaration identifier="T_X" cardinality="single" base-type="float" math-variable="true">
    <qti-default-value>
      <qti-value>1.5</qti-value>
    </qti-default-value>
  </qti-template-declaration>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE_1" max-choices="0">
      <qti-prompt>Which of these are planets?</qti-prompt>
      <qti-simple-choice identifier="MARS">Mars</qti-simple-choice>
      <qti-simple-choice identifier="MOON">The Moon</qti-simple-choice>
      <qti-simple-choice identifier="VENUS">Venus</qti-simple-choice>
    </qti-choice-interaction>
    <p>The capital of France is <qti-text-entry-interaction response-identifier="RESPONSE_2" expected-length="10"/>.</p>
    <p>Half of 7 is <qti-text-entry-interaction response-identifier="RESPONSE_3" expected-length="4"/>.</p>
    <qti-select-point-interaction response-identifier="RESPONSE_4" max-choices="1">
      <qti-prompt>Click on Utrecht.</qti-prompt>
      <img src="media/map.svg" alt="Outline map of the Netherlands with dots for five cities, without names" width="320" height="240"/>
    </qti-select-point-interaction>
  </qti-item-body>
  <qti-response-processing>
${rulesXml(rules, '    ')}
  </qti-response-processing>
</qti-assessment-item>
`;
const out = path.join(here, 'samples', 'every-expression.xml');
if (process.argv.includes('--check')) { if (readFileSync(out, 'utf8') !== xml) { console.error('every-expression.xml differs: run node make-sample.mjs'); process.exit(1); } console.log('every-expression.xml matches'); }
else { writeFileSync(out, xml); console.log('wrote ' + path.relative(process.cwd(), out)); }
