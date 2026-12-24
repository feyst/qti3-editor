// A shared text from the open question (ADR 0050 step 2b): *Insert › Make shared text…* turns the
// selected blocks into a qti-assessment-stimulus (info§4.3) with qti-stimulus-body, linked from the
// question with its dependency (PKG-03). It is one undo step of the page: Ctrl+Z takes the stimulus
// and its resource away again, Ctrl+Y brings them back (ADR 0062 G8). The block selection and the
// dialog are what the browser adds; *Insert › Shared text…* and Remove from this item are XML and
// are in packages/editor/test/shared-text/inItem.test.ts. The saved files are XSD-valid.
import { expect, test } from './fixtures';
import { expectXsdValid, press, runCommand } from './helpers';
import {
  openBeesPackage,
  resourceOf,
  save,
  savedFile,
  savedPaths,
  status,
} from './shared-text-package';

test.describe('A shared text from the open question', () => {
  test('[asi-3.0.1:qti-assessment-stimulus | asi-3.0.1:qti-stimulus-body] Make shared text… moves the selected blocks into a stimulus of their own; Ctrl+Z takes it away, Ctrl+Y brings it back', async ({
    page,
  }) => {
    await openBeesPackage(page);
    await page.getByRole('treeitem', { name: 'Question 4' }).focus();
    await press(page, 'Enter');
    const editor = page.getByRole('document', { name: 'Item text', exact: true });
    await expect(editor).toBeVisible();
    const spiders = page.getByRole('treeitem', { name: 'Spiders' });

    await test.step('without a selection it says how; with two blocks it makes the text', async () => {
      await editor.focus();
      await press(page, 'Control+Home');
      await runCommand(page, 'Make shared text');
      await expect(status(page, /^Select the blocks of the text first/)).toBeAttached();

      await editor.focus();
      await press(page, 'Control+Home');
      await press(page, 'Shift+ArrowDown');
      await press(page, 'Shift+End');
      await runCommand(page, 'Make shared text');
      const dialog = page.getByRole('dialog', { name: 'Make a shared text' });
      await expect(dialog.getByRole('textbox', { name: 'Title' })).toHaveValue('Spiders');
      await expect(dialog).toContainText('Stored as stimuli/spiders.xml in the package.');
      await expect(dialog).toContainText('2 blocks become a document of their own');
      await press(page, 'Enter');
      await expect(dialog).toBeHidden();
      await expect(
        status(page, /^“Spiders” is now a shared text \(stimuli\/spiders\.xml\)/),
      ).toBeAttached();
      await expect(editor).not.toContainText('Spiders spin webs.');
      await expect(page.locator('[data-shared-head]')).toContainText('Spiders');
      await expect(spiders).toBeVisible();
    });

    await test.step('saved: the reference, the stimulus and their resources', async () => {
      await save(page);
      const q4 = await savedFile(page, 'items/q4.xml');
      expect(q4).toMatch(/<qti-assessment-stimulus-ref [^>]*href="\.\.\/stimuli\/spiders\.xml"/);
      expect(q4).toContain('<qti-item-body><p>Question 4</p></qti-item-body>');
      expectXsdValid(q4, 'q4.xml');
      const stimulus = await savedFile(page, 'stimuli/spiders.xml');
      expect(stimulus).toContain('<h2>Spiders</h2>');
      expect(stimulus).toContain('<p>Spiders spin webs.</p>');
      expect(stimulus).toMatch(/<qti-assessment-stimulus [^>]*title="Spiders"/);
      expectXsdValid(stimulus, 'spiders.xml');
      const manifest = await savedFile(page, 'imsmanifest.xml');
      expect(resourceOf(manifest, 'items/q4.xml')).toContain('<dependency');
      expect(resourceOf(manifest, 'stimuli/spiders.xml')).toContain(
        'type="imsqti_stimulus_xmlv3p0"',
      );
    });

    await test.step('Ctrl+Z: the blocks come back and nothing is left behind', async () => {
      await editor.focus();
      await press(page, 'Control+z');
      await expect(editor).toContainText('Spiders spin webs.');
      await expect(spiders).toHaveCount(0);
      await save(page);
      expect(await savedPaths(page)).not.toContain('stimuli/spiders.xml');
      expect(await savedFile(page, 'imsmanifest.xml')).not.toContain('stimuli/spiders.xml');
    });

    await test.step('Ctrl+Y: the stimulus and its resource again', async () => {
      await editor.focus();
      await press(page, 'Control+y');
      await expect(page.locator('[data-shared-head]')).toContainText('Spiders');
      await expect(spiders).toBeVisible();
      await save(page);
      expect(await savedFile(page, 'stimuli/spiders.xml')).toContain('<p>Spiders spin webs.</p>');
      expect(resourceOf(await savedFile(page, 'imsmanifest.xml'), 'stimuli/spiders.xml')).toContain(
        'type="imsqti_stimulus_xmlv3p0"',
      );
    });
  });
});
