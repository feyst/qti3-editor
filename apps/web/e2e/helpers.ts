import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from './fixtures';
import { waitForIdle } from './idle';
import { queueXsdCheck } from './xsd';

/** Focus must never be on `body` after an action (schil.md section 2). Polls briefly: the
 * app moves focus a frame after state changes. */
export async function expectFocusNotBody(page: Page, step: string): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.tagName ?? 'NONE'), {
      message: `focus fell to body after: ${step}`,
      // The app keeps trying for a few seconds (focusSoon); a busy machine needs the room. A real
      // failure still fails, only later.
      timeout: 10_000,
    })
    .not.toMatch(/^(BODY|NONE|HTML)$/);
}

/** The longest timer the app uses to move the focus after a key; the longer ones are reminders and saves. */
const FOCUS_TIMER = 100;

/**
 * Press keys one by one and check focus after each. The next key waits until the app has moved the
 * focus where this one sends it (a frame or a short timer later): a Tab or a letter pressed before
 * that goes to the old place on a busy machine.
 */
export async function press(page: Page, ...keys: string[]): Promise<void> {
  for (const key of keys) {
    await page.keyboard.press(key);
    await waitForIdle(page, FOCUS_TIMER);
    await expectFocusNotBody(page, key);
  }
}

export const active = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    return {
      tag: el?.tagName ?? '',
      role: el?.getAttribute('role') ?? '',
      label: el?.getAttribute('aria-label') ?? '',
      field: el?.dataset['fieldId'] ?? '',
      text: (el?.textContent ?? '').trim().slice(0, 60),
      controlId: el?.dataset['controlId'] ?? '',
    };
  });

/** Opens the app with a platform override, e.g. `os:mac,runtime:tauri`. */
export async function openApp(page: Page, env?: string): Promise<void> {
  await page.goto(env ? `/?env=${env}` : '/');
  await expect(page.getByRole('tablist', { name: 'Open documents' })).toBeVisible();
  // Ready means a Start tile is there; from then on the app owes the focus (it keeps trying, Shell.tsx).
  await expect(page.locator('[data-start-tile]').first()).toBeVisible();
  await expectFocusNotBody(page, 'start-up');
}

/** Creates a new item from the Start tab, keyboard only (the web build has no Ctrl+N). */
export async function newItem(page: Page): Promise<void> {
  await page.locator('[data-start-tile="item"]').focus();
  await press(page, 'Enter');
  await expect.poll(async () => (await active(page)).role).toBe('document');
}

/** Name of the F6 region that holds the focus. */
export const regionName = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement;
    if (!el) return '';
    if (el.closest('footer')) return 'status';
    if (el.closest('.qe-commands')) return 'commands';
    const region = el.closest('[data-region]')?.getAttribute('data-region');
    if (region) return region;
    return el.closest('[role="tablist"]') ? 'tabs' : '';
  });

/** Runs a command through the Alt+Q search (the web build has no shortcut for most commands). */
export async function runCommand(
  page: Page,
  query: string,
  /** The option to take when the first hit is not the one (a name or a pattern). */
  option?: string | RegExp,
  /** Take the option by keyboard: a click leaves the mouse over the page (hover opens menus). */
  byKeyboard = false,
): Promise<void> {
  await press(page, 'Alt+q');
  await page.keyboard.type(query);
  // The hits of the search only: a <select> on the page has options too, which WebKit never shows.
  const found = page.getByRole('listbox', { name: 'Search commands and settings' });
  if (option && byKeyboard) {
    const options = found.getByRole('option');
    await expect(options.first()).toBeVisible();
    const pattern = typeof option === 'string' ? option : option.source;
    const at = await options.evaluateAll(
      (els, p) => els.findIndex((el) => new RegExp(p).test(el.textContent)),
      pattern,
    );
    expect(at, `no option like ${pattern}`).toBeGreaterThanOrEqual(0);
    for (let i = 0; i < at; i += 1) await press(page, 'ArrowDown');
    await press(page, 'Enter');
    return;
  }
  if (option) {
    const hit = found.getByRole('option', { name: option }).first();
    await expect(hit).toBeVisible();
    await hit.click();
    return;
  }
  // Without `option` the first command wins, by keyboard (a click would move the focus): settings
  // whose QTI name contains the query (aria-checked for "Check") rank above commands.
  const options = found.getByRole('option');
  await expect(options.first()).toBeVisible();
  const at = await options.evaluateAll((els) =>
    els.findIndex((el) => el.textContent.includes('Command ·')),
  );
  for (let i = 0; i < Math.max(at, 0); i += 1) await press(page, 'ArrowDown');
  await press(page, 'Enter');
}

/** Inserts a multiple choice question at the cursor and waits for the object frame. */
export async function insertChoice(page: Page): Promise<void> {
  await runCommand(page, 'Multiple choice', /Insert › Question › Multiple choice/, true);
  await expect(page.locator('.qe-sheet [data-qe-object="interaction"]')).toHaveCount(1);
}

/**
 * Saves a new item for the first time (in the memory disk). Until then it is a draft and what is
 * not done yet is a "To do" note (ADR 0013); after it the same gaps are errors and warnings.
 */
export async function saveNewItem(page: Page, path = '/Documents/draft.zip'): Promise<void> {
  await press(page, 'Control+s');
  await page.evaluate((to) => {
    window.__qti3?.controller.nextPick(to);
  }, path);
  await press(page, 'Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: /Saved \d\d:\d\d/ })).toBeVisible();
}

export const sheet = (page: Page) => page.locator('#qe-doc-panel .qe-sheet');

/** Axe on the whole page with the WCAG 2.2 AA tags; fails with a readable list. */
/** The WCAG 2.2 AA rules of axe. */
export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/**
 * Axe on the page with the given rules. Legacy mode runs `axe.run` in the page itself, as the default mode
 * does per frame, but without opening a blank page for `axe.finishRun` on every call: half the time, the
 * same results. It does not reach into cross-origin frames; the app has none (no iframe in its source).
 */
export function axeOn(page: Page, tags: string[] = WCAG_TAGS): AxeBuilder {
  return new AxeBuilder({ page }).withTags(tags).setLegacyMode();
}

export async function expectNoAxeViolations(page: Page, step: string): Promise<void> {
  // The scan reads names, roles and styles, the same in both engines; Chromium runs it.
  if (page.context().browser()?.browserType().name() === 'webkit') return;
  const results = await axeOn(page).analyze();
  expect(
    results.violations.map(
      (v) =>
        `${step} · ${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} ${n.any.map((a) => a.message).join('/')}`).join(' | ')}`,
    ),
  ).toEqual([]);
}

/** Types a formula through Alt+= (the dialog), in linear notation. */
export async function insertFormula(page: Page, linear: string): Promise<void> {
  await press(page, 'Alt+=');
  const field = page.locator('[data-control-id="page.formula.linear"]');
  await expect(field).toBeVisible();
  await field.fill(linear);
  await press(page, 'Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
}

/** Inserts a picture through Insert › Picture…; `alt` empty with `decorative` set marks it decorative. */
export async function insertPicture(
  page: Page,
  options: { alt: string; decorative?: boolean },
): Promise<void> {
  await runCommand(page, 'Picture', /^Picture/);
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.locator('[data-control-id="page.image.src"]').fill('media/leaf.png');
  if (options.decorative) await page.locator('[data-control-id="page.image.decorative"]').check();
  else await page.locator('[data-control-id="page.image.alt"]').fill(options.alt);
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^(Insert|Apply)$/ })
    .click();
  await expect(page.getByRole('dialog')).toBeHidden();
}

/** Simulates a paste of clipboard HTML/text into the sheet. */
export async function pasteInto(page: Page, html: string, text = ''): Promise<void> {
  await sheet(page).focus();
  await page.evaluate(
    ({ html: h, text: t }) => {
      const data = new DataTransfer();
      if (h) data.setData('text/html', h);
      data.setData('text/plain', t);
      const target = document.querySelector('#qe-doc-panel .qe-sheet');
      target?.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
      );
    },
    { html, text },
  );
}

/**
 * Opens an item file that the test writes first, through the same Open command the author uses
 * (the in-memory disk of the e2e platform): for items the UI cannot make, such as a card without
 * content (CAT-04), or an item that arrives invalid.
 */
export async function openItemXml(
  page: Page,
  xml: string,
  path = '/Documents/opened.xml',
): Promise<void> {
  await page.evaluate(
    ({ xml: text, path: where }) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('not the e2e build');
      hooks.controller.disk.set(where, new TextEncoder().encode(text));
      hooks.controller.nextPick(where);
    },
    { xml, path },
  );
  await page.getByRole('button', { name: 'Open a file or package…' }).click();
  // A loose file opens as a package of one item: open that item.
  const item = page.getByRole('tree', { name: 'Package' }).getByRole('treeitem', { level: 2 });
  await expect(item).toBeVisible();
  await item.dblclick();
  await expect(page.locator('.qe-sheet')).toBeVisible();
}

/**
 * Opens the section More of Properties when it is closed (Attributes and the names for the XML
 * are inside it; properties-opbouw.md section 2).
 */
export async function openMore(page: Page): Promise<void> {
  const more = page
    .getByRole('complementary', { name: 'Properties' })
    .locator('section[data-section-id="more"] > h3 > button');
  await expect(more).toBeVisible();
  if ((await more.getAttribute('aria-expanded')) !== 'true') await more.click();
}

/**
 * Opens a section of Properties by its title when it is closed (the sections that hold nothing the
 * author set start closed: Time, Attempts and review, Conditions and jumps, More, Stylesheets).
 */
export async function openPropsSection(page: Page, title: string): Promise<void> {
  const button = page
    .getByRole('complementary', { name: 'Properties' })
    .getByRole('button', { name: title, exact: true });
  await expect(button).toBeVisible();
  if ((await button.getAttribute('aria-expanded')) === 'false') await button.click();
}

/**
 * Both validators of spec/tools must accept the XML (the XSD is the source of truth). The check runs
 * while the test goes on (xsd.ts); the test waits for it at its end and fails there when it is not valid.
 */
export function expectXsdValid(xml: string, name?: string): void {
  queueXsdCheck(xml, new Error().stack?.split('\n')[2]?.trim() ?? 'expectXsdValid', name);
}
