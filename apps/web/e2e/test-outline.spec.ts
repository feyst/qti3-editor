// Test outline (ADR 0046, design step 8 variant A, slice 1): open and make a test, the outline as a
// treegrid with inherited values and their source, Properties with "Same as above", add, move and
// remove with the keyboard, Alt+Shift+1, Ctrl+Shift+8, and saving as XSD-valid XML (info §4.2,
// §5.157, §5.6, §5.4, §7.19, §7.40; both validators of spec/tools).
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPackageData, textFile, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { active, expectFocusNotBody, expectNoAxeViolations, openApp, press } from './helpers';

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

async function openPackage(page: Page): Promise<void> {
  const files = [textFile('imsmanifest.xml', '<manifest/>'), textFile('tests/exam.xml', EXAM)];
  for (let n = 1; n <= 6; n += 1)
    files.push(textFile(`items/q${String(n)}.xml`, item(n, n % 2 ? 1 : 2)));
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
  await expect(page.getByRole('treeitem').filter({ hasText: /exam/i }).first()).toBeVisible();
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
  test('an opened test: inheritance, Properties, keyboard editing, undo and an XSD-valid save', async ({
    page,
  }, info) => {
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
    await expect.poll(async () => (await active(page)).role).not.toBe('row');
    const attempts = props(page).getByLabel('Attempts', { exact: true });
    await expect(attempts.locator('option').first()).toHaveText('Same as above: 2 (from part p1)');
    await attempts.selectOption('3');
    await expect(q1.locator('td').nth(2)).toHaveText('3from section Section A');
    await expect(rowOf(page, 'section', 'Section A').locator('td').nth(2)).toHaveText('3');

    // Alt+Shift+1: parts and sections only; Alt+Shift+A: everything.
    await focusRowOf(page, 'section', 'Section A');
    await press(page, 'Alt+Shift+1');
    expect(await idsInOrder(page)).toEqual(['1:Exam', '2:p1', '3:Section A', '3:Section B']);
    await press(page, 'Alt+Shift+a');
    expect(await idsInOrder(page)).toHaveLength(8);

    // Ctrl+Shift+8: every row shows its settings with their source.
    await press(page, 'Control+Shift+8');
    await expect(q1.locator('.qe-to-settings')).toHaveText('Attempts: 3 (from section Section A)');
    await expect(page.getByRole('button', { name: 'Show settings' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expectNoAxeViolations(page, 'settings shown');
    await press(page, 'Control+Shift+8');
    await expect(q1.locator('.qe-to-settings')).toHaveCount(0);

    // Move q2 up and back down.
    await focusRowOf(page, 'itemRef', 'q2');
    await press(page, 'Alt+Shift+ArrowUp');
    expect((await idsInOrder(page)).slice(3, 5)).toEqual(['4:q2', '4:q1']);
    await expect(rowOf(page, 'itemRef', 'q2')).toBeFocused();
    await press(page, 'Alt+Shift+ArrowDown');
    expect((await idsInOrder(page)).slice(3, 5)).toEqual(['4:q1', '4:q2']);

    // An item stays in its section; a section moves into the one above and Ctrl+Z undoes it.
    await focusRowOf(page, 'itemRef', 'q4');
    await press(page, 'Alt+Shift+ArrowLeft');
    await expect(page.locator('[data-announcer]')).toHaveText('A question must stay in a section.');
    await focusRowOf(page, 'section', 'Section B');
    await press(page, 'Alt+Shift+ArrowRight');
    await expect(rowOf(page, 'section', 'Section B')).toHaveAttribute('aria-level', '4');
    await press(page, 'Control+z');
    await expect(rowOf(page, 'section', 'Section B')).toHaveAttribute('aria-level', '3');
    await expectFocusNotBody(page, 'undo');

    // Insert adds Section C after B; Add questions… puts question 5 in it.
    await focusRowOf(page, 'section', 'Section B');
    await press(page, 'Insert');
    await expect(rowOf(page, 'section', 'Section C')).toBeFocused();
    await page.getByRole('button', { name: 'Add questions…' }).focus();
    await press(page, 'Enter');
    const dialog = page.getByRole('dialog', { name: 'Add questions' });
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
    expectXsdValid(xml, 'opened-exam.xml', info.outputPath('xsd'));
  });

  test('a new test from Start: one part and a section, questions added, saved valid', async ({
    page,
  }, info) => {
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
    await page.getByRole('button', { name: 'Add questions…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add questions' });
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
    await props(page).getByLabel('Show feedback', { exact: true }).selectOption('true');
    await focusRowOf(page, 'itemRef', 'q1');
    await press(page, 'Control+Shift+8');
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

    await focusRowOf(page, 'itemRef', 'q1');
    await press(page, 'Control+s');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.evaluate(() => {
      window.__qti3?.controller.nextPick('/Documents/mock exam.zip');
    });
    await press(page, 'Enter');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    const xml = await savedFile(page, '/Documents/mock exam.zip', 'qe-test.xml');
    expect(xml).toContain('title="Mock exam"');
    expect(xml).toContain('<qti-item-session-control show-feedback="true"/>');
    expectXsdValid(xml, 'new-test.xml', info.outputPath('xsd'));
  });

  for (const scheme of ['dark', 'forced'] as const) {
    test(`axe is clean in ${scheme === 'dark' ? 'dark' : 'forced colours'}`, async ({ page }) => {
      await page.emulateMedia(
        scheme === 'dark' ? { colorScheme: 'dark' } : { forcedColors: 'active' },
      );
      await openPackage(page);
      await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().focus();
      await press(page, 'Enter');
      await expect(grid(page)).toBeVisible();
      await focusRowOf(page, 'itemRef', 'q1');
      await press(page, 'Control+Shift+8');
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
    });
  }
});
