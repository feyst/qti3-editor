// The report of a converted QTI 2.x package (walkthrough of the 2.x corpus, H2, H5, H6, K4, K5):
// the list of items says which items stop Export and tells equal titles apart, the counts agree
// with the question, Problems says a repeated sentence once, and Properties shows no file nobody chose.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const EXAMPLES = join(REPO, 'spec/examples-qti2/qtiv2p2-examples');
const ITEMS = join(EXAMPLES, 'items/items.zip');

const FETCH = 'node spec/tools/fetch-qti2.mjs';
if (!existsSync(ITEMS) && process.env['CI'])
  throw new Error(`${ITEMS} is missing: run \`${FETCH}\` before the e2e tests`);
test.skip(!existsSync(ITEMS), `SKIPPED: QTI 2.x corpus missing, run \`${FETCH}\``);

const bar = (page: Page) => page.locator('[data-import-bar]').first();
const lines = (page: Page) => bar(page).locator('li[data-import-item]');

async function openCorpus(page: Page, zip = 'items/items.zip'): Promise<void> {
  await openApp(page);
  await page.evaluate(
    (data) => {
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
      window.__qti3?.controller.disk.set('/Documents/items.zip', bytes);
      window.__qti3?.controller.nextPick('/Documents/items.zip');
    },
    readFileSync(join(EXAMPLES, zip)).toString('base64'),
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await expect(bar(page)).toContainText('need your attention', { timeout: 30_000 });
}

test('[walkthrough H6, K4] the list of items: errors first, equal titles told apart, no file chosen', async ({
  page,
}) => {
  await openCorpus(page);
  await expect(page.getByText('Put the focus on a line of the packing list')).toBeVisible();
  await bar(page).getByRole('button', { name: 'Show details' }).click();
  const texts = await lines(page).allInnerTexts();
  const rank = texts.map((t) => (/\d errors?\b/.test(t) ? 0 : /\d warnings?\b/.test(t) ? 1 : 2));
  expect(rank).toEqual([...rank].sort());
  expect(rank).toContain(0);
  expect(rank).toContain(1);
  expect(texts.join('\n')).not.toContain('attention');
  const postcards = texts.filter(
    (t) => t.startsWith('Writing a Postcard:') || t.startsWith('Writing a Postcard ('),
  );
  expect(postcards).toHaveLength(2);
  expect(new Set(postcards.map((t) => t.split(':')[0])).size).toBe(2);
  await expectNoAxeViolations(page, 'the list of items');
});

test('[walkthrough H2, H5, K5] one count for the list and the question; Problems says a sentence once', async ({
  page,
}) => {
  await openCorpus(page);
  await bar(page).getByRole('button', { name: 'Show details' }).click();
  const line = lines(page).filter({ hasText: 'Charting Data' });
  const counted = await line.innerText();
  await line.getByRole('button', { name: /Open item/ }).click();
  const status = page.locator('.qe-statusbar');
  for (const [, count] of counted.matchAll(/(\d+) (?:errors?|warnings?)\b/g))
    await expect(status).toContainText(new RegExp(`(?<!\\d)${count ?? ''} (?:error|warning)`));

  // K5: the bar says where what needs attention is, and takes the teacher there.
  await bar(page).getByRole('button', { name: 'Show details' }).click();
  await expect(bar(page).locator('[data-import-where-open]')).toBeVisible();
  await bar(page).getByRole('button', { name: 'Show Problems' }).click();
  const panel = page.locator('[data-region="problems"]');
  const repeated = panel.locator('li[data-count="3"]').filter({ hasText: 'C1 circle' });
  await expect(repeated).toHaveCount(1);
  await expect(repeated).toContainText('(3 times)');
  await expect(panel.locator('.qe-problem-msg').filter({ hasText: 'C1 circle' })).toHaveCount(1);
  await expectNoAxeViolations(page, 'the question with Problems');
});

test('[walkthrough H2] what only the package check sees is named in the question and in the list', async ({
  page,
}) => {
  await openCorpus(page, 'CAT/CAT_Test01_Adaptive_EchoAdapt/CAT_Test01_Adaptive_EchoAdapt.zip');
  await bar(page).getByRole('button', { name: 'Show details' }).click();
  // The error is of a file that has no line of its own.
  await expect(bar(page).locator('[data-import-general]')).toContainText('1 error');
  await lines(page)
    .filter({ hasText: 'CAT02' })
    .getByRole('button', { name: /Open item/ })
    .click();
  await expect(bar(page)).toContainText(
    '1 warning about this document is under “Not right yet” of the package.',
  );
  await expect(bar(page)).not.toContainText('nothing is left');
  await bar(page).locator('[data-import-not-right]').click();
  await expect(page.getByText(/^Not right yet \(/)).toBeVisible();
});
