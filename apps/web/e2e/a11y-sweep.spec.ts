// One sweep over the app: every main view and every dialog that a menu command opens is checked with axe in light,
// dark and forced colors, and after every dialog the focus must be where it was before the menu was opened
// (WCAG 2.4.3 Focus Order, 3.2.1 On Focus; the APG dialog pattern returns focus to the invoker).
// What fails is collected and listed at the end, so one run shows the whole list.
import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Locator, type Page } from './fixtures';
import { waitForIdle } from './idle';
import { insertChoice, newItem, openApp, press, axeOn } from './helpers';

test.describe.configure({ timeout: 1_500_000 });

const MODES = [
  { name: 'light', media: { colorScheme: 'light', forcedColors: 'none' } },
  { name: 'dark', media: { colorScheme: 'dark', forcedColors: 'none' } },
  { name: 'forced colors', media: { forcedColors: 'active' } },
] as const;

/** Rules whose result depends on the colors: the only ones that can differ between the modes. */
const COLOR_RULES = ['color-contrast', 'link-in-text-block'] as const;

/**
 * Axe in light, dark and forced colors. No stylesheet of the app shows, hides or adds content per
 * mode (only colors change), so the rules on structure, names and roles give the same result in
 * every mode: they run once, in light. Dark and forced colors run the color rules only. In forced
 * colors the user's palette decides; axe reads the author colors (#212327 on a forced black
 * background, while the screenshot shows light text), so color-contrast is not meaningful there.
 * `within` limits the color rules in dark and forced colors to that part (a dialog over a page
 * whose views are checked in every mode by the tests above).
 */
async function axeIssues(page: Page, step: string, within?: string): Promise<string[]> {
  const out: string[] = [];
  for (const mode of MODES) {
    await page.emulateMedia(mode.media);
    let builder = axeOn(page);
    if (mode.name !== 'light') {
      builder = builder.withRules(
        COLOR_RULES.filter((id) => !(mode.name === 'forced colors' && id === 'color-contrast')),
      );
      if (within) builder = builder.include(within);
    }
    const r = await builder.analyze();
    if (r.violations.length > 0 && process.env.SWEEP_SHOTS)
      await page.screenshot({
        path: `${process.env.SWEEP_SHOTS}/${step.replace(/[^a-z0-9]+/gi, '-')}-${mode.name.replace(' ', '')}.png`,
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
  await page.emulateMedia({ colorScheme: 'light', forcedColors: 'none' });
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

async function testContext(page: Page): Promise<void> {
  await openApp(page);
  await page.locator('[data-start-tile="test"]').focus();
  await press(page, 'Enter');
  await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();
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

test('every main view of an item is axe-clean in light, dark and forced colors', async ({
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
  expect(issues).toEqual([]);
});

test('every main view of a package is axe-clean in light, dark and forced colors', async ({
  page,
}) => {
  await packageContext(page);
  const issues: string[] = [];
  issues.push(...(await axeIssues(page, 'view test outline')));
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

const MENUS = ['File', 'Edit', 'Insert', 'Format', 'Item', 'Help'] as const;
// Not a dialog, or leaves the app, or needs a file picker.
const SKIP = /^(Exit|New window|Open|Open folder|Open recent|Download|Close)\b/;

const bar = (page: Page, name: string) =>
  page.getByRole('menubar').getByRole('menuitem', { name, exact: true });

const describe = (): string => {
  const e = document.activeElement;
  if (!e) return 'nothing';
  const label =
    e.getAttribute('aria-label') ??
    e.getAttribute('data-region') ??
    (e.textContent || '').trim().slice(0, 25);
  const role = e.getAttribute('role');
  return `${e.tagName.toLowerCase()}${role ? `[${role}]` : ''}.${(e.getAttribute('class') ?? '').split(' ')[0] ?? ''} "${label}"`;
};

// The same dialog comes back under several commands and in several contexts (Save, Settings, Shortcuts, About).
// A dialog whose markup and field values were scanned before is not scanned again; the page around it is
// scanned by the main view tests. The focus check below still runs for every command.
const scanned = new Set<string>();

const dialogState = (dialog: Element): string =>
  dialog.outerHTML.replace(
    / (id|for|aria-labelledby|aria-describedby|aria-controls|aria-activedescendant)="[^"]*"/g,
    (attribute) => attribute.replace(/\d+/g, '#'),
  ) +
  [...dialog.querySelectorAll<HTMLInputElement>('input, select, textarea')]
    .map((field) => `\n${field.value} ${String(field.checked)}`)
    .join('');

async function sweep(
  page: Page,
  context: string,
  { home, origin }: Place,
  setup: (page: Page) => Promise<void>,
): Promise<string[]> {
  const found: string[] = [];
  const seen = new Set<string>();
  for (const menu of MENUS) {
    const count = await (async () => {
      await bar(page, menu).click();
      const n = await page.getByRole('menu').first().getByRole('menuitem').count();
      await page.keyboard.press('Escape');
      return n;
    })();
    for (let i = 0; i < count; i += 1) {
      try {
        // The focus before the menu opens: a known place in the document. An earlier command may have
        // changed the view (Scoring, Preview, Package properties): then start again, without waiting for
        // the focus call to time out first.
        if (!(await home(page).isVisible())) await setup(page);
        await origin(page);
        await page.evaluate(() => {
          document.querySelectorAll('[data-sweep-origin]').forEach((e) => {
            e.removeAttribute('data-sweep-origin');
          });
          document.activeElement?.setAttribute('data-sweep-origin', '1');
        });
        const originText = await page.evaluate(describe);
        await bar(page, menu).click();
        const items = page.getByRole('menu').first().getByRole('menuitem');
        if ((await items.count()) <= i) {
          await page.keyboard.press('Escape');
          continue;
        }
        const item = items.nth(i);
        const label = ((await item.textContent()) ?? '').replace(/\s+/g, ' ').trim();
        const disabled = (await item.getAttribute('aria-disabled')) === 'true';
        const popup = await item.getAttribute('aria-haspopup');
        const role = await item.getAttribute('role');
        if (disabled || popup || role !== 'menuitem' || SKIP.test(label) || label === '') {
          await page.keyboard.press('Escape');
          continue;
        }
        // Where the sweep is, for a long run that has to be followed (SWEEP_LOG=1); it costs two round trips.
        if (process.env.SWEEP_LOG)
          console.log(
            `STEP ${context} › ${menu} › ${label} (outline: ${String(await grid(page).isVisible())}, tab: ${
              (await page
                .getByRole('tab', { selected: true })
                .first()
                .textContent()
                .catch(() => '?')) ?? '?'
            })`,
          );
        await item.click();
        const dialog = page.locator('[data-dialog-id]').first();
        // Not every command opens a dialog: once the app is at rest it is there or it is not (no fixed wait).
        await waitForIdle(page);
        const opened = await dialog.isVisible();
        if (!opened) {
          await page.keyboard.press('Escape');
          continue;
        }
        const id = (await dialog.getAttribute('data-dialog-id')) ?? '?';
        const step = `${context} › ${menu} › ${label} [${id}]`;
        seen.add(id);
        const state = await dialog.evaluate(dialogState);
        if (!scanned.has(state)) {
          scanned.add(state);
          found.push(...(await axeIssues(page, step, '[data-dialog-id]')));
        }
        await page.keyboard.press('Escape');
        const closed = await page
          .locator('[data-dialog-id]')
          .first()
          .waitFor({ state: 'hidden', timeout: 3000 })
          .then(() => true)
          .catch(() => false);
        if (!closed) {
          found.push(`${step} · Escape does not close the dialog`);
          // Close it with its own button, so the next one starts clean.
          await page
            .locator('[data-dialog-id] [data-button-id]')
            .last()
            .click()
            .catch(() => undefined);
          continue;
        }
        const nowText = await page.evaluate(describe);
        const back = await page.evaluate(() => {
          const origin = document.querySelector('[data-sweep-origin]');
          const now = document.activeElement;
          return {
            same: !!origin && now === origin,
            inside: !!origin && !!now && origin.contains(now),
          };
        });
        if (!back.same && !back.inside)
          found.push(
            `${step} · focus is not back where it was (was ${originText}, now ${nowText})`,
          );
      } catch (error) {
        found.push(
          `${context} › ${menu} #${String(i)} · ${(error instanceof Error ? error.message : 'error').split('\n')[0] ?? ''}`,
        );
        await page.keyboard.press('Escape').catch(() => undefined);
        await setup(page).catch(() => undefined);
      }
    }
  }
  console.log(`SWEEP ${context} dialogs: ${[...seen].join(', ')}`);
  return found;
}

const grid = (page: Page) => page.getByRole('treegrid', { name: 'Test outline' });
/** Where the focus is before a menu opens. */
interface Place {
  home: (page: Page) => Locator;
  origin: (page: Page) => Promise<void>;
}
const at = (home: Place['home']): Place => ({ home, origin: (page) => home(page).focus() });
const inSheet = at((page) => page.locator('#qe-doc-panel [contenteditable="true"]').first());
const inOutline = at((page) => grid(page).locator('tr.qe-to-row').first());
for (const [name, setup, place] of [
  ['item', itemContext, inSheet],
  ['test', testContext, inOutline],
  ['package', packageContext, inOutline],
] as const) {
  test(`every dialog of the menus in the ${name} context is axe-clean in three modes and returns the focus`, async ({
    page,
  }) => {
    page.setDefaultTimeout(8000);
    await setup(page);
    expect(await sweep(page, name, place, setup)).toEqual([]);
  });
}
