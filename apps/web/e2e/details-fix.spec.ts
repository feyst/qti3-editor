// ADR 0055 point 5: a collapsible block (details) read from a file of another tool, directly in the item
// body or in a paragraph, is a note in the margin (DETAILS-01) with a fix in one click. Both validators of
// spec/tools accept the result and Ctrl+Z brings the file back as it was read in one step.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from './fixtures';
import { expectNoAxeViolations, openApp, openItemXml, press, sheet } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = mkdtempSync(join(tmpdir(), 'qti3-details-fix-'));
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

test.describe.configure({ timeout: 120_000 });

const item = (body: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" adaptive="false" time-dependent="false" xml:lang="en">
<qti-item-body>${body}</qti-item-body></qti-assessment-item>`;

async function xml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

function expectXsdValid(text: string, name: string): void {
  const file = join(OUT, `${name}.xml`);
  writeFileSync(file, text);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], { encoding: 'utf8' });
    expect(out, tool).toMatch(/1 valid, 0 invalid/);
  }
}

const note = (page: Page) =>
  page.locator('[data-problem-margin] [data-note]', { hasText: 'cannot be placed directly' });

test.describe('a collapsible block in the wrong place (info§5.42)', () => {
  test('directly in the page: "Put it in a section" wraps it; XSD-valid; one undo step; axe', async ({
    page,
  }) => {
    await openApp(page);
    await openItemXml(
      page,
      item('<p>Before</p><details><summary>Hint</summary><p>Look again.</p></details>'),
    );
    await expect(note(page)).toHaveCount(1);
    const fix = note(page).getByRole('button', { name: 'Put it in a section' });
    await expect(fix).toBeVisible();
    await expectNoAxeViolations(page, 'note with a fix');
    await fix.click();
    await expect(note(page)).toHaveCount(0);
    await expect(page.locator('[data-problem-margin] [data-note]')).toHaveCount(0);
    const text = await xml(page);
    expect(text).toMatch(/<div>\s*<details>\s*<summary>Hint<\/summary>/);
    expectXsdValid(text, 'wrapped');
    // One step back.
    await sheet(page).focus();
    await press(page, 'Control+z');
    await expect(note(page)).toHaveCount(1);
    expect(await xml(page)).not.toContain('<div>');
    await expectNoAxeViolations(page, 'after undo');
  });

  test('in a paragraph: "Move after the paragraph" moves it out; XSD-valid; one undo step', async ({
    page,
  }) => {
    await openApp(page);
    await openItemXml(
      page,
      item('<p>Before <details><summary>Hint</summary><p>Look again.</p></details> after</p>'),
    );
    await expect(note(page)).toHaveCount(1);
    await note(page).getByRole('button', { name: 'Move after the paragraph' }).click();
    await expect(note(page)).toHaveCount(0);
    await expect(page.locator('[data-problem-margin] [data-note]')).toHaveCount(0);
    const text = await xml(page);
    expect(text).toMatch(/<\/p>\s*<div>\s*<details>/);
    expectXsdValid(text, 'moved');
    await sheet(page).focus();
    await press(page, 'Control+z');
    await expect(note(page)).toHaveCount(1);
  });
});
