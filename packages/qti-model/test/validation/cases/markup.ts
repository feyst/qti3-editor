import {
  body,
  choiceInt,
  correct,
  item,
  itemRef,
  outc,
  part,
  resp,
  rp,
  section,
  setOut,
  bv,
  test,
  tmpl,
  type RuleCase,
} from '../builders';

const inBody = (inner: string): string => item(body(inner));
const table = (inner: string): string =>
  `<table>${inner}<tbody><tr><td>x</td></tr></tbody></table>`;
const rubric = (view: string): string =>
  `<qti-rubric-block view="${view}"><qti-content-body><p>r</p></qti-content-body></qti-rubric-block>`;
const sec = (inner: string): string => section(inner + itemRef('a'));

export const markupCases: RuleCase[] = [
  // TABLE-01
  {
    rule: 'TABLE-01',
    polarity: 'negative',
    name: 'col and colgroup directly in one table',
    xml: inBody(table('<col/><colgroup><col/></colgroup>')),
    expect: ['col-and-colgroup'],
  },
  {
    rule: 'TABLE-01',
    polarity: 'positive',
    name: 'only colgroup elements, or only col elements',
    xml: inBody(
      table('<colgroup><col/></colgroup><colgroup span="2"/>') + table('<col span="2"/><col/>'),
    ),
  },
  {
    rule: 'TABLE-01',
    polarity: 'negative',
    name: 'a span of zero or less on col and colgroup',
    xml: inBody(table('<col span="0"/>') + table('<colgroup span="-1"/>')),
    expect: ['span-not-positive', 'span-not-positive'],
  },
  {
    rule: 'TABLE-01',
    polarity: 'negative',
    name: 'a colgroup with a span and col elements',
    xml: inBody(table('<colgroup span="2"><col/></colgroup>')),
    expect: ['span-with-cols'],
  },
  {
    rule: 'TABLE-01',
    polarity: 'deviation',
    name: 'a colgroup with a span and no col elements is allowed (info§5.32)',
    xml: inBody(table('<colgroup span="3"/>')),
  },
  {
    rule: 'TABLE-01',
    polarity: 'negative',
    name: 'a cell with a colspan or rowspan below 1 is a warning (info§5.140.5, info§5.140.6, ADR 0066)',
    xml: inBody(
      '<table><tbody><tr><td colspan="0">a</td><th rowspan="-1">b</th></tr></tbody></table>',
    ),
    expect: ['cell-span-not-positive', 'cell-span-not-positive'],
  },
  {
    rule: 'TABLE-01',
    polarity: 'positive',
    name: 'a cell span of 1, or one above 12, is not reported (ADR 0066)',
    xml: inBody(
      '<table><tbody><tr><td colspan="1" rowspan="1">a</td><td colspan="13">b</td></tr></tbody></table>',
    ),
  },
  // AUTH-23
  {
    rule: 'AUTH-23',
    polarity: 'negative',
    name: 'an empty header cell in a table with column headers only',
    xml: inBody(
      '<table><thead><tr><th></th><th>b</th></tr></thead><tbody><tr><td>x</td><td>y</td></tr></tbody></table>',
    ),
    expect: ['empty-header-cell'],
  },
  {
    rule: 'AUTH-23',
    polarity: 'positive',
    name: 'header cells with text',
    xml: inBody(
      '<table><thead><tr><th>a</th><th>b</th></tr></thead><tbody><tr><td>x</td><td>y</td></tr></tbody></table>',
    ),
  },
  // AUTH-24
  {
    rule: 'AUTH-24',
    polarity: 'negative',
    name: 'a choice interaction inside a figcaption',
    xml: inBody(
      '<figure><img src="a.png" alt="a"/><figcaption><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice></qti-choice-interaction></figcaption></figure>',
    ),
    expect: ['question-in-caption'],
  },
  {
    rule: 'AUTH-24',
    polarity: 'positive',
    name: 'a figcaption with text',
    xml: inBody('<figure><img src="a.png" alt="a"/><figcaption>Tide</figcaption></figure>'),
  },
  // TABLE-02
  {
    rule: 'TABLE-02',
    polarity: 'positive',
    name: 'headers that are th ids of the same table',
    xml: inBody(
      '<table><tbody><tr><th id="h1">a</th><th id="h2">b</th></tr><tr><td headers="h1 h2">x</td></tr></tbody></table>',
    ),
  },
  {
    rule: 'TABLE-02',
    polarity: 'negative',
    name: 'a header that no th has, a th of another table, and a token twice',
    xml: inBody(
      '<table><tbody><tr><th id="h1">a</th></tr><tr><td headers="zz">x</td><td headers="h1 h1">y</td></tr></tbody></table>' +
        '<table><tbody><tr><td headers="h1">z</td></tr></tbody></table>',
    ),
    expect: ['no-header-cell', 'duplicate-token', 'no-header-cell'],
  },
  {
    rule: 'TABLE-02',
    polarity: 'positive',
    name: 'a th may name itself as its header',
    xml: inBody('<table><tbody><tr><th id="h1" headers="h1">a</th></tr></tbody></table>'),
  },
  // MEDIA-01
  {
    rule: 'MEDIA-01',
    polarity: 'negative',
    name: 'empty src or poster on audio, video, source and track',
    xml: inBody(
      '<audio src=" "/><video src="v.mp4" poster=""/><video><source src=""/><track src=""/></video>',
    ),
    expect: ['empty-url', 'empty-url', 'empty-url', 'empty-url'],
  },
  {
    rule: 'MEDIA-01',
    polarity: 'negative',
    name: 'a source in audio without src',
    xml: inBody('<audio><source type="audio/mpeg"/></audio>'),
    expect: ['missing-src'],
  },
  {
    rule: 'MEDIA-01',
    polarity: 'positive',
    name: 'full addresses, no poster, and a source in a picture with srcset and no src',
    xml: inBody(
      '<audio src="a.mp3"/><video src="v.mp4"><source src="v.webm"/><track src="t.vtt" kind="captions"/></video><picture><source srcset="a.png"/><img src="b.png" alt="x"/></picture>',
    ),
  },
  // TRACK-01
  {
    rule: 'TRACK-01',
    polarity: 'negative',
    name: 'subtitles without srclang',
    xml: inBody('<video src="v.mp4"><track src="t.vtt" kind="subtitles"/></video>'),
    expect: ['subtitles-without-srclang'],
    severities: ['error'],
  },
  {
    rule: 'TRACK-01',
    polarity: 'negative',
    name: 'no kind and no srclang: the default kind is subtitles in HTML, a warning',
    xml: inBody('<video src="v.mp4"><track src="t.vtt"/></video>'),
    expect: ['default-kind-without-srclang'],
    severities: ['warning'],
  },
  {
    rule: 'TRACK-01',
    polarity: 'positive',
    name: 'subtitles with srclang, and captions without',
    xml: inBody(
      '<video src="v.mp4"><track src="t.vtt" kind="subtitles" srclang="en"/><track src="c.vtt" kind="captions"/></video>',
    ),
  },
  // LANG-02
  {
    rule: 'LANG-02',
    polarity: 'negative',
    name: 'a lang that is not BCP 47, an xml:lang with a lone singleton, and a bad or empty srclang',
    xml: inBody(
      '<p lang="en_US">a</p><p xml:lang="abcdefgh-x">b</p><video src="v.mp4"><track src="t.vtt" srclang=""/><track src="u.vtt" srclang="en_US"/></video>',
    ),
    expect: ['not-bcp47', 'not-bcp47', 'not-bcp47', 'not-bcp47'],
  },
  {
    rule: 'LANG-02',
    polarity: 'positive',
    name: 'well-formed tags, an empty lang, and an xml:lang that the XSD already rejects',
    xml: inBody(
      '<p lang="nl">a</p><p xml:lang="en-GB">b</p><p lang="zh-Hant-TW">c</p><p lang="x-private">d</p><p lang="i-klingon">e</p><p lang="de-DE-1996">f</p><p lang="">g</p><p xml:lang="en_US">h</p><video src="v.mp4"><track src="t.vtt" srclang="fr"/></video>',
    ),
  },
  // BDO-01
  {
    rule: 'BDO-01',
    polarity: 'negative',
    name: 'bdo without dir and with dir auto',
    xml: inBody('<p><bdo>a</bdo><bdo dir="auto">b</bdo></p>'),
    expect: ['missing-dir', 'auto-dir'],
  },
  {
    rule: 'BDO-01',
    polarity: 'positive',
    name: 'bdo with ltr and rtl',
    xml: inBody('<p><bdo dir="ltr">a</bdo><bdo dir="rtl">b</bdo></p>'),
  },
  {
    rule: 'BDO-01',
    polarity: 'deviation',
    name: 'a bdo without dir is XSD-valid (the default is auto) but the spec wants ltr or rtl',
    xml: inBody('<p><bdo>a</bdo></p>'),
    expect: ['missing-dir'],
  },
  // PAT-01
  {
    rule: 'PAT-01',
    polarity: 'negative',
    name: 'pattern-mask and pattern that are not XML Schema regular expressions',
    xml: item(
      body(
        '<qti-text-entry-interaction response-identifier="R" pattern-mask="[a-"/><qti-extended-text-interaction response-identifier="R2" pattern-mask="a{2,1}"/>',
      ) + rp('<qti-pattern-match pattern="(ab"><qti-variable identifier="R"/></qti-pattern-match>'),
    ),
    expect: ['invalid-regex', 'invalid-regex', 'invalid-regex'],
  },
  {
    rule: 'PAT-01',
    polarity: 'negative',
    name: 'an unknown escape and a repeat of nothing',
    xml: inBody(
      '<qti-text-entry-interaction response-identifier="R" pattern-mask="\\q"/><qti-text-entry-interaction response-identifier="R2" pattern-mask="a**"/>',
    ),
    expect: ['invalid-regex', 'invalid-regex'],
  },
  {
    rule: 'PAT-01',
    polarity: 'positive',
    name: 'valid XML Schema expressions: class subtraction, ^ and $ as characters, \\i, categories, and variable references',
    xml: item(
      body(
        '<qti-text-entry-interaction response-identifier="R" pattern-mask="[a-z-[aeiou]]+"/><qti-text-entry-interaction response-identifier="R2" pattern-mask="^\\d{3}\\p{L}|\\i\\c*$"/>',
      ) +
        rp(
          '<qti-pattern-match pattern="{N}"><qti-variable identifier="R"/></qti-pattern-match><qti-pattern-match pattern="a{N}b"><qti-variable identifier="R"/></qti-pattern-match>',
        ),
    ),
  },
  // RUBRIC-02
  {
    rule: 'RUBRIC-02',
    polarity: 'negative',
    name: 'an empty view on a rubric block of a test and of a test part: error',
    xml: test(rubric('') + part(rubric('') + sec(''))),
    expect: ['no-view', 'no-view'],
    severities: ['error', 'error'],
  },
  {
    rule: 'RUBRIC-02',
    polarity: 'deviation',
    name: 'an empty view on a rubric block of a section: only a warning, the spec does not say it there',
    xml: test(part(sec(rubric('')))),
    expect: ['no-view-nested'],
    severities: ['warning'],
  },
  {
    rule: 'RUBRIC-02',
    polarity: 'positive',
    name: 'a rubric block with a role',
    xml: test(rubric('candidate') + part(rubric('scorer tutor') + sec(rubric('author')))),
  },
  // DECL-04
  {
    rule: 'DECL-04',
    polarity: 'negative',
    name: 'an outcome and a template variable that nothing uses',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        outc('SCORE') +
        outc('POINTS', 'integer') +
        tmpl('N') +
        body(choiceInt()) +
        rp(setOut('SCORE', bv('float', '1'))),
    ),
    expect: ['unused-outcome', 'unused-template'],
    severities: ['warning', 'warning'],
  },
  {
    rule: 'DECL-04',
    polarity: 'positive',
    name: 'near miss: the outcome is set, the template variable is set, SCORE and MAXSCORE stay unset, external-scored, and an outcome read by feedback',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        outc('SCORE') +
        outc('MAXSCORE') +
        outc('POINTS', 'integer') +
        outc('HUMAN', 'float', 'single', '', 'external-scored="human"') +
        outc('FB', 'identifier') +
        tmpl('N') +
        body(
          choiceInt() +
            '<qti-feedback-block outcome-identifier="FB" identifier="x" show-hide="show"><qti-content-body><p>f</p></qti-content-body></qti-feedback-block>',
        ) +
        '<qti-template-processing><qti-set-template-value identifier="N"><qti-base-value base-type="integer">1</qti-base-value></qti-set-template-value></qti-template-processing>' +
        rp(setOut('POINTS', bv('integer', '1'))),
    ),
  },
  {
    rule: 'DECL-04',
    polarity: 'deviation',
    name: 'a standard template sets the outcomes it names; others are reported; an unknown template is not judged',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        outc('SCORE') +
        outc('MAXSCORE') +
        outc('FEEDBACKBASIC', 'identifier') +
        outc('FEEDBACK', 'identifier') +
        body(choiceInt()) +
        '<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/CC2_match_basic"/>',
    ),
    expect: ['unused-outcome'],
  },
  {
    rule: 'DECL-04',
    polarity: 'positive',
    name: 'near miss: a template we do not know is not judged',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        outc('SCORE') +
        outc('FEEDBACK', 'identifier') +
        body(choiceInt()) +
        '<qti-response-processing template="urn:example:own-template"/>',
    ),
  },
  {
    rule: 'DECL-04',
    polarity: 'positive',
    name: 'an outcome that response processing only reads counts as used',
    xml: item(
      resp('RESPONSE', 'single', 'identifier', correct('A')) +
        outc('SCORE') +
        outc('EMPTY', 'identifier') +
        outc('FEEDBACK', 'identifier', 'multiple') +
        body(choiceInt()) +
        rp(
          '<qti-set-outcome-value identifier="FEEDBACK"><qti-multiple><qti-variable identifier="EMPTY"/></qti-multiple></qti-set-outcome-value>',
        ),
    ),
  },
  {
    rule: 'DECL-04',
    polarity: 'negative',
    name: 'a template variable used only in the body keeps its default: reported',
    xml: item(
      tmpl('N') +
        body(
          '<p><qti-printed-variable identifier="N"/></p><qti-template-block template-identifier="N" identifier="x" show-hide="show"><qti-content-body><p>t</p></qti-content-body></qti-template-block>',
        ),
    ),
    expect: ['unused-template'],
  },
];
