// The findings of the walkthrough of steps 21 to 30 (docs/team/doorloop-2026-12-25c.md) that only a
// browser shows: where F6 lands (M4, L9) and that it stops at the toolbar of a test (M6), the toolbar of
// a test on one line at laptop widths (M5), Tab in a held answer of Try it (M8) and the geometry of the
// tree, Mark correct, a pop-up text and the notes of an included file (L7, L5, L12, M2). What a test
// without a browser can hold is in apps/web/src/shell/walkthrough25c.test.tsx and the include tests.
import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Page } from './fixtures';
import { waitForIdle } from './idle';
import { insertChoice, newItem, openApp, openItemXml, press, regionName, sheet } from './helpers';
import { openBeesPackage } from './shared-text-package';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const LONG = 'A question whose title is long enough to go over two lines in the panel';
const item = (id: string, title: string, body = `<p>${title}</p>`) =>
  `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="${NS}" identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body>${body}</qti-item-body></qti-assessment-item>`;
const TEST = `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-test xmlns="${NS}" identifier="exam" title="Exam"><qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="A" title="Section A" visible="true"><qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/></qti-assessment-section></qti-test-part></qti-assessment-test>`;

async function openPackage(page: Page): Promise<void> {
  const bytes = zipPackage(
    createPackageData([
      textFile('imsmanifest.xml', '<manifest/>'),
      textFile('items/q1.xml', item('q1', 'Short')),
      textFile('items/q2.xml', item('q2', LONG)),
      textFile('tests/exam.xml', TEST),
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
    ['/Documents/Walk.zip', [...bytes]] as const,
  );
  await page.getByRole('button', { name: /^Open/ }).click();
  await expect(page.getByRole('treeitem').filter({ hasText: /exam/i }).first()).toBeVisible();
}

/** The F6 stops from where the focus is, until the ring is round: region and focused element. */
async function f6Ring(page: Page): Promise<{ region: string; el: string }[]> {
  const stops: { region: string; el: string }[] = [];
  for (let i = 0; i < 14; i += 1) {
    await press(page, 'F6');
    const region = await regionName(page);
    const el = await page.evaluate(() => {
      const a = document.activeElement as HTMLElement | null;
      if (!a) return '';
      if (a.closest('[data-test-toolbar]')) return 'test-toolbar';
      return `${a.getAttribute('role') ?? a.localName}:${a.matches('.qe-skip') ? 'skip' : (a.getAttribute('aria-selected') ?? '')}:${a.textContent.trim().slice(0, 20)}`;
    });
    if (stops.some((s) => s.region === region && s.el === el)) break;
    stops.push({ region, el });
  }
  return stops;
}

test('[WCAG 2.4.3] F6 goes to File, not to a skip link, and to the tab in front (M4, L9)', async ({
  page,
}) => {
  await openApp(page);
  // The first Tab of a page goes to the skip link: from then on the bar remembers it.
  await page.locator('.qe-skip').first().focus();
  await newItem(page);
  await page.getByRole('tab', { name: 'Start' }).click();
  await newItem(page);
  await sheet(page).focus();
  const ring = await f6Ring(page);
  const commands = ring.find((s) => s.region === 'commands');
  expect(commands?.el, JSON.stringify(ring)).toMatch(/^menuitem:.*:File/);
  const tabs = ring.find((s) => s.region === 'tabs');
  expect(tabs?.el, JSON.stringify(ring)).toMatch(/^tab:true:Untitled/);
});

test('the toolbar of a test is one line at laptop widths and one F6 stop (M5, M6)', async ({
  page,
}) => {
  await openPackage(page);
  await page.getByRole('treeitem').filter({ hasText: /exam/i }).first().dblclick();
  const toolbar = page.getByRole('toolbar', { name: 'Outline' });
  await expect(toolbar).toBeVisible();
  for (const width of [1280, 1200, 1100]) {
    await page.setViewportSize({ width, height: 800 });
    await waitForIdle(page);
    // Both side panels are open at these widths.
    await expect(page.locator('[data-region="package"]')).toBeVisible();
    await expect(page.locator('[data-region="properties"]')).toBeVisible();
    const tops = await toolbar
      .locator('button:visible')
      .evaluateAll((els) => [
        ...new Set(els.map((el) => Math.round(el.getBoundingClientRect().top))),
      ]);
    expect(tops, `one line at ${String(width)} px`).toHaveLength(1);
  }
  await page.getByRole('treegrid', { name: 'Test outline' }).locator('tr').first().focus();
  const ring = await f6Ring(page);
  expect(
    ring.filter((s) => s.el === 'test-toolbar'),
    JSON.stringify(ring),
  ).toHaveLength(1);
});

test('[asi-3.0.1:qti-gap-match-interaction] Tab puts a held answer in the place under the keyboard, and says so (M8)', async ({
  page,
}) => {
  await openApp(page);
  await openItemXml(
    page,
    `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="${NS}" identifier="g" title="Gaps" adaptive="false" time-dependent="false" xml:lang="en"><qti-response-declaration identifier="GAP" cardinality="multiple" base-type="directedPair"/><qti-item-body><qti-gap-match-interaction response-identifier="GAP"><qti-prompt>Fill the gaps.</qti-prompt><qti-gap-text identifier="G1" match-max="1">winter</qti-gap-text><p>Snow falls in <qti-gap identifier="X"/>.</p></qti-gap-match-interaction></qti-item-body></qti-assessment-item>`,
  );
  await press(page, 'Control+F2');
  const player = page.locator('[data-player-state="ready"]');
  await player.waitFor();
  const interaction = player.locator('qti-gap-match-interaction');
  await expect(interaction).toHaveAttribute(
    'aria-description',
    /Space, Enter or Tab to put it there/,
  );
  await player.locator('[identifier="G1"]').first().focus();
  await press(page, 'Space');
  await expect(player.locator('.qe-player-status')).toHaveText('Picked up winter.');
  await expect(player.locator('qti-gap')).toHaveAttribute('aria-label', 'Gap 1, empty');
  await page.keyboard.press('Tab');
  await expect(player.locator('.qe-player-status')).toHaveText('winter put in Gap 1.');
  await expect(player.locator('qti-gap')).toHaveAttribute('aria-label', 'Gap 1: winter');
});

test('geometry: a long title keeps its indent, Mark correct keeps its width, a pop-up text is a few lines high (L7, L5, L12)', async ({
  page,
}) => {
  await test.step('L7: the second line of a long title starts where the first does', async () => {
    await openPackage(page);
    const left = (title: RegExp) =>
      page
        .getByRole('treeitem')
        .filter({ hasText: title })
        .first()
        .evaluate((row) => {
          const text = [...row.childNodes].find((n) => n.textContent?.trim())?.lastChild ?? row;
          const range = document.createRange();
          range.selectNodeContents(text);
          return [...range.getClientRects()].map((r) => Math.round(r.left));
        });
    const long = await left(/go over two lines/);
    const short = await left(/^Short/);
    expect(long.length, 'the long title wraps').toBeGreaterThan(1);
    expect(new Set([...long, ...short]).size, JSON.stringify({ long, short })).toBe(1);
  });

  await test.step('L5: the text of a correct answer is as wide as the others', async () => {
    await page.getByRole('tab', { name: 'Start' }).click();
    await newItem(page);
    await insertChoice(page);
    await page.getByRole('button', { name: 'Mark correct, answer A' }).first().click();
    const widths = await page
      .locator('.qe-sheet li:has(button[data-ix="mark"])')
      .evaluateAll((rows) =>
        rows.map((li) => {
          const mark = li.querySelector('button[data-ix="mark"]');
          return [
            mark?.getAttribute('aria-pressed'),
            Math.round(mark?.getBoundingClientRect().width ?? 0),
          ];
        }),
      );
    expect(widths.map((w) => w[0])).toContain('true');
    expect(new Set(widths.map((w) => w[1])).size, JSON.stringify(widths)).toBe(1);
  });

  await test.step('L12: the text of a pop-up is a box of a few lines, not a page', async () => {
    await press(page, 'Control+Shift+f');
    const dialog = page.getByRole('dialog', { name: 'Add feedback' });
    await dialog.getByRole('radio', { name: 'In a pop-up after submitting' }).check();
    await dialog.getByRole('button', { name: 'Add feedback' }).click();
    const box = page.locator('[data-modal-text]');
    await expect(box).toBeVisible();
    const height = await box.evaluate((el) => el.getBoundingClientRect().height);
    expect(height).toBeLessThan(120);
  });
});

test('M2: the notes above a shared text or included file keep the inset of the heading', async ({
  page,
}) => {
  // A shared text and an included file have the same page (SharedTextView).
  await openBeesPackage(page);
  await page.getByRole('treeitem', { name: 'The life of a bee' }).focus();
  await press(page, 'Enter');
  const view = page.locator('[data-shared-text-view]');
  await expect(view).toBeVisible();
  const lefts = await view.evaluate((root) => {
    const textLeft = (el: Element | null) => {
      if (!el) return -1;
      const range = document.createRange();
      range.selectNodeContents(el);
      return Math.round(range.getClientRects()[0]?.left ?? -1);
    };
    return {
      heading: textLeft(root.querySelector('.qe-to-h')),
      notes: [...root.querySelectorAll(':scope > .qe-to-note')].map(textLeft),
    };
  });
  for (const note of lefts.notes) expect(note, JSON.stringify(lefts)).toBe(lefts.heading);
});
