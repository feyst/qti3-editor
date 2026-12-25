import { expect, test, type Page } from './fixtures';
import { active, expectFocusNotBody, newItem, openApp, runCommand } from './helpers';

const frame = (page: Page) => page.locator('#qe-doc-panel [data-qe-object="interaction"]');

async function start(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
}

async function insertMedia(page: Page, src = 'media/rain.mp4'): Promise<void> {
  await runCommand(page, 'Audio or video');
  const dialog = page.getByRole('dialog', { name: 'Audio or video' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('File in the package (path)').fill(src);
  await dialog.getByRole('button', { name: 'Insert' }).click();
  await expect(frame(page)).toHaveCount(1);
}

test('media: Insert asks for the file; the sentence is the form; Tab goes to the next field; Try it counts plays', async ({
  page,
}) => {
  await test.step('insert and fill the sentence', async () => {
    await start(page);
    await insertMedia(page);
    const sentence = frame(page).getByRole('group', {
      name: 'What happens, as a sentence with fields',
    });
    await expect(sentence).toContainText('Students can play this as often as they like');
    await expectFocusNotBody(page, 'insert media');

    // a limit makes the sentence another one, with its own field
    await sentence.getByLabel('How often it can be played').selectOption('atMost');
    await expect(sentence.getByLabel('Most plays')).toHaveValue('2');
    const minPlays = sentence.getByLabel('Fewest plays');
    await minPlays.fill('1');
    await page.keyboard.press('Tab');
    // the changed field stays in place, so Tab arrives at the next field of the sentence
    await expect.poll(async () => (await active(page)).label).toBe('How it starts');
    await sentence.getByLabel('How it starts').selectOption('auto');
    await sentence.getByLabel('What happens at the end').selectOption('again');
  });
  await test.step('Try it stops at the limit', async () => {
    await frame(page)
      .getByRole('group', { name: 'What happens, as a sentence with fields' })
      .getByLabel('How often it can be played')
      .selectOption('atMost');
    await page.keyboard.press('Control+Shift+F2');
    const play = frame(page).getByRole('button', { name: 'Play', exact: true });
    await play.click();
    await play.click();
    await expect(play).toBeDisabled();
    await expect(frame(page)).toContainText('Played 2 times.');
  });
});
