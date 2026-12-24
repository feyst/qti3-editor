/**
 * One case per Citolab issue (numbers as in docs/ontwerpen/11-preview-validatie/citolab-issues.md;
 * C1-C3 are the reports drafted after them). `fixed(result)` says what the right behaviour looks
 * like in what `page.html` returns; every other outcome counts as `open`. The right answers come
 * from the Information Model (section in `spec`), not from our engine.
 *
 * Issues 14, 15 and 16 are not here on purpose: they were already fixed in the first `next` we tried
 * (10.0.0-next.97) and are open only in 9.6.2, which we no longer ship. Their minimal items live in
 * `src/engine-diff/repro/` (jsdom, through `mountPreviewItem`) and keep pinning the player's behaviour
 * there. Issue 12 (`qti-outcome-maximum`) runs a whole `qti-test` (`runTest` in the page).
 */
export const cases = [
  {
    id: '12',
    title: 'qti-outcome-maximum in the outcome processing of a test throws',
    spec: 'info§2.11.2.7',
    file: 'i12-test.xml',
    test: true,
    // Nothing is answered: SCORE is 0 and the maximum of the one item is 1.
    fixed: (r) => r.thrown === null && String(r.variables.MAXSCORE) === '1',
  },
  {
    id: '13',
    title: 'standard template CC2_match is ignored',
    spec: 'info§2.5.1',
    file: 'i13-cc2-match.xml',
    answers: { RESPONSE: 'a' },
    fixed: (r) => r.thrown === null && r.variables.SCORE === '1',
  },
  {
    id: '17',
    title: 'qti-string-match with a NULL operand throws',
    spec: 'info§2.11.3.45',
    file: 'i17-string-match-null.xml',
    fixed: (r) => r.thrown === null && r.variables.SCORE === '2',
  },
  {
    id: '18',
    title: 'qti-correct without a declared correct response throws',
    spec: 'info§2.11.1.4',
    file: 'i18-correct-undeclared.xml',
    answers: { RESPONSE: 'a' },
    fixed: (r) => r.thrown === null && r.variables.SCORE === '2',
  },
  {
    id: '19',
    title: 'qti-not of NULL is true',
    spec: 'info§2.11.3.35',
    file: 'i19-not-null.xml',
    fixed: (r) => r.thrown === null && r.variables.SCORE === '2',
  },
  {
    id: '20',
    title: 'qti-match(base, NULL) throws',
    spec: 'info§2.11.3.28',
    file: 'i20-match-base-null.xml',
    fixed: (r) => r.thrown === null && r.variables.SCORE === '2',
  },
  {
    id: '21',
    title: 'qti-not of the boolean false is false',
    spec: 'info§2.11.3.35',
    file: 'i21-not-false.xml',
    fixed: (r) => r.thrown === null && r.variables.SCORE === '2',
  },
  {
    id: '22',
    title: 'a rubric block whose view lists several audiences is hidden',
    spec: 'info§5.160.1',
    file: 'i22-rubric-view-list.xml',
    view: 'candidate',
    score: false,
    fixed: (r) =>
      r.shown['candidate'] === true &&
      r.shown['candidate tutor'] === true &&
      r.shown['scorer'] === false,
  },
  {
    id: 'C1',
    title: 'a context declaration is not a variable of the item',
    spec: 'info§5.34, §2.11.1.2',
    file: 'C1.xml',
    fixed: (r) => 'LEVEL' in r.variables,
  },
  {
    id: 'C2',
    title: 'a field of QTI_CONTEXT raises an error in a stand-alone item',
    spec: 'info§2.2.2.1',
    file: 'C2.xml',
    fixed: (r) =>
      r.thrown === null && !r.logs.some((l) => /QTI_CONTEXT|could not read a value/.test(l)),
  },
  {
    id: 'C3-math',
    title: 'math-variable: mi and ci are not replaced',
    spec: 'info§2.3.3',
    file: 'C3.xml',
    score: false,
    fixed: (r) => r.mn.includes('7') && r.cn.includes('7') && !r.ci.includes('A'),
  },
  {
    id: 'C3-param',
    title: 'param-variable: the object parameter keeps the name',
    spec: 'info§7.29.2',
    file: 'C3.xml',
    score: false,
    fixed: (r) => r.param.includes('12') && !r.param.includes('N'),
  },
];
