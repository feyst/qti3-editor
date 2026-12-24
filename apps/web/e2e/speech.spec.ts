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

// The XML of speech marks and the language are tested in packages/editor/test/a11y/speech.test.ts
// and apps/web/src/shell/a11y/speech.test.tsx; here: the menu, the dialog and the bar in the browser.
test('speech on words: Shift+F10 › How … sounds with the keyboard, then the Read aloud bar', async ({
  page,
}) => {
  await itemWithWords(page);
  await test.step('the menu of the selected words opens the dialog', async () => {
    await selectText(page, 'km/h');
    await press(page, 'Shift+F10');
    await item(page, 'speech.sounds').focus();
    await press(page, 'Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
  });
  await test.step('a substitute for every place, one undo step in the XML', async () => {
    const dialog = page.getByRole('dialog');
    await dialog.locator('[data-control-id="speech.say"]').selectOption('sub');
    await dialog.locator('[data-control-id="speech.sub.alias"]').fill('kilometres per hour');
    await expect(dialog.locator('[data-speech-willsay]')).toContainText(
      'Will say: “kilometres per hour”',
    );
    await expect(dialog.getByText(/The same for the other 1 place /)).toBeVisible();
    await expectNoAxeViolations(page, 'speech dialog');
    await dialog.getByRole('button', { name: 'Apply' }).click();
    await expect(dialog).toBeHidden();
    const hits = (await xmlView(page)).match(/data-ssml="[^"]*"/g) ?? [];
    expect(hits).toHaveLength(2);
    expect(hits[0]).toContain('&quot;alias&quot;:&quot;kilometres per hour&quot;');
  });
  await test.step('Ctrl+Shift+9 opens and closes the bar; the margin says what is read', async () => {
    await press(page, 'Control+Shift+9');
    await expect(page.getByRole('region', { name: 'Read aloud' })).toBeVisible();
    await expect(page.locator('.qe-voice').first()).toContainText('The voice reads');
    await press(page, 'Control+Shift+9');
    await expect(page.getByRole('region', { name: 'Read aloud' })).toBeHidden();
    await expect(page.locator('.qe-voice')).toHaveCount(0);
  });
});
