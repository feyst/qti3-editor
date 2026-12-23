// Variable names… and Template values… of an item in the test (ADR 0054 section 2, kaart.md §7 of
// step 8): qti-variable-mapping (info§7.48, info§5.6.12) and qti-template-default (info§5.152,
// info§5.6.14) on the item ref, in the XSD order (variable-mapping, weight, template-default). The
// saved test is checked with both validators of spec/tools.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPackageData, textFile, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, openPropsSection, press, runCommand } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const PKG = '/Documents/Links package.zip';

const Q1 = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q1" title="Question 1" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="float"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body><p>Question 1</p></qti-item-body>
</qti-assessment-item>
`;
const Q2 = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q2" title="Question 2" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="float"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-template-declaration identifier="START" cardinality="single" base-type="float"/>
  <qti-item-body><p>Question 2</p></qti-item-body>
</qti-assessment-item>
`;
const EXAM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="exam" title="Exam">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
      <qti-assessment-item-ref identifier="q2" href="../items/q2.xml">
        <qti-weight identifier="WEIGHT" value="2"/>
      </qti-assessment-item-ref>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>
`;

async function openPackage(
  page: Page,
  open = /exam/i,
  exam = EXAM,
  q2 = Q2,
  extra: Record<string, string> = {},
): Promise<void> {
  const files = [
    textFile('imsmanifest.xml', '<manifest/>'),
    textFile('tests/exam.xml', exam),
    textFile('items/q1.xml', Q1),
    textFile('items/q2.xml', q2),
    ...Object.entries(extra).map(([path, text]) => textFile(path, text)),
  ];
  const bytes = zipPackage(createPackageData(files));
  await openApp(page);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(path, new Uint8Array(data as number[]));
      hooks.controller.nextPick(path);
    },
    [PKG, [...bytes]] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await page.getByRole('treeitem').filter({ hasText: open }).first().focus();
  await press(page, 'Enter');
  if (open.test('exam'))
    await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();
  // The rows are found by their identifiers: those show with Show QTI names.
  await runCommand(page, 'Show QTI names');
}

async function savedTest(page: Page): Promise<string> {
  await press(page, 'Control+s');
  await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, PKG);
  const found = unzipPackage(new Uint8Array(bytes ?? [])).files.find(
    (f) => f.path === 'tests/exam.xml',
  );
  return new TextDecoder().decode(found?.bytes);
}

function expectXsdValid(xml: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-links-')), 'exam.xml');
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

const props = (page: Page) => page.getByRole('complementary', { name: 'Properties' });

test.describe('links of an item in the test (ADR 0054 section 2)', () => {
  test.slow();

  test('[info§5.6] Variable names… and Template values… write the item ref in XSD order; problems keep OK off', async ({
    page,
  }) => {
    await openPackage(page);
    const q2 = page
      .getByRole('treegrid', { name: 'Test outline' })
      .locator('tr[data-kind="itemRef"]')
      .filter({ hasText: 'q2' });
    await q2.click();
    await expect(props(page).locator('[data-props-links="names"]')).toContainText('None');

    // Variable names…: SCORE of question 2 counts as SCORE_B.
    await openPropsSection(page, 'Conditions and jumps');
    await props(page).getByRole('button', { name: 'Variable names…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Variable names' });
    await dialog.getByRole('button', { name: 'Add' }).click();
    const target = dialog.getByRole('textbox', { name: 'In the test, row 1' });
    await target.fill('2nd');
    await expect(target).toHaveAttribute('aria-invalid', 'true');
    await expect(dialog.getByRole('button', { name: 'OK' })).toBeDisabled();
    await target.fill('SCORE_B');
    await expect(dialog.locator('[data-links-said="1"]')).toHaveText(
      'The test reads SCORE of this item as SCORE_B.',
    );
    await expectNoAxeViolations(page, 'Variable names dialog');
    await dialog.getByRole('button', { name: 'OK' }).click();
    await expect(props(page).locator('[data-props-links="names"]')).toContainText(
      'SCORE counts as SCORE_B',
    );
    // The Outline marks the item with ⇄; its row says the links.
    await expect(q2.locator('[data-row-links]')).toHaveText('⇄');
    await expect(q2).toHaveAttribute(
      'aria-label',
      /Links to the test: SCORE counts as SCORE_B(\.|$)/,
    );

    // Template values…: START of question 2 starts from the answer of question 1.
    await props(page).getByRole('button', { name: 'Template values…' }).click();
    const values = page.getByRole('dialog', { name: 'Template values' });
    await expect(values.locator('[data-links-when]')).toHaveText(
      'Worked out just before the item starts, after its conditions.',
    );
    await values.getByRole('button', { name: 'Add' }).click();
    const formula = values.getByRole('textbox', { name: 'Starts from, row 1' });
    await formula.fill('q1.RESPONSE +');
    await expect(values.getByRole('button', { name: 'OK' })).toBeDisabled();
    await formula.fill('q1.RESPONSE + 1');
    await expect(values.locator('[data-links-said="1"]')).toContainText('Reads as');
    // Its own answer is not there yet when the formula is worked out (info§5.152).
    await formula.fill('q2.RESPONSE');
    await expect(values.locator('[data-links-said="1"]')).toContainText('empty (NULL)');
    await formula.fill('q1.RESPONSE + 1');
    await expectNoAxeViolations(page, 'Template values dialog');
    await values.getByRole('button', { name: 'OK' }).click();
    await expect(props(page).locator('[data-props-links="values"]')).toContainText(
      'START from the test',
    );
    await expect(q2).toHaveAttribute(
      'aria-label',
      /Links to the test: SCORE counts as SCORE_B; START from the test/,
    );

    const xml = await savedTest(page);
    expect(xml).toMatch(
      /<qti-assessment-item-ref [^>]*identifier="q2"[^>]*>\s*<qti-variable-mapping source-identifier="SCORE" target-identifier="SCORE_B"\/>\s*<qti-weight identifier="WEIGHT" value="2"\/>\s*<qti-template-default template-identifier="START">\s*<qti-sum>\s*<qti-variable identifier="q1.RESPONSE"\/>/,
    );
    expectXsdValid(xml);

    // One step back each.
    await press(page, 'Control+z');
    await expect(props(page).locator('[data-props-links="values"]')).toContainText('None');
    await expect(q2.locator('[data-row-links]')).toHaveCount(1);
    await expect(
      page
        .getByRole('treegrid', { name: 'Test outline' })
        .locator('tr[data-kind="itemRef"]')
        .filter({ hasText: 'q1' })
        .locator('[data-row-links]'),
    ).toHaveCount(0);
  });
});

test.describe('groups of rules in the test score (ADR 0054 section 3; info§5.103)', () => {
  test.slow();

  test('Group, its name, Alt+Shift+Right and Left: an outcome-processing-fragment, XSD-valid', async ({
    page,
  }) => {
    await openPackage(page);
    const grid = page.getByRole('treegrid', { name: 'Test outline' });
    await grid.locator('tr[data-kind="section"]').filter({ hasText: 'Section A' }).click();
    await press(page, 'Control+PageDown');
    await page
      .locator('[data-test-sheet="score"]')
      .getByRole('radio', { name: 'Sum of the item scores' })
      .check();
    await page.getByRole('tab', { name: 'Rules' }).click();
    const sheet = page.locator('[data-test-sheet="rules"]');
    await sheet.getByRole('button', { name: 'Edit rules myself…' }).click();
    await press(page, 'Enter');
    const rules = page.getByRole('grid', { name: 'Test score rules' });
    await expect(rules.locator('[data-own-row="0"]')).toBeFocused();

    // Row 2 (Set MAXSCORE) into a group of its own, then rename the group.
    await rules.locator('[data-own-row="1"]').click();
    await sheet.getByRole('button', { name: 'Group', exact: true }).click();
    await expect(rules.locator('[data-own-row="1"]')).toContainText('Group of rules');
    await expect(rules.locator('[data-own-row="1.0"]')).toContainText('Set MAXSCORE');
    const name = sheet.getByRole('textbox', { name: 'Group name' });
    await name.fill('Maximum');
    await press(page, 'Enter');
    await expect(rules.locator('[data-own-row="1"] [data-own-group-name]')).toContainText(
      'Maximum',
    );
    await expectNoAxeViolations(page, 'own rules with a group');

    // Alt+Shift+Left on the rule inside: out of the group, which stays empty.
    await rules.locator('[data-own-row="1.0"]').click();
    await rules.locator('[data-own-row="1.0"]').focus();
    await press(page, 'Alt+Shift+ArrowLeft');
    await expect(rules.locator('[data-own-row="2"]')).toContainText('Set MAXSCORE');
    await expect(rules.locator('[data-own-row="2"]')).toBeFocused();
    // Alt+Shift+Right: back in.
    await press(page, 'Alt+Shift+ArrowRight');
    await expect(rules.locator('[data-own-row="1.0"]')).toBeFocused();

    const xml = await savedTest(page);
    expect(xml).toMatch(
      /<qti-outcome-processing-fragment>\s*<!--qte-label: Maximum -->\s*<qti-set-outcome-value identifier="MAXSCORE">/,
    );
    expectXsdValid(xml);
  });
});

// The Draws of the item say that the test gives a variable its value (ADR 0054 section 2; info§5.152).
const Q2_DRAWN = Q2.replace(
  '<qti-item-body>',
  `<qti-template-declaration identifier="N" cardinality="single" base-type="integer"/>
  <qti-item-body>`,
)
  .replace(
    '<p>Question 2</p>',
    '<p>Question 2 <qti-printed-variable identifier="START"/> <qti-printed-variable identifier="N"/></p>',
  )
  .replace(
    '</qti-item-body>',
    `</qti-item-body>
  <qti-template-processing>
    <qti-set-template-value identifier="START"><qti-random-integer min="1" max="9"/></qti-set-template-value>
    <qti-set-template-value identifier="N"><qti-random-integer min="1" max="9"/></qti-set-template-value>
  </qti-template-processing>`,
  );
const EXAM_DEFAULTS = EXAM.replace(
  '<qti-weight identifier="WEIGHT" value="2"/>',
  `<qti-weight identifier="WEIGHT" value="2"/>
        <qti-template-default template-identifier="START"><qti-sum><qti-variable identifier="q1.RESPONSE"/><qti-base-value base-type="float">1</qti-base-value></qti-sum></qti-template-default>
        <qti-template-default template-identifier="N"><qti-base-value base-type="integer">4</qti-base-value></qti-template-default>`,
);

test.describe('Draws of an item that a test gives values (ADR 0054 section 2)', () => {
  test.slow();

  test('a formula and a constant from the test each get a line under their variable', async ({
    page,
  }) => {
    await openPackage(page, /^Question 2$/, EXAM_DEFAULTS, Q2_DRAWN);
    const draws = page.locator('[data-draws]');
    await expect(draws).toBeVisible();
    await expect(draws.locator('[data-draws-from-test="START"]')).toHaveText(
      'In the test «START» starts from a formula (Template values…).',
    );
    await expect(draws.locator('[data-draws-from-test="N"]')).toHaveText(
      'In the test «N» starts at 4 (Template values…).',
    );
    await expectNoAxeViolations(page, 'Draws with values from the test');
  });
});

// An item ref in a section file (qti-assessment-section-ref, info§5.16): its href is relative to the
// section file. The Outline marks it with ⇄ and the Draws of the item say what the test gives.
const EXAM_WITH_FILE = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="exam" title="Exam">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
    </qti-assessment-section>
    <qti-assessment-section-ref identifier="S" href="../sections/more.xml"/>
  </qti-test-part>
</qti-assessment-test>
`;
const SECTION_FILE = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-section xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="S" title="More questions" visible="true">
  <qti-assessment-item-ref identifier="q2" href="../items/q2.xml">
    <qti-template-default template-identifier="START"><qti-sum><qti-variable identifier="q1.RESPONSE"/><qti-base-value base-type="float">1</qti-base-value></qti-sum></qti-template-default>
  </qti-assessment-item-ref>
</qti-assessment-section>
`;

test.describe('links of an item in a section file (ADR 0054 section 2)', () => {
  test.slow();

  test('the Outline row in the file has ⇄, and the Draws of the item say the test value', async ({
    page,
  }) => {
    await openPackage(page, /exam/i, EXAM_WITH_FILE, Q2_DRAWN, {
      'sections/more.xml': SECTION_FILE,
    });
    const grid = page.getByRole('treegrid', { name: 'Test outline' });
    const q2 = grid.locator('tr[data-kind="itemRef"][data-in-file]').filter({ hasText: 'q2' });
    await expect(q2.locator('[data-row-links]')).toHaveText('⇄');
    await expect(q2).toHaveAttribute('aria-label', /Links to the test: START from the test/);
    await expect(
      grid.locator('tr[data-kind="itemRef"]').filter({ hasText: 'q1' }).locator('[data-row-links]'),
    ).toHaveCount(0);
    await expectNoAxeViolations(page, 'Outline with a linked item in a section file');

    await page
      .getByRole('treeitem')
      .filter({ hasText: /^Question 2$/ })
      .first()
      .focus();
    await press(page, 'Enter');
    const draws = page.locator('[data-draws]');
    await expect(draws.locator('[data-draws-from-test="START"]')).toHaveText(
      'In the test «START» starts from a formula (Template values…).',
    );
    await expect(draws.locator('[data-draws-from-test="N"]')).toHaveCount(0);
    await expectNoAxeViolations(page, 'Draws with a value from a section file');
  });
});
