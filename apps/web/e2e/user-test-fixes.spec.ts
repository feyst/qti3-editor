import { expect, test } from './fixtures';
import { waitForIdle } from './idle';
import { active, expectNoAxeViolations, newItem, openApp, press, runCommand } from './helpers';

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
    await waitForIdle(page);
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

  test('#16 Properties in Structure and XML do not show the old selection of the page', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Some text');
    const props = page.getByRole('complementary', { name: 'Properties' });
    await expect(props.locator('[data-kind-title]')).toHaveText('Paragraph');
    await press(page, 'Control+Shift+2');
    await expect(props.locator('.qe-breadcrumb')).not.toContainText('Paragraph');
    await press(page, 'Control+Shift+3');
    await expect(props).toContainText('The XML view shows the whole item');
    await expect(props.locator('.qe-breadcrumb')).toHaveCount(0);
  });

  test('#17 long lines in the XML view wrap inside the box', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.insertText('word '.repeat(80));
    await press(page, 'Control+Shift+3');
    const view = page.locator('[data-xml-editor] .cm-scroller');
    await expect(view).toBeVisible();
    const fits = await view.evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
    expect(fits).toBe(true);
  });

  test('#13 the answer box popover: a visible label, popover colours in dark, a normal checkbox', async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Leaves use sunlight');
    await press(page, 'Shift+Control+ArrowLeft');
    await runCommand(page, 'Short answer');
    const pop = page.locator('.qe-popover');
    await expect(pop).toBeVisible();
    // The Try it field is named by text on screen, not only by aria-label (WCAG 3.3.2).
    const field = pop.getByRole('textbox', { name: 'Type an answer' });
    await expect(field).toBeVisible();
    expect(await field.getAttribute('aria-label')).toBeNull();
    await expect(pop.locator('label', { hasText: 'Type an answer' })).toBeVisible();
    // "Another accepted answer" has the background of the popover, not of the light sheet.
    const colours = await pop.evaluate((el) => {
      const add = el.querySelector('.qe-ix-add');
      return add
        ? [getComputedStyle(add).backgroundColor, getComputedStyle(el).backgroundColor]
        : ['', 'missing'];
    });
    expect(colours[0]).toBe(colours[1]);
    const check = pop.getByRole('checkbox', { name: 'Ignore capitals' });
    const size = await check.boundingBox();
    expect(size?.width ?? 0).toBeLessThanOrEqual(20);
    expect(size?.height ?? 0).toBeLessThanOrEqual(20);
    await expectNoAxeViolations(page, 'answer box popover, dark');
  });

  test('#14 the lines above the sheet start where Show as starts', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    const left = (selector: string) =>
      page
        .locator(selector)
        .first()
        .evaluate((el) => Math.round(el.getBoundingClientRect().left));
    const showAs = await left('.qe-showbar-label');
    expect(await left('[data-read-aloud-toggle]')).toBe(showAs);
    const materials = page.locator('[data-materials-line]');
    if ((await materials.count()) > 0)
      expect(
        await materials.evaluate((el) => {
          const r = document.createRange();
          r.selectNodeContents(el);
          return Math.round(r.getBoundingClientRect().left);
        }),
      ).toBe(showAs);
  });

  test('#18 Structure follows the item: the question under Item text, "none" only when missing', async ({
    page,
  }) => {
    await openApp(page);
    await page.locator('[data-start-tile="multipleChoice"]').focus();
    await press(page, 'Enter');
    await press(page, 'Control+Shift+2');
    const tree = page.locator('.qe-structure [role="tree"]');
    const question = tree.getByRole('treeitem', { name: /^Question 1: Multiple choice/ });
    await expect(question).toBeVisible();
    await expect(question).toHaveAttribute('aria-level', '2');
    await expect(tree.getByRole('treeitem', { name: /^Variables/ })).not.toContainText(/none/i);
    await expect(tree.getByRole('treeitem', { name: /^Pop-up feedback/ })).toContainText(/none/i);
    await expectNoAxeViolations(page, 'structure view');
  });
});
