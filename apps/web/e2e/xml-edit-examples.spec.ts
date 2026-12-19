// ADR 0059 step 5, the e2e part: Edit XML on official examples, through the UI (conf§4.2).
// - a typing error shows its line and column and blocks Apply; the question stays as it was;
// - a valid change is applied, and the saved file is valid against the XSD (libxml2 and Xerces);
// - Ctrl+Z takes the change back in one step.
// The model part (checkXmlEdit on every example) is in packages/conformance/src/xml-edit.test.ts.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from './fixtures';
import { openApp, openItemXml, press } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const ITEMS = join(REPO, 'spec/examples/qti-examples/qtiv3-examples/packaging/items');

/** Valid examples (ASI 3.0.0) with different content: interactions, feedback, MathML. */
const EXAMPLES = [
  'choice.xml',
  'text_entry.xml',
  'gap_match.xml',
  'Example01-modalFeedback.xml',
  'math.xml',
] as const;

const editor = (page: Page) => page.locator('[data-xml-editor] .cm-content');
/** The XML of the item as the model has it (not the draft). */
const model = (page: Page) => page.locator('[data-xml-view]').inputValue();
const pageText = (page: Page) => page.locator('#qe-doc-panel .ProseMirror');

async function writeXml(page: Page, text: string): Promise<void> {
  await editor(page).click();
  await press(page, 'Control+a');
  await page.keyboard.insertText(text);
}

/** 1-based line and column of an offset. */
function lineColumn(text: string, offset: number): { line: number; column: number } {
  const before = text.slice(0, offset);
  return { line: before.split('\n').length, column: offset - before.lastIndexOf('\n') };
}

/** Both validators of spec/tools on one file. */
function expectXsdValid(xml: string, name: string): void {
  const file = join(mkdtempSync(join(tmpdir(), 'qe-xml-edit-xsd-')), name);
  writeFileSync(file, xml);
  for (const tool of ['validate.mjs', 'validate-xerces.mjs']) {
    const out = execFileSync('node', [join(REPO, 'spec/tools', tool), file], {
      cwd: REPO,
      encoding: 'utf8',
    });
    expect(out, `${tool} ${name}`).toMatch(/1 valid, 0 invalid/);
  }
}

/** The files on the in-memory disk with their text. */
async function disk(page: Page): Promise<Record<string, number[]>> {
  return page.evaluate(() => {
    const out: Record<string, number[]> = {};
    for (const [k, v] of window.__qti3?.controller.disk ?? []) out[k] = [...v];
    return out;
  });
}

/** Saves with Ctrl+S (as a new file when the app asks) and returns the item file it wrote. */
async function save(page: Page, name: string): Promise<string> {
  const old = await disk(page);
  await press(page, 'Control+s');
  const dialog = page.getByRole('dialog');
  if (await dialog.isVisible().catch(() => false)) {
    await page.evaluate((p) => window.__qti3?.controller.nextPick(p), `/Documents/saved-${name}`);
    await press(page, 'Enter');
  }
  await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
  const now = await disk(page);
  const written = Object.keys(now).filter(
    (k) => k.endsWith('.xml') && JSON.stringify(now[k]) !== JSON.stringify(old[k]),
  );
  expect(written, 'one item file written').toHaveLength(1);
  return new TextDecoder().decode(new Uint8Array(now[written[0] ?? ''] ?? []));
}

for (const name of EXAMPLES) {
  test.describe(`Edit XML of the example ${name}`, () => {
    test.beforeEach(async ({ page }) => {
      await openApp(page);
      await openItemXml(page, readFileSync(join(ITEMS, name), 'utf8'), `/Documents/${name}`);
      await press(page, 'Control+Shift+3');
      await expect(editor(page)).toBeVisible();
    });

    test('[conf§4.2] a typing error shows its line and column and blocks Apply', async ({
      page,
    }) => {
      const before = await model(page);
      // The first end tag after the root's start tag, not one inside a comment or CDATA.
      const masked = before.replace(/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>/g, (m) =>
        ' '.repeat(m.length),
      );
      const at = masked.indexOf('</', masked.indexOf('<qti-assessment-item'));
      const typo = `${before.slice(0, at + 2)}x${before.slice(at + 2)}`;
      const want = lineColumn(typo, at);
      await writeXml(page, typo);
      const list = page.getByRole('region', { name: 'Problems in the XML' });
      await expect(list).toContainText(`Line ${String(want.line)}, column ${String(want.column)}`);
      await press(page, 'Control+Enter');
      await expect(page.getByRole('button', { name: 'Apply' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      expect(await model(page)).toBe(before);
    });

    test('[conf§4.2] [info§5.79] a valid change is XSD-valid after saving, and Ctrl+Z takes it back in one step', async ({
      page,
    }) => {
      const before = await model(page);
      // Text at the start of the first paragraph or prompt of the body.
      const at = before.indexOf('<qti-item-body');
      const open = /<(p|qti-prompt)(\s[^>]*)?>/g;
      open.lastIndex = at;
      const m = open.exec(before);
      expect(m, 'a paragraph or prompt in the body').not.toBeNull();
      const cut = (m?.index ?? 0) + (m?.[0].length ?? 0);
      await writeXml(page, `${before.slice(0, cut)}Changed in XML. ${before.slice(cut)}`);
      await press(page, 'Control+Enter');
      await expect.poll(() => model(page)).toContain('Changed in XML. ');
      await press(page, 'Control+Shift+1');
      await expect(pageText(page)).toBeVisible();

      // Save: what the app writes is valid against the XSD it declares.
      const xml = await save(page, name);
      expect(xml).toContain('Changed in XML. ');
      expectXsdValid(xml, name);

      // Ctrl+Z on the page: the whole change goes back in one step.
      await pageText(page).focus();
      await press(page, 'Control+z');
      await press(page, 'Control+Shift+3');
      await expect.poll(() => model(page)).toBe(before);
    });

    test('[conf§4.2] [info§4.1] a change of the title of the item is applied', async ({ page }) => {
      const before = await model(page);
      const changed = before.replace(
        /(<qti-assessment-item\b[^>]*?\btitle=")[^"]*"/,
        '$1Changed in the XML view"',
      );
      expect(changed).not.toBe(before);
      await writeXml(page, changed);
      await press(page, 'Control+Enter');
      await expect
        .poll(() => model(page), { timeout: 3000 })
        .toContain('title="Changed in the XML view"');
    });
  });
}
