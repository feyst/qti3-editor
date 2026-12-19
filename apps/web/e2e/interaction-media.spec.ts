import { expect, test, type Page } from './fixtures';
import {
  active,
  expectFocusNotBody,
  expectXsdValid,
  expectNoAxeViolations,
  newItem,
  openApp,
  press,
  runCommand,
} from './helpers';

const frame = (page: Page) => page.locator('#qe-doc-panel [data-qe-object="interaction"]');

const xmlView = async (page: Page) => {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
};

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

test.describe('Media', () => {
  test('Insert asks for the file; the sentence is the form; Tab goes to the next field', async ({
    page,
  }) => {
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
    expect((await active(page)).label).toBe('How it starts');
    await sentence.getByLabel('How it starts').selectOption('auto');
    await sentence.getByLabel('What happens at the end').selectOption('again');

    // a refused value: aria-invalid, the field keeps the focus and nothing is written
    await minPlays.fill('5');
    await minPlays.press('Enter');
    await expect(minPlays).toHaveAttribute('aria-invalid', 'true');

    // text track with a default (Ctrl+Enter on the row)
    await frame(page).getByRole('button', { name: 'Add a text track' }).click();
    const name = frame(page).getByLabel('Name of text track 1');
    await expect(name).toBeFocused();
    await page.keyboard.type('English');
    await page.keyboard.press('Control+Enter');
    await expect(
      frame(page).getByRole('button', { name: 'Shown by default, English' }),
    ).toHaveAttribute('aria-pressed', 'true');

    const xml = await xmlView(page);
    for (const part of [
      'autostart="true"',
      'min-plays="1"',
      'max-plays="2"',
      'loop="true"',
      'label="English"',
      'default="default"',
      'base-type="integer"',
    ])
      expect(xml, part).toContain(part);
    await expectNoAxeViolations(page, 'media question');
  });

  test('Properties: the player attributes of the test and the unknown value warning', async ({
    page,
  }) => {
    await start(page);
    await insertMedia(page);
    await page.locator('#qe-doc-panel [data-qe-object="interaction"] .qe-ix-prompt').focus();
    await page.keyboard.press('Escape');
    const props = page.getByRole('complementary').first();
    // the sections that are folded away until needed
    const folded = props.locator('button[aria-expanded="false"]');
    while ((await folded.count()) > 0) await folded.first().click();
    const field = (name: string) => page.locator(`[data-control-id="${name}"]`);
    await field('media.playerControls').fill('play rewind');
    await field('media.playerPauseCount').fill('2');
    await field('media.playerPauseDelay').fill('5');
    await field('media.playerPauseDuration').fill('30');
    await field('media.coords').fill('10,10,200,120');
    const xml = await xmlView(page);
    expect(xml).toContain('data-qti-media-player-controls="play rewind"');
    expect(xml).toContain('data-qti-media-player-pause-count="2"');
    expect(xml).toContain('data-qti-media-player-pause-delay="5"');
    expect(xml).toContain('data-qti-media-player-pause-duration="30"');
    expect(xml).toContain('coords="10,10,200,120"');
    // The XML view took the selection with it: select the object again.
    await page.locator('#qe-doc-panel [data-qe-object="interaction"] .qe-ix-prompt').focus();
    await page.keyboard.press('Escape');
    while ((await folded.count()) > 0) await folded.first().click();
    await field('media.playerControls').fill('fancy');
    await expect(props).toContainText('Not in the vocabulary');
    await expect(field('media.playerControls')).toHaveValue('fancy');
    await expectNoAxeViolations(page, 'media properties');
  });

  test('Properties: a text track takes own data-* attributes (info§10.1) and removes them again', async ({
    page,
  }) => {
    await start(page);
    await insertMedia(page);
    await frame(page).getByRole('button', { name: 'Add a text track' }).click();
    await page.keyboard.type('English');
    await page.locator('#qe-doc-panel [data-qe-object="interaction"] .qe-ix-prompt').focus();
    await page.keyboard.press('Escape');
    const props = page.getByRole('complementary').first();
    const folded = props.locator('button[aria-expanded="false"]');
    while ((await folded.count()) > 0) await folded.first().click();
    const track = props.locator('[data-attributes-of="track"]');
    await track.getByLabel('Name (starts with data-)').fill('data-origin');
    await track.getByLabel('Value', { exact: true }).last().fill('studio');
    await track.getByRole('button', { name: /^Add/ }).click();
    const withData = await xmlView(page);
    expect(withData).toMatch(/<track [^>]*data-origin="studio"/);
    expectXsdValid(withData);
    await page.locator('#qe-doc-panel [data-qe-object="interaction"] .qe-ix-prompt').focus();
    await page.keyboard.press('Escape');
    while ((await folded.count()) > 0) await folded.first().click();
    await props
      .locator('[data-attributes-of="track"]')
      .getByRole('button', { name: 'Delete data-origin' })
      .click();
    expect(await xmlView(page)).not.toContain('data-origin');
    await expectNoAxeViolations(page, 'track attributes');
  });

  test('Properties: Loop the file itself with its note and fix, and the settings (param) of an object; axe is clean', async ({
    page,
  }) => {
    await start(page);
    await insertMedia(page);
    await page.locator('#qe-doc-panel [data-qe-object="interaction"] .qe-ix-prompt').focus();
    await page.keyboard.press('Escape');
    const props = page.getByRole('complementary').first();
    const folded = props.locator('button[aria-expanded="false"]');
    const unfold = async () => {
      while ((await folded.count()) > 0) await folded.first().click();
    };
    const field = (name: string) => page.locator(`[data-control-id="${name}"]`);
    await unfold();
    await field('page.own.video.loop').check();
    await expect(props).toContainText('The file loops, but the question does not start it again');
    await expectNoAxeViolations(page, 'media loop note');
    await field('media.loopFix').click();
    await expect(field('media.loopFix')).toHaveCount(0);
    // an object has settings instead of files
    await field('media.shownAs').selectOption('object');
    await unfold();
    await field('media.paramAdd').click();
    await field('media.paramName').fill('speed');
    await field('media.paramValue').fill('fast');
    await field('media.paramValueType').selectOption('REF');
    await field('media.paramType').fill('text/plain');
    await expectNoAxeViolations(page, 'media object settings');
    const xml = await xmlView(page);
    for (const part of ['name="speed"', 'value="fast"', 'valuetype="REF"', 'type="text/plain"'])
      expect(xml).toMatch(new RegExp(`<param[^>]*${part}`));
  });

  test('Try it counts plays and stops at the limit', async ({ page }) => {
    await start(page);
    await insertMedia(page);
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

test.describe('Drawing on a picture', () => {
  test('Insert needs a picture and a description; the scoring word is in the sentence', async ({
    page,
  }) => {
    await start(page);
    await page.getByRole('button', { name: 'Insert question' }).click();
    await page.getByRole('menuitem', { name: 'Drawing on a picture' }).click();
    const dialog = page.getByRole('dialog', { name: 'Drawing on a picture' });
    await dialog.getByLabel('Picture file or address').fill('images/plan.svg');
    await dialog.getByRole('button', { name: 'Insert' }).click();
    await expect(dialog.getByRole('alert')).toContainText('Describe the picture');
    await dialog
      .getByLabel('Description for people who cannot see the picture')
      .fill('Floor plan of a flat.');
    await dialog.getByRole('button', { name: 'Insert' }).click();
    await expect(frame(page)).toHaveCount(1);
    const sentence = frame(page).getByRole('group', {
      name: 'What happens, as a sentence with fields',
    });
    await expect(sentence).toContainText('This answer is');
    await expect(sentence.getByLabel('Who scores this answer')).toHaveValue('human');
    await expect(sentence.getByLabel('Maximum points')).toHaveValue('1');
    // a rule cannot check a drawing: the choice stays visible but cannot be picked
    await expect(
      sentence.getByLabel('Who scores this answer').locator('option[value="auto"]'),
    ).toBeDisabled();
    const xml = await xmlView(page);
    expect(xml).toContain('<qti-drawing-interaction');
    expect(xml).toContain('base-type="file"');
    expect(xml).toContain('alt="Floor plan of a flat."');
    expect(xml).toContain('external-scored="human"');
    await expectNoAxeViolations(page, 'drawing question');
  });
});

test.describe('Upload question', () => {
  test('Rows are the file types; another type is checked; Delete of the last row means any file', async ({
    page,
  }) => {
    await start(page);
    await page.getByRole('button', { name: 'Insert question' }).click();
    await page.getByRole('menuitem', { name: 'File upload' }).click();
    await expect(frame(page)).toHaveCount(1);
    const sentence = frame(page).getByRole('group', {
      name: 'What happens, as a sentence with fields',
    });
    await expect(sentence).toContainText('one file of any type');
    await frame(page).getByLabel('Add a file type').selectOption('application/pdf');
    await expect(sentence).toContainText('a type listed above');
    await frame(page).getByLabel('Add a file type').selectOption('__other');
    const other = frame(page).getByLabel('Another file type, for example application/pdf');
    await other.fill('nonsense');
    await other.press('Enter');
    await expect(other).toHaveAttribute('aria-invalid', 'true');
    await other.fill('image/svg+xml');
    await other.press('Enter');
    const xml = await xmlView(page);
    expect(xml).toContain('type="application/pdf image/svg+xml"');
    await expectNoAxeViolations(page, 'upload question');
    await page.getByRole('button', { name: /^Delete PDF document/ }).click();
    await page.getByRole('button', { name: /^Delete image\/svg\+xml/ }).click();
    expect(await xmlView(page)).not.toContain('type="application');
  });
});
