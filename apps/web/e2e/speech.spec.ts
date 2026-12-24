import { expect, test, type Page } from './fixtures';
import { waitForIdle } from './idle';
import { expectNoAxeViolations, newItem, openApp, press, sheet } from './helpers';

/** Speech of the accessibility step (ADR 0043): Shift+F10 on words, the dialog, Read aloud. */

const item = (page: Page, id: string) => page.locator(`[data-object-menu] [data-item-id="${id}"]`);

async function selectText(page: Page, text: string, nth = 0): Promise<void> {
  await sheet(page).focus();
  await page.evaluate(
    ({ wanted, which }) => {
      const root = document.querySelector('#qe-doc-panel .qe-sheet');
      if (!root) throw new Error('no sheet');
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let seen = 0;
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        let at = n.textContent?.indexOf(wanted) ?? -1;
        while (at >= 0) {
          if (seen === which) {
            const range = document.createRange();
            range.setStart(n, at);
            range.setEnd(n, at + wanted.length);
            const sel = window.getSelection();
            sel?.removeAllRanges();
            sel?.addRange(range);
            return;
          }
          seen += 1;
          at = n.textContent?.indexOf(wanted, at + 1) ?? -1;
        }
      }
      throw new Error(`text "${wanted}" not found`);
    },
    { wanted: text, which: nth },
  );
  // The page takes the selection over on selectionchange.
  await waitForIdle(page);
}

async function xmlView(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

async function itemWithWords(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('The km/h sign and km/h again');
}

test.describe('speech on words', () => {
  test('Shift+F10 › How … sounds: sub for all places, Will say, form 2 in the XML', async ({
    page,
  }) => {
    await itemWithWords(page);
    await selectText(page, 'km/h');
    await press(page, 'Shift+F10');
    await expect(item(page, 'speech.sounds')).toBeVisible();
    await expect(item(page, 'speech.dontRead')).toBeVisible();
    await expect(item(page, 'speech.emphasise')).toBeVisible();
    await expect(item(page, 'speech.language')).toBeVisible();
    await item(page, 'speech.sounds').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.locator('[data-control-id="speech.say"]').selectOption('sub');
    await dialog.locator('[data-control-id="speech.sub.alias"]').fill('kilometres per hour');
    await expect(dialog.locator('[data-speech-willsay]')).toContainText(
      'Will say: “kilometres per hour”',
    );
    await expect(dialog.getByText(/The same for the other 1 place /)).toBeVisible();
    await dialog.locator('[data-control-id="speech.break.strength"]').selectOption('x-strong');
    await expectNoAxeViolations(page, 'speech dialog');
    await dialog.getByRole('button', { name: 'Apply' }).click();
    await expect(dialog).toBeHidden();
    const xml = await xmlView(page);
    const hits = xml.match(/data-ssml="[^"]*"/g) ?? [];
    expect(hits).toHaveLength(2);
    expect(hits[0]).toContain('&quot;alias&quot;:&quot;kilometres per hour&quot;');
    expect(hits[0]).toContain('&quot;strength&quot;:&quot;x-strong&quot;');
  });

  test('Don’t read aloud writes computer-read-aloud and says so once, in the status region', async ({
    page,
  }) => {
    await itemWithWords(page);
    await selectText(page, 'sign');
    await press(page, 'Shift+F10');
    await item(page, 'speech.dontRead').click();
    await expect(page.getByRole('status').filter({ hasText: 'not read aloud' })).toHaveCount(1);
    expect(await xmlView(page)).toContain('data-qti-suppress-tts="computer-read-aloud"');
  });

  test('Language of … never guesses: nothing is chosen until the author chooses', async ({
    page,
  }) => {
    await itemWithWords(page);
    await selectText(page, 'sign');
    await press(page, 'Shift+F10');
    await item(page, 'speech.language').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.locator('[data-control-id="speech.lang"]')).toHaveValue('none');
    await dialog.locator('[data-control-id="speech.lang"]').selectOption('fr');
    await dialog.getByRole('button', { name: 'Apply' }).click();
    expect(await xmlView(page)).toContain('<span lang="fr">sign</span>');
  });
});

test('Ctrl+Shift+9 opens and closes the Read aloud bar; the margin says what the voice reads', async ({
  page,
}) => {
  await itemWithWords(page);
  await press(page, 'Control+Shift+9');
  await expect(page.getByRole('region', { name: 'Read aloud' })).toBeVisible();
  await expect(page.locator('.qe-voice').first()).toContainText(
    'The voice reads: “The km/h sign and km/h again”',
  );
  await press(page, 'Control+Shift+9');
  await expect(page.getByRole('region', { name: 'Read aloud' })).toBeHidden();
  await expect(page.locator('.qe-voice')).toHaveCount(0);
});

for (const mode of [
  { name: 'light', media: { colorScheme: 'light', forcedColors: 'none' } },
  { name: 'dark', media: { colorScheme: 'dark', forcedColors: 'none' } },
  { name: 'forced colors', media: { forcedColors: 'active' } },
] as const) {
  test(`axe, ${mode.name}: speech dialog and the Read aloud bar`, async ({ page }) => {
    await page.emulateMedia(mode.media);
    await itemWithWords(page);
    await selectText(page, 'km/h');
    await press(page, 'Shift+F10');
    await item(page, 'speech.sounds').click();
    await expectNoAxeViolations(page, `${mode.name}: speech dialog`);
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await page.locator('[data-read-aloud-toggle]').click();
    await expect(page.getByRole('region', { name: 'Read aloud' })).toBeVisible();
    await expect(page.locator('.qe-voice').first()).toContainText('The voice reads');
    await expectNoAxeViolations(page, `${mode.name}: read aloud bar and margin`);
  });
}
