import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from './fixtures';
import {
  active,
  expectFocusNotBody,
  expectNoAxeViolations,
  insertChoice,
  insertFormula,
  insertPicture,
  newItem,
  openApp,
  pasteInto,
  press,
  runCommand,
  sheet,
} from './helpers';

const fixture = (name: string) =>
  readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), '../../../packages/editor/test/fixtures', name),
    'utf8',
  );

const announcer = (page: Page) => page.locator('[data-announcer]');
const frame = (page: Page) => page.locator('.qe-sheet [data-qe-object="interaction"]');

/** An item with two paragraphs and a question between them. */
async function itemWithBlocks(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('first block');
  await press(page, 'Enter');
  await page.keyboard.type('second block');
  await insertChoice(page);
}

test.describe('focus is never on body (vlak.md section 5.5)', () => {
  test('object, edit, delete, undo, move, mouse', async ({ page }) => {
    await itemWithBlocks(page);
    // Select the object (Esc), go in (Enter), back out (Esc).
    await press(page, 'Escape');
    await expect(frame(page)).toHaveClass(/qe-selected/);
    await press(page, 'Enter');
    await press(page, 'Escape');
    // Move the block up and down.
    await press(page, 'Alt+Shift+ArrowUp');
    await expect(announcer(page)).toContainText('Moved up');
    await press(page, 'Alt+Shift+ArrowDown');
    await expect(announcer(page)).toContainText('Moved down');
    // Delete and undo.
    await press(page, 'Delete');
    await expect(frame(page)).toHaveCount(0);
    await expect(announcer(page)).toContainText('Ctrl+Z restores it');
    await press(page, 'Control+z');
    await expect(frame(page)).toHaveCount(1);
    // Mouse: on the frame, then on text (R8).
    await frame(page).click({ position: { x: 8, y: 8 } });
    await expectFocusNotBody(page, 'click on the frame');
    await sheet(page).locator('p').first().click();
    await expectFocusNotBody(page, 'click on text');
  });

  test('Show as, Show everything, dialog, panel and menu', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Text');
    await runCommand(page, 'Feedback block');
    await expectFocusNotBody(page, 'insert feedback');
    // Show as a student: the feedback block becomes one button line.
    const showAs = page.locator('[data-control-id="page.showAs"]');
    await expect(showAs.locator('option', { hasText: /^Student/ }).first()).toBeAttached();
    const student = await showAs
      .locator('option', { hasText: /^Student/ })
      .first()
      .innerText();
    await showAs.selectOption({ label: student });
    await expectFocusNotBody(page, 'Show as');
    await expect(page.locator('[data-show-banner]')).toBeVisible();
    await expect(announcer(page)).toContainText('Page now shows');
    await page
      .locator('[data-show-banner]')
      .getByRole('button', { name: 'Show everything' })
      .click();
    await expectFocusNotBody(page, 'Show everything');
    await expect(page.locator('[data-show-banner]')).toBeHidden();
    await expect(showAs).toHaveValue('author');
    // Dialog: open with Alt+=, close with Esc.
    await sheet(page).focus();
    await press(page, 'Alt+=');
    await expect(page.getByRole('dialog')).toBeVisible();
    await press(page, 'Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expectFocusNotBody(page, 'dialog closed');
    // Panel: open Problems and close it again.
    await press(page, 'F7');
    await page.getByRole('button', { name: 'Close problems' }).click();
    await expectFocusNotBody(page, 'panel closed');
    // Menu: open and close.
    await press(page, 'F10', 'Enter', 'Escape', 'Escape');
    await expectFocusNotBody(page, 'menu closed');
  });
});

test.describe('accessibility tree', () => {
  test('roles and names per object type', async ({ page, browserName }) => {
    await itemWithBlocks(page);
    await insertFormula(page, 'x^2');
    await insertPicture(page, { alt: 'A leaf' });
    await runCommand(page, 'Feedback block');
    await expectFocusNotBody(page, 'objects inserted');

    const snapshot = await sheet(page).ariaSnapshot();
    expect(snapshot).toContain('document "Item text"');
    expect(snapshot).toMatch(/group "Multiple choice, 3 answers/);
    // media/leaf.png is not a file of this build: the label says so after the name (the picture view of the page)
    expect(snapshot).toMatch(/img "Picture: A leaf(\. Picture not found: media\/leaf\.png)?"/);
    expect(snapshot).toContain('img "Equation: x squared"');
    expect(snapshot).toContain('group "Feedback, shown when the answer is right"');

    if (browserName === 'chromium') {
      const cdp = await page.context().newCDPSession(page);
      const { nodes } = (await cdp.send('Accessibility.getFullAXTree')) as {
        nodes: { role?: { value: string }; name?: { value: string }; ignored?: boolean }[];
      };
      const named = (role: string, name: RegExp) =>
        nodes.filter((n) => !n.ignored && n.role?.value === role && name.test(n.name?.value ?? ''));
      expect(named('document', /^Item text$/)).toHaveLength(1);
      expect(named('group', /^Multiple choice, 3 answers/)).toHaveLength(1);
      expect(named('group', /^Feedback, shown when/)).toHaveLength(1);
      expect(named('image', /^Picture: A leaf(\. Picture not found.*)?$/).length).toBeGreaterThan(
        0,
      );
      expect(named('image', /^Equation: x squared$/).length).toBeGreaterThan(0);
      await cdp.detach();
    }
    const dom = await page.evaluate(() => ({
      question: document
        .querySelector('[data-qe-object="interaction"]')
        ?.getAttribute('aria-roledescription'),
      feedback: document
        .querySelector('[data-qe-object="feedback_block"]')
        ?.getAttribute('aria-roledescription'),
      sheetRole: document.querySelector('.qe-sheet')?.getAttribute('role'),
      textbox: document.querySelector('.qe-sheet[role="textbox"]') !== null,
    }));
    expect(dom).toEqual({
      question: 'question',
      feedback: 'feedback',
      sheetRole: 'document',
      textbox: false,
    });
  });
});

test.describe('axe on every state of the page', () => {
  test('empty item, question, formula and picture, feedback', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await expectNoAxeViolations(page, 'empty item');
    await insertChoice(page);
    await expectNoAxeViolations(page, 'question');
    await sheet(page).focus();
    await press(page, 'Control+End');
    await insertFormula(page, 'a/b');
    await insertPicture(page, { alt: 'A leaf' });
    await expectNoAxeViolations(page, 'formula and picture');
    await runCommand(page, 'Feedback block');
    await expectNoAxeViolations(page, 'feedback block');
  });

  test('Show as Student and Scorer, and the dark theme', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Text');
    await runCommand(page, 'Feedback block');
    await press(page, 'Control+End'); // out of the feedback block: instructions only go on the page itself
    await runCommand(page, 'Instructions for a role');
    // Inserted for students; tick the Scorers too so that Show as offers both.
    const props = page.getByRole('complementary', { name: 'Properties' });
    await props.getByRole('button', { name: 'Instructions' }).click();
    await props.getByRole('checkbox', { name: 'Scorers' }).check();
    const showAs = page.locator('[data-control-id="page.showAs"]');
    for (const prefix of ['Student', 'Scorer']) {
      const option = showAs.locator('option', { hasText: new RegExp(`^${prefix}`) }).first();
      await expect(option).toBeAttached();
      const label = await option.innerText();
      await showAs.selectOption({ label });
      await expectNoAxeViolations(page, `Show as ${prefix}`);
    }
    await page.emulateMedia({ colorScheme: 'dark' });
    await expectNoAxeViolations(page, 'dark, Scorer');
    await page
      .locator('[data-show-banner]')
      .getByRole('button', { name: 'Show everything' })
      .click();
    await expectNoAxeViolations(page, 'dark, Author');
  });

  test('with the paste report', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await pasteInto(page, fixture('word-windows.html'), 'text');
    await expect(page.getByRole('region', { name: 'Paste report' })).toBeVisible();
    await expectNoAxeViolations(page, 'paste report');
  });
});

test.describe('keyboard block model', () => {
  test('Esc, arrows, Enter, Alt+Shift+arrows, Delete, Shift+F10', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('one');
    await press(page, 'Enter');
    await page.keyboard.type('two');
    await press(page, 'Enter');
    await page.keyboard.type('three');
    const paragraphs = () => sheet(page).locator('> p');
    await expect(paragraphs()).toHaveCount(3);

    await press(page, 'Escape'); // selects "three"
    await expect(announcer(page)).toContainText('Block 3 of 3');
    await press(page, 'ArrowDown');
    await expect(announcer(page)).toContainText('Last block.');
    await press(page, 'ArrowUp');
    await expect(announcer(page)).toContainText('Block 2 of 3');
    await press(page, 'ArrowUp');
    await expect(announcer(page)).toContainText('Block 1 of 3');
    await press(page, 'ArrowUp');
    await expect(announcer(page)).toContainText('First block.');

    await press(page, 'Alt+Shift+ArrowUp');
    await expect(announcer(page)).toContainText('Already at the top.');
    await press(page, 'Alt+Shift+ArrowDown');
    await expect(paragraphs().nth(1)).toHaveText('one');
    await expect(paragraphs().first()).toHaveText('two');

    // Enter goes back into the text; typing continues at the end of the block.
    await press(page, 'Enter');
    await page.keyboard.type('!');
    await expect(paragraphs().nth(1)).toHaveText('one!');

    // Delete on a selected block removes it, with a message; Ctrl+Z puts it back.
    await press(page, 'Escape');
    await press(page, 'Delete');
    await expect(paragraphs()).toHaveCount(2);
    await expect(announcer(page)).toContainText('Ctrl+Z restores it');
    await press(page, 'Control+z');
    await expect(paragraphs()).toHaveCount(3);

    // Shift+F10 asks for the block menu (Properties opens meanwhile).
    await sheet(page).focus();
    await press(page, 'Escape');
    await press(page, 'Shift+F10');
    await expect(page.getByRole('complementary', { name: 'Properties' })).toBeVisible();
    await expectFocusNotBody(page, 'block menu');
  });

  test('the caret reaches the question and the last block', async ({ page }) => {
    await itemWithBlocks(page);
    await sheet(page).focus();
    await press(page, 'Control+Home');
    await press(page, 'Escape');
    // From the first block down to the object, by arrows, however many it takes.
    for (let i = 0; i < 5; i += 1) {
      if (await frame(page).evaluate((el) => el.classList.contains('qe-selected'))) break;
      await press(page, 'ArrowDown');
    }
    await expect(frame(page)).toHaveClass(/qe-selected/);
    for (let i = 0; i < 5; i += 1) {
      if (/Last block/.test(await announcer(page).innerText())) break;
      await press(page, 'ArrowDown');
    }
    await expect(announcer(page)).toContainText('Last block.');
    expect((await active(page)).role).toBe('document');
  });
});

test.describe('pasting', () => {
  test('report, undo, keep text only, and a picture without description', async ({ page }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('before');
    await pasteInto(page, '<p>Hello <b>bold</b></p><img src="https://example.org/a.png">', 'Hello');
    const report = page.getByRole('region', { name: 'Paste report' });
    await expect(report).toBeVisible();
    await expect(report).toContainText('Pasted from');
    await expect(report).toContainText('1 picture needs a description');
    await expect(report.getByRole('button', { name: 'Keep text only' })).toBeVisible();
    await expect(sheet(page).locator('strong')).toHaveText('bold');

    // A picture without description is an ALT-01 problem; F8 goes to its Description field.
    await press(page, 'F7');
    await expect(
      page.locator('.qe-problem', { hasText: /described|description/i }).first(),
    ).toBeVisible();
    await press(page, 'F8');
    for (let i = 0; i < 6; i += 1) {
      if ((await active(page)).controlId === 'page.image.description') break;
      await press(page, 'F8');
    }
    await expect.poll(async () => (await active(page)).controlId).toBe('page.image.description');

    // Undo paste restores the page.
    await sheet(page).focus();
    await report.getByRole('button', { name: 'Undo paste' }).click();
    await expect(sheet(page).locator('strong')).toHaveCount(0);
    await expect(sheet(page)).toContainText('before');
    await expectFocusNotBody(page, 'undo paste');

    await pasteInto(page, '<p>Hello <b>bold</b></p>', 'Hello');
    await report.getByRole('button', { name: 'Undo paste' }).waitFor();
    await press(page, 'Escape');
    await expectFocusNotBody(page, 'Esc on the report');
  });
});

test.describe('from the UI to XML', () => {
  test('heading, formula, pictures and feedback end up in the XML view and survive save and reopen', async ({
    page,
  }) => {
    await openApp(page);
    await newItem(page);
    await page.keyboard.type('Plants');
    await runCommand(page, 'Heading');
    await press(page, 'Enter');
    await insertFormula(page, 'x^2');
    await insertPicture(page, { alt: 'A leaf' });
    await insertPicture(page, { alt: '', decorative: true });
    await runCommand(page, 'Feedback block');

    await press(page, 'Control+Shift+3');
    const xml = page.locator('[data-xml-view]');
    await expect(page.locator('[data-xml-editor] .cm-content')).toBeFocused();
    const text = await xml.inputValue();
    expect(text).toContain('<h2>Plants</h2>');
    expect(text).toContain('msup');
    expect(text).toContain('alt="A leaf"');
    expect(text).toContain('alt=""');
    expect(text).toContain('qti-feedback-block');

    // Save, close the tab, open the saved package again and find the same content.
    await press(page, 'Control+Shift+1');
    await press(page, 'Control+s');
    await page.evaluate(() => {
      window.__qti3?.controller.nextPick('/Documents/plants.zip');
    });
    await press(page, 'Enter');
    await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
    await page
      .getByRole('tablist', { name: 'Open documents' })
      .getByRole('tab', { selected: true })
      .focus();
    await press(page, 'Delete');
    await expect(
      page.getByRole('tablist', { name: 'Open documents' }).getByRole('tab'),
    ).toHaveCount(1);
    await page.evaluate(() => {
      window.__qti3?.controller.nextPick('/Documents/plants.zip');
    });
    await page.getByRole('button', { name: 'Open a file or package…' }).click();
    await expect(page.getByRole('tree', { name: 'Package' })).toBeVisible();
    // Without a title the tree names the item by its first line of text (documentTitle.ts).
    await page.getByRole('treeitem', { name: 'Plants', exact: true }).click();
    await expect(sheet(page).locator('h2')).toHaveText('Plants');
    await expect(sheet(page).locator('[data-qe-object="feedback_block"]')).toHaveCount(1);
    await expect(sheet(page).locator('[aria-label="Equation: x squared"]')).toHaveCount(1);
  });
});

test.describe('forced colours', () => {
  test('the object tab on the page is readable, also when the object is selected', async ({
    page,
  }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await itemWithBlocks(page);
    const tab = page.locator('.qe-sheet .qe-object-tab').first();
    await expect(tab).toBeVisible();
    for (const selected of [false, true]) {
      if (selected) await press(page, 'Escape');
      const colors = await tab.evaluate((el) => {
        const style = getComputedStyle(el);
        return { color: style.color, background: style.backgroundColor };
      });
      // Text and background differ: the tab is not text on its own colour.
      expect(colors.color).not.toBe(colors.background);
    }
  });
});

test.describe('dark theme', () => {
  test('fields and buttons on the sheet follow the page tokens, not the shell tokens', async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await itemWithBlocks(page);
    const sheetBg = await sheet(page).evaluate(
      (el) => getComputedStyle(el.closest('.qe-page') ?? el).backgroundColor,
    );
    const input = page.locator('.qe-sheet .qe-ix-row input').first();
    await expect(input).toBeVisible();
    const inputBg = await input.evaluate((el) => getComputedStyle(el).backgroundColor);
    // The sheet stays light in the dark theme and so do its fields.
    expect(inputBg).toBe(sheetBg);
    const button = page.locator('.qe-sheet .qe-ix-add').first();
    const buttonBg = await button.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(buttonBg).toBe(sheetBg);
  });
});
