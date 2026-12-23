// An older QTI 2.x file brought in by a teacher (walkthrough 2026-12-23): the bar's "Open item" links tell
// the items apart, a clean conversion does not say "Nothing to report" next to warnings, and the original
// XML of a part that was not converted stays inside the page. See docs/team/walkthrough-import-2026-12-23.md.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from './fixtures';
import { openApp } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const EXAMPLES = join(REPO, 'spec/examples-qti2/qtiv2p2-examples');
const ECHO = join(EXAMPLES, 'CAT/CAT_Test01_Adaptive_EchoAdapt/CAT_Test01_Adaptive_EchoAdapt.zip');
const FETCH = 'node spec/tools/fetch-qti2.mjs';
if (!existsSync(EXAMPLES) && process.env['CI'])
  throw new Error(`${EXAMPLES} is missing: run \`${FETCH}\` before the e2e tests`);
test.skip(!existsSync(EXAMPLES), `SKIPPED: QTI 2.x corpus missing, run \`${FETCH}\``);

const NS2 = 'http://www.imsglobal.org/xsd/imsqti_v2p2';
const MARKED = `<?xml version="1.0" encoding="UTF-8"?>
<assessmentItem xmlns="${NS2}" identifier="marked" title="Marked item" adaptive="false" timeDependent="false">
  <responseDeclaration identifier="RESPONSE" cardinality="single" baseType="identifier">
    <correctResponse><value>A</value></correctResponse>
  </responseDeclaration>
  <itemBody>
    <p>Before the quote.</p>
    <blockquote>
      <choiceInteraction responseIdentifier="RESPONSE" shuffle="false" maxChoices="1">
        <simpleChoice identifier="A">Yes, this is a rather long first answer that goes on and on</simpleChoice>
        <simpleChoice identifier="B">No</simpleChoice>
      </choiceInteraction>
    </blockquote>
  </itemBody>
</assessmentItem>`;

async function open(page: Page, path: string, bytes: Uint8Array): Promise<void> {
  await page.evaluate(
    ([where, data]) => {
      window.__qti3?.controller.disk.set(where, new Uint8Array(data));
      window.__qti3?.controller.nextPick(where);
    },
    [path, [...bytes]] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
}

test.describe('Bringing in older material for the first time', () => {
  test.slow();

  test('[ADR 0063] in a package every "Open item" link carries the name of its item', async ({
    page,
  }) => {
    await openApp(page);
    await open(page, '/Documents/echo.zip', new Uint8Array(readFileSync(ECHO)));
    const bar = page.locator('[data-import-bar="package"]');
    await bar.getByRole('button', { name: 'Show details' }).click();
    await expect(bar.getByRole('button', { name: 'Open item CAT02' })).toBeVisible();
    const names = await bar
      .locator('[data-import-open]')
      .evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
    expect(new Set(names).size).toBe(names.length);
    for (const el of await bar.locator('[data-import-open]').all())
      await expect(el).toHaveText('Open item');
  });

  test('[ADR 0063] a conversion with nothing to report points to the margin and Problems for the warnings', async ({
    page,
  }) => {
    await openApp(page);
    await open(
      page,
      '/Documents/choice.xml',
      new Uint8Array(readFileSync(join(EXAMPLES, 'items/choice_multiple_chocolade.xml'))),
    );
    const bar = page.locator('[data-import-bar]').first();
    await expect(bar).toContainText('2 warnings need your attention');
    await bar.getByRole('button', { name: 'Show details' }).click();
    await expect(bar).not.toContainText('Nothing to report');
    await expect(bar).toContainText(
      'Warnings about the content are in the margin and in Problems.',
    );
  });

  test('[ADR 0063] the original XML of a part that was not converted does not run out of the page', async ({
    page,
  }) => {
    await openApp(page);
    await open(page, '/Documents/marked.xml', new TextEncoder().encode(MARKED));
    const marker = page.locator('.qe-sheet .import-marker');
    await expect(marker).toHaveCount(1);
    const m = await marker.boundingBox();
    const sheet = await page.locator('.qe-sheet').first().boundingBox();
    if (!m || !sheet) throw new Error('no boxes');
    expect(m.x + m.width).toBeLessThanOrEqual(sheet.x + sheet.width + 1);
    expect(await marker.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  });
});
