/**
 * One round in WebKit (the desktop app on macOS and Linux) through what only its engine can get wrong:
 * a block of cells and the clipboard, keys and focus in the shadow DOM of the player, and F5 and
 * Shift+F5. The app is loaded once. Each step is the short form of a test that Chromium runs in full:
 * table-clipboard, a11y-try-it and citolab-preview.
 */
import { expect, test, type Page } from './fixtures';
import { expectFocusNotBody, expectXsdValid, openApp, openItemXml, press, sheet } from './helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="tour" title="Tour" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="integer">
    <qti-correct-response><qti-value>255</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-response-declaration identifier="TYPED" cardinality="single" base-type="string"/>
  <qti-response-declaration identifier="GAP" cardinality="multiple" base-type="directedPair"/>
  <qti-response-declaration identifier="SLIDER" cardinality="single" base-type="integer"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <table><tbody><tr><td>a</td><td>b</td><td/></tr><tr><td>c</td><td>d</td><td/></tr><tr><td/><td/><td/></tr></tbody></table>
    <qti-gap-match-interaction response-identifier="GAP" max-associations="2">
      <qti-gap-text identifier="A" match-max="1">ice</qti-gap-text>
      <qti-gap-text identifier="B" match-max="1">steam</qti-gap-text>
      <p>Frozen water is <qti-gap identifier="G1"/>.</p><p>Hot water gives <qti-gap identifier="G2"/>.</p>
    </qti-gap-match-interaction>
    <qti-slider-interaction response-identifier="SLIDER" lower-bound="0" upper-bound="100" step="5"><qti-prompt>How sure are you?</qti-prompt></qti-slider-interaction>
    <qti-extended-text-interaction response-identifier="RESPONSE" base="16" string-identifier="TYPED"><qti-prompt>Write 255 in hexadecimal.</qti-prompt></qti-extended-text-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>
`;

/** A clipboard event sent to the editor by hand, as in table-clipboard.spec.ts. */
const clipboard = (page: Page, type: 'copy' | 'paste', data = { html: '', text: '' }) =>
  page.evaluate(
    ({ type: kind, html, text }) => {
      const store: Record<string, string> = { 'text/html': html, 'text/plain': text };
      const ev = new Event(kind, { bubbles: true, cancelable: true });
      Object.defineProperty(ev, 'clipboardData', {
        value: {
          getData: (t: string) => store[t] ?? '',
          setData: (t: string, v: string) => {
            store[t] = v;
          },
        },
      });
      (document.activeElement ?? document.body).dispatchEvent(ev);
      return { html: store['text/html'] ?? '', text: store['text/plain'] ?? '' };
    },
    { type, ...data },
  );

test(
  '[asi-3.0.1:qti-slider-interaction | asi-3.0.1:qti-gap-match-interaction | asi-3.0.1:td | info§5.48.1] keyboard and clipboard tour',
  { tag: '@webkit' },
  async ({ page, browserName }) => {
    test.skip(browserName !== 'webkit', 'Chromium runs each of these in full');
    await openApp(page, 'os:linux,runtime:tauri');
    await openItemXml(page, ITEM);

    await test.step('[asi-3.0.1:td] copy and paste a block of cells selected with the keyboard', async () => {
      const cells = sheet(page).locator('table td');
      await cells.nth(0).click();
      await press(page, 'End', 'Shift+ArrowRight', 'Shift+ArrowDown');
      await expect(sheet(page).locator('.qe-cell-selected')).toHaveCount(4);
      const copied = await clipboard(page, 'copy');
      expect(copied.text).toBe('a\tb\nc\td');
      await cells.nth(8).click();
      await clipboard(page, 'paste', copied);
      await expect(cells).toHaveCount(16);
      await press(page, 'Control+Shift+3');
      expectXsdValid(await page.locator('[data-xml-view]').inputValue());
      await press(page, 'Control+Shift+1');
    });

    const player = page.locator('[data-player-state="ready"]');
    await test.step('[asi-3.0.1:qti-slider-interaction | asi-3.0.1:qti-gap-match-interaction] named and answered by keyboard', async () => {
      await press(page, 'F5');
      await player.waitFor();
      const status = player.locator('.qe-player-status');
      await expect(player.getByRole('button', { name: 'ice', exact: true }).first()).toBeAttached();
      await player.locator('qti-gap-match-interaction [identifier="A"]').first().focus();
      await press(page, 'Space');
      await expect(status).toHaveText('Picked up ice.');
      await page.keyboard.press('Space');
      await expect(status).toHaveText('ice put in Gap 1.');
      await expect(player.getByRole('group', { name: 'Gap 1: ice', exact: true })).toBeAttached();
      const slider = player.locator('qti-slider-interaction');
      await expect(player.getByRole('slider', { name: 'How sure are you?' })).toBeAttached();
      await slider.focus();
      await press(page, 'ArrowRight', 'ArrowRight', 'PageUp');
      await expect(slider).toHaveAttribute('aria-valuenow', '20');
      await press(page, 'End');
      await expect(slider).toHaveAttribute('aria-valuenow', '100');
    });

    await test.step('info§5.48.1: a number in the base of the field, Shift+F5 and F5', async () => {
      await page.locator('.qe-player-host qti-extended-text-interaction textarea').fill('ff');
      await page.getByRole('button', { name: 'Submit' }).click();
      const margin = page.getByRole('complementary', { name: 'What happened' });
      await expect(margin.locator('[data-attempt="1"] [data-attempt-score]')).toHaveAttribute(
        'data-attempt-score',
        '1',
      );
      await press(page, 'Shift+F5');
      await expect(
        page.getByRole('status').filter({ hasText: 'The preview started again.' }),
      ).toBeVisible();
      await expect(margin.locator('[data-attempt]')).toHaveCount(0);
      await press(page, 'F5');
      await expect(page.locator('[data-citolab-preview]')).toHaveCount(0);
      await expectFocusNotBody(page, 'back from Try it with F5');
    });
  },
);
