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

/** No rule ever completes this adaptive question: only the student can end the sitting. */
const ADAPTIVE = FEEDBACK.replace('adaptive="false"', 'adaptive="true"');

/** A question that draws a value: this player draws its own, so the scores are not compared. */
const DRAWS = OUTSIDE.replace(/<qti-context-declaration[\s\S]*?<\/qti-context-declaration>\s*/, '')
  .replace(
    '<qti-item-body>',
    '<qti-template-declaration identifier="N" cardinality="single" base-type="integer"/>\n  <qti-template-processing><qti-set-template-value identifier="N"><qti-random-integer min="1" max="9"/></qti-set-template-value></qti-template-processing>\n  <qti-item-body>',
  )
  .replace(
    /<qti-response-processing>[\s\S]*<\/qti-response-processing>/,
    '<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>',
  );

/**
 * Template values in a formula and in an object parameter (ADR 0054 §1, info§2.3.3, §7.29.2): A has
 * math-variable and N has param-variable, both set to a fixed value so that the result is known.
 */
const EXPANDS = OUTSIDE.replace(
  /<qti-context-declaration[\s\S]*?<\/qti-context-declaration>\s*/,
  '',
)
  .replace(
    '<qti-item-body>',
    '<qti-template-declaration identifier="A" cardinality="single" base-type="integer" math-variable="true"/>\n  <qti-template-declaration identifier="N" cardinality="single" base-type="integer" param-variable="true"/>\n  <qti-template-processing><qti-set-template-value identifier="A"><qti-base-value base-type="integer">7</qti-base-value></qti-set-template-value><qti-set-template-value identifier="N"><qti-base-value base-type="integer">12</qti-base-value></qti-set-template-value></qti-template-processing>\n  <qti-item-body>\n    <p>Formula: <math xmlns="http://www.w3.org/1998/Math/MathML"><mi>A</mi><mo>+</mo><mi>B</mi></math></p>\n    <math xmlns="http://www.w3.org/1998/Math/MathML"><apply><plus/><ci>A</ci><cn>1</cn></apply></math>\n    <div><object data="data:text/plain,x" type="text/plain" width="10" height="10"><param name="size" value="N" valuetype="DATA"/><param name="other" value="N2" valuetype="DATA"/></object></div>',
  )
  .replace(
    /<qti-response-processing>[\s\S]*<\/qti-response-processing>/,
    '<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>',
  );

const margin = (page: Page) => page.getByRole('complementary', { name: 'What happened' });
const attempt = (page: Page, n: number) => margin(page).locator(`[data-attempt="${String(n)}"]`);
const sitting = (page: Page) => page.locator('[data-sitting-props]');
/** The settings a teacher seldom changes are folded under More settings (first-use H7). */
const openMore = async (page: Page) => {
  await sitting(page).locator('[data-sitting-more] > summary').click();
};
const check = (page: Page) => page.getByRole('button', { name: 'Submit' });
const choice = (page: Page, text: string) =>
  page.locator('.qe-player-host qti-simple-choice', { hasText: text });

/** Whether the player shows this choice as chosen (it says so in its internals, not in the DOM). */
const chosen = (page: Page, text: string) =>
  choice(page, text).evaluate((el) => el.matches(':state(checked)'));

// A number field read in base 16, with the typed text kept in a second variable (info§5.48.1/2).
const HEX = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="hex1" title="Outside" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="integer">
    <qti-correct-response><qti-value>255</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-response-declaration identifier="TYPED" cardinality="single" base-type="string"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <qti-extended-text-interaction response-identifier="RESPONSE" base="16" string-identifier="TYPED">
      <qti-prompt>Write 255 in hexadecimal.</qti-prompt>
    </qti-extended-text-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>
`;

test.describe('Try it with the Citolab player (ADR 0052)', () => {
  test('values from outside: the default first, then the value the author gives in Preview settings', async ({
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

  test('a player that breaks while it renders gives a message in the preview, not an empty one', async ({
    page,
  }) => {
    // The player (not our code) throws when the choice interaction renders: the failure of a player bug.
    await page.addInitScript(() => {
      // The failure is on purpose: it is not reported as an uncaught error of the page.
      window.addEventListener('unhandledrejection', (e) => {
        if (String(e.reason).includes('player bug')) e.preventDefault();
      });
      const define = customElements.define.bind(customElements);
      customElements.define = (
        name: string,
        ctor: CustomElementConstructor,
        options?: ElementDefinitionOptions,
      ) => {
        if (name === 'qti-choice-interaction') {
          const proto = ctor.prototype as { render?: () => unknown };
          proto.render = () => {
            throw new Error('player bug while rendering');
          };
        }
        define(name, ctor, options);
      };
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
    await expect(page.locator('[data-player-state="failed"]')).toHaveCount(1);
    await expect(
      page.getByRole('alert').filter({ hasText: 'could not show this question' }),
    ).toBeVisible();
    // The way back to the editor stays: the author is not stuck in an empty preview.
    await expect(page.locator('[data-back-to-editing]').first()).toBeVisible();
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
      'You preview this as a student with 1 attempt, with feedback.',
    );
    await expect(margin(page)).toContainText('The preview started.');

    // Right answer: clicked in the player, scored by the editor's engine; the player agrees.
    await choice(page, 'Chlorophyll').click();
    await check(page).click();
    await expect(attempt(page, 1)).toContainText('Answered: Question 1 = Chlorophyll.');
    await expect(attempt(page, 1)).toContainText('Score: 1.');
    await expect(attempt(page, 1).locator('[data-players-differ]')).toHaveCount(0);
    await expect(page.locator('[data-sitting-left]')).toHaveText(
      'The preview is over: no attempts are left.',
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
    await expect(attempt(page, 1)).toContainText('Question 1 = Xanthophyll');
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
    await expect(page.locator('[data-sitting-left]')).toContainText('The preview is over');
    await expect(check(page)).toBeDisabled();

    // The sentence takes the author to the settings: the first one, Student needs.
    await page.getByRole('button', { name: 'Change…' }).click();
    await expect(sitting(page).getByLabel('Student needs')).toBeFocused();
    await expectNoAxeViolations(page, 'Try it after two attempts');
  });

  test('an answer that is not valid is refused only when the sitting says so, with the author’s message', async ({
    page,
  }) => {
    await fileInPlayer(page, TWO);
    await press(page, 'Control+F2');
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await openMore(page);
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
    await expect(attempt(page, 1)).toContainText('Answered: Question 1 = Chlorophyll.');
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
    await expect(attempt(page, 1)).toContainText('“Look at the colour again.” shows.');
    await expect(attempt(page, 1)).toContainText(
      '“Well done.” does not show: the rules chose other feedback.',
    );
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
      '“Well done.” does not show: feedback is off after the last attempt in this preview.',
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
    await expect(page.locator('[data-sitting-left]')).toContainText('The preview is over');
    // FEEDBACK is "right" now, but feedback is off: the values of the start decide (ADR 0033, 2).
    const blocks = page.locator('.qe-player-host qti-feedback-block');
    await expect(blocks.filter({ hasText: 'Not solved yet.' })).toBeVisible();
    await expect(blocks.filter({ hasText: 'Look at the colour again.' })).toBeHidden();
    await expect(page.locator('.qe-player-host qti-modal-feedback')).toBeHidden();
    await expect(
      attempt(page, 1).locator('[data-attempt-feedback="shown"]', { hasText: 'Not solved yet.' }),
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

  test('the empty score is solved from the margin: both give 0, and it can be taken back', async ({
    page,
  }) => {
    await fileInPlayer(page, MAPPED);
    await press(page, 'Control+F2');
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await check(page).click();
    const fix = attempt(page, 1).getByRole('button', {
      name: 'Give a score of 0 when it is empty',
    });
    await fix.focus();
    await press(page, 'Enter');
    // The sitting starts again with the changed question and says so; the focus is not lost.
    await expect(
      page.getByRole('status').filter({ hasText: 'The question now gives 0' }),
    ).toBeVisible();
    await expectFocusNotBody(page, 'empty score solved');
    await expect(margin(page).locator('[data-attempt]')).toHaveCount(0);
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await check(page).click();
    await expect(attempt(page, 1)).toContainText('Score: 0.');
    await expect(attempt(page, 1).locator('[data-players-differ]')).toHaveCount(0);
    await expectNoAxeViolations(page, 'Try it after the empty score was solved');

    // The question has the rule now.
    await press(page, 'Escape');
    await press(page, 'Control+Shift+3');
    const source = page.locator('[data-xml-view]');
    await expect(source).toHaveValue(/<qti-is-null>\s*<qti-variable identifier="SCORE"/);
    // A rule is a step of the scoring (ADR 0034): Ctrl+Z in the Scoring view takes it back.
    await press(page, 'Control+Shift+4');
    await expect(page.locator('[data-scoring-view]')).toBeVisible();
    await press(page, 'Control+z');
    await press(page, 'Control+Shift+3');
    await expect(source).not.toHaveValue(/qti-is-null/);
  });

  test('supports of the sitting: the sentence names them and the question shows what it offers', async ({
    page,
  }) => {
    test.slow();
    await questionInPlayer(page);
    const gets = page.getByRole('region', { name: 'What this student gets' });
    await expect(gets).toHaveCount(0);
    await sitting(page).locator('[data-sitting-needs]').selectOption('screenReader');
    await expect(page.getByRole('status').filter({ hasText: 'started again' })).toContainText(
      'with the new settings',
    );
    await expect(page.locator('[data-sitting-sentence]')).toContainText(
      'The student asks for: Screen reader.',
    );
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    // Block by block what the student gets, and what the voice reads, in reading order.
    await expect(gets.locator('[data-simulated-blocks] > li').first()).toContainText(
      'Which pigment?',
    );
    await expect(gets.locator('[data-voice-reads] ol > li').first()).toContainText(
      'Which pigment?',
    );
    await expectNoAxeViolations(page, 'Try it with supports');

    // The supports do not change the score.
    await choice(page, 'Chlorophyll').click();
    await check(page).click();
    await expect(attempt(page, 1)).toContainText('Score: 1.');

    // Another voice alone is a profile of its own; the sentence names the voice.
    await sitting(page).locator('[data-sitting-needs]').selectOption('nothing');
    await expect(gets).toHaveCount(0);
    await sitting(page).getByText('Choose need by need').click();
    await sitting(page).locator('[data-sitting-reader]').selectOption('computer-read-aloud');
    await expect(page.locator('[data-sitting-sentence]')).toContainText('The student asks for: ');
    await expect(gets.locator('[data-voice-reads]')).toBeVisible();
    // A choice that is no profile shows in the list as the author's own.
    await expect(sitting(page).locator('[data-sitting-needs]')).toHaveValue('custom');
  });

  test('after the last attempt: the solution on request, and no question without looking back', async ({
    page,
  }) => {
    test.slow();
    await questionInPlayer(page);
    const show = page.getByRole('button', { name: 'Show the solution' });
    const solution = page.getByRole('region', { name: 'The solution' });
    // Not between attempts: the solution comes with the end of the sitting.
    await expect(show).toHaveCount(0);
    await choice(page, 'Xanthophyll').click();
    await check(page).click();
    await expect(page.locator('[data-sitting-left]')).toContainText('The preview is over');
    await expect(page.locator('.qe-player-host')).toBeVisible();
    await expect(solution).toBeHidden();
    await show.focus();
    await press(page, 'Enter');
    // The question itself shows the correct answer in place of the student's (info§2.2.1).
    const hide = page.getByRole('button', { name: 'Hide the solution' });
    await expect(hide).toHaveAttribute('aria-expanded', 'true');
    await expect(solution).toContainText(
      'The question shows the correct answers now, not those of the student.',
    );
    await expect.poll(() => chosen(page, 'Chlorophyll')).toBe(true);
    await expect.poll(() => chosen(page, 'Xanthophyll')).toBe(false);
    await expectNoAxeViolations(page, 'Try it with the solution');
    // Hidden again: the answer of the student is back.
    await press(page, 'Enter');
    await expect(solution).toBeHidden();
    await expect.poll(() => chosen(page, 'Xanthophyll')).toBe(true);
    await expect.poll(() => chosen(page, 'Chlorophyll')).toBe(false);

    // Without looking back and without the solution the student sees neither after the end.
    await openMore(page);
    await sitting(page).getByLabel('The student may look back').uncheck();
    await sitting(page).getByLabel('The student may see the solution').uncheck();
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await expect(page.locator('.qe-player-host')).toBeVisible();
    await choice(page, 'Chlorophyll').click();
    await check(page).click();
    await expect(attempt(page, 1)).toContainText('Score: 1.');
    await expect(page.locator('.qe-player-host')).toBeHidden();
    await expect(page.locator('[data-sitting-no-review]')).toHaveText(
      'The student does not see the question again: looking back is off in this preview.',
    );
    await expect(show).toHaveCount(0);
    await expectFocusNotBody(page, 'sitting over without review');
  });

  test('an adaptive question goes on until the student ends the sitting', async ({ page }) => {
    await fileInPlayer(page, ADAPTIVE);
    await press(page, 'Control+F2');
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    const end = page.getByRole('button', { name: 'End the preview' });
    await choice(page, 'Xanthophyll').click();
    await check(page).click();
    await choice(page, 'Chlorophyll').click();
    await check(page).click();
    await expect(margin(page).locator('[data-attempt]')).toHaveCount(2);
    await expect(check(page)).toBeEnabled();
    await end.focus();
    await press(page, 'Enter');
    await expect(page.locator('[data-sitting-left]')).toHaveText(
      'The preview is over: you ended it.',
    );
    await expect(check(page)).toBeDisabled();
    await expect(end).toHaveCount(0);
    await expectFocusNotBody(page, 'sitting ended by the student');
    await expect(page.getByRole('button', { name: 'Show the solution' })).toBeVisible();
    await expectNoAxeViolations(page, 'Try it after the student ended the sitting');
  });

  test('a question that draws its values says that the scores are not compared', async ({
    page,
  }) => {
    await fileInPlayer(page, DRAWS);
    await press(page, 'Control+F2');
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await expect(page.getByRole('button', { name: 'End the preview' })).toHaveCount(0);
    await choice(page, 'Chlorophyll').click();
    await check(page).click();
    await expect(attempt(page, 1)).toContainText('Score: 1.');
    await expect(attempt(page, 1).locator('[data-not-compared]')).toHaveText(
      'The score of this player is not compared here: the question draws its values, and this player drew its own.',
    );
    await expect(attempt(page, 1).locator('[data-players-differ]')).toHaveCount(0);
  });

  test('a template value with math-variable or param-variable stands in the formula and in the object parameter (ADR 0054 §1)', async ({
    page,
  }) => {
    await fileInPlayer(page, EXPANDS);
    await press(page, 'Control+F2');
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    const host = page.locator('.qe-player-host');
    // mi → mn (the player does this itself), ci → cn (it does not), the other letter stays.
    await expect(host.locator('mn')).toHaveText('7');
    await expect(host.locator('cn').first()).toHaveText('7');
    await expect(host.locator('mi')).toHaveText('B');
    await expect(host.locator('ci')).toHaveCount(0);
    await expect(host.locator('param[name="size"]')).toHaveAttribute('value', '12');
    await expect(host.locator('param[name="other"]')).toHaveAttribute('value', 'N2');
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
      page.getByRole('status').filter({ hasText: 'The preview started again.' }),
    ).toBeVisible();
    await expect(margin(page).locator('[data-attempt]')).toHaveCount(0);
    await press(page, 'F5');
    await expect(page.locator('[data-citolab-preview]')).toHaveCount(0);
    await expectFocusNotBody(page, 'back from Try it with F5');
  });

  test('info§5.48.1: a typed number is read in the base of the field, and text that is no number is said in words', async ({
    page,
  }) => {
    await fileInPlayer(page, HEX);
    await press(page, 'Control+F2');
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    await sitting(page).getByLabel('Attempts').selectOption('2');
    await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
    const field = page.locator('.qe-player-host qti-extended-text-interaction textarea');
    await field.fill('xyz');
    await check(page).click();
    const typed = attempt(page, 1).locator('[data-attempt-typed="not-a-number"]');
    await expect(typed).toHaveText(
      '“xyz” is not a number in base 16, so this answer counts as empty.',
    );
    // No name of a variable and no code of the engine in the sentence.
    await expect(typed).not.toContainText(/RESPONSE|rp\./);
    await expectNoAxeViolations(page, 'Try it with a note on a typed answer');

    await field.fill('ff');
    await check(page).click();
    await expect(attempt(page, 2).locator('[data-attempt-typed]')).toHaveCount(0);
    await expect(attempt(page, 2).locator('[data-attempt-score]')).toHaveAttribute(
      'data-attempt-score',
      '1',
    );
  });
});
