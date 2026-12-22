// A section in a file of its own (ontwerpvraag 12.2, ADR 0046 §2; info§7.5, impl§6.2.8):
// Properties › Move to its own file… (Word's Create subdocument) and Insert from file › New section
// file…. The test keeps a section ref with the same identifier; the file is a resource of its own,
// a dependency of the test; jumps are named before anything moves.
import { cp, parseItem, parseXml } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { active, expectNoAxeViolations, openApp, press } from './helpers';

const PKG = '/Documents/Exam package.zip';
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const item = (n: number) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1"/>
  <qti-item-body><p>Question ${String(n)}</p></qti-item-body>
</qti-assessment-item>
`;

const EXAM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="exam" title="Exam">
  <qti-test-part identifier="p1" navigation-mode="nonlinear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Practice: fractions" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
      <qti-assessment-item-ref identifier="q2" href="../items/q2.xml"/>
    </qti-assessment-section>
    <qti-assessment-section identifier="B" title="Challenge" visible="true">
      <qti-branch-rule target="C"><qti-base-value base-type="boolean">true</qti-base-value></qti-branch-rule>
      <qti-assessment-item-ref identifier="q3" href="../items/q3.xml"/>
    </qti-assessment-section>
    <qti-assessment-section identifier="C" title="Extra" visible="true">
      <qti-assessment-item-ref identifier="q4" href="../items/q4.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>
`;

function packageBytes(): number[] {
  const p = cp.createPackage({ identifier: 'PKG-sections' });
  cp.addTest(p, EXAM, { path: 'tests/exam.xml' });
  for (let n = 1; n <= 4; n += 1)
    cp.addItem(p, parseItem(item(n)), {
      path: `items/q${String(n)}.xml`,
    });
  return [...zipPackage(createPackageData(cp.toPackageData(p).data.files))];
}

const grid = (page: Page) => page.getByRole('treegrid', { name: 'Test outline' });
const rowOf = (page: Page, kind: string, text: string) =>
  grid(page).locator(`tr[data-kind="${kind}"]`).filter({ hasText: text });
const props = (page: Page) => page.getByRole('complementary', { name: 'Properties' });

async function openExam(page: Page): Promise<void> {
  await openApp(page);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(path, new Uint8Array(data));
      hooks.controller.nextPick(path);
    },
    [PKG, packageBytes()] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  const tree = page.getByRole('treeitem').filter({ hasText: /exam/i }).first();
  await expect(tree).toBeVisible();
  await tree.focus();
  await press(page, 'Enter');
  await expect(grid(page)).toBeVisible();
}

async function saved(page: Page, file: string): Promise<string> {
  const bytes = await page.evaluate((p) => {
    const data = window.__qti3?.controller.disk.get(p);
    return data ? [...data] : null;
  }, PKG);
  const files = unzipPackage(new Uint8Array(bytes ?? [])).files;
  return new TextDecoder().decode(files.find((f) => f.path === file)?.bytes);
}

async function selectSection(page: Page, text: string): Promise<void> {
  const row = rowOf(page, 'section', text);
  await row.click();
  await expect(row).toHaveAttribute('aria-selected', 'true');
}

test.describe('Test outline: a section in a file of its own', () => {
  test('[info§7.5 | impl§6.2.8] Move to its own file…: the ref keeps the identifier, the file is a dependency, Ctrl+Z puts it back', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openExam(page);
    await selectSection(page, 'Practice: fractions');
    await openMoreOfTest(page);
    await props(page).getByRole('button', { name: 'Move to its own file…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Move to its own file' });
    await expect(dialog.getByLabel('File name')).toHaveValue('practice-fractions.xml');
    // Nothing jumps into or out of Practice: no warnings.
    await expect(dialog.locator('[data-move-warnings]')).toHaveCount(0);
    await expectNoAxeViolations(page, 'move to its own file');
    await dialog.getByRole('button', { name: 'Move' }).click();
    await expect(dialog).toBeHidden();
    const ref = rowOf(page, 'sectionRef', 'Practice: fractions');
    await expect(ref).toBeVisible();
    // The items are rows of the file now: read-only.
    await expect(grid(page).locator('tr[data-in-file]').first()).toBeVisible();
    await press(page, 'Control+s');
    await expect
      .poll(async () =>
        (await saved(page, 'tests/practice-fractions.xml')).includes('qti-assessment-section'),
      )
      .toBe(true);
    const file = await saved(page, 'tests/practice-fractions.xml');
    expect(file).toContain('identifier="A"');
    expect(file).toContain('href="../items/q1.xml"');
    const testXml = await saved(page, 'tests/exam.xml');
    expect(testXml).toMatch(
      /<qti-assessment-section-ref[^>]*identifier="A"[^>]*href="practice-fractions\.xml"|<qti-assessment-section-ref[^>]*href="practice-fractions\.xml"[^>]*identifier="A"/,
    );
    const resources = cp.getResources(parseXml(await saved(page, 'imsmanifest.xml')).root);
    const section = resources.find((r) => r.href === 'tests/practice-fractions.xml');
    const exam = resources.find((r) => r.href === 'tests/exam.xml');
    expect(section?.type).toBe('imsqti_section_xmlv3p0');
    expect(exam?.dependencies).toContain(section?.identifier);
    // Ctrl+Z: the section is back in the test.
    await rowOf(page, 'sectionRef', 'Practice: fractions').focus();
    await press(page, 'Control+z');
    await expect(rowOf(page, 'section', 'Practice: fractions')).toBeVisible();
    await expect.poll(async () => (await active(page)).role).toBe('row');
  });

  test('[ADR 0062 G5 | impl§6.2.8] Ctrl+Z also takes the section file out of the package, Ctrl+Y brings it and the dependency back', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openExam(page);
    const inPackage = async () => {
      await press(page, 'Control+s');
      const manifest = await saved(page, 'imsmanifest.xml');
      return {
        file: (await saved(page, 'tests/practice-fractions.xml')) !== '',
        manifest: manifest.includes('practice-fractions.xml'),
      };
    };
    expect(await inPackage()).toEqual({ file: false, manifest: false });
    await selectSection(page, 'Practice: fractions');
    await openMoreOfTest(page);
    await props(page).getByRole('button', { name: 'Move to its own file…' }).click();
    await page
      .getByRole('dialog', { name: 'Move to its own file' })
      .getByRole('button', { name: 'Move' })
      .click();
    await expect(rowOf(page, 'sectionRef', 'Practice: fractions')).toBeVisible();
    expect(await inPackage()).toEqual({ file: true, manifest: true });
    await rowOf(page, 'sectionRef', 'Practice: fractions').focus();
    await press(page, 'Control+z');
    await expect(rowOf(page, 'section', 'Practice: fractions')).toBeVisible();
    await expect.poll(inPackage).toEqual({ file: false, manifest: false });
    await press(page, 'Control+y');
    await expect(rowOf(page, 'sectionRef', 'Practice: fractions')).toBeVisible();
    await expect.poll(inPackage).toEqual({ file: true, manifest: true });
  });

  test('[ADR 0062 G5] Ctrl+Z after New section file… leaves no file behind', async ({ page }) => {
    test.setTimeout(150_000);
    await openExam(page);
    await selectSection(page, 'Extra');
    await page
      .getByRole('toolbar', { name: 'Outline' })
      .getByRole('button', { name: 'Insert from file…' })
      .click();
    await page
      .getByRole('dialog', { name: 'Insert from file' })
      .getByRole('button', { name: 'New section file…' })
      .click();
    await expect(rowOf(page, 'sectionRef', 'New section')).toBeVisible();
    const has = async () => {
      await press(page, 'Control+s');
      return (await saved(page, 'tests/new-section.xml')) !== '';
    };
    expect(await has()).toBe(true);
    await rowOf(page, 'sectionRef', 'New section').focus();
    await press(page, 'Control+z');
    await expect(rowOf(page, 'sectionRef', 'New section')).toHaveCount(0);
    await expect.poll(has).toBe(false);
  });

  test('[ADR 0046 §2] the dialog names a jump that leaves the section before it moves', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openExam(page);
    await selectSection(page, 'Challenge');
    await openMoreOfTest(page);
    await props(page).getByRole('button', { name: 'Move to its own file…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Move to its own file' });
    await expect(dialog.locator('[data-move-warnings]')).toContainText(
      'It only works in tests that have “C”',
    );
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(rowOf(page, 'section', 'Challenge')).toBeVisible();
  });

  test('[info§7.5] Insert from file › New section file…: an empty section file and a ref to it', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openExam(page);
    await selectSection(page, 'Extra');
    await page
      .getByRole('toolbar', { name: 'Outline' })
      .getByRole('button', { name: 'Insert from file…' })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Insert from file' });
    await dialog.getByRole('button', { name: 'New section file…' }).click();
    await expect(dialog).toBeHidden();
    await expect(rowOf(page, 'sectionRef', 'New section')).toBeVisible();
    await press(page, 'Control+s');
    await expect
      .poll(async () => (await saved(page, 'tests/new-section.xml')).includes('New section'))
      .toBe(true);
  });
});

/** Move to its own file… sits under More in the Properties of a section. */
async function openMoreOfTest(page: Page): Promise<void> {
  const more = props(page).getByRole('button', { name: 'More', exact: true });
  if ((await more.getAttribute('aria-expanded')) === 'false') await more.click();
}
