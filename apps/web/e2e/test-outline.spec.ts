// Test outline (ADR 0046, design step 8 variant A, slice 1): open and make a test, the outline as a
// treegrid with inherited values and their source, Properties with "Same as above", add, move and
// remove with the keyboard, Alt+Shift+1, Alt+Shift+S, and saving as XSD-valid XML (info§4.4,
// §5.159, §4.2, §5.6, §7.19, §7.40; both validators of spec/tools). Slice 2: jumps and conditions
// (info§2.8.3, §5.23, ADR 0037 §2), Run to the end of the test preview on rp.runTest and the Rules sheet. Slice 3: Edit
// rules myself (info§5.102, outcome processing), Rules › Variables (info§4.4.8) and the style sheets
// of the test (info§7.36).
//
// Three flows a teacher walks (snoeiplan gebied 8): an opened test, a new test from Start, jumps and
// conditions with Try the test. What each sheet writes (Test score, own rules, Variables, style sheets,
// section files, instructions, item links) is vitest in packages/editor/test/test-outline; axe in the
// colour modes is the sweep.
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
  expectXsdValid,
} from './helpers';
import { waitForIdle } from './idle';

const PKG = '/Documents/Exam package.zip';

/** No `points`: the item has no normal-maximum, so the outline has no points to show. */
const item = (n: number, points?: number) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"${points === undefined ? '' : ` normal-maximum="${String(points)}"`}/>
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
    files.push(textFile(`items/q${String(n)}.xml`, item(n, n === 6 ? undefined : n % 2 ? 1 : 2)));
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
  // The bar measures itself before it moves buttons into More actions.
  await waitForIdle(page, 100);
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

test.describe('Test outline', () => {
  test('[info§4.4 | asi-3.0.1] an opened test: inheritance, Properties, keyboard editing, undo and an XSD-valid save', async ({
    page,
  }) => {
    await openPackage(page, false);
    await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
    await press(page, 'Enter');
    await expect(grid(page)).toBeVisible();
    await expect.poll(async () => (await active(page)).role).toBe('row');
    // Walkthrough 10: rows show titles and plain words; identifiers only with Show QTI names.
    await expect(grid(page).locator('.qe-to-id')).toHaveCount(0);
    await expect
      .poll(async () => await idsInOrder(page))
      .toEqual([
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
    // An identifier never breaks at its hyphen ("item- / 1").
    await expect(grid(page).locator('.qe-to-id').first()).toHaveCSS('white-space', 'nowrap');
    await rowOf(page, 'test', 'Exam').focus();
    await expect
      .poll(async () => await idsInOrder(page))
      .toEqual(['1:Exam', '2:p1', '3:Section A', '4:q1', '4:q2', '3:Section B', '4:q3', '4:q4']);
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
    // The Problems panel of a test lists the problems of the test file (H5), not the page of a question.
    await press(page, 'F7');
    const problemsPanel = page.locator('[data-region="problems"]');
    await expect(problemsPanel).toBeVisible();
    await expect(problemsPanel.locator('[data-test-problems], .qe-empty').first()).toBeVisible();
    await props(page).getByRole('tab', { name: 'Selection', exact: true }).click();

    // Alt+Shift+1: parts and sections only; Alt+Shift+A: everything.
    await focusRowOf(page, 'section', 'Section A');
    await press(page, 'Alt+Shift+1');
    await expect
      .poll(async () => await idsInOrder(page))
      .toEqual(['1:Exam', '2:p1', '3:Section A', '3:Section B']);
    await press(page, 'Alt+Shift+a');
    await expect.poll(async () => await idsInOrder(page)).toHaveLength(8);

    // Alt+Shift+S: every row shows its settings with their source.
    await press(page, 'Alt+Shift+s');
    await expect(q1.locator('.qe-to-settings')).toHaveText('Attempts: 3 (from section Section A)');
    await expect(page.getByRole('button', { name: 'Show settings' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await press(page, 'Alt+Shift+s');
    await expect(q1.locator('.qe-to-settings')).toHaveCount(0);

    // Move q2 up and back down.
    await focusRowOf(page, 'itemRef', 'q2');
    await press(page, 'Alt+Shift+ArrowUp');
    await expect.poll(async () => (await idsInOrder(page)).slice(3, 5)).toEqual(['4:q2', '4:q1']);
    await expect(rowOf(page, 'itemRef', 'q2')).toBeFocused();
    await press(page, 'Alt+Shift+ArrowDown');
    await expect.poll(async () => (await idsInOrder(page)).slice(3, 5)).toEqual(['4:q1', '4:q2']);
    // Edit › Move up does what the key does (a menu item and its key say the same thing).
    await press(page, 'Alt+e');
    await page.getByRole('menuitem', { name: /^Move up/ }).click();
    await expect.poll(async () => (await idsInOrder(page)).slice(3, 5)).toEqual(['4:q2', '4:q1']);
    await focusRowOf(page, 'itemRef', 'q2');
    await press(page, 'Alt+Shift+ArrowDown');
    await expect.poll(async () => (await idsInOrder(page)).slice(3, 5)).toEqual(['4:q1', '4:q2']);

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
    await dialog.getByRole('button', { name: 'Add' }).focus();
    await press(page, 'Enter');
    await expect(dialog).toBeHidden();
    await expect(rowOf(page, 'itemRef', 'q5')).toHaveAttribute('aria-level', '4');
    await expect
      .poll(async () => (await idsInOrder(page)).slice(-2))
      .toEqual(['3:Section C', '4:q5']);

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
    expectXsdValid(xml, 'opened-exam.xml');

    await test.step('points and words at 1280 px (desktop walkthrough K2)', async () => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await focusRowOf(page, 'section', 'Section C');
      await page.getByRole('button', { name: 'Add items…' }).click();
      await dialog.getByRole('checkbox', { name: /Question 6/ }).check();
      await dialog.getByRole('button', { name: 'Add' }).click();
      await expect(rowOf(page, 'itemRef', 'q6').locator('td').nth(4)).toHaveText('no points set');
      // A long title wraps between its words, never inside one ("Netherla / nds").
      const broken = await rowOf(page, 'itemRef', 'q6')
        .locator('.qe-to-title')
        .evaluate((title) => {
          title.textContent = 'The provinces of the Netherlands';
          const node = title.firstChild as Text;
          return [...node.data.matchAll(/\S+/g)]
            .filter((word) => {
              const range = document.createRange();
              range.setStart(node, word.index);
              range.setEnd(node, word.index + word[0].length);
              return range.getClientRects().length > 1;
            })
            .map((word) => word[0]);
        });
      expect(broken).toEqual([]);
      await page.getByRole('tab', { name: 'Test score' }).click();
      await expect(page.locator('[data-score-max]')).toHaveText(
        'Total 7 points · 1 item without points',
      );
    });
  });

  test('a new test from Start: one part and a section, questions added, saved valid', async ({
    page,
  }) => {
    await openPackage(page);
    await page.getByRole('tab', { name: 'Start' }).click();
    await page.locator('[data-start-tile="test"]').focus();
    await press(page, 'Enter');
    await expect(grid(page)).toBeVisible();
    await expect(page.getByRole('tab', { name: /New test/ })).toBeVisible();
    await expect
      .poll(async () => await idsInOrder(page))
      .toEqual(['1:New test', '2:part-1', '3:Section A']);
    await expect.poll(async () => (await active(page)).role).toBe('row');

    await focusRowOf(page, 'section', 'Section A');
    // Calm Properties: Time starts closed in a new test and says "changed" only after a change.
    const time = props(page).locator('section[data-section-id="test-time"] > h3');
    await expect(time.locator('button')).toHaveAttribute('aria-expanded', 'false');
    await expect(time).not.toContainText('in use');
    await openPropsSection(page, 'Time');
    await props(page).getByLabel('At most (minutes)', { exact: true }).fill('30');
    await press(page, 'Tab');
    await expect(time).toContainText('in use');

    await focusRowOf(page, 'section', 'Section A');
    await page.getByRole('button', { name: 'Add items…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add items' });
    // Hand test 2026-12-23: the title, and the file name only on a second line.
    const first = dialog.locator('.qe-to-add-list li').first();
    const titleBox = await first.locator('span').first().boundingBox();
    const fileBox = await first.locator('code').boundingBox();
    expect(titleBox && fileBox && fileBox.y > titleBox.y + titleBox.height - 1).toBe(true);
    // Walkthrough K5: the items come in the order they were ticked, not the order of the package.
    await dialog.getByRole('checkbox', { name: /Question 2/ }).check();
    await dialog.getByRole('checkbox', { name: /Question 1/ }).check();
    await dialog.getByRole('button', { name: 'Add' }).click();
    await expect(dialog).toBeHidden();
    await expect
      .poll(async () => await idsInOrder(page))
      .toEqual(['1:New test', '2:part-1', '3:Section A', '4:q2', '4:q1']);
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
    await press(page, 'Alt+Shift+ArrowUp');
    await expect.poll(async () => (await idsInOrder(page)).slice(3)).toEqual(['4:q1', '4:q2']);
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
    expectXsdValid(xml, 'new-test.xml');
  });

  test('jumps and conditions, Try the test and the Rules sheet (slice 2)', async ({ page }) => {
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
    await press(page, 'Enter');
    await expect(dialog).toHaveCount(0);
    // The rule is a row below the section, at its level, and has the focus.
    const jump = grid(page).locator('tr[data-rule-kind="branch-rule"]');
    await expect(jump).toBeFocused();
    await expect(jump).toHaveAttribute('aria-level', '3');
    await expect(jump).toContainText('Skips: Section B (2 items)');
    await expect
      .poll(async () => await idsInOrder(page))
      .toEqual([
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
    expectXsdValid(xml, 'rules-exam.xml');
  });
});
