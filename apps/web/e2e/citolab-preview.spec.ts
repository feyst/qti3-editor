import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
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
 * The preview (ADR 0001): the Citolab player, with the score of the editor's engine next to the
 * score of the player.
 */
async function questionInPlayer(page: Page): Promise<string[]> {
  const elsewhere: string[] = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (url.hostname !== 'localhost' && !/^(data|blob|about):$/.test(url.protocol))
      elsewhere.push(r.url());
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

/**
 * An item that reads a value from outside (LEVEL, default "basic") and names something it does
 * not declare (GHOST). Without the adaptation the player throws when it scores this.
 */
const OUTSIDE = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="outside1" title="Outside" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-context-declaration identifier="LEVEL" cardinality="single" base-type="identifier">
    <qti-default-value><qti-value>basic</qti-value></qti-default-value>
  </qti-context-declaration>
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>B</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">
    <qti-default-value><qti-value>0</qti-value></qti-default-value>
  </qti-outcome-declaration>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>Which pigment makes a leaf green?</qti-prompt>
      <qti-simple-choice identifier="A">Xanthophyll</qti-simple-choice>
      <qti-simple-choice identifier="B">Chlorophyll</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing>
    <qti-response-condition>
      <qti-response-if>
        <qti-and>
          <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
          <qti-match><qti-variable identifier="LEVEL"/><qti-base-value base-type="identifier">basic</qti-base-value></qti-match>
          <qti-is-null><qti-variable identifier="GHOST"/></qti-is-null>
        </qti-and>
        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">2</qti-base-value></qti-set-outcome-value>
      </qti-response-if>
      <qti-response-else-if>
        <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
      </qti-response-else-if>
    </qti-response-condition>
  </qti-response-processing>
</qti-assessment-item>
`;

async function outsideInPlayer(page: Page): Promise<void> {
  const path = '/Documents/outside.zip';
  const bytes = zipPackage(
    createPackageData([
      textFile('imsmanifest.xml', '<manifest/>'),
      textFile('items/outside.xml', OUTSIDE),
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
    .filter({ hasText: /outside/i })
    .first();
  await item.focus();
  await press(page, 'Enter');
  await expect(page.locator('#qe-doc-panel [data-qe-object="interaction"]')).toHaveCount(1);
  await press(page, 'Control+F2');
  await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
}

test.describe('Preview with the Citolab player', () => {
  test('values from outside: the player scores with them and the preview says what it did', async ({
    page,
  }) => {
    await outsideInPlayer(page);
    const note = page.locator('[data-player-adjusted]');
    await expect(note).toHaveAttribute('data-player-adjusted', '2');
    await expect(note).toContainText("This player can't read values from outside");
    await expect(note).toContainText('LEVEL = basic');
    await expect(note).toContainText('does not declare: GHOST');
    await expect(note).toContainText('The question itself is not changed.');

    const host = page.locator('.qe-player-host');
    // The copy carries the value; the context declaration is gone from it.
    await expect(host.locator('qti-context-declaration')).toHaveCount(0);
    await host.locator('qti-simple-choice', { hasText: 'Chlorophyll' }).click();
    await page.getByRole('button', { name: 'Check answer' }).click();

    // The player did not stop, and it used LEVEL = basic: 2 points, not 1.
    const verdict = page.locator('[data-player-verdict]');
    await expect(verdict).not.toContainText('could not score');
    await expect(verdict).toHaveAttribute('data-player-verdict', 'true');
    const table = page.locator('.qe-player-compare table');
    await expect(
      table.locator('tr', { hasText: 'SCORE' }).first().locator('td').first(),
    ).toHaveText('2');
    // What the copy got in place of the value from outside is not an outcome of the question.
    await expect(table.locator('tr', { hasText: 'LEVEL' })).toHaveCount(0);
    await expect(table.locator('tr', { hasText: 'GHOST' })).toHaveCount(0);

    await expectNoAxeViolations(page, 'player preview with adjusted values');

    // The author's question still has its context declaration: back, and into the preview again.
    await press(page, 'Escape');
    await press(page, 'Control+F2');
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await expect(note).toContainText('LEVEL = basic');
  });

  test('a question without values from outside gets no such note', async ({ page }) => {
    await questionInPlayer(page);
    await expect(page.locator('[data-player-adjusted]')).toHaveCount(0);
  });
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

  test('Ctrl+F2 lands in the question, and the Result panel shows the answer and the score', async ({
    page,
  }) => {
    await questionInPlayer(page);
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.localName))
      .toBe('qti-simple-choice');
    const result = page.getByRole('complementary', { name: 'Result' });
    await expect(result).toContainText('MAXSCORE');
    await page.locator('.qe-player-host qti-simple-choice', { hasText: 'Chlorophyll' }).click();
    await page.getByRole('button', { name: 'Check answer' }).click();
    await expect(result.getByRole('status')).toContainText('score 1 of 1');
    await expect(result).toContainText('ChoiceB');
    // One result: the table under the page does not contradict the panel (user test #10).
    const table = page.locator('.qe-player-compare table');
    await expect(table.locator('tr', { hasText: 'RESPONSE' })).toContainText(/ChoiceB\s*ChoiceB/);
    await expect(table.locator('tr', { hasText: 'completionStatus' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Start again' }).click();
    await expect(result.getByRole('status')).not.toContainText('score 1 of 1');
  });
});
