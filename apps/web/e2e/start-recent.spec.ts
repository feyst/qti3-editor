// Start (Tauri smoke test): a long place under Recent is cut in the middle, with the whole place in
// the tooltip and for a screen reader; it never runs out of its column.
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp } from './helpers';

const itemXml = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q1" title="Capital" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p>Capital of France?</p></qti-item-body>
</qti-assessment-item>`;

async function offer(page: Page, path: string): Promise<void> {
  await page.evaluate(
    ([p, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(p, new TextEncoder().encode(data));
      hooks.controller.nextPick(p);
    },
    [path, itemXml] as const,
  );
}

test.describe('Start', () => {
  test('a long place under Recent is cut in the middle; the whole place is in the tooltip and for a screen reader', async ({
    page,
  }) => {
    await openApp(page);
    const long =
      '/Users/teacher/Documents/School year 2026-2027/Biology/Term 2/Tests and quizzes/capital.xml';
    await offer(page, long);
    await page.getByRole('button', { name: /^Open/ }).click();
    await expect(page.getByRole('tab', { name: /Capital/ })).toBeVisible();
    await page.getByRole('tab', { name: 'Start' }).click();
    const recent = page.locator('section[aria-labelledby="qe-recent"]');
    const place = recent.locator('.qe-start-place').first();
    await expect(place).toBeVisible();
    const where = (await place.getAttribute('title')) ?? '';
    expect(where.length).toBeGreaterThan(48);
    const shown = (await place.locator('[aria-hidden="true"]').textContent()) ?? '';
    expect(shown).toContain('…');
    expect(shown.length).toBeLessThanOrEqual(48);
    // Cut between folders: the first folder stays, then "…" (desktop walkthrough L8).
    expect(shown.startsWith(`${where.split('/').slice(0, 2).join('/')}/…/`)).toBe(true);
    expect(shown.endsWith(where.slice(-10))).toBe(true);
    await expect(place.locator('.qe-sr')).toHaveText(where);
    // Nothing runs out of the column of Recent.
    const column = await recent.boundingBox();
    const row = await recent.locator('li').first().boundingBox();
    expect(column).not.toBeNull();
    expect(row).not.toBeNull();
    if (column && row) expect(row.x + row.width).toBeLessThanOrEqual(column.x + column.width + 1);
    await expectNoAxeViolations(page, 'start with a long recent place');

    // 1.4.10 Reflow: in a narrow window nothing scrolls sideways.
    await page.setViewportSize({ width: 320, height: 256 });
    await expect(place.locator('[aria-hidden="true"]')).toContainText('…');
    // The layout follows the new size a moment later.
    const overflow = () =>
      page.evaluate(() => {
        const wide = (el: Element | null) => (el ? el.scrollWidth > el.clientWidth + 1 : false);
        return {
          page: document.documentElement.scrollWidth > window.innerWidth,
          start: wide(document.querySelector('.qe-start')),
          panel: wide(document.getElementById('qe-doc-panel')),
        };
      });
    await expect.poll(overflow).toEqual({ page: false, start: false, panel: false });
  });
});
