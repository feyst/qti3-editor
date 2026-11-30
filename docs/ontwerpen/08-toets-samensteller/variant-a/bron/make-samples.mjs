// Writes the sample package: samples/items/item-01.xml … item-60.xml (one-question choice items with SCORE and
// MAXSCORE as ADR 0029 writes them), samples/new-test.xml (the start of path 1) and samples/big-test.xml (60 items
// in 6 sections, for the scale requirement). `--check` fails when the files differ.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const NS = 'xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"\n    xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"\n    xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd"';
const topics = [['Fractions', 'arithmetic'], ['Percentages', 'arithmetic'], ['Area', 'geometry'], ['Angles', 'geometry'], ['Graphs', 'statistics'], ['Averages', 'statistics']];
const Q = [];
for (let i = 1; i <= 60; i++) {
  const [topic, cat] = topics[(i - 1) % 6];
  const a = 2 + (i % 7), b = 3 + (i % 5);
  const ok = a * b;
  Q.push({ id: `item-${String(i).padStart(2, '0')}`, title: `${topic} ${Math.ceil(i / 6)}`, cat, q: `What is ${a} × ${b}?`, choices: [ok - 1, ok, ok + 2], correct: 'B' });
}
const item = (q) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item ${NS}
    identifier="${q.id}" title="${q.title}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response>
      <qti-value>${q.correct}</qti-value>
    </qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1">
    <qti-default-value>
      <qti-value>0</qti-value>
    </qti-default-value>
  </qti-outcome-declaration>
  <qti-outcome-declaration identifier="MAXSCORE" cardinality="single" base-type="float">
    <qti-default-value>
      <qti-value>1</qti-value>
    </qti-default-value>
  </qti-outcome-declaration>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>${q.q}</qti-prompt>
${q.choices.map((c, i) => `      <qti-simple-choice identifier="${'ABC'[i]}">${c}</qti-simple-choice>`).join('\n')}
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>
`;
const ref = (q, ind, extra = '') => `${ind}<qti-assessment-item-ref identifier="${q.id}" href="items/${q.id}.xml" category="${q.cat}"${extra}/>`;
const newTest = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test ${NS}
    identifier="mixed-practice" title="Mixed practice" tool-name="QTI 3 Editor" tool-version="0.1">
  <qti-test-part identifier="part-1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true"/>
  </qti-test-part>
</qti-assessment-test>
`;
const big = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test ${NS}
    identifier="year-test" title="Year test (60 items)" tool-name="QTI 3 Editor" tool-version="0.1">
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">
    <qti-default-value>
      <qti-value>0</qti-value>
    </qti-default-value>
  </qti-outcome-declaration>
  <qti-time-limits max-time="5400"/>
  <qti-test-part identifier="part-1" navigation-mode="nonlinear" submission-mode="individual">
    <qti-item-session-control max-attempts="1" allow-review="true"/>
${topics.map(([t], s) => `    <qti-assessment-section identifier="S${s + 1}" title="${t}" visible="true">${s % 2 ? '\n      <qti-selection select="6"/>\n      <qti-ordering shuffle="true"/>' : ''}
${Q.filter((_, i) => i % 6 === s).map((q) => ref(q, '      ')).join('\n')}
    </qti-assessment-section>`).join('\n')}
  </qti-test-part>
  <qti-outcome-processing>
    <qti-set-outcome-value identifier="SCORE">
      <qti-sum>
        <qti-test-variables variable-identifier="SCORE"/>
      </qti-sum>
    </qti-set-outcome-value>
  </qti-outcome-processing>
</qti-assessment-test>
`;
const files = { 'samples/new-test.xml': newTest, 'samples/big-test.xml': big, ...Object.fromEntries(Q.map((q) => [`samples/items/${q.id}.xml`, item(q)])) };
mkdirSync(path.join(here, 'samples/items'), { recursive: true });
let bad = 0;
for (const [f, x] of Object.entries(files)) { const p = path.join(here, f); if (process.argv.includes('--check')) { let cur = ''; try { cur = readFileSync(p, 'utf8'); } catch { /* missing */ } if (cur !== x) { console.error('differs: ' + f); bad++; } } else writeFileSync(p, x); }
console.log(process.argv.includes('--check') ? (bad ? `${bad} sample(s) differ: run node make-samples.mjs` : 'samples match') : `wrote ${Object.keys(files).length} samples`);
process.exit(bad ? 1 : 0);
