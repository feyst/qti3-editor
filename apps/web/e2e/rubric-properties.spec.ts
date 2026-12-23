// Properties of instructions in an item (qti-rubric-block, info§5.120): the teacher sees "Students",
// not the QTI value "candidate" (woordenlijst W16); the QTI value shows only with Show QTI names.
// Found in the walkthrough of a converted QTI 2.x item (walkthrough-import-2026-12-19, #11).
import { expect, test, type Page } from './fixtures';
import {
  expectNoAxeViolations,
  expectXsdValid,
  openApp,
  openMore,
  openItemXml,
  press,
  runCommand,
  sheet,
} from './helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="rubric" title="Rubric" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body>
    <p>Question text</p>
    <qti-rubric-block view="candidate" use="instructions"><qti-content-body><p>Read this first</p></qti-content-body></qti-rubric-block>
  </qti-item-body>
</qti-assessment-item>`;

const properties = (page: Page) => page.getByRole('complementary', { name: 'Properties' });

async function selectRubric(page: Page): Promise<void> {
  // Click in the text, then take the step "Instructions" in the path of Properties.
  await page.locator('#qe-doc-panel [data-qe-object="rubric_block"] p').first().click();
  await properties(page).getByRole('button', { name: 'Instructions' }).click();
  await expect(properties(page).locator('[data-rubric-view]').first()).toBeVisible();
}

async function itemXml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

test.describe.configure({ timeout: 120_000 });

test.describe('Instructions in an item: Properties in teacher words', () => {
  test('[asi-3.0.1:qti-rubric-block[RubricBlockDType]/@view | asi-3.0.1:qti-rubric-block[RubricBlockDType]/@use] info§5.120: shows Students, not candidate; the choice writes the XML', async ({
    page,
  }) => {
    await openApp(page);
    await openItemXml(page, ITEM);
    await expect(page.locator('#qe-doc-panel [data-qe-object="rubric_block"]')).toContainText(
      'Instructions for students',
    );
    await selectRubric(page);
    const panel = properties(page);
    await expect(panel.getByRole('checkbox', { name: 'Students' })).toBeChecked();
    await expect(panel.getByRole('checkbox', { name: 'Scorers' })).not.toBeChecked();
    await expect(panel.getByLabel('Kind of instructions')).toHaveValue('instructions');
    expect(await panel.innerText()).not.toMatch(/\bcandidate\b/);
    await expectNoAxeViolations(page, 'properties of instructions');

    await panel.getByRole('checkbox', { name: 'Scorers' }).check();
    await panel.getByLabel('Kind of instructions').selectOption('scoring');
    await expect(page.locator('#qe-doc-panel [data-qe-object="rubric_block"]')).toContainText(
      'Instructions for students, scorers',
    );
    const xml = await itemXml(page);
    expect(xml).toMatch(/<qti-rubric-block[^>]*view="candidate scorer"/);
    expect(xml).toMatch(/<qti-rubric-block[^>]*use="scoring"/);
    expectXsdValid(xml);
  });

  test('woordenlijst regel 3: the QTI value "candidate" shows only with Show QTI names', async ({
    page,
  }) => {
    await openApp(page);
    await openItemXml(page, ITEM);
    await runCommand(page, 'Show QTI names');
    await selectRubric(page);
    await expect(
      properties(page).locator('[data-rubric-view="candidate"]').locator('..'),
    ).toContainText('candidate');
    await expect(sheet(page)).toBeVisible();
  });
});

test.describe('The answer name is a QTI name', () => {
  const CHOICE = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="c" title="Choice" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-simple-choice identifier="A">One</qti-simple-choice>
      <qti-simple-choice identifier="B">Two</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
</qti-assessment-item>`;

  test('woordenlijst regel 3: "Answer name: RESPONSE" shows only with Show QTI names', async ({
    page,
  }) => {
    await openApp(page);
    await openItemXml(page, CHOICE);
    await page.locator('#qe-doc-panel [data-qe-object="interaction"]').first().click();
    await openMore(page);
    await expect(properties(page).locator('[data-answer-name]')).toHaveCount(0);
    expect(await properties(page).innerText()).not.toContain('RESPONSE');
    await runCommand(page, 'Show QTI names');
    await expect(properties(page).locator('[data-answer-name]')).toContainText('RESPONSE');
  });
});

test.describe('Instructions for nobody (walkthrough instructies H3, RUBRIC-02)', () => {
  test('[asi-3.0.1:qti-rubric-block[RubricBlockDType]/@view] info§5.120.2: with every role unticked, Check says nobody sees the instructions', async ({
    page,
  }) => {
    await openApp(page);
    await openItemXml(page, ITEM);
    await selectRubric(page);
    await properties(page).getByRole('checkbox', { name: 'Students' }).uncheck();
    await press(page, 'F7');
    const status = page.locator('.qe-statusbar');
    await expect(status.getByRole('button', { name: /1 warning/ })).toBeVisible();
    await expect(page.getByText(/No role is chosen for these instructions/).first()).toBeVisible();
  });

  test('Insert › Instructions for a role starts for students, as instructions', async ({
    page,
  }) => {
    await openApp(page);
    await openItemXml(page, ITEM.replace(/<qti-rubric-block.*<\/qti-rubric-block>/s, ''));
    await sheet(page).focus();
    await press(page, 'Control+End');
    await runCommand(page, 'Instructions for a role');
    await expect(page.locator('#qe-doc-panel [data-qe-object="rubric_block"]')).toContainText(
      'Instructions for students',
    );
    const showAs = page.locator('[data-control-id="page.showAs"]');
    await expect(showAs.locator('option', { hasText: /^Student/ })).toBeAttached();
    const xml = await itemXml(page);
    expect(xml).toMatch(/<qti-rubric-block[^>]*view="candidate"/);
    expect(xml).toMatch(/<qti-rubric-block[^>]*use="instructions"/);
  });

  test('Show as always offers Student', async ({ page }) => {
    await openApp(page);
    await openItemXml(page, ITEM.replace(/<qti-rubric-block.*<\/qti-rubric-block>/s, ''));
    const showAs = page.locator('[data-control-id="page.showAs"]');
    await expect(showAs.locator('option', { hasText: /^Student/ })).toBeAttached();
  });
});

test.describe('More in teacher words (walkthrough instructies K5)', () => {
  test('woordenlijst regel 3: id, label and xml:base have a name of their own; the QTI name only with Show QTI names', async ({
    page,
  }) => {
    await openApp(page);
    await openItemXml(page, ITEM);
    await page.locator('#qe-doc-panel p', { hasText: 'Question text' }).click();
    await openMore(page);
    const panel = properties(page);
    await expect(panel.getByRole('textbox', { name: 'Anchor name' }).first()).toBeVisible();
    await expect(panel.getByRole('textbox', { name: 'Note for authors' }).first()).toBeVisible();
    for (const old of ['Identifier', 'Authoring label', 'Base address', 'Speech markup']) {
      await expect(panel.getByText(old, { exact: false })).toHaveCount(0);
    }
    await runCommand(page, 'Show QTI names');
    await expect(panel.locator('code.qe-qtiname', { hasText: /^id$/ }).first()).toBeVisible();
  });
});
