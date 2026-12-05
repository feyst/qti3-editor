import { expect, test } from './fixtures';
import { active, newItem, openApp, press, runCommand } from './helpers';

/** Fixes from the app user test of 2026-12-04 (docs/ontwerpen/gebruikerstest-2026-12-04.md). */

test.describe('user test fixes', () => {
  test('#2 Start › Multiple choice: typing goes into the prompt, the question stays', async ({
    page,
  }) => {
    await openApp(page);
    await page.locator('[data-start-tile="multipleChoice"]').focus();
    await press(page, 'Enter');
    await expect
      .poll(async () => (await active(page)).label)
      .toBe('Question or instruction (optional prompt)');
    await page.keyboard.type('Which city is the capital of the Netherlands?');
    const question = page.locator('#qe-doc-panel [data-qe-object="interaction"]');
    await expect(question).toHaveCount(1);
    await expect(question.locator('.qe-ix-prompt')).toHaveValue(
      'Which city is the capital of the Netherlands?',
    );
  });

  test('#6 picture address: no request for each half-typed address', async ({ page }) => {
    const asked: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('example.invalid')) asked.push(r.url());
    });
    await openApp(page);
    await newItem(page);
    await page.getByRole('button', { name: 'Insert question' }).click();
    await page.getByRole('menuitem', { name: 'Click areas on a picture' }).click();
    const src = page.locator('[data-control-id="graphic.dialog.src"]');
    await src.focus();
    await page.keyboard.type('http://example.invalid/map.png', { delay: 5 });
    expect(asked).toEqual([]);
    await press(page, 'Tab');
    await expect.poll(() => asked.length).toBeGreaterThan(0);
    expect(new Set(asked)).toEqual(new Set(['http://example.invalid/map.png']));
  });

  test('#9 the status bar counts the page as it is, also in another view', async ({ page }) => {
    await openApp(page);
    await page.locator('[data-start-tile="multipleChoice"]').focus();
    await press(page, 'Enter');
    const counts = page.locator('[aria-label="Status bar"]');
    await expect(counts).not.toContainText('No problems');
    // Remove the question and go to the XML view before the check of the page has run.
    await press(page, 'Escape');
    await press(page, 'Backspace');
    await press(page, 'Control+Shift+3');
    await expect(page.locator('#qe-doc-panel [data-qe-object="interaction"]')).toHaveCount(0);
    const inXml = await counts.innerText();
    await press(page, 'Control+Shift+1');
    await page.waitForTimeout(600);
    expect(await counts.innerText()).toBe(inXml);
  });

  test('#11 Points names the question type in words; QTI names only with Show QTI names', async ({
    page,
  }) => {
    await openApp(page);
    await page.locator('[data-start-tile="multipleChoice"]').focus();
    await press(page, 'Enter');
    await press(page, 'Control+Shift+4');
    await expect(page.locator('[data-scoring-view]')).toBeVisible();
    await page.getByRole('tab', { name: /Points/ }).click();
    const kind = page.locator('[data-scoring-points] [data-scoring-kind]');
    await expect(kind).toHaveText('Multiple choice');
    await runCommand(page, 'Show QTI names');
    await expect(kind).toHaveText('Multiple choice (choice)');
  });

  test('#19 Start › Short answer makes a question with an answer box', async ({ page }) => {
    await openApp(page);
    const tile = page.locator('[data-start-tile="shortAnswer"]');
    await expect(tile).toBeEnabled();
    await expect(tile).not.toContainText('Not built yet');
    await tile.focus();
    await press(page, 'Enter');
    await expect(
      page.locator('#qe-doc-panel [data-qe-object="interaction"], #qe-doc-panel .qe-chip'),
    ).not.toHaveCount(0);
    await press(page, 'Control+Shift+3');
    expect(await page.locator('[data-xml-view]').inputValue()).toContain(
      '<qti-text-entry-interaction',
    );
  });

  test('#15 one full stop after the description; Change picture… once in Properties', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.getByRole('button', { name: 'Insert question' }).click();
    await page.getByRole('menuitem', { name: 'Click areas on a picture' }).click();
    const dialog = page.getByRole('dialog');
    await page.locator('[data-control-id="graphic.dialog.src"]').fill('images/nl.png');
    await page.locator('[data-control-id="graphic.dialog.alt"]').fill('A map with Utrecht.');
    await dialog.getByRole('button', { name: 'Insert' }).click();
    await expect(dialog).toBeHidden();
    const frame = page.locator('#qe-doc-panel [data-qe-object="interaction"]');
    await expect(frame).toHaveCount(1);
    const said = await frame.evaluate(
      (el) =>
        `${el.getAttribute('aria-label') ?? ''} ${el.textContent} ${[...el.querySelectorAll('[aria-label]')].map((x) => x.getAttribute('aria-label')).join(' ')}`,
    );
    expect(said).toContain('Utrecht.');
    expect(said).not.toContain('Utrecht..');
    const props = page.getByRole('complementary', { name: 'Properties' });
    await expect(props.getByText('Change picture…', { exact: true })).toHaveCount(1);
    await expect(props.getByRole('button', { name: 'Change picture…' })).toBeVisible();
  });
});
