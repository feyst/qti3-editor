import { expect, test } from './fixtures';
import { openApp } from './helpers';

/** Walkthrough "schermlezer" (docs/team/walkthrough-schermlezer-2026-12-23.md): what a screen reader gets on the first-use route. */
test('landmarks, headings and names on the first-use route; the preview has radios in a named group', async ({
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
  await page.keyboard.press('Alt+q');
  await page.keyboard.type('Multiple choice');
  await page.keyboard.press('Enter'); // in an open item the first hit is Insert > Question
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
  await expect(page.getByRole('radio', { name: 'Meuse' })).toHaveAttribute('aria-checked', 'false');
});
