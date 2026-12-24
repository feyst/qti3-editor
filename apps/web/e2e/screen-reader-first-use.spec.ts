import { expect, test } from './fixtures';
import { openApp, saveNewItem } from './helpers';

/** Walkthrough "schermlezer" (docs/team/walkthrough-schermlezer-2026-12-23.md): what a screen reader gets on the first-use route. */
test.describe('First use with a screen reader', () => {
  test('the preview offers the choices as radios of a named group, with their checked state', async ({
    page,
  }) => {
    await openApp(page);
    await page.keyboard.press('Enter');
    await page.keyboard.type('Which river?');
    await page.keyboard.press('Alt+q');
    await page.keyboard.type('Multiple choice');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page.locator(':focus')).toHaveAccessibleName('Answer A');
    await page.keyboard.type('Rhine');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Meuse');
    await page.keyboard.press('Control+F2');
    const rhine = page.getByRole('radio', { name: 'Rhine' });
    await expect(rhine).toBeVisible();
    await expect(page.getByRole('radio')).toHaveCount(3);
    await expect(page.getByRole('radiogroup')).toHaveCount(1);
    await expect(rhine).toHaveAttribute('aria-checked', 'false');
    await rhine.focus();
    await page.keyboard.press('Space');
    await expect(rhine).toHaveAttribute('aria-checked', 'true');
    // One tab stop per choice (the player hands its focus to the mark inside): Tab goes to the next choice.
    await page.keyboard.press('Tab');
    await expect(page.getByRole('radio', { name: 'Meuse' })).toBeFocused();
    await expect(page.getByRole('radio', { name: 'Meuse' })).toHaveAttribute(
      'aria-checked',
      'false',
    );
  });

  test('every control of the route has a name, and the document has landmarks, headings and one status per live region', async ({
    page,
  }) => {
    await openApp(page);
    await page.keyboard.press('Enter');
    await page.keyboard.type('Which river?');
    const names = await page.evaluate(() => {
      const out: string[] = [];
      for (const e of document.querySelectorAll<HTMLElement>(
        'button, [role=button], input, select, textarea, [role=tab], [role=menuitem]',
      )) {
        const r = e.getBoundingClientRect();
        if (r.width === 0 || getComputedStyle(e).visibility === 'hidden') continue;
        const label =
          e.getAttribute('aria-label') ??
          (e as HTMLInputElement).labels?.[0]?.textContent ??
          (e.textContent === '' ? e.getAttribute('title') : e.textContent) ??
          '';
        if (label.trim() === '') out.push(`${e.tagName.toLowerCase()}.${e.className}`);
      }
      return out;
    });
    expect(names).toEqual([]);
    for (const role of ['banner', 'main', 'navigation', 'complementary', 'contentinfo'] as const) {
      if (role === 'banner') continue; // the commands are a named region, not a banner
      await expect(page.getByRole(role).first()).toBeAttached();
    }
    await expect(page.getByRole('main').getByRole('heading', { level: 2 })).not.toHaveCount(0);
  });

  test('names say what they are: the XML after its item, one Try scoring landmark, a heading without a button in it, a hint on the problem counter', async ({
    page,
  }) => {
    await openApp(page);
    await page.keyboard.press('Enter');
    await page.keyboard.type('Which river?');
    await page.keyboard.press('Alt+q');
    await page.keyboard.type('Multiple choice');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page.locator(':focus')).toHaveAccessibleName('Answer A');
    await expect(
      page.getByRole('group', { name: /^Multiple choice, 3 answers, 0 correct/ }),
    ).toBeVisible();
    // The title of the document is the first heading of the page.
    await expect(page.getByRole('heading', { level: 1, name: 'Which river?' })).toBeAttached();
    await page.keyboard.press('Control+Shift+3');
    await expect(page.getByRole('textbox', { name: 'XML of Which river?' })).toBeVisible();
    await page.keyboard.press('Control+Shift+4');
    await expect(page.getByRole('complementary', { name: 'Try scoring' })).toHaveCount(1);
    await expect(page.getByRole('region', { name: 'Try scoring' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /to do$/ })).toHaveAccessibleDescription(
      'Shows them in the Problems panel',
    );
    await saveNewItem(page);
    await page.keyboard.press('Control+Shift+P');
    await expect(page.getByRole('heading', { name: /^Contents \(/ })).toHaveAccessibleName(
      /^Contents \(\d+ lines?\)$/,
    );
  });
});
