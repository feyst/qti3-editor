// Test outline (ADR 0046, design step 8 variant A, slice 1): open and make a test, the outline as a
// treegrid with inherited values and their source, Properties with "Same as above", add, move and
// remove with the keyboard, Alt+Shift+1, Alt+Shift+S, and saving as XSD-valid XML (info§4.4,
// §5.159, §4.2, §5.6, §7.19, §7.40; both validators of spec/tools). Slice 2: jumps and conditions
// (info§2.8.3, §5.23, ADR 0037 §2), Run to the end of the test preview on rp.runTest and the Rules sheet. Slice 3: Edit
// rules myself (info§5.102, outcome processing), Rules › Variables (info§4.4.8) and the style sheets
// of the test (info§7.36).
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cp } from '@qti3-editor/qti-model';
import { createPackageData, textFile, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import {
  active,
  expectFocusNotBody,
  expectNoAxeViolations,
  openApp,
  openPropsSection,
  press,
  runCommand,
} from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const PKG = '/Documents/Exam package.zip';

const item = (n: number, points: number) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="${String(points)}"/>
  <qti-item-body><p>Question ${String(n)}</p></qti-item-body>
</qti-assessment-item>
`;

const EXAM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0_v1p0.xsd"
  identifier="exam" title="Exam">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-item-session-control max-attempts="2"/>
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
      <qti-assessment-item-ref identifier="q2" href="../items/q2.xml"/>
    </qti-assessment-section>
    <qti-assessment-section identifier="B" title="Section B" visible="true">
      <qti-selection select="1"/>
      <qti-assessment-item-ref identifier="q3" href="../items/q3.xml"/>
      <qti-assessment-item-ref identifier="q4" href="../items/q4.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>
`;

/** A section file (info§7.5): `q1` clashes with the test, so a copy renames it (TEST-04). */
const EXTRA = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-section xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="extra" title="Extra questions" visible="true">
  <qti-item-session-control show-feedback="true"/>
  <qti-assessment-item-ref identifier="q1" href="../items/q5.xml"/>
  <qti-assessment-item-ref identifier="q6" href="../items/q6.xml"/>
</qti-assessment-section>
`;

async function openPackage(page: Page, qtiNames = true, bytesOf?: () => number[]): Promise<void> {
  const files = [
    textFile('imsmanifest.xml', '<manifest/>'),
    textFile('tests/exam.xml', EXAM),
    textFile('sections/extra.xml', EXTRA),
  ];
  for (let n = 1; n <= 6; n += 1)
    files.push(textFile(`items/q${String(n)}.xml`, item(n, n % 2 ? 1 : 2)));
  const bytes = bytesOf ? bytesOf() : zipPackage(createPackageData(files));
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
  await expect(page.getByRole('treeitem').filter({ hasText: /exam/i }).first()).toBeVisible();
  if (qtiNames) await runCommand(page, 'Show QTI names');
}

const grid = (page: Page) => page.getByRole('treegrid', { name: 'Test outline' });
const rowOf = (page: Page, kind: string, text: string) =>
  grid(page).locator(`tr[data-kind="${kind}"]`).filter({ hasText: text });
const idsInOrder = (page: Page) =>
  grid(page)
    .locator('tr[data-test-row]')
    .evaluateAll((rows) =>
      rows.map((r) => {
        const id = r.querySelector('.qe-to-id')?.textContent;
        return `${r.getAttribute('aria-level') ?? ''}:${id ?? r.querySelector('.qe-to-title')?.textContent ?? ''}`;
      }),
    );
const toolbar = (page: Page) => page.getByRole('toolbar', { name: 'Outline' });

/**
 * Presses a button of the outline toolbar. On a laptop of 1280 px the bar keeps Add, Jump after
 * this… and Show settings; the rest is in More actions (test-outline-toolbar.spec.ts).
 */
async function pressTool(page: Page, name: string): Promise<void> {
  const button = toolbar(page).getByRole('button', { name, exact: true });
  if (await button.isVisible()) {
    await button.click();
    return;
  }
  await toolbar(page).getByRole('button', { name: 'More actions' }).click();
  await page
    .getByRole('menuitem', { name: new RegExp(`^${name.replace(/[.…]/g, '\\$&')}`) })
    .click();
}
const props = (page: Page) => page.getByRole('complementary', { name: 'Properties' });

/** Focus on a row: click it, which selects it, and keep the focus there. */
async function focusRowOf(page: Page, kind: string, text: string): Promise<void> {
  const row = rowOf(page, kind, text);
  await row.click();
  await expect(row).toHaveAttribute('aria-selected', 'true');
  await row.focus();
  await expect.poll(async () => (await active(page)).role).toBe('row');
}

async function savedFile(page: Page, path: string, file: string): Promise<string> {
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, path);
  expect(bytes, `nothing saved at ${path}`).not.toBeNull();
  const unzipped = unzipPackage(new Uint8Array(bytes ?? []));
  const found = unzipped.files.find((f) => f.path === file);
  expect(found, `${file} in ${path}`).toBeDefined();
  return new TextDecoder().decode(found?.bytes);
}

/**
 * Add feedback… on Test score (ux-jury P1-4): the dialog of Where and When, then the text of the
 * new feedback opens in place of the sheet; Esc twice goes back to the sheet.
 */
async function addTestFeedback(page: Page): Promise<void> {
  await page.locator('[data-score-add-feedback]').click();
  const dialog = page.getByRole('dialog', { name: 'Add feedback' });
  await dialog.getByRole('button', { name: 'Add feedback' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('heading', { name: /^Text of feedback/ })).toBeVisible();
  await press(page, 'Escape');
  await press(page, 'Escape');
  await expect(page.locator('[data-test-sheet="score"]')).toBeVisible();
}

/** Its own folder: test-results is shared with other agents' runs in the same working copy. */
const xsdDir = (): string => mkdtempSync(join(tmpdir(), 'qe-test-outline-xsd-'));

/** Both validators of spec/tools (libxml2 and Xerces) on the saved test. */
function expectXsdValid(xml: string, name: string, outDir: string): void {
  mkdirSync(outDir, { recursive: true });
  const file = join(outDir, name);
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

test.describe('Test outline', () => {
  test('[walkthrough 10] rows show titles and plain words; identifiers only with Show QTI names', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openPackage(page, false);
    await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
    await press(page, 'Enter');
    await expect(grid(page)).toBeVisible();
    await expect(grid(page).locator('.qe-to-id')).toHaveCount(0);
    expect(await idsInOrder(page)).toEqual([
      '1:Exam',
      '2:Part 1',
      '3:Section A',
      '4:Question 1',
      '4:Question 2',
      '3:Section B',
      '4:Question 3',
      '4:Question 4',
    ]);
    await runCommand(page, 'Show QTI names');
    await expect(grid(page).locator('.qe-to-id').first()).toBeVisible();
    // An identifier never breaks at its hyphen ("item- / 1").
    await expect(grid(page).locator('.qe-to-id').first()).toHaveCSS('white-space', 'nowrap');
  });

  test('[walkthrough H5, AUTH-22] a problem of the test is listed in Problems and goes to its row', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    // The score of Section A is at most 1 at the first question, so 5 is never reached.
    const exam = `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="exam" title="Exam"><qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="A" title="Section A" visible="true"><qti-assessment-item-ref identifier="q1" href="../items/q1.xml"><qti-branch-rule target="B"><qti-gte><qti-variable identifier="SCORE_A"/><qti-base-value base-type="float">5</qti-base-value></qti-gte></qti-branch-rule></qti-assessment-item-ref><qti-assessment-item-ref identifier="q2" href="../items/q2.xml"/></qti-assessment-section><qti-assessment-section identifier="B" title="Section B" visible="true"><qti-assessment-item-ref identifier="q3" href="../items/q3.xml"/></qti-assessment-section></qti-test-part></qti-assessment-test>`;
    const made = cp.createPackage({ identifier: 'PKG-auth22' });
    cp.addTest(made, exam, { path: 'tests/exam.xml' });
    for (const n of [1, 2, 3])
      cp.importFile(made, {
        path: `items/q${String(n)}.xml`,
        bytes: new TextEncoder().encode(item(n, n % 2 ? 1 : 2)),
      });
    await openPackage(page, true, () => [
      ...zipPackage(createPackageData(cp.toPackageData(made).data.files)),
    ]);
    await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
    await press(page, 'Enter');
    await expect(grid(page)).toBeVisible();
    await press(page, 'F7');
    const problem = page.locator('[data-test-problems] [data-problem-rule="AUTH-22"]');
    await expect(problem).toBeVisible();
    await expectNoAxeViolations(page, 'test problems with AUTH-22, light');
    await problem.click();
    const q1 = rowOf(page, 'itemRef', 'q1');
    await expect(q1).toHaveAttribute('aria-selected', 'true');
    await expect.poll(async () => (await active(page)).role).toBe('row');
    await expect(q1).toBeFocused();
  });

  test('[info§4.4 | asi-3.0.1] an opened test: inheritance, Properties, keyboard editing, undo and an XSD-valid save', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openPackage(page);
    await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
    await press(page, 'Enter');
    await expect(grid(page)).toBeVisible();
    await expect.poll(async () => (await active(page)).role).toBe('row');
    expect(await idsInOrder(page)).toEqual([
      '1:Exam',
      '2:p1',
      '3:Section A',
      '4:q1',
      '4:q2',
      '3:Section B',
      '4:q3',
      '4:q4',
    ]);
    // Item titles and points come from the package; attempts are inherited from the part.
    const q1 = rowOf(page, 'itemRef', 'q1');
    await expect(q1).toContainText('Question 1');
    await expect(q1.locator('td').nth(2)).toHaveText('2from part p1');
    await expect(q1.locator('td').nth(4)).toHaveText('1');
    await expect(rowOf(page, 'section', 'Section A').locator('td').nth(4)).toHaveText('3');
    await expect(rowOf(page, 'section', 'Section B').locator('td').nth(1)).toHaveText(
      'choose 1 of 2',
    );

    // Keyboard: Home, Down to Section A, Enter goes to Properties.
    await press(page, 'Home', 'ArrowDown', 'ArrowDown');
    await expect(rowOf(page, 'section', 'Section A')).toHaveAttribute('aria-selected', 'true');
    await press(page, 'Enter');
    // Properties renders after the Enter; under heavy load that can take longer than 5 s.
    await expect.poll(async () => (await active(page)).role, { timeout: 15_000 }).not.toBe('row');
    // properties-opbouw.md section 4: the kind in the head and the fixed sections of a section.
    await expect(props(page).locator('[data-kind-title]')).toHaveText('Section');
    await expect(props(page).locator('section[data-section-id] > h3 .qe-section-title')).toHaveText(
      [
        'General',
        'Selection and order',
        'Time',
        'Attempts and review',
        'Conditions and jumps',
        'More',
      ],
    );
    await openPropsSection(page, 'Attempts and review');
    const attempts = props(page).getByLabel('Attempts', { exact: true });
    await expect(attempts.locator('option').first()).toHaveText('Same as above: 2 (from part p1)');
    await attempts.selectOption('3');
    await expect(q1.locator('td').nth(2)).toHaveText('3from section Section A');
    await expect(rowOf(page, 'section', 'Section A').locator('td').nth(2)).toHaveText('3');

    // properties-opbouw.md section 4: the tabs Selection, Test, Accessibility. The second tab is the
    // test as a whole, whatever the outline has selected; Accessibility is an overview of the parts.
    await expect(props(page).getByRole('tablist').first().getByRole('tab')).toHaveText([
      'Selection',
      'Test',
      'Accessibility',
    ]);
    await props(page).getByRole('tab', { name: 'Test', exact: true }).click();
    await expect(props(page).locator('[data-kind-title]')).toHaveText('Test');
    // An edit on this tab does not move the selection in the outline.
    const wholeTitle = props(page).getByRole('textbox', { name: 'Title', exact: true });
    const wholeTitleBefore = await wholeTitle.inputValue();
    await wholeTitle.fill('Exam, second round');
    await wholeTitle.press('Enter');
    await expect(rowOf(page, 'section', 'Section A')).toHaveAttribute('aria-selected', 'true');
    await wholeTitle.fill(wholeTitleBefore);
    await wholeTitle.press('Enter');
    await props(page).getByRole('tab', { name: 'Accessibility', exact: true }).click();
    // This package has no list of resources, so there are no parts to show; the rows are in package-label.spec.ts.
    await expect(props(page).locator('[data-parts-overview]')).toBeVisible();
    await expect(
      props(page).getByText('There are no questions or shared texts here yet.'),
    ).toBeVisible();
    await expectNoAxeViolations(page, 'test accessibility overview, light');
    // The Problems panel of a test lists the problems of the test file (H5), not the page of a question.
    await press(page, 'F7');
    const problemsPanel = page.locator('[data-region="problems"]');
    await expect(problemsPanel).toBeVisible();
    await expect(problemsPanel.locator('[data-test-problems], .qe-empty').first()).toBeVisible();
    await expectNoAxeViolations(page, 'test problems panel, light');
    await props(page).getByRole('tab', { name: 'Selection', exact: true }).click();

    // Alt+Shift+1: parts and sections only; Alt+Shift+A: everything.
    await focusRowOf(page, 'section', 'Section A');
    await press(page, 'Alt+Shift+1');
    expect(await idsInOrder(page)).toEqual(['1:Exam', '2:p1', '3:Section A', '3:Section B']);
    await press(page, 'Alt+Shift+a');
    expect(await idsInOrder(page)).toHaveLength(8);

    // Alt+Shift+S: every row shows its settings with their source.
    await press(page, 'Alt+Shift+s');
    await expect(q1.locator('.qe-to-settings')).toHaveText('Attempts: 3 (from section Section A)');
    await expect(page.getByRole('button', { name: 'Show settings' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expectNoAxeViolations(page, 'settings shown');
    await press(page, 'Alt+Shift+s');
    await expect(q1.locator('.qe-to-settings')).toHaveCount(0);

    // Move q2 up and back down.
    await focusRowOf(page, 'itemRef', 'q2');
    await press(page, 'Alt+Shift+ArrowUp');
    expect((await idsInOrder(page)).slice(3, 5)).toEqual(['4:q2', '4:q1']);
    await expect(rowOf(page, 'itemRef', 'q2')).toBeFocused();
    await press(page, 'Alt+Shift+ArrowDown');
    expect((await idsInOrder(page)).slice(3, 5)).toEqual(['4:q1', '4:q2']);
    // Edit › Move up does what the key does (a menu item and its key say the same thing).
    await press(page, 'Alt+e');
    await page.getByRole('menuitem', { name: /^Move up/ }).click();
    expect((await idsInOrder(page)).slice(3, 5)).toEqual(['4:q2', '4:q1']);
    await focusRowOf(page, 'itemRef', 'q2');
    await press(page, 'Alt+Shift+ArrowDown');
    expect((await idsInOrder(page)).slice(3, 5)).toEqual(['4:q1', '4:q2']);

    // An item stays in its section; a section moves into the one above and Ctrl+Z undoes it.
    await focusRowOf(page, 'itemRef', 'q4');
    await press(page, 'Alt+Shift+ArrowLeft');
    await expect(page.locator('[data-announcer]')).toHaveText('An item must stay in a section.');
    await focusRowOf(page, 'section', 'Section B');
    await press(page, 'Alt+Shift+ArrowRight');
    await expect(rowOf(page, 'section', 'Section B')).toHaveAttribute('aria-level', '4');
    await press(page, 'Control+z');
    await expect(rowOf(page, 'section', 'Section B')).toHaveAttribute('aria-level', '3');
    await expectFocusNotBody(page, 'undo');

    // Insert adds Section C after B; Add items… puts question 5 in it.
    await focusRowOf(page, 'section', 'Section B');
    await press(page, 'Insert');
    await expect(rowOf(page, 'section', 'Section C')).toBeFocused();
    await page.getByRole('button', { name: 'Add items…' }).focus();
    await press(page, 'Enter');
    const dialog = page.getByRole('dialog', { name: 'Add items' });
    await expect(dialog).toContainText('To: Section C');
    await expect.poll(async () => (await active(page)).tag).toBe('INPUT');
    await page.keyboard.type('Question 5');
    await expect(dialog.getByRole('checkbox')).toHaveCount(1);
    await dialog.getByRole('checkbox', { name: /Question 5/ }).focus();
    await press(page, 'Space');
    await expectNoAxeViolations(page, 'add questions dialog');
    await dialog.getByRole('button', { name: 'Add' }).focus();
    await press(page, 'Enter');
    await expect(dialog).toBeHidden();
    await expect(rowOf(page, 'itemRef', 'q5')).toHaveAttribute('aria-level', '4');
    expect((await idsInOrder(page)).slice(-2)).toEqual(['3:Section C', '4:q5']);

    // Delete and Ctrl+Z.
    await focusRowOf(page, 'itemRef', 'q5');
    await press(page, 'Delete');
    await expect(rowOf(page, 'itemRef', 'q5')).toHaveCount(0);
    await press(page, 'Control+z');
    await expect(rowOf(page, 'itemRef', 'q5')).toHaveCount(1);

    await expectNoAxeViolations(page, 'outline, light');

    // Save: the package is written in place; the test is 3.0.1 and valid in both validators.
    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const xml = await savedFile(page, PKG, 'tests/exam.xml');
    expect(xml).toContain('imsqti_asiv3p0p1_v1p0.xsd');
    expect(xml).toMatch(
      /<qti-assessment-section identifier="A"[^>]*>\s*<qti-item-session-control max-attempts="3"\/>/,
    );
    expect(xml).toContain('<qti-assessment-item-ref href="../items/q5.xml" identifier="q5"/>');
    expectXsdValid(xml, 'opened-exam.xml', xsdDir());
  });

  test('walkthrough K5: Add items… puts the items in the order they were ticked', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openPackage(page);
    await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
    await press(page, 'Enter');
    await expect(grid(page)).toBeVisible();
    await focusRowOf(page, 'section', 'Section B');
    await press(page, 'Insert');
    await expect(rowOf(page, 'section', 'Section C')).toBeFocused();
    await page.getByRole('button', { name: 'Add items…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add items' });
    // Question 6 first, then 5: the package lists 5 before 6.
    await dialog.getByRole('checkbox', { name: /Question 6/ }).check();
    await dialog.getByRole('checkbox', { name: /Question 5/ }).check();
    await dialog.getByRole('button', { name: 'Add' }).click();
    await expect(dialog).toBeHidden();
    expect((await idsInOrder(page)).slice(-3)).toEqual(['3:Section C', '4:q6', '4:q5']);
  });

  // Walkthrough docent 2026-12-19, H9: the dialog says so while the rule is made.
  test('a jump on a score that the section cannot have earned says so in the dialog', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openPackage(page);
    await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
    await press(page, 'Enter');
    await expect(grid(page)).toBeVisible();
    await focusRowOf(page, 'section', 'Section A');
    await toolbar(page).getByRole('button', { name: 'Jump after this…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Jump after Section A' });
    await dialog.getByLabel('Comparison').selectOption({ label: 'is at least' });
    await dialog.getByLabel('Value').fill('1');
    await expect(dialog.locator('[data-rule-never]')).toHaveCount(0);
    await dialog.getByLabel('Value').fill('99');
    await expect(dialog.locator('[data-rule-never]')).toContainText('never happens');
    await expect(dialog.locator('[data-rule-never]')).toContainText('at most');
  });

  // Toets-walkthrough ontwerper-a, 6: a rule can read the score of one question; SCORE and MAXSCORE are QTI's.
  test('a rule can read the score of one question; SCORE and MAXSCORE only show with QTI names', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openPackage(page);
    await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
    await press(page, 'Enter');
    await expect(grid(page)).toBeVisible();
    await focusRowOf(page, 'section', 'Section B');
    await toolbar(page).getByRole('button', { name: 'Jump after this…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Jump after Section B' });
    const what = dialog.getByLabel('If');
    const labels = await what.locator('option').allTextContents();
    expect(labels.filter((l) => /^the score of /.test(l)).length).toBeGreaterThan(2);
    expect(labels).not.toContain('SCORE');
    expect(labels).not.toContain('MAXSCORE');
    const question = labels.find((l, i) => i > 0 && /^the score of /.test(l) && !/Section/.test(l));
    expect(question).toBeDefined();
    await what.selectOption({ label: question ?? '' });
    await dialog.getByLabel('Value').fill('1');
    await expect(dialog.locator('[data-rule-preview]')).toContainText(`If ${question ?? ''} is`);
    await press(page, 'Enter');
    await expect(dialog).toHaveCount(0);
    await expect(grid(page).locator('tr[data-rule-kind="branch-rule"]')).toContainText(
      question ?? '',
    );
  });

  test('jumps and conditions, Try the test and the Rules sheet (slice 2)', async ({ page }) => {
    test.setTimeout(150_000);
    await openPackage(page);
    await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
    await press(page, 'Enter');
    await expect(grid(page)).toBeVisible();

    // Jump after Section A: the sentence and what it skips are read before OK.
    await focusRowOf(page, 'section', 'Section A');
    await toolbar(page).getByRole('button', { name: 'Jump after this…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Jump after Section A' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('If')).toHaveValue('SCORE_A');
    await dialog.getByLabel('Value').fill('2');
    await dialog.getByLabel('Then go to').selectOption({ label: 'the end of the test part' });
    await expect(dialog.locator('[data-rule-preview]')).toHaveText(
      'If the score of Section A is less than 2, go to the end of the test part',
    );
    await expect(dialog.locator('[data-rule-skips]')).toHaveText('Skips: Section B (2 items)');
    await expectNoAxeViolations(page, 'jump dialog, light');
    await press(page, 'Enter');
    await expect(dialog).toHaveCount(0);
    // The rule is a row below the section, at its level, and has the focus.
    const jump = grid(page).locator('tr[data-rule-kind="branch-rule"]');
    await expect(jump).toBeFocused();
    await expect(jump).toHaveAttribute('aria-level', '3');
    await expect(jump).toContainText('Skips: Section B (2 items)');
    expect(await idsInOrder(page)).toEqual([
      '1:Exam',
      '2:p1',
      '3:Section A',
      '4:q1',
      '4:q2',
      '3:If the score of Section A is less than 2, go to the end of the test part',
      '3:Section B',
      '4:q3',
      '4:q4',
    ]);

    // A condition on Section B with an own formula; test functions are refused (EXPR-02).
    await focusRowOf(page, 'section', 'Section B');
    await pressTool(page, 'Only show this if…');
    const cond = page.getByRole('dialog', { name: 'Only show Section B if…' });
    await cond.getByLabel('If').selectOption({ label: 'my own formula' });
    await cond.getByLabel('Formula', { exact: true }).fill('NUMBERCORRECT() > 1');
    await expect(cond.getByRole('status')).toContainText(
      'can only be used in the test score rules',
    );
    await expect(cond.getByRole('button', { name: 'OK' })).toBeDisabled();
    await cond.getByLabel('Formula', { exact: true }).fill('SCORE_A >= 1');
    await expect(cond.locator('[data-rule-preview]')).toContainText('Only if');
    await press(page, 'Enter');
    const only = grid(page).locator('tr[data-rule-kind="pre-condition"]');
    await expect(only).toBeFocused();
    await expect(only).toContainText('Only if');

    // The preview of the test (F5, ADR 0052 aanvulling 2026-12-19), Run to the end with all
    // wrong: Section A scores 0 and the jump skips Section B.
    await focusRowOf(page, 'section', 'Section A');
    await press(page, 'F5');
    const settings = page.locator('[data-test-preview-settings]');
    // Walkthrough K: in the preview the panel holds Preview settings only, no Properties tabs.
    const side = page.locator('[data-region="properties"]');
    await expect(side.getByRole('heading', { name: 'Preview settings' })).toBeVisible();
    await expect(side.getByRole('tab')).toHaveCount(0);
    await settings.getByLabel('Answers').selectOption('wrong');
    await settings.getByRole('button', { name: 'Run to the end' }).click();
    const route = page.locator('[data-try-route]');
    await expect(route).toContainText('If the score of Section A is less than 2');
    await expect(route).toContainText(/(Score of Section A|SCORE_A) = 0/);
    await expect(route).toContainText('jumped');
    // Section B chooses one of two; whichever was chosen, the jump skipped it.
    await expect(page.locator('[data-try-items]')).toContainText(
      'skipped (skipped by the rule of Section A)',
    );
    await expect(page.locator('[data-by-engine]')).toContainText('not by the player');
    await expectNoAxeViolations(page, 'try the test, light');
    await page.locator('[data-back-to-editing]').click();
    await expect(jump).toContainText('Last try: jumped');

    // The Rules sheet: the section score written by the editor, with the value of the run.
    await focusRowOf(page, 'section', 'Section A');
    await press(page, 'Control+PageDown');
    await press(page, 'Control+PageDown');
    const rules = page.locator('[data-test-sheet="rules"]');
    await expect(rules).toBeVisible();
    await expect(rules).toContainText('Set SCORE_A');
    await expect(rules).toContainText('written by the editor');
    const setRow = rules.locator('[data-rules-row]').filter({ hasText: 'Set SCORE_A' });
    await expect(setRow).toContainText('0');
    // The expert view keeps the variable name and puts the ordinary name under it (H4).
    await expect(setRow.locator('[data-plain-name]')).toHaveText('Score of Section A');
    await expectNoAxeViolations(page, 'rules sheet, light');
    await page.getByRole('tab', { name: 'Outline' }).click();
    await expect(grid(page)).toBeVisible();

    // Delete removes the condition, Ctrl+Z brings it back.
    await focusRowOf(page, 'rule', 'Only if');
    await press(page, 'Delete');
    await expect(only).toHaveCount(0);
    await press(page, 'Control+z');
    await expect(only).toHaveCount(1);

    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const xml = await savedFile(page, PKG, 'tests/exam.xml');
    expect(xml).toContain('<qti-branch-rule target="EXIT_TESTPART">');
    expect(xml).toContain('<qti-pre-condition>');
    expect(xml).toContain('identifier="SCORE_A"');
    expectXsdValid(xml, 'rules-exam.xml', xsdDir());
  });

  test('the Test score sheet: percentage, a weight and feedback at the end, saved valid', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openPackage(page);
    await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
    await press(page, 'Enter');
    await expect(grid(page)).toBeVisible();
    await focusRowOf(page, 'section', 'Section A');
    await press(page, 'Control+PageDown');
    const sheet = page.locator('[data-test-sheet="score"]');
    await expect(sheet).toContainText('The test has no score yet');
    await expect(sheet.locator('[data-score-max]')).toHaveText('6');
    await sheet.getByRole('radio', { name: 'Percentage of the maximum' }).check();
    await expect(sheet).not.toContainText('The test has no score yet');
    // A weight: the question counts twice and the maximum follows.
    await sheet.getByLabel('Weight of Question 1').fill('2');
    await expect(sheet.locator('[data-score-item="q1"] td').last()).toHaveText('2');
    await expect(sheet.locator('[data-score-max]')).toHaveText('7');
    // Feedback (at the end, on the test).
    // Add feedback…: the same steps as for an item, with the maximum next to the threshold.
    await sheet.getByRole('button', { name: 'Add feedback…' }).click();
    const add = page.getByRole('dialog', { name: 'Add feedback' });
    await expect(add.getByRole('radio', { name: 'At the end of the test' })).toBeChecked();
    await expect(add.locator('[data-feedback-max]')).toHaveText('The maximum is 100 percent.');
    await add.getByLabel('The score is at least, in percent').fill('120');
    await expect(add.locator('[data-feedback-max]')).toHaveText(
      'No student can reach this: the maximum is 100 percent.',
    );
    await add.getByLabel('The score is at least, in percent').fill('50');
    await add.getByRole('textbox', { name: 'Title (leave empty to show none)' }).fill('Well done');
    await expectNoAxeViolations(page, 'add test feedback, light');
    await add.getByRole('button', { name: 'Add feedback' }).click();
    await expect(
      page.getByRole('heading', { name: /^Text of feedback “Well done”/ }),
    ).toBeVisible();
    await page.keyboard.type('You passed.');
    await press(page, 'Escape');
    await press(page, 'Escape');
    const fb = sheet.locator('[data-feedback="FB_1"]');
    await expect(fb.getByLabel('Title of feedback FB_1')).toHaveValue('Well done');
    await expect(fb.getByLabel(/^From how many percent/)).toHaveValue('50');
    await fb.getByLabel(/^From how many percent/).fill('60');
    await expectNoAxeViolations(page, 'test score sheet, light');
    // The Rules sheet shows what the editor wrote.
    await page.getByRole('tab', { name: 'Rules' }).click();
    await expect(page.locator('[data-test-sheet="rules"]')).toContainText('Set PERCENT');

    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const xml = await savedFile(page, PKG, 'tests/exam.xml');
    expect(xml).toContain('identifier="PERCENT"');
    expect(xml).toContain('weight-identifier="WEIGHT"');
    expect(xml).toContain('<qti-weight identifier="WEIGHT" value="2"/>');
    expect(xml).toMatch(/<qti-test-feedback[^>]*identifier="FB_1"/);
    expect(xml).toMatch(/<qti-test-feedback[^>]*>\s*<qti-content-body>\s*<p>You passed\.<\/p>/);
    expectXsdValid(xml, 'score-exam.xml', xsdDir());
  });

  test('Edit rules myself, Variables and style sheets (slice 3)', async ({ page }) => {
    test.setTimeout(150_000);
    await openPackage(page);
    await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
    await press(page, 'Enter');
    await expect(grid(page)).toBeVisible();
    await focusRowOf(page, 'section', 'Section A');
    // The standard score first, then the rules are read-only until Edit rules myself.
    await press(page, 'Control+PageDown');
    await page
      .locator('[data-test-sheet="score"]')
      .getByRole('radio', { name: 'Sum of the item scores' })
      .check();
    await page.getByRole('tab', { name: 'Rules' }).click();
    const sheet = page.locator('[data-test-sheet="rules"]');
    await expect(sheet.locator('[data-rules-row]')).toHaveCount(2);
    await sheet.getByRole('button', { name: 'Edit rules myself…' }).click();
    const confirm = page.getByRole('dialog', { name: 'Edit the test score rules yourself?' });
    await expect(confirm).toContainText('sets only the weights');
    await expectNoAxeViolations(page, 'edit rules myself, confirm');
    await press(page, 'Enter');
    await expect(confirm).toBeHidden();
    const rules = page.getByRole('grid', { name: 'Test score rules' });
    await expect(rules.locator('[data-own-row="0"]')).toBeFocused();
    await expect(sheet.locator('[data-own-on]')).toBeVisible();

    // Variables: a new outcome with a meaning.
    const vars = sheet.locator('[data-test-variables]');
    await vars.getByLabel('New variable').fill('PASSED');
    await vars.getByRole('combobox', { name: /^Type/ }).first().selectOption('boolean');
    await vars.getByRole('button', { name: 'Add variable' }).click();
    await expect(vars.locator('[data-var-row="PASSED"]')).toBeVisible();
    const detail = vars.locator('[data-var-detail="PASSED"]');
    await detail.getByLabel('Meaning', { exact: true }).fill('Passed the exam');
    await press(page, 'Tab');
    await expect(vars.locator('[data-var-row="SCORE"]')).toContainText('written by the editor');

    // A rule: If SCORE >= 3, Set PASSED to TRUE, Otherwise FALSE — all with the keyboard.
    await rules.locator('[data-own-row="1"]').click();
    await rules.locator('[data-own-row="1"]').focus();
    await press(page, 'Insert');
    let dialog = page.getByRole('dialog', { name: 'Add a rule' });
    await expect(dialog).toContainText('It goes after “Set MAXSCORE”.');
    await dialog.getByRole('radio', { name: 'If … (a condition)' }).check();
    await dialog.getByLabel('Condition (formula)').fill('SCORE >=');
    await expect(dialog.getByRole('button', { name: 'OK' })).toBeDisabled();
    await dialog.getByLabel('Condition (formula)').fill('SCORE >= 3');
    await expect(dialog.locator('[data-own-words]')).not.toBeEmpty();
    await expectNoAxeViolations(page, 'own rule dialog, light');
    await press(page, 'Enter');
    await expect(dialog).toBeHidden();
    await expect(rules.locator('[data-own-row="2.0"]')).toBeFocused();
    await press(page, 'Insert');
    dialog = page.getByRole('dialog', { name: 'Add a rule' });
    await expect(dialog).toContainText('inside “If”');
    await dialog.getByRole('combobox', { name: /^Variable/ }).selectOption('PASSED');
    await dialog.getByLabel('Value (formula)').fill('3');
    await expect(dialog.locator('[role="status"]')).not.toBeEmpty();
    await dialog.getByLabel('Value (formula)').fill('TRUE');
    await press(page, 'Enter');
    await expect(rules.locator('[data-own-row="2.0.0"]')).toBeFocused();
    await rules.locator('[data-own-row="2.0"]').click();
    await sheet.getByRole('button', { name: 'Add “Otherwise”' }).click();
    await expect(rules.locator('[data-own-row="2.1"]')).toBeFocused();
    await press(page, 'Insert');
    dialog = page.getByRole('dialog', { name: 'Add a rule' });
    await dialog.getByRole('combobox', { name: /^Variable/ }).selectOption('PASSED');
    await dialog.getByLabel('Value (formula)').fill('FALSE');
    await press(page, 'Enter');
    await expect(rules.locator('[data-own-row]')).toHaveCount(6);
    await expectNoAxeViolations(page, 'own rules sheet, light');

    // Test score now sets only the weights.
    await page.getByRole('tab', { name: 'Test score' }).click();
    await expect(page.locator('[data-score-own]')).toBeVisible();

    // Add feedback… with own rules (ux-jury P1-4): a variable of base type identifier shows it.
    await page.getByRole('tab', { name: 'Rules' }).click();
    await vars.getByLabel('New variable').fill('RESULT');
    await vars.getByRole('combobox', { name: /^Type/ }).first().selectOption('identifier');
    await vars.getByRole('button', { name: 'Add variable' }).click();
    await expect(vars.locator('[data-var-row="RESULT"]')).toBeVisible();
    await page.getByRole('tab', { name: 'Test score' }).click();
    await page.locator('[data-score-add-feedback]').click();
    const addOwn = page.getByRole('dialog', { name: 'Add feedback' });
    await expect(
      addOwn.getByRole('combobox', { name: 'Shown when this variable gets its value' }),
    ).toHaveValue('RESULT');
    await expect(addOwn).toContainText('Set the value of RESULT in your rules.');
    await expect(addOwn.locator('[data-feedback-max]')).toHaveCount(0);
    await expectNoAxeViolations(page, 'add test feedback with own rules, light');
    await addOwn.getByRole('button', { name: 'Add feedback' }).click();
    await expect(page.getByRole('heading', { name: /^Text of feedback/ })).toBeVisible();
    await page.keyboard.type('You are through.');
    await press(page, 'Escape');
    await press(page, 'Escape');
    const ownRow = page.locator('[data-feedback="FB_1"]');
    await expect(ownRow.locator('[data-feedback-field="outcome"]')).toHaveValue('RESULT');

    // Run to the end fills the Try column: every answer right gives 6 points, so PASSED is true.
    await press(page, 'Control+F2');
    const settings = page.locator('[data-test-preview-settings]');
    await settings.getByLabel('Answers').selectOption('right');
    await settings.getByRole('button', { name: 'Run to the end' }).click();
    await expect(page.locator('[data-try-outcomes]')).toBeVisible();
    await page.locator('[data-back-to-editing]').click();
    await page.getByRole('tab', { name: 'Rules' }).click();
    await expect(rules.locator('[data-own-row="2.0.0"]')).toContainText('true');

    // Undo takes the last rule back.
    await rules.locator('[data-own-row="2.1.0"]').click();
    await press(page, 'Delete');
    await expect(rules.locator('[data-own-row]')).toHaveCount(5);
    await press(page, 'Control+z');
    await expect(rules.locator('[data-own-row]')).toHaveCount(6);

    // Style sheets of the test, and what Properties of the test says.
    await pressTool(page, 'Style sheets…');
    const css = page.getByRole('dialog', { name: 'Style sheets of the test' });
    await css.getByRole('button', { name: 'Add a style sheet' }).click();
    await expect(css.getByLabel('File of style sheet 1')).toBeFocused();
    await css.getByLabel('File of style sheet 1').fill('../styles/exam.css');
    await css.getByLabel('Media of style sheet 1').fill('screen');
    await expectNoAxeViolations(page, 'style sheets dialog, light');
    await css.getByRole('button', { name: 'OK' }).click();
    await expect(css).toBeHidden();
    await page.getByRole('tab', { name: 'Outline' }).click();
    await focusRowOf(page, 'test', 'Exam');
    await expect(props(page).locator('[data-props-stylesheets]')).toContainText('Style sheets: 1');
    await expect(props(page).locator('[data-props-variables]')).toContainText('Variables: 4');

    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const xml = await savedFile(page, PKG, 'tests/exam.xml');
    expect(xml).toContain('<qti-outcome-else>');
    expect(xml).toMatch(
      /<qti-outcome-declaration[^>]*identifier="PASSED"[^>]*interpretation="Passed the exam"|<qti-outcome-declaration[^>]*interpretation="Passed the exam"[^>]*identifier="PASSED"/,
    );
    expect(xml).toContain(
      '<qti-stylesheet href="../styles/exam.css" media="screen" type="text/css"/>',
    );
    expect(xml).toMatch(
      /<qti-test-feedback[^>]*outcome-identifier="RESULT"[^>]*>\s*<qti-content-body>\s*<p>You are through\.<\/p>/,
    );
    expectXsdValid(xml, 'own-rules-exam.xml', xsdDir());
  });

  test('a section from a file, read-only rows, Copy into this test and an adaptive engine (slice 3)', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openPackage(page);
    await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
    await press(page, 'Enter');
    await expect(grid(page)).toBeVisible();
    await focusRowOf(page, 'section', 'Section B');
    await toolbar(page).getByRole('button', { name: 'Insert from file…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Insert from file' });
    await expect(dialog.getByRole('radio', { name: /Extra questions/ })).toBeChecked();
    await expectNoAxeViolations(page, 'insert section from file, light');
    // [asi-3.0.1:qti-assessment-section-ref/@identifier] Identifier: a bad or used one blocks Insert, a valid one is written.
    const idField = dialog.locator('[data-control-id="test.sectionFile.identifier"]');
    await idField.fill('1 bad');
    await expect(dialog.getByRole('alert')).toContainText('Not a valid identifier');
    await expect(dialog.getByRole('button', { name: 'Insert' })).toBeDisabled();
    await idField.fill('S_extra');
    await expect(dialog.getByRole('alert')).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Insert' }).click();
    await expect(dialog).toBeHidden();
    const ref = rowOf(page, 'sectionRef', 'Extra questions');
    await expect(ref).toBeFocused();
    expect((await idsInOrder(page)).slice(-2)).toEqual(['4:q1', '4:q6']);
    // The rows of the file are read-only and inherit from the part above the ref (facade).
    const inside = grid(page).locator('tr[data-in-file]').filter({ hasText: 'q6' });
    await expect(inside).toHaveAttribute(
      'aria-label',
      /in section file \.\.\/sections\/extra\.xml, read-only/,
    );
    await inside.click();
    await inside.focus();
    await press(page, 'Delete');
    await expect(inside).toBeVisible();
    await expect(page.locator('[data-in-file-refusal]')).toContainText('cannot be changed here');
    await press(page, 'Alt+Shift+s');
    await expect(inside.locator('.qe-to-settings')).toContainText('Attempts: 2 (from part p1)');
    await expect(inside.locator('.qe-to-settings')).toContainText('Show feedback: yes');
    await expect(props(page).locator('[data-in-file-note]')).toContainText('sections/extra.xml');
    await expectNoAxeViolations(page, 'rows of a section file, light');
    // Properties of the ref: the title comes from the file.
    await focusRowOf(page, 'sectionRef', 'Extra questions');
    await expect(props(page).getByLabel('Title', { exact: true })).toHaveValue('Extra questions');
    await expect(props(page).getByLabel('Identifier', { exact: true })).toHaveValue('S_extra');

    // Section B: chosen by an adaptive engine. Choose n and Shuffle go (XSD choice).
    await focusRowOf(page, 'section', 'Section B');
    await props(page).getByLabel('Questions', { exact: true }).selectOption('adaptive');
    const engine = props(page).locator('[data-adaptive-ref="engine"]');
    await engine.getByLabel('File', { exact: true }).fill('../cat/engine.xml');
    await expect(engine.getByLabel('Identifier', { exact: true })).toHaveValue('engine');
    await expect(rowOf(page, 'section', 'Section B')).toContainText('adaptive engine');
    await expect(rowOf(page, 'section', 'Section B')).toContainText('chosen during the test');
    await expectNoAxeViolations(page, 'adaptive selection, light');

    // Run to the end: the questions of the file are asked, the adaptive section is not simulated.
    await press(page, 'Control+F2');
    const settings = page.locator('[data-test-preview-settings]');
    await settings.getByLabel('Answers').selectOption('right');
    await settings.getByRole('button', { name: 'Run to the end' }).click();
    await expect(page.locator('[data-try-item="q6"]')).toContainText('Question 6');
    await expect(page.locator('[data-what-happened]')).toContainText('Not simulated');
    await page.locator('[data-back-to-editing]').click();

    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    let xml = await savedFile(page, PKG, 'tests/exam.xml');
    expect(xml).toContain(
      '<qti-assessment-section-ref href="../sections/extra.xml" identifier="S_extra"/>',
    );
    expect(xml).toContain(
      '<qti-adaptive-engine-ref href="../cat/engine.xml" identifier="engine"/>',
    );
    expect(xml).not.toContain('<qti-selection');
    expectXsdValid(xml, 'section-ref-exam.xml', xsdDir());

    // Copy into this test: an ordinary section, q1 renamed because the test has a q1.
    await focusRowOf(page, 'sectionRef', 'Extra questions');
    await props(page).getByRole('button', { name: 'Copy into this test' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'q1 → q1_2' })).toBeAttached();
    await expect(rowOf(page, 'section', 'Extra questions')).toBeVisible();
    await expect(grid(page).locator('tr[data-in-file]')).toHaveCount(0);
    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    xml = await savedFile(page, PKG, 'tests/exam.xml');
    expect(xml).not.toContain('qti-assessment-section-ref');
    expect(xml).toContain('identifier="q1_2"');
    expect(xml).toContain('href="../items/q5.xml"');
    expectXsdValid(xml, 'section-copied-exam.xml', xsdDir());
  });

  test('instructions on a section and test feedback after each answer or on a part (slice 3c)', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openPackage(page);
    await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
    await press(page, 'Enter');
    await expect(grid(page)).toBeVisible();
    // Instructions at the top of Section A, for students.
    await focusRowOf(page, 'section', 'Section A');
    await pressTool(page, 'Add instructions');
    const instructions = grid(page).locator('tr[data-kind="instructions"]');
    await expect(instructions).toBeFocused();
    await expect(instructions).toContainText('For: students');
    await expect(page.getByRole('status').filter({ hasText: 'Instructions added' })).toBeAttached();
    expect((await idsInOrder(page)).slice(2, 5)).toEqual([
      '3:Section A',
      '4:(no text yet)',
      '4:q1',
    ]);
    // Properties (shown for the selected row): For needs at least one; Use may be empty.
    const panel = page.locator('[data-instructions-props]');
    await expect(panel).toBeVisible();
    await panel.getByRole('checkbox', { name: 'Proctors' }).check();
    await panel.getByRole('checkbox', { name: 'Students' }).uncheck();
    // The last one stays checked, and the editor says why.
    await panel.getByRole('checkbox', { name: 'Proctors' }).click();
    await expect(panel.getByRole('checkbox', { name: 'Proctors' })).toBeChecked();
    await expect(
      page.getByRole('status').filter({ hasText: 'Instructions are for at least one group.' }),
    ).toBeAttached();
    await panel.getByRole('combobox', { name: /^Use/ }).selectOption('navigation');
    await expect(instructions).toContainText('For: proctors');
    await expectNoAxeViolations(page, 'instructions, light');
    // Delete on the row removes them, Ctrl+Z brings them back.
    await instructions.click();
    await instructions.focus();
    await press(page, 'Delete');
    await expect(instructions).toHaveCount(0);
    await expect(rowOf(page, 'section', 'Section A')).toBeFocused();
    await press(page, 'Control+z');
    await expect(instructions).toHaveCount(1);

    // A second part, submitted all at once.
    await toolbar(page).getByRole('button', { name: 'Add test part' }).click();
    const part2 = grid(page).locator('tr[data-kind="part"]').nth(1);
    await expect(part2).toBeFocused();
    await press(page, 'Enter');
    await props(page)
      .getByRole('combobox', { name: /^Submitting/ })
      .selectOption('simultaneous');

    // Test score: feedback on the test after each answer, hidden when reached.
    await page.getByRole('tab', { name: 'Test score' }).click();
    const sheet = page.locator('[data-test-sheet="score"]');
    await sheet.getByRole('radio', { name: 'Sum of the item scores' }).check();
    await addTestFeedback(page);
    const fb = sheet.locator('[data-feedback="FB_1"]');
    const when = fb.locator('[data-feedback-field="when"]');
    const forPart = fb.locator('[data-feedback-field="for"]');
    // On the simultaneous part *After each answer* is not offered, with the reason.
    await forPart.selectOption({ index: 2 });
    await expect(when.locator('option')).toHaveText(['At the end']);
    await expect(when).toHaveAccessibleDescription(/cannot be seen during the test/);
    // On the first part and on the test it is.
    await forPart.selectOption('p1');
    await expect(when.locator('option')).toHaveText(['At the end', 'After each answer']);
    await forPart.selectOption('');
    await when.selectOption('during');
    await fb.locator('[data-feedback-field="showHide"]').selectOption('hide');
    // Every select in the row shows its whole choice (walkthrough 2026-12-19, point 14).
    const cut = await fb.locator('select').evaluateAll((selects) =>
      selects
        .map((el) => {
          const select = el as HTMLSelectElement;
          const probe = document.createElement('span');
          probe.style.font = getComputedStyle(select).font;
          probe.style.whiteSpace = 'pre';
          probe.textContent = select.selectedOptions[0]?.text ?? '';
          document.body.append(probe);
          const fits = select.clientWidth >= probe.offsetWidth;
          probe.remove();
          return fits ? null : probe.textContent;
        })
        .filter((t) => t !== null),
    );
    expect(cut).toEqual([]);
    await expect(fb.getByRole('button', { name: /^Delete ./ })).toHaveText('Delete');
    // A data attribute of the feedback; it stays when the feedback is changed afterwards.
    await sheet.getByRole('button', { name: /^Attributes/ }).click();
    await sheet.locator('[data-control-id="page.attr.data-name"]').fill('data-topic');
    await sheet.locator('[data-control-id="page.attr.data-value"]').last().fill('leaves');
    await sheet.getByRole('button', { name: 'Add data attribute' }).click();
    await fb.locator('[data-feedback-field="showHide"]').selectOption('show');
    await fb.locator('[data-feedback-field="showHide"]').selectOption('hide');
    await expectNoAxeViolations(page, 'test feedback, light');

    // In the outline: "Feedback (1)" at the end of the test; Enter goes back to Test score.
    await page.getByRole('tab', { name: 'Outline' }).click();
    const fbRow = grid(page).locator('tr[data-kind="feedback"]');
    await expect(fbRow).toHaveCount(1);
    await expect(fbRow).toHaveAttribute('aria-level', '2');
    await expect(fbRow).toContainText('Feedback (1)');
    await fbRow.click();
    await fbRow.focus();
    await expect(page.locator('[data-feedback-props]')).toContainText('1 feedback text stands');
    await press(page, 'Delete');
    await expect(
      page.getByRole('status').filter({ hasText: 'on the Test score sheet' }),
    ).toBeAttached();
    await press(page, 'Enter');
    await expect(sheet.locator('[data-feedback="FB_1"] input').first()).toBeFocused();

    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const xml = await savedFile(page, PKG, 'tests/exam.xml');
    const rubric = /<qti-rubric-block [^>]*>/.exec(xml)?.[0] ?? '';
    expect(rubric).toContain('view="proctor"');
    expect(rubric).toContain('use="navigation"');
    const feedback = /<qti-test-feedback [^>]*>/.exec(xml)?.[0] ?? '';
    for (const attr of [
      'access="during"',
      'show-hide="hide"',
      'outcome-identifier="FEEDBACK"',
      'data-topic="leaves"',
    ])
      expect(feedback).toContain(attr);
    expectXsdValid(xml, 'rubric-exam.xml', xsdDir());

    // In the preview the feedback after each answer shows right after the answer, in the middle
    // and in What happened, and goes with the next question (info§2.10, ADR 0052 aanvulling).
    await press(page, 'Control+F2');
    const during = page.locator('[data-test-feedback-during]');
    await expect(page.locator('[data-test-where]')).toContainText('Question 1 of');
    await expect(during).toHaveCount(0);
    await page.locator('[data-test-submit]').click();
    await expect(during.locator('[data-during-feedback="FB_1"]')).toBeVisible();
    await expect(page.locator('[data-happened-feedback]')).toContainText(
      'Feedback after this answer',
    );
    await expectNoAxeViolations(page, 'feedback during the test, light');
    await page.locator('[data-test-next]').click();
    await expect(page.locator('[data-test-where]')).toContainText('Question 2 of');
    await expect(during).toHaveCount(0);
    await page.locator('[data-back-to-editing]').click();
  });

  test('[impl§6.2] Save keeps the picture of the instructions in a package whose manifest is bare', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openPackage(page);
    await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
    await press(page, 'Enter');
    await expect(grid(page)).toBeVisible();
    await focusRowOf(page, 'section', 'Section A');
    await pressTool(page, 'Add instructions');
    await expect(grid(page).locator('tr[data-kind="instructions"]')).toBeFocused();
    await press(page, 'Enter');
    const plane = page.locator('[data-test-text]');
    await expect(plane.locator('[contenteditable="true"]').first()).toBeFocused();
    await page.keyboard.type('Look at the plant.');
    await page.getByRole('menuitem', { name: 'Insert' }).click();
    await page.getByRole('menuitem', { name: /^Picture/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await page.locator('[data-control-id="page.image.file"]').setInputFiles({
      name: 'plant.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        'base64',
      ),
    });
    await expect(page.locator('[data-control-id="page.image.src"]')).toHaveValue(/^images\//);
    await page.locator('[data-control-id="page.image.alt"]').fill('A plant');
    await dialog.getByRole('button', { name: /^(Insert|Apply)$/ }).click();
    await expect(dialog).toBeHidden();
    await press(page, 'Escape');
    await press(page, 'Escape');
    await expect(plane).toHaveCount(0);
    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const bytes = await page.evaluate((p) => {
      const data = window.__qti3?.controller.disk.get(p);
      return data ? [...data] : null;
    }, PKG);
    const paths = unzipPackage(new Uint8Array(bytes ?? [])).files.map((f) => f.path);
    expect(paths.some((f) => /(^|\/)images\/plant.*\.png$/.test(f))).toBe(true);
  });

  test('the text of instructions and test feedback, edited in the test tab (slice 3c-2)', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openPackage(page);
    await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
    await press(page, 'Enter');
    await expect(grid(page)).toBeVisible();
    await focusRowOf(page, 'section', 'Section A');
    await pressTool(page, 'Add instructions');
    const instructions = grid(page).locator('tr[data-kind="instructions"]');
    await expect(instructions).toBeFocused();

    // Enter opens the text in place of the sheet, on a page without questions (info§5.160).
    await press(page, 'Enter');
    const plane = page.locator('[data-test-text]');
    await expect(
      plane.getByRole('heading', { name: 'Text of Instructions — Section A' }),
    ).toBeVisible();
    const text = plane.locator('[contenteditable="true"]').first();
    await expect(text).toBeFocused();
    await page.keyboard.type('Read every question twice.');
    // Insert › Instructions for a role is off, with the reason (info§5.160: not nested).
    await page.getByRole('menuitem', { name: 'Insert' }).click();
    const choice = page.getByRole('menuitem', { name: /^Instructions for a role/ });
    await expect(choice).toHaveAttribute('aria-disabled', 'true');
    await expect(choice).toHaveAccessibleDescription(/Instructions for a role hold only text/);
    await press(page, 'Escape');
    await expect(plane.locator('[data-qe-object="interaction"]')).toHaveCount(0);
    await expectNoAxeViolations(page, 'text of instructions, light');

    // Esc selects the block, Esc again goes back: on the row, titled by the first line; Ctrl+Z
    // takes the text back as one step.
    await text.focus();
    await press(page, 'Escape');
    await expect(plane).toHaveCount(1);
    await press(page, 'Escape');
    await expect(plane).toHaveCount(0);
    await expect(instructions).toBeFocused();
    await expect(instructions).toContainText('Read every question twice.');
    await press(page, 'Control+z');
    await expect(instructions).toContainText('(no text yet)');
    await press(page, 'Control+y');
    await expect(instructions).toContainText('Read every question twice.');

    // Test feedback: Text… on Test score; a value of the test in the text (impl§4.8.4).
    await page.getByRole('tab', { name: 'Test score' }).click();
    const sheet = page.locator('[data-test-sheet="score"]');
    await sheet.getByRole('radio', { name: 'Sum of the item scores' }).check();
    // Add feedback… opens the text of the new feedback straight away, as for an item.
    await sheet.getByRole('button', { name: 'Add feedback…' }).click();
    await page
      .getByRole('dialog', { name: 'Add feedback' })
      .getByRole('button', { name: 'Add feedback' })
      .click();
    await expect(
      plane.getByRole('heading', { name: /^Text of feedback — The test$/ }),
    ).toBeVisible();
    await expect(text).toBeFocused();
    await page.keyboard.type('Your score: ');
    await press(page, 'Control+F9');
    const printed = page.getByRole('dialog', { name: 'Show a value of the test' });
    await expect(printed).toBeVisible();
    await printed.getByRole('combobox', { name: 'Variable' }).selectOption('SCORE');
    await expectNoAxeViolations(page, 'printed variable in test feedback, light');
    await printed.getByRole('button', { name: 'Insert' }).click();
    await expect(printed).toBeHidden();
    await expect(text).toBeFocused();
    // The inserted value is selected; End goes back into the text, then Esc twice goes back.
    await press(page, 'End');
    await press(page, 'Escape');
    await press(page, 'Escape');
    await expect(sheet.locator('[data-feedback-text="FB_1"]')).toBeFocused();

    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const xml = await savedFile(page, PKG, 'tests/exam.xml');
    expect(xml).toMatch(
      /<qti-rubric-block [^>]*>\s*<qti-content-body>\s*<p>Read every question twice\.<\/p>/,
    );
    expect(xml).toMatch(
      /<qti-test-feedback [^>]*>[\s\S]*?<p>Your score: <qti-printed-variable [^>]*identifier="SCORE"/,
    );
    expectXsdValid(xml, 'text-exam.xml', xsdDir());
  });

  test('a picture chosen as a file in the text of instructions goes with its step (ADR 0062 G8)', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openPackage(page);
    const media = page
      .getByRole('treeitem')
      .filter({ hasText: /^Media/ })
      .locator('.qe-treeitem-count');
    const start = Number(await media.textContent());
    await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
    await press(page, 'Enter');
    await expect(grid(page)).toBeVisible();
    await focusRowOf(page, 'section', 'Section A');
    await pressTool(page, 'Add instructions');
    await expect(grid(page).locator('tr[data-kind="instructions"]')).toBeFocused();
    await press(page, 'Enter');
    const plane = page.locator('[data-test-text]');
    const text = plane.locator('[contenteditable="true"]').first();
    await expect(text).toBeFocused();
    await page.keyboard.type('Look at the plant.');

    await page.getByRole('menuitem', { name: 'Insert' }).click();
    await page.getByRole('menuitem', { name: /^Picture/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await page.locator('[data-control-id="page.image.file"]').setInputFiles({
      name: 'plant.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        'base64',
      ),
    });
    await expect(page.locator('[data-control-id="page.image.src"]')).toHaveValue(/^images\//);
    await page.locator('[data-control-id="page.image.alt"]').fill('A plant');
    await dialog.getByRole('button', { name: /^(Insert|Apply)$/ }).click();
    await expect(dialog).toBeHidden();
    await expect(plane.locator('[data-qe-object="image"] img')).toHaveCount(1);
    await expect(media).toHaveText(String(start + 1));

    await press(page, 'Control+z');
    await expect(plane.locator('[data-qe-object="image"] img')).toHaveCount(0);
    await expect(media).toHaveText(String(start));
    await press(page, 'Control+y');
    await expect(plane.locator('[data-qe-object="image"] img')).toHaveCount(1);
    await expect(media).toHaveText(String(start + 1));
  });

  test('[ADR 0062 §2c] a picture in the text of instructions leaves the package with Ctrl+Z in the outline, also after Save', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    // A package with a manifest that lists the test: Save keeps what the test refers to.
    const made = cp.createPackage({ identifier: 'PKG-plant-text' });
    cp.addTest(made, EXAM, { path: 'tests/exam.xml' });
    for (let n = 1; n <= 6; n += 1)
      cp.importFile(made, {
        path: `items/q${String(n)}.xml`,
        bytes: new TextEncoder().encode(item(n, n % 2 ? 1 : 2)),
      });
    cp.importFile(made, { path: 'sections/extra.xml', bytes: new TextEncoder().encode(EXTRA) });
    await openPackage(page, true, () => [
      ...zipPackage(createPackageData(cp.toPackageData(made).data.files)),
    ]);
    const pictures = async (): Promise<string[]> => {
      await press(page, 'Control+s');
      await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
      const bytes = await page.evaluate((p) => {
        const data = window.__qti3?.controller.disk.get(p);
        return data ? [...data] : null;
      }, PKG);
      return unzipPackage(new Uint8Array(bytes ?? []))
        .files.map((f) => f.path)
        .filter((p) => p.endsWith('.png'));
    };
    await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
    await press(page, 'Enter');
    await expect(grid(page)).toBeVisible();
    await focusRowOf(page, 'section', 'Section A');
    await pressTool(page, 'Add instructions');
    const instructions = grid(page).locator('tr[data-kind="instructions"]');
    await expect(instructions).toBeFocused();
    await press(page, 'Enter');
    const plane = page.locator('[data-test-text]');
    const text = plane.locator('[contenteditable="true"]').first();
    await expect(text).toBeFocused();
    await page.keyboard.type('Look at the plant.');
    await page.getByRole('menuitem', { name: 'Insert' }).click();
    await page.getByRole('menuitem', { name: /^Picture/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await page.locator('[data-control-id="page.image.file"]').setInputFiles({
      name: 'plant.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        'base64',
      ),
    });
    await expect(page.locator('[data-control-id="page.image.src"]')).toHaveValue(/^images\//);
    await page.locator('[data-control-id="page.image.alt"]').fill('A plant');
    await dialog.getByRole('button', { name: /^(Insert|Apply)$/ }).click();
    await expect(dialog).toBeHidden();
    await expect(plane.locator('[data-qe-object="image"] img')).toHaveCount(1);

    // Back in the outline, the text with its picture is one step of the test.
    await text.focus();
    await press(page, 'Escape');
    await press(page, 'Escape');
    await expect(plane).toHaveCount(0);
    await expect(instructions).toBeFocused();
    expect(await pictures()).toHaveLength(1);
    await press(page, 'Control+z');
    await expect(instructions).toContainText('(no text yet)');
    expect(await pictures()).toHaveLength(0);
    await press(page, 'Control+y');
    await expect(instructions).toContainText('Look at the plant.');
    expect(await pictures()).toHaveLength(1);
  });

  test('calm Properties: Time, Attempts and Conditions start closed in a new test and say "changed" only after a change', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openPackage(page);
    await page.getByRole('tab', { name: 'Start' }).click();
    await page.locator('[data-start-tile="test"]').focus();
    await press(page, 'Enter');
    await expect(grid(page)).toBeVisible();
    await focusRowOf(page, 'section', 'Section A');
    const head = (id: string) => props(page).locator(`section[data-section-id="test-${id}"] > h3`);
    for (const id of ['time', 'session', 'conditions', 'more']) {
      await expect(head(id).locator('button')).toHaveAttribute('aria-expanded', 'false');
      await expect(head(id)).not.toContainText('changed');
    }
    await expect(head('general').locator('button')).toHaveAttribute('aria-expanded', 'true');
    await openPropsSection(page, 'Time');
    await props(page).getByLabel('At most (minutes)', { exact: true }).fill('30');
    await press(page, 'Tab');
    await expect(head('time')).toContainText('changed');
    await expect(head('session')).not.toContainText('changed');
  });

  test('a new test from Start: one part and a section, questions added, saved valid', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openPackage(page);
    await page.getByRole('tab', { name: 'Start' }).click();
    await page.locator('[data-start-tile="test"]').focus();
    await press(page, 'Enter');
    await expect(grid(page)).toBeVisible();
    await expect(page.getByRole('tab', { name: /New test/ })).toBeVisible();
    expect(await idsInOrder(page)).toEqual(['1:New test', '2:part-1', '3:Section A']);
    await expect.poll(async () => (await active(page)).role).toBe('row');

    await focusRowOf(page, 'section', 'Section A');
    await page.getByRole('button', { name: 'Add items…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add items' });
    await dialog.getByRole('checkbox', { name: /Question 1/ }).check();
    await dialog.getByRole('checkbox', { name: /Question 2/ }).check();
    await dialog.getByRole('button', { name: 'Add' }).click();
    await expect(dialog).toBeHidden();
    expect(await idsInOrder(page)).toEqual([
      '1:New test',
      '2:part-1',
      '3:Section A',
      '4:q1',
      '4:q2',
    ]);
    // A part-level setting shows up on the items as inherited.
    await focusRowOf(page, 'part', 'part-1');
    await openPropsSection(page, 'Attempts and review');
    await props(page).getByLabel('Show feedback', { exact: true }).selectOption('true');
    await focusRowOf(page, 'itemRef', 'q1');
    await press(page, 'Alt+Shift+s');
    await expect(rowOf(page, 'itemRef', 'q1').locator('.qe-to-settings')).toHaveText(
      'Show feedback: yes (from part part-1)',
    );
    // Same as above in Properties names the source.
    await expect(
      props(page).getByLabel('Show feedback', { exact: true }).locator('option').first(),
    ).toHaveText('Same as above: yes (from part part-1)');
    await press(page, 'Alt+Shift+ArrowDown');
    expect((await idsInOrder(page)).slice(3)).toEqual(['4:q2', '4:q1']);
    // The test title is the tab title.
    await focusRowOf(page, 'test', 'New test');
    const title = props(page).getByLabel('Title', { exact: true });
    await title.fill('Mock exam');
    await expect(page.getByRole('tab', { name: /Mock exam/ })).toBeVisible();

    // The new test belongs to the open package (ADR 0057, doorloop 4.8): Ctrl+S writes it there
    // without a "Save package" dialog, next to the test that was there.
    await focusRowOf(page, 'itemRef', 'q1');
    await press(page, 'Control+s');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await savedFile(page, PKG, 'tests/exam.xml')).toContain('qti-assessment-test');
    // (This package's manifest is a bare <manifest/>: only the file goes in; adoptPackage.test.ts
    // covers the resource in a readable manifest.)
    const xml = await savedFile(page, PKG, 'new-test.xml');
    expect(xml).toContain('title="Mock exam"');
    expect(xml).toContain('<qti-item-session-control show-feedback="true"/>');
    expectXsdValid(xml, 'new-test.xml', xsdDir());
  });

  for (const scheme of ['dark', 'forced'] as const) {
    test(`axe is clean in ${scheme === 'dark' ? 'dark' : 'forced colours'}`, async ({ page }) => {
      // Eight axe runs (outline, jump dialog, Try, Rules, Test score, own rules, style sheets,
      // section file), each a few seconds in WebKit.
      test.setTimeout(150_000);
      await page.emulateMedia(
        scheme === 'dark' ? { colorScheme: 'dark' } : { forcedColors: 'active' },
      );
      await openPackage(page);
      await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
      await press(page, 'Enter');
      await expect(grid(page)).toBeVisible();
      await focusRowOf(page, 'itemRef', 'q1');
      await press(page, 'Alt+Shift+s');
      await expectNoAxeViolations(page, `outline ${scheme}`);
      if (scheme === 'forced') {
        // The selected row keeps readable text and carries a bar at its start.
        const look = await rowOf(page, 'itemRef', 'q1').evaluate((el) => {
          const style = getComputedStyle(el);
          const cell = el.querySelector('td');
          const first = cell ? getComputedStyle(cell) : style;
          return {
            color: style.color,
            background: style.backgroundColor,
            bar: first.borderInlineStartWidth,
          };
        });
        expect(look.color).not.toBe(look.background);
        expect(look.bar).toBe('4px');
      }
      // Slice 2: a jump in the dialog and as a row, Try the test and the Rules sheet.
      await focusRowOf(page, 'section', 'Section A');
      await toolbar(page).getByRole('button', { name: 'Jump after this…' }).click();
      const dialog = page.getByRole('dialog', { name: 'Jump after Section A' });
      await expect(dialog.locator('[data-rule-skips]')).toBeVisible();
      await expectNoAxeViolations(page, `jump dialog ${scheme}`);
      await press(page, 'Enter');
      await expect(grid(page).locator('tr[data-rule-kind="branch-rule"]')).toBeFocused();
      await press(page, 'F5');
      const settings = page.locator('[data-test-preview-settings]');
      await settings.getByLabel('Answers').selectOption('right');
      await settings.getByRole('button', { name: 'Run to the end' }).click();
      await expect(page.locator('[data-try-route]')).toBeVisible();
      await expectNoAxeViolations(page, `try the test ${scheme}`);
      await page.locator('[data-back-to-editing]').click();
      await page.getByRole('tab', { name: 'Rules' }).click();
      await expect(page.locator('[data-test-sheet="rules"]')).toContainText('Set SCORE_A');
      await expectNoAxeViolations(page, `rules sheet ${scheme}`);
      await page.getByRole('tab', { name: 'Test score' }).click();
      await page
        .locator('[data-test-sheet="score"]')
        .getByRole('radio', { name: 'Sum of the item scores' })
        .check();
      await addTestFeedback(page);
      await expect(page.locator('[data-feedback="FB_1"]')).toBeVisible();
      await expectNoAxeViolations(page, `test score sheet ${scheme}`);
      // Slice 3: the rules edited by hand, with Variables.
      await page.getByRole('tab', { name: 'Rules' }).click();
      await page.getByRole('button', { name: 'Edit rules myself…' }).click();
      await press(page, 'Enter');
      // The section score of the jump comes first: its If row is the first row.
      await expect(page.locator('[data-own-row="0.0"]')).toBeFocused();
      await expect(page.locator('[data-own-row="0.0"]')).toContainText('kept up to date');
      await page.getByRole('button', { name: 'Select SCORE', exact: true }).click();
      await expect(page.locator('[data-var-detail="SCORE"]')).toBeVisible();
      await expectNoAxeViolations(page, `own rules and variables ${scheme}`);
      await pressTool(page, 'Style sheets…');
      await page.getByRole('button', { name: 'Add a style sheet' }).click();
      await expectNoAxeViolations(page, `style sheets dialog ${scheme}`);
      await press(page, 'Escape');
      // A section file with its read-only rows.
      await page.getByRole('tab', { name: 'Outline' }).click();
      await focusRowOf(page, 'section', 'Section B');
      await toolbar(page).getByRole('button', { name: 'Insert from file…' }).click();
      await page
        .getByRole('dialog', { name: 'Insert from file' })
        .getByRole('button', { name: 'Insert' })
        .click();
      await expect(grid(page).locator('tr[data-in-file]').first()).toBeVisible();
      // Slice 3c: instructions and "Feedback (1)" rows.
      await pressTool(page, 'Add instructions');
      await expect(grid(page).locator('tr[data-kind="instructions"]')).toBeFocused();
      await expect(grid(page).locator('tr[data-kind="feedback"]')).toBeVisible();
      await expectNoAxeViolations(page, `section file and instructions ${scheme}`);
      // Slice 3c-2: Enter opens the text of the instructions; Esc goes back.
      await press(page, 'Enter');
      await expect(page.locator('[data-test-text] [contenteditable="true"]')).toBeFocused();
      await expectNoAxeViolations(page, `text of instructions ${scheme}`);
      await press(page, 'Escape');
      await press(page, 'Escape');
      await expect(grid(page).locator('tr[data-kind="instructions"]')).toBeFocused();
      await expect(page.locator('[data-instructions-props]')).toBeVisible();
      await expectNoAxeViolations(page, `instructions properties ${scheme}`);
    });
  }
});
