import { expect, type Page } from '@playwright/test';

/** Focus must never be on `body` after an action (schil.md section 2). Polls briefly: the
 * app moves focus a frame after state changes. */
export async function expectFocusNotBody(page: Page, step: string): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.tagName ?? 'NONE'), {
      message: `focus fell to body after: ${step}`,
      timeout: 2000,
    })
    .not.toMatch(/^(BODY|NONE|HTML)$/);
}

/** Press keys one by one and check focus after each. */
export async function press(page: Page, ...keys: string[]): Promise<void> {
  for (const key of keys) {
    await page.keyboard.press(key);
    await expectFocusNotBody(page, key);
  }
}

export const active = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    return {
      tag: el?.tagName ?? '',
      role: el?.getAttribute('role') ?? '',
      label: el?.getAttribute('aria-label') ?? '',
      field: el?.dataset['fieldId'] ?? '',
      text: (el?.textContent ?? '').trim().slice(0, 60),
      controlId: el?.dataset['controlId'] ?? '',
    };
  });

/** Opens the app with a platform override, e.g. `os:mac,runtime:tauri`. */
export async function openApp(page: Page, env?: string): Promise<void> {
  await page.goto(env ? `/?env=${env}` : '/');
  await expect(page.getByRole('tablist', { name: 'Open documents' })).toBeVisible();
  await expectFocusNotBody(page, 'start-up');
}

/** Creates a new item from the Start tab, keyboard only (the web build has no Ctrl+N). */
export async function newItem(page: Page): Promise<void> {
  await page.locator('[data-start-tile="item"]').focus();
  await press(page, 'Enter');
  await expect.poll(async () => (await active(page)).field).toBe('paragraph');
}

/** Name of the F6 region that holds the focus. */
export const regionName = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement;
    if (!el) return '';
    if (el.closest('footer')) return 'status';
    if (el.closest('.qe-commands')) return 'commands';
    const region = el.closest('[data-region]')?.getAttribute('data-region');
    if (region) return region;
    return el.closest('[role="tablist"]') ? 'tabs' : '';
  });
