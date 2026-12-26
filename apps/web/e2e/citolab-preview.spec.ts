import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { expectFocusNotBody, expectNoAxeViolations, openApp, press } from './helpers';

/**
 * The preview (ADR 0001): the Citolab player, with the score of the editor's engine next to the
 * score of the player. What the adapter does for the player without the browser is in
 * packages/preview-citolab/src/workarounds.internals.test.ts.
 */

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

async function fileInPlayer(
  page: Page,
  xml: string,
  env?: string,
  more: readonly ReturnType<typeof textFile>[] = [],
): Promise<void> {
  const path = '/Documents/outside.zip';
  const bytes = zipPackage(
    createPackageData([
      textFile('imsmanifest.xml', '<manifest/>'),
      textFile('items/outside.xml', xml),
      ...more,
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
  await expect(page.locator('#qe-doc-panel [data-qe-object="interaction"]').first()).toBeVisible();
}

async function inPlayer(page: Page, xml: string, env?: string): Promise<void> {
  await fileInPlayer(page, xml, env);
  await press(page, env ? 'F5' : 'Control+F2');
  await ready(page);
}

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

const ready = (page: Page) => expect(page.locator('[data-player-state="ready"]')).toBeVisible();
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

test(
  'keyboard, attempts, feedback off after the last attempt and the solution on request',
  { tag: '@webkit' },
  async ({ page, browserName }) => {
    // WebKit: the keys, the focus and what the player shows and hides. Counting attempts and the
    // solution are our own code, the same in every engine.
    const everyStep = browserName !== 'webkit';
    const show = page.getByRole('button', { name: 'Show the solution' });
    const solution = page.getByRole('region', { name: 'The solution' });
    const blocks = page.locator('.qe-player-host qti-feedback-block');
    const elsewhere: string[] = [];
    page.on('request', (r) => {
      const url = new URL(r.url());
      if (url.hostname !== 'localhost' && !/^(data|blob|about):$/.test(url.protocol))
        elsewhere.push(r.url());
    });

    await test.step('Ctrl+F2 puts the focus on the first choice', async () => {
      await inPlayer(page, HIDES);
      await expect
        .poll(() => page.evaluate(() => document.activeElement?.localName))
        .toBe('qti-simple-choice');
      await expect(page.locator('[data-sitting-sentence]')).toContainText(
        'You preview this as a student with 1 attempt, with feedback.',
      );
      await expect(margin(page)).toContainText('The preview started.');
      // What a teacher seldom changes is folded, and no product name (first-use walkthrough, H7).
      await expect(sitting(page).locator('[data-sitting-more]')).not.toHaveAttribute('open', '');
      await expect(page.locator('.qe-try')).not.toContainText('Citolab');
      await expect(page.locator('[data-player-adjusted]')).toHaveCount(0);
    });

    await test.step('Space chooses, Enter submits: the answer and the score in the margin', async () => {
      await press(page, 'Space');
      await check(page).focus();
      await press(page, 'Enter');
      await expect(attempt(page, 1)).toContainText('Answered: Question 1 = Xanthophyll.');
      await expect(attempt(page, 1)).toContainText('Score: 0.');
      await expect(attempt(page, 1).locator('[data-players-differ]')).toHaveCount(0);
      await expect(page.locator('[data-sitting-left]')).toHaveText(
        'The preview is over: no attempts are left.',
      );
      await expect(check(page)).toBeDisabled();
      await expectNoAxeViolations(page, 'Try it with a result');
      await page.getByRole('button', { name: 'Start again' }).click();
      await ready(page);
      await expect(margin(page).locator('[data-attempt]')).toHaveCount(0);
    });

    if (everyStep) {
      await test.step('two attempts: the margin says which feedback shows and why', async () => {
        await sitting(page).getByLabel('Attempts').selectOption('2');
        await expect(page.locator('[data-sitting-sentence]')).toContainText('with 2 attempts');
        await ready(page);
        await choice(page, 'Xanthophyll').click();
        await check(page).click();
        await expect(attempt(page, 1)).toContainText('“Look at the colour again.” shows.');
        await expect(attempt(page, 1)).toContainText(
          '“Well done.” does not show: the rules chose other feedback.',
        );
        await expect(attempt(page, 1).locator('[data-players-differ-feedback]')).toHaveCount(0);
        await expect(page.locator('[data-sitting-left]')).toHaveText('1 attempt left.');
        await expect(show).toHaveCount(0);
        // The choice of the first attempt still stands.
        await expect.poll(() => chosen(page, 'Xanthophyll')).toBe(true);
        await check(page).click();
        await expect(page.locator('[data-sitting-left]')).toContainText('The preview is over');
        await expect(check(page)).toBeDisabled();
      });

      await test.step('the solution on request shows the correct answer, then the own one again', async () => {
        await show.focus();
        await press(page, 'Enter');
        await expect(solution).toContainText(
          'The question shows the correct answers now, not those of the student.',
        );
        await expect.poll(() => chosen(page, 'Chlorophyll')).toBe(true);
        await press(page, 'Enter');
        await expect(solution).toBeHidden();
        await expect.poll(() => chosen(page, 'Xanthophyll')).toBe(true);
        await page.getByRole('button', { name: 'Change…' }).click();
        await expect(sitting(page).getByLabel('Student needs')).toBeFocused();
      });
    }

    await test.step('feedback off: what shows with the values of the start stays (ADR 0033)', async () => {
      await sitting(page).getByLabel('Attempts').selectOption('1');
      await sitting(page).getByLabel('Show feedback after the last attempt').uncheck();
      await expect(page.locator('[data-sitting-sentence]')).toContainText(
        'without feedback after the last attempt',
      );
      await ready(page);
      await choice(page, 'Chlorophyll').click();
      await check(page).click();
      await expect(attempt(page, 1)).toContainText('Score: 1.');
      await expect(attempt(page, 1)).toContainText(
        'feedback is off after the last attempt in this preview.',
      );
      await expect(blocks.filter({ hasText: 'Not solved yet.' })).toBeVisible();
      await expect(blocks.filter({ hasText: 'Look at the colour again.' })).toBeHidden();
      await expect(page.locator('.qe-player-host qti-modal-feedback')).toBeHidden();
    });

    if (everyStep)
      await test.step('without looking back the student does not see the question again', async () => {
        await openMore(page);
        await sitting(page).getByLabel('The student may look back').uncheck();
        await sitting(page).getByLabel('The student may see the solution').uncheck();
        await ready(page);
        await choice(page, 'Chlorophyll').click();
        await check(page).click();
        await expect(page.locator('.qe-player-host')).toBeHidden();
        await expect(page.locator('[data-sitting-no-review]')).toHaveText(
          'The student does not see the question again: looking back is off in this preview.',
        );
        await expect(show).toHaveCount(0);
      });

    // Nothing left the computer.
    expect(elsewhere).toEqual([]);
    await press(page, 'Escape');
    await expectFocusNotBody(page, 'back from Try it');
  },
);

// Values from outside, supports and an adaptive sitting are our own code: sitting.test.ts.
test('an empty score is solved from the margin, with the focus kept', async ({ page }) => {
  await test.step('empty here, 0 in the player: one line, and the fix', async () => {
    await inPlayer(page, MAPPED);
    await check(page).click();
    const score = attempt(page, 1).locator('[data-attempt-score]');
    await expect(score).toHaveText(
      'With no answer the score is empty here; other players may give 0.',
    );
    await expect(attempt(page, 1).locator('[data-players-differ]')).toHaveCount(1);
    await attempt(page, 1)
      .getByRole('button', { name: 'Give a score of 0 when it is empty' })
      .focus();
    await press(page, 'Enter');
    await expect(
      page.getByRole('status').filter({ hasText: 'The question now gives 0' }),
    ).toBeVisible();
    await expectFocusNotBody(page, 'empty score solved');
    await ready(page);
    await check(page).click();
    await expect(attempt(page, 1)).toContainText('Score: 0.');
  });
});

test('info§5.48.1: a number in the base of the field, F5 and Shift+F5, and a player that breaks', async ({
  page,
}) => {
  await test.step('desktop: F5 to Try it; text that is no number is said in words', async () => {
    await inPlayer(page, HEX, 'os:linux,runtime:tauri');
    await sitting(page).getByLabel('Attempts').selectOption('2');
    await ready(page);
    const field = page.locator('.qe-player-host qti-extended-text-interaction textarea');
    await field.fill('xyz');
    await check(page).click();
    await expect(attempt(page, 1).locator('[data-attempt-typed="not-a-number"]')).toHaveText(
      '“xyz” is not a number in base 16, so this answer counts as empty.',
    );
    await field.fill('ff');
    await check(page).click();
    await expect(attempt(page, 2).locator('[data-attempt-score]')).toHaveAttribute(
      'data-attempt-score',
      '1',
    );
  });

  await test.step('Shift+F5 starts again, F5 goes back to the page', async () => {
    await page.getByRole('button', { name: 'Start again' }).focus();
    await press(page, 'Shift+F5');
    await expect(
      page.getByRole('status').filter({ hasText: 'The preview started again.' }),
    ).toBeVisible();
    await expect(margin(page).locator('[data-attempt]')).toHaveCount(0);
    await press(page, 'F5');
    await expect(page.locator('[data-citolab-preview]')).toHaveCount(0);
    await expectFocusNotBody(page, 'back from Try it with F5');
  });

  await test.step('a player that breaks while it renders gives a message, not an empty preview', async () => {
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
    await fileInPlayer(page, FEEDBACK);
    await press(page, 'Control+F2');
    await expect(page.locator('[data-player-state="failed"]')).toHaveCount(1);
    await expect(
      page.getByRole('alert').filter({ hasText: 'could not show this question' }),
    ).toBeVisible();
    await expect(page.locator('[data-back-to-editing]').first()).toBeVisible();
  });
});

/** A table with rows nobody filled in yet, written both ways. */
const EMPTY_TABLE =
  '<table><tbody><tr><td>River</td><td>Length</td></tr><tr><td/><td/></tr><tr><td><p/></td><td><p/></td></tr></tbody></table>';

/**
 * In the item as a data address: a picture file of the package the app itself makes an img before
 * the adapter sees it (ADR 0071), so only this one needs the adapter.
 */
const MAP = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#dec"/></svg>')}`;

/** What the player gets wrong without the adapter and only a browser can show. */
const ADAPTED = `
    <p>The capital of France is <qti-text-entry-interaction response-identifier="T" aria-label="Capital of France"/>.</p>
    <qti-extended-text-interaction response-identifier="E"><qti-prompt>Explain why.</qti-prompt></qti-extended-text-interaction>
    <qti-rubric-block use="instructions" view="candidate tutor"><qti-content-body><p>Take your time.</p></qti-content-body></qti-rubric-block>
    <qti-rubric-block use="scoring" view="scorer"><qti-content-body><p>Give 1 point for no.</p></qti-content-body></qti-rubric-block>
    <qti-hotspot-interaction response-identifier="H" max-choices="1">
      <qti-prompt>Where is Edinburgh?</qti-prompt>
      <object type="image/svg+xml" data="${MAP}" width="200" height="200">A map</object>
      <qti-hotspot-choice identifier="P" shape="circle" coords="50,50,10"/>
      <qti-hotspot-choice identifier="Q" shape="circle" coords="150,150,10"/>
    </qti-hotspot-interaction>`;

test('[info§2.3 | info§5.120.2 | info§7.1.5 | impl§5.1.1] the preview opens at the top: a wide picture fits, empty rows keep their height, fields are named, views and hotspots are right', async ({
  page,
}) => {
  // Desktop walkthrough 2026-12-25, M1: the picture stood at its own size and the page opened
  // halfway, at the question under it. The frame of the preview scales it, the QTI stays as it is.
  const picture = `<svg xmlns="http://www.w3.org/2000/svg" width="2000" height="3000"><rect width="2000" height="3000" fill="#cde"/></svg>`;
  const xml = FEEDBACK.replace(
    '<qti-item-body>',
    `<qti-item-body><p><img src="images/wide.svg" alt="A wide picture"/></p>${EMPTY_TABLE}`,
  )
    .replace(
      '<qti-outcome-declaration',
      `<qti-response-declaration identifier="T" cardinality="single" base-type="string"/>
  <qti-response-declaration identifier="E" cardinality="single" base-type="string"/>
  <qti-response-declaration identifier="H" cardinality="single" base-type="identifier"/>
  <qti-outcome-declaration`,
    )
    .replace('</qti-item-body>', `${ADAPTED}</qti-item-body>`);
  await fileInPlayer(page, xml, undefined, [textFile('items/images/wide.svg', picture)]);
  await press(page, 'Control+F2');
  await ready(page);
  const img = page.locator('.qe-player-host img[alt="A wide picture"]');
  await expect(img).toBeVisible();
  const sizes = await img.evaluate((el) => {
    const host = el.closest('.qe-player-host');
    const doc = el.closest('.qe-doc');
    return {
      img: el.getBoundingClientRect().width,
      host: host?.getBoundingClientRect().width ?? 0,
      wide: doc ? doc.scrollWidth - doc.clientWidth : -1,
      top: doc?.scrollTop ?? -1,
    };
  });
  expect(sizes.img).toBeGreaterThan(0);
  expect(sizes.img).toBeLessThanOrEqual(sizes.host);
  expect(sizes.wide).toBe(0);
  expect(sizes.top).toBe(0);
  // L11: the labels of the check boxes of the sitting take the width of the panel.
  const label = sitting(page).locator('label.qe-check').first();
  const lines = await label.evaluate((el) => {
    const tops = new Set<number>();
    for (const node of el.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || (node.textContent ?? '').trim() === '') continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) tops.add(Math.round(r.top));
    }
    return tops.size;
  });
  expect(lines).toBeLessThanOrEqual(2);
  const rows = page.locator('qti-assessment-item tr');
  await expect(rows).toHaveCount(3);
  const heights = await rows.evaluateAll((all) => all.map((r) => r.getBoundingClientRect().height));
  expect(heights[1]).toBeGreaterThan((heights[0] ?? 0) - 1);
  expect(heights[2]).toBeGreaterThan((heights[0] ?? 0) - 1);
  const player = page.locator('.qe-player-host');
  // info§7.1.5, impl§5.1.1: the name the browser computes for the field itself.
  await expect.soft(player.getByRole('textbox', { name: 'Capital of France' })).toHaveCount(1);
  await expect.soft(player.getByRole('textbox', { name: 'Explain why.' })).toHaveCount(1);
  // info§5.120.2: the preview is a student.
  await expect.soft(player.getByText('Take your time.')).toBeVisible();
  await expect.soft(player.getByText('Give 1 point for no.')).toBeHidden();
  await expect.soft(page.locator('[data-not-shown="scorer"]')).toContainText('it is for scorers');
  // A picture written as object reaches the player as img, and the hotspots are placed on it.
  await expect
    .soft(player.locator('qti-hotspot-choice').first())
    .toHaveAttribute('style', /left|top/);
  await expect
    .soft(page.locator('[data-player-adjusted]'))
    .toContainText('The question itself is not changed.');
  // In a few words, not a lesson about the player (walkthrough 2026-12-26c, L5).
  await expect
    .soft(page.locator('[data-player-adjusted]'))
    .not.toContainText('This player places areas and objects');
});

/** A glossary entry: support content of the question, never text of it (impl§3.7.10). */
const GLOSSARY = FEEDBACK.replace(
  '<qti-item-body>',
  '<qti-item-body>\n    <p>The <span data-catalog-idref="speed">average speed</span> is not the top speed.</p>',
).replace(
  '</qti-item-body>',
  `</qti-item-body>
  <qti-catalog-info>
    <qti-catalog id="speed">
      <qti-card support="glossary-on-screen">
        <qti-html-content><p>How far you go in one hour.</p></qti-html-content>
      </qti-card>
    </qti-catalog>
  </qti-catalog-info>`,
);

test(
  '[info§5.29 | impl§3.7.10] a glossary card is not shown as text of the question',
  { tag: '@webkit' },
  async ({ page }) => {
    await inPlayer(page, GLOSSARY);
    const player = page.locator('.qe-player-host');
    await expect(player.getByText('is not the top speed')).toBeVisible();
    await expect(player.getByText('How far you go in one hour.')).toBeHidden();
  },
);

/** A field in a line of text: the player draws its ring on the element around the field. */
test(
  'WCAG 2.2 SC 2.4.7: a text entry in the player shows where the focus is',
  { tag: '@webkit' },
  async ({ page }) => {
    await inPlayer(
      page,
      FEEDBACK.replace(
        '<qti-outcome-declaration',
        `<qti-response-declaration identifier="T" cardinality="single" base-type="string"/>
  <qti-outcome-declaration`,
      ).replace(
        '<qti-item-body>',
        '<qti-item-body>\n    <p>A <qti-text-entry-interaction response-identifier="T"/> leaf.</p>',
      ),
    );
    const field = page.locator('.qe-player-host qti-text-entry-interaction');
    await field.locator('input').focus();
    await expect(field).toHaveCSS('outline-style', 'solid');
  },
);

const DRAWING = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="drawing1" title="Outside" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="file"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <qti-drawing-interaction response-identifier="RESPONSE">
      <qti-prompt>Draw a line.</qti-prompt>
      <object data="grid.svg" type="image/svg+xml" width="100" height="100"/>
    </qti-drawing-interaction>
  </qti-item-body>
</qti-assessment-item>
`;

test('a drawing question says that the preview player cannot draw [info§5.44]', async ({
  page,
}) => {
  await fileInPlayer(page, DRAWING, undefined, [
    textFile(
      'items/grid.svg',
      '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#ddd"/></svg>',
    ),
  ]);
  await press(page, 'Control+F2');
  await ready(page);
  await expect(page.locator('[data-preview-drawing]')).toContainText('cannot draw');
});
