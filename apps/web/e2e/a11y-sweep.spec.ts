// One axe scan per screen and per dialog of the app, in light; in dark only the color rules (no stylesheet shows,
// hides or adds content per mode), on the views and on two dialogs (their colors are shared). A dialog, menu or
// panel is scanned by itself. After every dialog the focus must be where it was before the menu was
// opened (WCAG 2.4.3 Focus Order, 3.2.1 On Focus; the APG dialog pattern returns focus to the invoker) and its
// checkboxes must be a large enough target (WCAG 2.5.8). Includes View > Dark page (ADR 0005, WCAG 1.4.3).
// What fails is collected and listed at the end, so one run shows the whole list. Keys, narrow windows and
// target sizes of the shell are in a11y-reflow.spec.ts, a11y-focus-targets.spec.ts and vitest.
import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { waitForIdle } from './idle';
import { insertChoice, newItem, openApp, press, axeOn, runCommand, sheet } from './helpers';

const MODES = [
  { name: 'light', media: { colorScheme: 'light' } },
  { name: 'dark', media: { colorScheme: 'dark' } },
] as const;

/** Rules whose result depends on the colors: the only ones that can differ between light and dark. */
const COLOR_RULES = ['color-contrast', 'link-in-text-block'];

/**
 * Axe in light and, with `dark`, the color rules in dark: no stylesheet shows, hides or adds content
 * per mode, so the rules on structure, names and roles run once. `within` limits the scan to that part
 * (a dialog).
 */
async function axeIssues(
  page: Page,
  step: string,
  {
    within,
    dark = true,
    scheme = 'light',
  }: { within?: string; dark?: boolean; scheme?: 'light' | 'dark' } = {},
): Promise<string[]> {
  const out: string[] = [];
  for (const mode of MODES) {
    if (mode.name === 'dark' && !dark) continue;
    await page.emulateMedia(mode.name === 'light' ? { colorScheme: scheme } : mode.media);
    let builder = axeOn(page);
    // A dialog is scanned by itself: the page behind it is one of the views.
    if (within) builder = builder.include(within);
    if (mode.name === 'dark') builder = builder.withRules(COLOR_RULES);
    const r = await builder.analyze();
    if (r.violations.length > 0 && process.env.SWEEP_SHOTS)
      await page.screenshot({
        path: `${process.env.SWEEP_SHOTS}/${step.replace(/[^a-z0-9]+/gi, '-')}-${mode.name}.png`,
      });
    for (const v of r.violations)
      out.push(
        `${step} (${mode.name}) · ${v.id}: ${v.nodes
          .map(
            (n) =>
              `${n.target.join(' ')} ${n.any
                .map((a) => a.message)
                .join('/')
                .slice(0, 160)}`,
          )
          .join(' | ')}`,
      );
  }
  await page.emulateMedia({ colorScheme: 'light' });
  return out;
}

// ---- contexts ----------------------------------------------------------------------------------------------------

const PKG = '/Documents/Sweep.zip';
const ITEM = (n: number): string => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1"/>
  <qti-item-body><p>Question ${String(n)}</p></qti-item-body>
</qti-assessment-item>
`;
const EXAM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="exam" title="Exam">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>
`;

async function itemContext(page: Page): Promise<void> {
  await openApp(page);
  await newItem(page);
  await page.keyboard.type('The average speed is not the speed.');
  await insertChoice(page);
  await press(page, 'Escape');
}

async function openPackage(page: Page): Promise<void> {
  const bytes = zipPackage(
    createPackageData([
      textFile('imsmanifest.xml', '<manifest/>'),
      textFile('tests/exam.xml', EXAM),
      textFile('items/q1.xml', ITEM(1)),
    ]),
  );
  await openApp(page);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(path, new Uint8Array(data as number[]));
      hooks.controller.nextPick(path);
    },
    [PKG, [...bytes]] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await expect(page.getByRole('treeitem').first()).toBeVisible();
}

async function packageContext(page: Page): Promise<void> {
  await openPackage(page);
  const exam = page.getByRole('treeitem').filter({ hasText: /exam/i }).first();
  await exam.focus();
  await press(page, 'Enter');
  await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();
}

// ---- the main views ------------------------------------------------------------------------------------------------

const KEYS = {
  page: 'Control+Shift+1',
  structure: 'Control+Shift+2',
  xml: 'Control+Shift+3',
  scoring: 'Control+Shift+4',
  packageList: 'Control+Shift+P',
  sharedSheet: 'Control+Shift+K',
} as const;

test('[ADR 0005 | WCAG 1.4.3 | WCAG 4.1.2] every main view of an item, a menu, the Problems panel and the dark page are axe-clean', async ({
  page,
}) => {
  await itemContext(page);
  const issues: string[] = [];
  for (const [name, key] of Object.entries(KEYS)) {
    if (name === 'packageList' || name === 'sharedSheet') continue;
    await press(page, key);
    await waitForIdle(page);
    issues.push(...(await axeIssues(page, `view ${name}`)));
  }
  await press(page, 'Alt+F9', 'Control+F2'); // Try it
  await waitForIdle(page);
  issues.push(...(await axeIssues(page, 'view try it')));
  await press(page, 'Escape');
  await test.step('a menu, the Problems panel with a note, the window of a Hint button', async () => {
    await page.getByRole('menubar').getByRole('menuitem', { name: 'Insert', exact: true }).click();
    await expect(page.getByRole('menu').first()).toBeVisible();
    issues.push(
      ...(await axeIssues(page, 'menu Insert', { within: '[role="menu"]', dark: false })),
    );
    await page.keyboard.press('Escape');
    await waitForIdle(page);
    await press(page, 'F7');
    const problems = page.locator('[data-region="problems"]');
    await expect(problems).toContainText('Give the correct answer.');
    issues.push(
      ...(await axeIssues(page, 'Problems panel', {
        within: '[data-region="problems"]',
        dark: false,
      })),
    );
    await press(page, 'F7');
    await sheet(page).locator('p').first().click();
    await press(page, 'End', 'Enter');
    await runCommand(page, 'Hint button');
    await expect(page.locator('.qe-popover')).toBeVisible();
    await waitForIdle(page, 100);
    issues.push(...(await axeIssues(page, 'Hint button window', { within: '.qe-popover' })));
    await page.keyboard.press('Escape');
    await waitForIdle(page);
  });
  // View > Dark page (ADR 0005): the page itself dark, with a marked answer and a table.
  await page
    .getByRole('button', { name: /^Mark correct, answer A/ })
    .first()
    .click();
  await sheet(page).locator('p').first().click();
  await press(page, 'End', 'Enter');
  await runCommand(page, 'Table', /Insert › Table/);
  await page.getByRole('dialog', { name: 'Table' }).getByRole('button', { name: 'OK' }).click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await runCommand(page, 'Dark page');
  await expect
    .poll(() =>
      page
        .locator('.qe-page')
        .first()
        .evaluate((el) => getComputedStyle(el).backgroundColor),
    )
    .toBe('rgb(35, 38, 45)');
  await press(page, 'Escape');
  await waitForIdle(page);
  issues.push(...(await axeIssues(page, 'view dark page', { dark: false, scheme: 'dark' })));
  expect(issues).toEqual([]);
});

test('[WCAG 1.4.3 | WCAG 2.4.3] every main view of a package is axe-clean in light and dark', async ({
  page,
}) => {
  await packageContext(page);
  const issues: string[] = [];
  issues.push(...(await axeIssues(page, 'view test outline')));
  await page
    .getByRole('treegrid', { name: 'Test outline' })
    .locator('tr.qe-to-row')
    .first()
    .focus();
  issues.push(...(await dialogIssues(page, ['Edit', /^Settings…/, 'settings'])));
  for (const name of ['packageList', 'sharedSheet'] as const) {
    await press(page, KEYS[name]);
    await waitForIdle(page);
    issues.push(...(await axeIssues(page, `view ${name}`)));
  }
  await page.getByRole('tab', { name: 'Start' }).click();
  issues.push(...(await axeIssues(page, 'view start')));
  expect(issues).toEqual([]);
});

// ---- the dialogs that the menus open ---------------------------------------------------------------------------------

/** Every dialog of the menus once: the menu, the command that opens it, and its id. */
const DIALOGS = [
  ['File', /^Save as…/, 'save'],
  ['File', /^Export for delivery…/, 'export-blocked'],
  ['Edit', /^Edit XML of selection…/, 'edit-xml'],
  ['Edit', /^Settings…/, 'settings'],
  ['Insert', /^Picture…/, 'picture'],
  ['Insert', /^Table…/, 'table'],
  ['Insert', /^Equation/, 'formula'],
  ['Insert', /^Audio or video…/, 'media'],
  ['Insert', /^Link…/, 'link'],
  ['Insert', /^Glossary term…/, 'catalog-glossary'],
  ['Insert', /^Insert from file…/, 'include-file'],
  ['Format', /^Item stylesheets…/, 'item-stylesheets'],
  ['Item', /^Feedback…/, 'feedback-add'],
  ['Help', /^Keyboard shortcuts/, 'shortcuts'],
  ['Help', /^About/, 'about'],
] as const;

/** Opens the dialog from the menu bar, scans it, closes it with Escape and checks where the focus is. */
async function dialogIssues(
  page: Page,
  [menu, command, id]: (typeof DIALOGS)[number],
): Promise<string[]> {
  await page.evaluate(() => {
    document.activeElement?.setAttribute('data-sweep-origin', '1');
  });
  await page.getByRole('menubar').getByRole('menuitem', { name: menu, exact: true }).click();
  await page.getByRole('menu').first().getByRole('menuitem', { name: command }).click();
  const dialog = page.locator(`[data-dialog-id="${id}"]`);
  await expect(dialog).toBeVisible();
  await waitForIdle(page, 100);
  const found = await axeIssues(page, `dialog ${id}`, {
    within: '[data-dialog-id]',
    dark: id === 'settings',
  });
  const small = await dialog.locator('input[type="checkbox"]').evaluateAll((boxes) =>
    boxes
      .filter((box) => box.getClientRects().length > 0)
      .map((box) => box.closest('label') ?? (box as HTMLInputElement).labels?.[0] ?? box)
      .filter((label) => label.getBoundingClientRect().height < 24)
      .map((label) => label.textContent),
  );
  if (small.length > 0) found.push(`dialog ${id} · checkboxes under 24 px: ${small.join(', ')}`);
  await page.keyboard.press('Escape');
  await expect(dialog, `Escape closes ${id}`).toBeHidden();
  await waitForIdle(page);
  const back = await page.evaluate(() => {
    const origin = document.querySelector('[data-sweep-origin]');
    origin?.removeAttribute('data-sweep-origin');
    return !!origin && !!document.activeElement && origin.contains(document.activeElement);
  });
  if (!back) found.push(`dialog ${id} · focus is not back where it was`);
  return found;
}

test('[WCAG 2.4.3 | WCAG 2.5.8] every dialog of the menus is axe-clean and returns the focus', async ({
  page,
}) => {
  await itemContext(page);
  const issues: string[] = [];
  for (const entry of DIALOGS) {
    // The caret in the text, not on the question: at the end of the line (Table), or a word chosen
    // with the mouse (Glossary term stays off after moving there with the keys).
    const line = sheet(page).locator('p').first();
    if (entry[2] === 'catalog-glossary') await line.dblclick({ position: { x: 60, y: 8 } });
    else {
      await line.click();
      await press(page, 'End');
    }
    issues.push(...(await dialogIssues(page, entry)));
  }
  expect(issues).toEqual([]);
});
