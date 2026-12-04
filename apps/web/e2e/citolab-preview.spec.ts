import { expect, test, type Page } from './fixtures';
import {
  expectFocusNotBody,
  expectNoAxeViolations,
  insertChoice,
  newItem,
  openApp,
  press,
} from './helpers';

/**
 * Spike (ADR 0001, design step 11): the Citolab player behind the flag `citolabPreview`, with the
 * score of the editor's engine next to the score of the player.
 */
async function questionInPlayer(page: Page): Promise<string[]> {
  const elsewhere: string[] = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (url.hostname !== 'localhost' && !/^(data|blob|about):$/.test(url.protocol))
      elsewhere.push(r.url());
  });
  await page.addInitScript(() => {
    window.localStorage.setItem('qti3-editor.flag.citolabPreview', '1');
  });
  await openApp(page);
  await newItem(page);
  await insertChoice(page);
  await page.keyboard.type('Which pigment?');
  await press(page, 'Enter');
  await page.keyboard.type('Xanthophyll');
  await press(page, 'Enter');
  await page.keyboard.type('Chlorophyll');
  await press(page, 'Control+Enter');
  await press(page, 'Control+F2');
  await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
  return elsewhere;
}

test.describe('Citolab preview (flag citolabPreview)', () => {
  test('the player renders the item, the answer comes back, both scores agree', async ({
    page,
  }) => {
    const elsewhere = await questionInPlayer(page);
    await expectFocusNotBody(page, 'into the player preview');
    const host = page.locator('.qe-player-host');
    await expect(host.locator('qti-assessment-item')).toContainText('Which pigment?');

    // Right answer: clicked in the player, scored by the player and by the editor's engine.
    await host.locator('qti-simple-choice', { hasText: 'Chlorophyll' }).click();
    await page.getByRole('button', { name: 'Check answer' }).click();
    const verdict = page.locator('[data-player-verdict]');
    await expect(verdict).toHaveAttribute('data-player-verdict', 'true');
    await expect(verdict).toContainText('the same score: 1');
    const table = page.locator('.qe-player-compare table');
    await expect(table.locator('tr', { hasText: 'RESPONSE' })).toContainText('ChoiceB');
    await expect(table.locator('tr', { hasText: 'SCORE' }).first()).toContainText(/1\s*1/);

    await expectNoAxeViolations(page, 'player preview with a result');

    // Start again, wrong answer: 0 in both.
    await page.getByRole('button', { name: 'Start again' }).click();
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await expect(verdict).toHaveCount(0);
    await host.locator('qti-simple-choice', { hasText: 'Xanthophyll' }).click();
    await page.getByRole('button', { name: 'Check answer' }).click();
    await expect(verdict).toContainText('the same score: 0');
    await expect(page.locator('[data-player-log]')).toHaveAttribute('data-player-log', '0');

    // Nothing left the computer.
    expect(elsewhere).toEqual([]);

    await press(page, 'Escape');
    await expectFocusNotBody(page, 'back from the player preview');
  });

  test('keyboard: a choice can be reached and chosen without the mouse', async ({ page }) => {
    await questionInPlayer(page);
    for (let i = 0; i < 12; i++) {
      if (await page.evaluate(() => document.activeElement?.localName === 'qti-simple-choice'))
        break;
      await press(page, 'Tab');
    }
    await press(page, 'Space');
    await page.getByRole('button', { name: 'Check answer' }).click();
    await expect(page.locator('.qe-player-compare tr', { hasText: 'RESPONSE' })).toContainText(
      'ChoiceA',
    );
  });

  test('without the flag the preview is the placeholder', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await insertChoice(page);
    await press(page, 'Control+F2');
    await expect(page.locator('[data-citolab-preview]')).toHaveCount(0);
    await expect(page.locator('.qe-preview')).toBeVisible();
  });
});
