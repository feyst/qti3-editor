// The whole chain of a realistic item, step by step: a new item, one of each kind of question, the key,
// feedback, save as a package, open it again and try it with one attempt. After every step the XML of the
// item is kept for the XSD (ASI 3.0.1, checked at the end by the validator of spec/tools, which names the
// step that broke) and the page goes through axe. Aimed at regressions between the parts, not at one part.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from './fixtures';
import { expectFocusNotBody, newItem, openApp, press, runCommand, sheet } from './helpers';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = mkdtempSync(join(tmpdir(), 'qti3-chain-'));

// One long path, with an axe run per step, on a machine other agents share.
test.describe.configure({ timeout: 300_000 });

const steps: Array<{ name: string; xml: string }> = [];

/** Reads the item as XML from the XML view (Ctrl+Shift+3) and goes back to the page (Ctrl+Shift+1). */
async function xml(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  await expect(sheet(page)).toBeVisible();
  return text;
}

/** One step is done: keep its XML for the XSD and check the page with axe. */
async function axe(page: Page, step: string): Promise<void> {
  const builder = new AxeBuilder({ page }).withTags([
    'wcag2a',
    'wcag2aa',
    'wcag21a',
    'wcag21aa',
    'wcag22aa',
  ]);
  const results = await builder.analyze();
  expect(
    results.violations.map(
      (v) => `${step} · ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`,
    ),
  ).toEqual([]);
}

async function check(page: Page, name: string): Promise<string> {
  const text = await xml(page);
  steps.push({ name, xml: text });
  // One response identifier per interaction, each with its own declaration (ASI 3.0.1): the XSD cannot see this.
  const used = [
    ...text.matchAll(/<qti-[a-z-]*interaction\b[^>]*?\bresponse-identifier="([^"]+)"/g),
  ].map((m) => m[1]);
  expect(new Set(used).size, `${name}: response identifiers ${used.join(', ')}`).toBe(used.length);
  await axe(page, name);
  await expectFocusNotBody(page, name);
  return text;
}

/** Puts the caret in a new paragraph after the last object, ready for the next question. */
async function nextParagraph(page: Page): Promise<void> {
  await sheet(page).focus();
  await page.keyboard.press('Control+End');
  await page.keyboard.press('Enter');
}

const objects = (page: Page) => page.locator('.qe-sheet [data-qe-object]');

test('a realistic item: every kind of question, key, feedback, package, reopen, one attempt', async ({
  page,
}) => {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('Plants and light');
  await check(page, 'new item with text');

  // Multiple choice with a key.
  await runCommand(page, 'Multiple choice', /Insert › Question › Multiple choice/, true);
  await page.keyboard.type('Which pigment makes leaves green?');
  await press(page, 'Enter');
  await page.keyboard.type('Xanthophyll');
  await press(page, 'Enter');
  await page.keyboard.type('Chlorophyll');
  await press(page, 'Control+Enter');
  await check(page, 'multiple choice with key');

  // The other kinds, each in its own paragraph.
  for (const [command, label] of [
    ['Put in order', 'put in order'],
    ['Match', 'match'],
    ['Connect pairs', 'associate'],
    ['Slider', 'slider'],
    ['Short answer', 'short answer'],
    ['Long answer', 'long answer'],
  ] as const) {
    await nextParagraph(page);
    await runCommand(page, command);
    await page.keyboard.press('Escape');
    await check(page, label);
  }
  await expect.poll(() => objects(page).count()).toBeGreaterThanOrEqual(5);

  // Feedback after the questions.
  await nextParagraph(page);
  await runCommand(page, 'Feedback block');
  await check(page, 'feedback block');

  // Selected words last: its text is editable, so the caret cannot leave it for a paragraph below.
  await nextParagraph(page);
  await runCommand(page, 'Select words');
  await page.keyboard.press('Escape');
  await check(page, 'hottext');

  // Save as a package on the memory disk, then read what was written.
  await press(page, 'Control+s');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.evaluate(() => {
    window.__qti3?.controller.nextPick('/Documents/chain.zip');
  });
  await press(page, 'Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
  await axe(page, 'saved');
  const zip = await page.evaluate(() => {
    const bytes = window.__qti3?.controller.disk.get('/Documents/chain.zip');
    return bytes ? btoa(String.fromCharCode(...bytes)) : '';
  });
  expect(zip.length).toBeGreaterThan(100);
  const dir = join(OUT, 'package');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(OUT, 'chain.zip'), Buffer.from(zip, 'base64'));
  execFileSync('unzip', ['-o', '-q', join(OUT, 'chain.zip'), '-d', dir]);
  const listing = execFileSync('unzip', ['-Z1', join(OUT, 'chain.zip')], { encoding: 'utf8' });
  const itemFile = listing
    .split('\n')
    .find((f) => /items?\/.*\.xml$|^[^/]+\.xml$/.test(f) && !/imsmanifest/.test(f));
  expect(itemFile, listing).toBeTruthy();
  const saved = execFileSync('unzip', ['-p', join(OUT, 'chain.zip'), itemFile ?? ''], {
    encoding: 'utf8',
  });
  steps.push({ name: 'saved item in the package', xml: saved });

  // Open the package again: the item has the same questions.
  // (the feedback block is the object before the selected words)
  const labels = () =>
    objects(page).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? e.tagName));
  const before = await labels();
  await page.evaluate(() => {
    window.__qti3?.controller.nextPick('/Documents/chain.zip');
  });
  await page.getByRole('tab', { name: /^Start/ }).click();
  await page.getByRole('button', { name: 'Open a file or package…' }).click({ timeout: 10_000 });
  const item = page.getByRole('tree', { name: 'Package' }).getByRole('treeitem', { level: 2 });
  await expect(item.first()).toBeVisible();
  await item.first().dblclick();
  await expect(sheet(page)).toBeVisible();
  await expect(sheet(page)).toBeVisible();
  expect(await labels()).toEqual(before);
  await check(page, 'reopened package');

  // Try it: one attempt on the first question; the student view scores it.
  await press(page, 'Control+F2');
  await axe(page, 'preview');
  await page.getByRole('button', { name: 'Submit' }).first().focus();
  await press(page, 'Enter');
  await expect(
    page.getByRole('complementary', { name: 'What happened' }).locator('[data-attempt="1"]'),
  ).toContainText('Score:');
  await press(page, 'Escape');
  await check(page, 'back from the preview');

  // Every step is XSD-valid (ASI 3.0.1); the validator names the step that is not.
  const files = steps.map((s, i) => {
    const path = join(OUT, `${String(i).padStart(2, '0')}-${s.name.replaceAll(/\W+/g, '-')}.xml`);
    writeFileSync(path, s.xml);
    return path;
  });
  const validate = (): string => {
    try {
      return execFileSync('node', [join(REPO, 'spec/tools/validate.mjs'), ...files], {
        encoding: 'utf8',
      });
    } catch (error) {
      return String((error as { stdout?: string }).stdout ?? error);
    }
  };
  const output = validate();
  expect(output).toMatch(new RegExp(`${String(files.length)} valid, 0 invalid`));
});

// Found by this chain: a short answer inserted while the caret was in the words of a hottext question got
// that question's response-identifier. The insert command now sees every identifier in the item, and the
// editor refuses an interaction inside such a question (NEST-01; "Put the cursor after the question").
test('a short answer inside the words of a hottext question is refused', async ({ page }) => {
  await openApp(page);
  await newItem(page);
  await runCommand(page, 'Select words');
  await page.keyboard.press('Escape');
  // Ctrl+End now goes to the place after the question (the gap, where a short answer is allowed);
  // the caret in the words themselves is where the insert has to be refused.
  await sheet(page).focus();
  await page.keyboard.press('Control+End');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  expect(
    await page.evaluate(
      () => getSelection()?.anchorNode?.parentElement?.closest('[data-qe-object]') !== null,
    ),
    'the caret is in the words of the question',
  ).toBe(true);
  await runCommand(page, 'Short answer');
  const text = await xml(page);
  const ids = [...text.matchAll(/response-identifier="([^"]+)"/g)].map((m) => m[1]);
  expect(new Set(ids).size).toBe(ids.length);
  expect(text).not.toContain('qti-text-entry-interaction');
});
