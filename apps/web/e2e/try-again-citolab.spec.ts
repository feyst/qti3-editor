// "Try again" in the Citolab column (ADR 0029 section 2c): the sessions A-D of the ADR, played in the
// player. The margin compares the editor's engine with the player per attempt: score, which feedback
// shows (ATTEMPT_FEEDBACK and FEEDBACK) and whether the question is done. info§2.2.2.3, info§5.45,
// info§7.19.1.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { openApp, press } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const EXAMPLE = readFileSync(
  join(REPO, 'docs/besluiten/voorbeelden/0029-adaptief-opnieuw-proberen.xml'),
  'utf8',
);

const margin = (page: Page) => page.getByRole('complementary', { name: 'What happened' });
const attempt = (page: Page, n: number) => margin(page).locator(`[data-attempt="${String(n)}"]`);
const player = (page: Page) => page.locator('.qe-player-host');
const choice = (page: Page, text: string) =>
  page.locator('.qe-player-host qti-simple-choice', { hasText: text });
const hint = (page: Page) => page.locator('.qe-player-host qti-end-attempt-interaction').first();
const submit = (page: Page) => page.getByRole('button', { name: 'Submit' });
const left = (page: Page) => page.locator('[data-sitting-left]');

async function exampleInPlayer(page: Page): Promise<void> {
  const path = '/Documents/try-again.zip';
  const bytes = zipPackage(
    createPackageData([
      textFile('imsmanifest.xml', '<manifest/>'),
      textFile('items/try-again.xml', EXAMPLE),
    ]),
  );
  await openApp(page);
  await page.evaluate(
    ([at, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(at, new Uint8Array(data as number[]));
      hooks.controller.nextPick(at);
    },
    [path, [...bytes]] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  const item = page
    .getByRole('treeitem')
    .filter({ hasText: /try-again|Planets/i })
    .first();
  await item.focus();
  await press(page, 'Enter');
  await expect(page.locator('#qe-doc-panel [data-qe-object="interaction"]').first()).toBeVisible();
  await press(page, 'Control+F2');
  await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
}

async function again(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Start again' }).click();
  await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
  await expect(margin(page).locator('[data-attempt]')).toHaveCount(0);
}

/** Attempt n stands in the margin; the margin finds no difference between the two players. */
async function same(page: Page, n: number): Promise<void> {
  await expect(attempt(page, n)).toBeVisible();
  for (const what of [
    'data-players-differ',
    'data-players-differ-feedback',
    'data-players-differ-done',
  ])
    await expect
      .soft(attempt(page, n).locator(`[${what}]`), `attempt ${String(n)}: ${what}`)
      .toHaveCount(0);
}

test('try again in the Citolab column: sessions A-D of ADR 0029 give the same in both players', async ({
  page,
}) => {
  test.slow();
  await exampleInPlayer(page);

  // A: wrong, then right; the wrong feedback goes, the item ends.
  await choice(page, 'Venus').click();
  await submit(page).click();
  await same(page, 1);
  await expect(attempt(page, 1)).toContainText('Score: 0.');
  await expect(submit(page)).toBeEnabled();
  await choice(page, 'Mars').click();
  await submit(page).click();
  await same(page, 2);
  await expect(attempt(page, 2)).toContainText('Score: 1.');
  await expect(player(page).getByText('Right: Mars.')).toBeVisible();
  await expect(left(page)).toHaveText('The preview is over: the question is done.');

  // B: wrong, hint (not counted), right; the hint stays.
  await again(page);
  await choice(page, 'Venus').click();
  await submit(page).click();
  await same(page, 1);
  await hint(page).click();
  await same(page, 2);
  await expect(attempt(page, 2)).toContainText('This did not count as an attempt.');
  await expect(player(page).getByText('Its colour comes from iron oxide.')).toBeVisible();
  await choice(page, 'Mars').click();
  await submit(page).click();
  await same(page, 3);
  await expect(attempt(page, 3)).toContainText('Score: 1.');
  await expect(player(page).getByText('Right: Mars.')).toBeVisible();
  await expect(left(page)).toHaveText('The preview is over: the question is done.');

  // C: three wrong answers end the item at the limit of 3.
  await again(page);
  for (const [i, planet] of ['Venus', 'Jupiter', 'Venus'].entries()) {
    await choice(page, planet).click();
    await submit(page).click();
    await same(page, i + 1);
    await expect(attempt(page, i + 1)).toContainText('Score: 0.');
  }
  await expect(left(page)).toHaveText('The preview is over: the question is done.');

  // D: hint twice, then an empty submission: wrong feedback, not done.
  await again(page);
  await hint(page).click();
  await same(page, 1);
  await hint(page).click();
  await same(page, 2);
  await submit(page).click();
  await same(page, 3);
  await expect(submit(page)).toBeEnabled();
});
