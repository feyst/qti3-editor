/**
 * One case per Citolab issue (numbers as in docs/ontwerpen/11-preview-validatie/citolab-issues.md;
 * C1-C3 are the reports drafted after them). `fixed(result)` says what the right behaviour looks
 * like in what `page.html` returns; every other outcome counts as `open`. The right answers come
 * from the Information Model (section in `spec`), not from our engine. Cases 3, 4 and 5 look at
 * what a candidate or a screen reader gets (`probe`; with `chromium` only there, because the tree
 * is read through the DevTools protocol), 8 and 9 walk a test (`walk`).
 *
 * Issues 14, 15 and 16 are not here on purpose: they were already fixed in the first `next` we tried
 * (10.0.0-next.97) and are open only in 9.6.2, which we no longer ship. Their minimal items live in
 * `src/engine-diff/repro/` (jsdom, through `mountPreviewItem`) and keep pinning the player's behaviour
 * there. Issue 12 (`qti-outcome-maximum`) runs a whole `qti-test` (`runTest` in the page).
 */
/**
 * The accessibility tree of Chromium. Playwright's role queries do not see a role or state an
 * element sets through `ElementInternals`, as the player does; this tree does.
 */
const axNodes = async (page) => {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  return nodes
    .filter((n) => !n.ignored)
    .map((n) => ({
      role: n.role?.value,
      name: n.name?.value ?? '',
      properties: (n.properties ?? []).map((p) => p.name),
      value: n.value?.value,
      valuetext: (n.properties ?? []).find((p) => p.name === 'valuetext')?.value?.value,
    }));
};

export const cases = [
  {
    id: '3-text',
    title: 'the input of a text interaction has no accessible name',
    spec: 'WCAG 2.2 SC 4.1.2',
    file: 'i3-text-names.xml',
    score: false,
    probe: async (page) => ({
      short: await page.getByRole('textbox', { name: 'Capital of France' }).count(),
      long: await page.getByRole('textbox', { name: 'Explain why.' }).count(),
    }),
    fixed: (r) => r.short === 1 && r.long === 1,
  },
  {
    id: '3-slider',
    title: 'the slider has no name',
    spec: 'WCAG 2.2 SC 4.1.2',
    file: 'i3-slider.xml',
    score: false,
    chromium: true,
    probe: async (page) => ({
      sliders: (await axNodes(page)).filter((n) => n.role === 'slider').map((n) => n.name),
    }),
    fixed: (r) => r.sliders.length === 1 && r.sliders[0] === 'How sure?',
  },
  {
    id: '3-slider-empty',
    title: 'an unset slider does not say that it has no value',
    spec: 'WCAG 2.2 SC 4.1.2',
    file: 'i3-slider.xml',
    score: false,
    chromium: true,
    // Any words will do; a number (the middle of the scale) or nothing is the fault.
    probe: async (page) => ({
      values: (await axNodes(page))
        .filter((n) => n.role === 'slider')
        .map((n) => n.valuetext ?? ''),
    }),
    fixed: (r) => r.values.length === 1 && /\p{L}/u.test(r.values[0]),
  },
  {
    id: '4-roles',
    title: 'the radio group of a single choice has no name',
    spec: 'WCAG 2.2 SC 4.1.2',
    file: 'i4-choice.xml',
    score: false,
    chromium: true,
    probe: async (page) => {
      const nodes = await axNodes(page);
      return {
        radios: nodes.filter((n) => n.role === 'radio').length,
        groups: nodes.filter((n) => n.role === 'radiogroup').map((n) => n.name),
      };
    },
    fixed: (r) => r.radios === 2 && r.groups.includes('Which river?'),
  },
  {
    id: '4-arrows',
    title: 'arrow keys do nothing in a single choice',
    spec: 'WAI-ARIA APG, radio group',
    file: 'i4-choice.xml',
    score: false,
    probe: async (page) => {
      await page.locator('qti-simple-choice[identifier="A"]').click();
      await page.keyboard.press('ArrowDown');
      return {
        focus: await page.evaluate(() => document.activeElement?.getAttribute('identifier')),
      };
    },
    fixed: (r) => r.focus === 'B',
  },
  {
    id: '5',
    title: 'the catalog cards are shown as text to every candidate',
    spec: 'impl§3.1.1.9',
    file: 'i5-catalog.xml',
    score: false,
    probe: async (page) => ({ text: await page.locator('#host').innerText() }),
    fixed: (r) => r.text.includes('is hot') && !r.text.includes('CATALOGTEXT'),
  },
  {
    id: '8',
    title: 'the time limit of a section does not end it',
    spec: 'info§7.40',
    file: 'i8-time-limit.xml',
    walk: { wait: 3500 },
    fixed: (r) => r.first === 'x' && (r.then === 'b' || r.then === 'END'),
  },
  {
    id: '8-notices',
    title: 'no event says that the time is up',
    spec: 'info§7.40',
    file: 'i8-time-limit.xml',
    walk: { wait: 3500 },
    fixed: (r) => r.first === 'x' && r.timeUp,
  },
  {
    id: '9',
    title: 'Next does nothing on the last item of a test part',
    spec: 'info§5.159',
    // Nonlinear: in a linear part with individual submission Next waits for the attempt anyway.
    file: 'i9-part-end.xml',
    walk: { next: true },
    fixed: (r) => r.first === 'x' && r.then === 'a',
  },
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
    id: '23',
    title: 'the areas of a graphic interaction on an object picture are not placed',
    spec: 'info§5.68.5',
    file: 'i23-object-picture.xml',
    score: false,
    probe: async (page) => {
      await page.waitForTimeout(500);
      return {
        placed: await page
          .locator('qti-hotspot-choice')
          .evaluateAll((all) => all.map((e) => e.style.left !== '' && e.style.top !== '')),
      };
    },
    fixed: (r) => r.placed.length === 2 && r.placed.every(Boolean),
  },
  {
    id: 'C9',
    title: 'a rectangle of a graphic associate is centred on its first corner',
    spec: 'info§5.29',
    file: 'c9-associate-rect.xml',
    score: false,
    probe: async (page) => {
      await page.waitForTimeout(500);
      const img = await page.locator('qti-graphic-associate-interaction img').boundingBox();
      const area = await page.locator('qti-associable-hotspot[identifier="A"]').boundingBox();
      // From the picture: the rectangle starts at 30,40.
      return { left: Math.round(area.x - img.x), top: Math.round(area.y - img.y) };
    },
    fixed: (r) => Math.abs(r.left - 30) <= 2 && Math.abs(r.top - 40) <= 2,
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
  // A guard of a workaround, not an issue: `fixed` means it still works.
  {
    id: 'G-stimulus',
    title: 'preventDefault keeps the player from fetching a stimulus (we place it ourselves)',
    spec: 'info§7.6',
    file: 'stimulus-ref.xml',
    stimulus: true,
    fixed: (r) => r.without > 0 && r.prevented === 0,
  },
];
