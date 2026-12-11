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

async function fileInPlayer(page: Page, xml: string, env?: string): Promise<void> {
  const path = '/Documents/outside.zip';
  const bytes = zipPackage(
    createPackageData([
      textFile('imsmanifest.xml', '<manifest/>'),
      textFile('items/outside.xml', xml),
    ]),
  );
  await openApp(page, env);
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
}

async function outsideInPlayer(page: Page): Promise<void> {
  await fileInPlayer(page, OUTSIDE);
  await press(page, 'Control+F2');
  await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
}

/** Two of three must be chosen; the author wrote the message for too few. */
const TWO = OUTSIDE.replace(/<qti-context-declaration[\s\S]*?<\/qti-context-declaration>\s*/, '')
  .replace(
    'cardinality="single" base-type="identifier">\n    <qti-correct-response><qti-value>B</qti-value>',
    'cardinality="multiple" base-type="identifier">\n    <qti-correct-response><qti-value>A</qti-value><qti-value>B</qti-value>',
  )
  .replace(
    'max-choices="1"',
    'min-choices="2" max-choices="2" data-min-selections-message="Pick two pigments."',
  )
  .replace(
    /<qti-response-processing>[\s\S]*<\/qti-response-processing>/,
    '<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>',
  );

/** A block for the wrong answer and a pop-up for the right one, both on FEEDBACK. */
const FEEDBACK = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="feedback1" title="Outside" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>B</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>Which pigment makes a leaf green?</qti-prompt>
      <qti-simple-choice identifier="A">Xanthophyll</qti-simple-choice>
      <qti-simple-choice identifier="B">Chlorophyll</qti-simple-choice>
    </qti-choice-interaction>
    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="wrong" show-hide="show">
      <qti-content-body><p>Look at the colour again.</p></qti-content-body>
    </qti-feedback-block>
  </qti-item-body>
  <qti-response-processing>
    <qti-response-condition>
      <qti-response-if>
        <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
        <qti-set-outcome-value identifier="FEEDBACK"><qti-base-value base-type="identifier">right</qti-base-value></qti-set-outcome-value>
      </qti-response-if>
      <qti-response-else>
        <qti-set-outcome-value identifier="FEEDBACK"><qti-base-value base-type="identifier">wrong</qti-base-value></qti-set-outcome-value>
      </qti-response-else>
    </qti-response-condition>
  </qti-response-processing>
  <qti-modal-feedback outcome-identifier="FEEDBACK" identifier="right" show-hide="show">
    <qti-content-body><p>Well done.</p></qti-content-body>
  </qti-modal-feedback>
</qti-assessment-item>
`;

/** Scored with a mapping, without the template: no answer gives no score here (ADR 0018). */
const MAPPED = OUTSIDE.replace(/<qti-context-declaration[\s\S]*?<\/qti-context-declaration>\s*/, '')
  .replace(
    '<qti-correct-response><qti-value>B</qti-value></qti-correct-response>',
    '<qti-mapping default-value="0"><qti-map-entry map-key="B" mapped-value="1"/></qti-mapping>',
  )
  .replace(
    /<qti-response-processing>[\s\S]*<\/qti-response-processing>/,
    '<qti-response-processing><qti-set-outcome-value identifier="SCORE"><qti-map-response identifier="RESPONSE"/></qti-set-outcome-value></qti-response-processing>',
  );

/** A second block that hides when FEEDBACK is "right": with the values of the start it shows. */
const HIDES = FEEDBACK.replace(
  '</qti-item-body>',
  '<qti-feedback-block outcome-identifier="FEEDBACK" identifier="right" show-hide="hide"><qti-content-body><p>Not solved yet.</p></qti-content-body></qti-feedback-block></qti-item-body>',
);

const margin = (page: Page) => page.getByRole('complementary', { name: 'What happened' });
const attempt = (page: Page, n: number) => margin(page).locator(`[data-attempt="${String(n)}"]`);
const sitting = (page: Page) => page.locator('[data-sitting-props]');
const check = (page: Page) => page.getByRole('button', { name: 'Check answer' });
const choice = (page: Page, text: string) =>
  page.locator('.qe-player-host qti-simple-choice', { hasText: text });

test.describe('Try it with the Citolab player (ADR 0052)', () => {
  test('values from outside: the default first, then the value the author gives in Properties of this sitting', async ({
    page,
  }) => {
    // Axe over the player takes long in WebKit.
    test.slow();
    await outsideInPlayer(page);
    const note = page.locator('[data-player-adjusted]');
    await expect(note).toHaveAttribute('data-player-adjusted', '2');
    await expect(note).toContainText("This player can't read values from outside");
    await expect(note).toContainText('LEVEL = basic');
    await expect(note).toContainText('does not declare: GHOST');
    await expect(note).toContainText('The question itself is not changed.');
    await expect(page.locator('[data-sitting-sentence]')).toContainText(
      'Values from outside: LEVEL = basic.',
    );

    // The copy carries the value; the context declaration is gone from it.
    await expect(page.locator('.qe-player-host qti-context-declaration')).toHaveCount(0);
    await choice(page, 'Chlorophyll').click();
    await check(page).click();

    // The player did not stop, and both used LEVEL = basic: 2 points, not 1.
    await expect(attempt(page, 1).locator('[data-attempt-score]')).toHaveAttribute(
      'data-attempt-score',
      '2',
    );
    await expect(attempt(page, 1).locator('[data-players-differ]')).toHaveCount(0);
    // What the copy got in place of the value from outside is not an outcome of the question.
    await attempt(page, 1).locator('summary').click();
    const values = attempt(page, 1).locator('table');
    await expect(values.locator('tr', { hasText: 'SCORE' })).toContainText(/2\s*2/);
    await expect(values.locator('tr', { hasText: 'LEVEL' })).toHaveCount(0);
    await expect(values.locator('tr', { hasText: 'GHOST' })).toHaveCount(0);
    await expect(values.locator('tr', { hasText: 'completionStatus' })).toHaveCount(0);
    await expect(attempt(page, 1)).toContainText('SCORE became 2');

    await expectNoAxeViolations(page, 'Try it with adjusted values and an attempt');

    // Another value from outside: the sitting starts again and says so; now 1 point in both.
    const level = sitting(page).locator('[data-context="LEVEL"]');
    await expect(level).toHaveValue('basic');
    await level.fill('advanced');
    await press(page, 'Enter');
    await expect(page.getByRole('status').filter({ hasText: 'started again' })).toContainText(
      'with the new settings',
    );
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await expect(note).toContainText('LEVEL = advanced');
    await expect(margin(page).locator('[data-attempt]')).toHaveCount(0);
    await choice(page, 'Chlorophyll').click();
    await check(page).click();
    await expect(attempt(page, 1).locator('[data-attempt-score]')).toHaveAttribute(
      'data-attempt-score',
      '1',
    );
    await expect(attempt(page, 1).locator('[data-players-differ]')).toHaveCount(0);

    // The author's question still has its context declaration, and the sitting keeps its value.
    await press(page, 'Escape');
    await press(page, 'Control+F2');
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await expect(note).toContainText('LEVEL = advanced');
  });

  test('a question without values from outside gets no such note', async ({ page }) => {
    await questionInPlayer(page);
    await expect(page.locator('[data-player-adjusted]')).toHaveCount(0);
    await expect(sitting(page)).toContainText('This question reads no values from outside.');
  });

  test('one attempt: the answer, the score and the end of the sitting stand in the margin', async ({
    page,
  }) => {
    // Axe over the player takes long in WebKit.
    test.slow();
    const elsewhere = await questionInPlayer(page);
    await expectFocusNotBody(page, 'into Try it');
    await expect(page.locator('.qe-player-host qti-assessment-item')).toContainText(
      'Which pigment?',
    );
    await expect(page.locator('[data-sitting-sentence]')).toContainText(
      'You try this as a student with 1 attempt, with feedback.',
    );
    await expect(margin(page)).toContainText('The sitting started.');

    // Right answer: clicked in the player, scored by the editor's engine; the player agrees.
    await choice(page, 'Chlorophyll').click();
    await check(page).click();
    await expect(attempt(page, 1)).toContainText('Answered: RESPONSE = ChoiceB.');
    await expect(attempt(page, 1)).toContainText('Score: 1.');
    await expect(attempt(page, 1).locator('[data-players-differ]')).toHaveCount(0);
    await expect(page.locator('[data-sitting-left]')).toHaveText(
      'The sitting is over: no attempts are left.',
    );
    await expect(check(page)).toBeDisabled();

    await expectNoAxeViolations(page, 'Try it with a result');

    // Start again, wrong answer: 0.
    await page.getByRole('button', { name: 'Start again' }).click();
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await expect(margin(page).locator('[data-attempt]')).toHaveCount(0);
    await choice(page, 'Xanthophyll').click();
    await check(page).click();
    await expect(attempt(page, 1)).toContainText('Score: 0.');
    await expect(page.locator('[data-player-log]')).toHaveAttribute('data-player-log', '0');

    // Nothing left the computer.
    expect(elsewhere).toEqual([]);

    await press(page, 'Escape');
    await expectFocusNotBody(page, 'back from Try it');
  });

  test('keyboard: Ctrl+F2 lands in the question; a choice is chosen without the mouse', async ({
    page,
  }) => {
    await questionInPlayer(page);
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.localName))
      .toBe('qti-simple-choice');
    await press(page, 'Space');
    await check(page).focus();
    await press(page, 'Enter');
    await expect(attempt(page, 1)).toContainText('RESPONSE = ChoiceA');
  });

  test('two attempts: twice wrong is not possible, the second attempt ends the sitting', async ({
    page,
  }) => {
    // Axe over the player takes long in WebKit.
    test.slow();
    await questionInPlayer(page);
    await sitting(page).getByLabel('Attempts').selectOption('2');
    await expect(page.getByRole('status').filter({ hasText: 'started again' })).toBeVisible();
    await expect(page.locator('[data-sitting-sentence]')).toContainText('with 2 attempts');
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await choice(page, 'Xanthophyll').click();
    await check(page).click();
    await expect(attempt(page, 1)).toContainText('Score: 0.');
    await expect(page.locator('[data-sitting-left]')).toHaveText('1 attempt left.');
    await expect(check(page)).toBeEnabled();
    await choice(page, 'Chlorophyll').click();
    await check(page).click();
    await expect(attempt(page, 2)).toContainText('Score: 1.');
    await expect(page.locator('[data-sitting-left]')).toContainText('The sitting is over');
    await expect(check(page)).toBeDisabled();

    // The sentence takes the author to the settings.
    await page.getByRole('button', { name: 'Change…' }).click();
    await expect(sitting(page).getByLabel('Attempts')).toBeFocused();
    await expectNoAxeViolations(page, 'Try it after two attempts');
  });

  test('an answer that is not valid is refused only when the sitting says so, with the author’s message', async ({
    page,
  }) => {
    await fileInPlayer(page, TWO);
    await press(page, 'Control+F2');
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await sitting(page).getByLabel('Refuse an answer that is not valid').check();
    await expect(page.locator('[data-sitting-sentence]')).toContainText(
      'An answer that is not valid is refused.',
    );
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await choice(page, 'Chlorophyll').click();
    await check(page).click();
    const refused = page.locator('[data-sitting-invalid]');
    await expect(refused).toHaveRole('alert');
    await expect(refused).toContainText('Pick two pigments.');
    await expect(margin(page).locator('[data-attempt]')).toHaveCount(0);
    // Without the setting the same answer is taken and scored. (Choosing a second answer is not
    // used here: WebKit drops the first one in this player, see citolab-issues.md, issue 2.)
    await sitting(page).getByLabel('Refuse an answer that is not valid').uncheck();
    await expect(refused).toHaveCount(0);
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await choice(page, 'Chlorophyll').click();
    await check(page).click();
    await expect(refused).toHaveCount(0);
    await expect(attempt(page, 1)).toContainText('Answered: RESPONSE = B.');
  });

  test('feedback: the margin says which feedback shows and why; without show-feedback none after the last attempt', async ({
    page,
  }) => {
    await fileInPlayer(page, FEEDBACK);
    await press(page, 'Control+F2');
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    const block = page.locator('.qe-player-host qti-feedback-block');
    await choice(page, 'Xanthophyll').click();
    await check(page).click();
    await expect(attempt(page, 1)).toContainText('“wrong” shows: FEEDBACK is wrong.');
    await expect(attempt(page, 1)).toContainText('“right” does not show: FEEDBACK is wrong.');
    await expect(attempt(page, 1).locator('[data-players-differ-feedback]')).toHaveCount(0);
    await expect(block).toBeVisible();
    await expect(block).toContainText('Look at the colour again.');

    // Feedback off after the last attempt: the student sees none, and the margin says why.
    await sitting(page).getByLabel('Show feedback after the last attempt').uncheck();
    await expect(page.locator('[data-sitting-sentence]')).toContainText(
      'without feedback after the last attempt',
    );
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await choice(page, 'Chlorophyll').click();
    await check(page).click();
    await expect(attempt(page, 1)).toContainText(
      '“right” does not show: feedback is off after the last attempt in this sitting.',
    );
    await expect(page.locator('.qe-player-host')).toHaveAttribute('data-feedback', 'off');
    await expect(block).toBeHidden();
    await expect(page.locator('.qe-player-host qti-modal-feedback')).toBeHidden();
  });

  test('feedback off after the last attempt: what shows with the values of the start stays', async ({
    page,
  }) => {
    await fileInPlayer(page, HIDES);
    await press(page, 'Control+F2');
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await sitting(page).getByLabel('Show feedback after the last attempt').uncheck();
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await choice(page, 'Chlorophyll').click();
    await check(page).click();
    await expect(page.locator('[data-sitting-left]')).toContainText('The sitting is over');
    // FEEDBACK is "right" now, but feedback is off: the values of the start decide (ADR 0033, 2).
    const blocks = page.locator('.qe-player-host qti-feedback-block');
    await expect(blocks.filter({ hasText: 'Not solved yet.' })).toBeVisible();
    await expect(blocks.filter({ hasText: 'Look at the colour again.' })).toBeHidden();
    await expect(page.locator('.qe-player-host qti-modal-feedback')).toBeHidden();
    await expect(
      attempt(page, 1).locator('[data-attempt-feedback="shown"]', { hasText: 'right' }),
    ).toHaveCount(1);
  });

  test('an empty score against 0 of the player is one line in the margin', async ({ page }) => {
    await fileInPlayer(page, MAPPED);
    await press(page, 'Control+F2');
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    const logged = Number(await page.locator('[data-player-log]').getAttribute('data-player-log'));
    // Nothing answered: the mapping gives no value here, this player gives 0.
    await check(page).click();
    const score = attempt(page, 1).locator('[data-attempt-score]');
    await expect(score).toHaveAttribute('data-attempt-score', 'null');
    await expect(score).toHaveText(
      'With no answer the score is empty here; other players may give 0.',
    );
    await expect(attempt(page, 1).locator('[data-players-differ]')).toHaveCount(1);
    await expect(attempt(page, 1)).not.toContainText('NULL');
    await expect(page.locator('[data-player-log]')).toHaveAttribute(
      'data-player-log',
      String(logged + 1),
    );
    // With an answer both give the mapped value, and nothing differs.
    await page.getByRole('button', { name: 'Start again' }).click();
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await choice(page, 'Chlorophyll').click();
    await check(page).click();
    await expect(attempt(page, 1)).toContainText('Score: 1.');
    await expect(attempt(page, 1).locator('[data-players-differ]')).toHaveCount(0);
  });

  test('desktop: F5 goes to Try it and back, Shift+F5 starts again', async ({ page }) => {
    await fileInPlayer(page, OUTSIDE, 'os:linux,runtime:tauri');
    await press(page, 'F5');
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await choice(page, 'Chlorophyll').click();
    await check(page).click();
    await expect(attempt(page, 1)).toBeVisible();
    await check(page).focus();
    await page.getByRole('button', { name: 'Start again' }).focus();
    await press(page, 'Shift+F5');
    await expect(page.locator('[data-sitting-run]')).toHaveAttribute('data-sitting-run', '1');
    await expect(
      page.getByRole('status').filter({ hasText: 'The sitting started again.' }),
    ).toBeVisible();
    await expect(margin(page).locator('[data-attempt]')).toHaveCount(0);
    await press(page, 'F5');
    await expect(page.locator('[data-citolab-preview]')).toHaveCount(0);
    await expectFocusNotBody(page, 'back from Try it with F5');
  });
});
