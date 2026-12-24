// A shared text in the tree and on a page of its own (ux P1-2): the tree sorts the documents of a
// package by what they are (qti-assessment-item, qti-assessment-stimulus, info§4.3), and a shared
// text opens without the parts of an item; typing changes qti-stimulus-body of the file. The page
// has its own history (ADR 0062 G7), also after the page was left: Edit › Undo takes back typing,
// and a picture chosen as a file is one step with its file (G8, PKG-01). The cases of the journal
// (a new history, a file open in another tab) are in apps/web/src/shell/undoJournal.test.ts.
// The saved file is XSD-valid.
import { expect, test } from './fixtures';
import { expectNoAxeViolations, expectXsdValid, press, runCommand } from './helpers';
import { openBeesPackage, save, savedFile, savedPaths } from './shared-text-package';

const HIVE_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

test.describe('A shared text of its own', () => {
  test('[asi-3.0.1:qti-stimulus-body | PKG-01] the tree has it under Shared texts; on its own page typing, a picture as a file and undo after coming back', async ({
    page,
  }) => {
    await openBeesPackage(page);
    const view = page.locator('[data-shared-text-view]');
    const text = view.locator('.ProseMirror');
    const props = page.getByRole('complementary', { name: 'Properties' });
    const hive = text.getByRole('img', { name: /A hive/ });

    await test.step('the tree and the page of its own', async () => {
      await expect(page.getByRole('treeitem', { name: /^Items\s*4$/ })).toBeVisible();
      await expect(page.getByRole('treeitem', { name: /^Shared texts\s*1$/ })).toBeVisible();
      await page.getByRole('treeitem', { name: 'The life of a bee' }).focus();
      await press(page, 'Enter');
      await expect(
        view.getByRole('heading', { name: 'Shared text · The life of a bee' }),
      ).toBeVisible();
      await expect(view.locator('[data-shared-text-used-by]')).toHaveText(
        'Used by 2 items: q1, q2. A change shows in all of them.',
      );
      // None of the parts of an item.
      await expect(page.getByText('There is nothing to show yet')).toHaveCount(0);
      await expect(page.getByText('With this question the student may use')).toHaveCount(0);
      await expect(page.getByText('Shared text 1 of 1')).toBeVisible();
      await expect(props.getByRole('tab')).toHaveText([
        'Selection',
        'Shared text',
        'Accessibility',
      ]);
      await props.getByRole('tab', { name: 'Shared text', exact: true }).click();
      await expect(props.getByRole('textbox', { name: 'Title' })).toHaveValue('The life of a bee');
      await text.click();
      await expect(text).toBeFocused();
      await expectNoAxeViolations(page, 'shared text page, light');
    });

    await test.step('typing, and Edit › Undo as a command', async () => {
      await press(page, 'Control+End');
      await page.keyboard.type(' They make honey.');
      await expect(text).toContainText('Bees live in a hive. They make honey.');
      await runCommand(page, 'Undo');
      await expect(text).not.toContainText('They make honey.');
      await text.focus();
      await press(page, 'Control+End');
      await page.keyboard.type(' They make honey.');
      await expect(text).toContainText('They make honey.');
    });

    await test.step('a picture chosen as a file', async () => {
      await runCommand(page, 'Picture', /^Picture/);
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await page.locator('[data-control-id="page.image.file"]').setInputFiles({
        name: 'hive.png',
        mimeType: 'image/png',
        buffer: Buffer.from(HIVE_PNG, 'base64'),
      });
      await expect(page.locator('[data-control-id="page.image.src"]')).toHaveValue(
        'images/hive.png',
      );
      await page.locator('[data-control-id="page.image.alt"]').fill('A hive');
      await dialog.getByRole('button', { name: /^Insert$/ }).click();
      await expect(dialog).toBeHidden();
      await expect(hive).toHaveCount(1);
    });

    await test.step('away and back: Ctrl+Z takes the picture and its file, Ctrl+Y brings both', async () => {
      await page.getByRole('treeitem', { name: 'Question 1' }).focus();
      await press(page, 'Enter');
      await expect(page.getByRole('document', { name: 'Item text', exact: true })).toBeVisible();
      await page.getByRole('tab', { name: /The life of a bee/ }).click();
      await expect(hive).toHaveCount(1);
      await text.focus();
      await press(page, 'Control+z');
      await expect(hive).toHaveCount(0);
      // The typing before it is a step of its own and stays.
      await expect(text).toContainText('They make honey.');
      await save(page);
      expect(await savedPaths(page)).not.toContain('stimuli/images/hive.png');
      await press(page, 'Control+y');
      await expect(hive).toHaveCount(1);
    });

    await test.step('saved: the text, the picture next to it and in the manifest', async () => {
      await save(page);
      const xml = await savedFile(page, 'stimuli/bees.xml');
      expect(xml).toContain('Bees live in a hive. They make honey.');
      expect(xml).toMatch(/<img [^>]*src="images\/hive\.png"/);
      expectXsdValid(xml, 'bees.xml');
      expect(await savedPaths(page)).toContain('stimuli/images/hive.png');
      expect(await savedFile(page, 'imsmanifest.xml')).toMatch(
        /<resource [^>]*href="stimuli\/bees\.xml"[\s\S]*?<file href="stimuli\/images\/hive\.png"\s*\/>/,
      );
      // The items stay as they were.
      expect(await savedFile(page, 'items/q1.xml')).toContain('href="../stimuli/bees.xml"');
    });
  });
});
