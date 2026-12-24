// All bars at once (import bar, paste report, browser notice): F6 stops once at each
// region and a reader hears each message once. WCAG 2.4.3 Focus Order, 4.1.3 Status Messages.
import { expect, test, type Page } from './fixtures';
import { waitForIdle } from './idle';
import {
  expectNoAxeViolations,
  newItem,
  openApp,
  pasteInto,
  press,
  runCommand,
  sheet,
} from './helpers';

const NS2 = 'http://www.imsglobal.org/xsd/imsqti_v2p2';
const MARKED_2X = `<?xml version="1.0" encoding="UTF-8"?>
<assessmentItem xmlns="${NS2}" identifier="marked" title="Marked item" adaptive="false" timeDependent="false">
  <responseDeclaration identifier="RESPONSE" cardinality="single" baseType="identifier">
    <correctResponse><value>A</value></correctResponse>
  </responseDeclaration>
  <itemBody>
    <p>Before the quote.</p>
    <blockquote>
      <choiceInteraction responseIdentifier="RESPONSE" shuffle="false" maxChoices="1">
        <simpleChoice identifier="A">Yes</simpleChoice>
        <simpleChoice identifier="B">No</simpleChoice>
      </choiceInteraction>
    </blockquote>
  </itemBody>
</assessmentItem>`;

/** Writes every text that appears in a live region to window.__said. */
async function listen(page: Page): Promise<void> {
  await page.evaluate(() => {
    const said: string[] = [];
    (window as unknown as { __said: string[] }).__said = said;
    const live = (n: Node | null): Element | null => {
      const el = n instanceof Element ? n : (n?.parentElement ?? null);
      return (
        el?.closest('[role="status"],[role="alert"],[aria-live]:not([aria-live="off"])') ?? null
      );
    };
    new MutationObserver((records) => {
      for (const r of records) {
        for (const n of r.addedNodes) {
          const text = (n.textContent ?? '').trim();
          if (live(n) && text) said.push(text);
        }
        if (r.type === 'characterData') {
          const text = (r.target.textContent ?? '').trim();
          if (live(r.target) && text) said.push(text);
        }
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
}

const said = (page: Page) =>
  page.evaluate(() => (window as unknown as { __said: string[] }).__said);

const stop = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    const box = el?.closest(
      '[data-region],[data-import-bar],[data-region-paste],[role="tablist"],footer,.qe-commands',
    );
    const name =
      box?.getAttribute('data-region') ??
      box?.getAttribute('data-import-bar') ??
      box?.className ??
      '';
    return `${name}|${box?.getAttribute('aria-label') ?? ''}`;
  });

test('[4.1.3] each message is said once and [2.4.3] F6 stops once per region, with every bar at once', async ({
  page,
}) => {
  await test.step('import bar and paste report', async () => {
    await openApp(page);
    await page.evaluate(
      ([bytes]) => {
        window.__qti3?.controller.disk.set('/Documents/old.xml', new Uint8Array(bytes));
        window.__qti3?.controller.nextPick('/Documents/old.xml');
      },
      [[...new TextEncoder().encode(MARKED_2X)]] as const,
    );
    await listen(page);
    await page.getByRole('button', { name: /^Open/ }).click();
    await expect(page.locator('[data-import-bar]').first()).toBeVisible();
    await pasteInto(page, '<p>Look</p><img src="media/leaf.png">', 'Look');
    await expect(page.getByRole('region', { name: 'Paste report' })).toBeVisible();
    await sheet(page).focus();
    // Everything the bars say has been said.
    await waitForIdle(page);

    const stops: string[] = [];
    for (let i = 0; i < 14; i += 1) {
      await press(page, 'F6');
      stops.push(await stop(page));
    }
    // The paste report is announced as "(F6)": it has to be a stop, between the import bar and the page.
    expect(stops.slice(0, 8)).toContain('qe-pastebar|Paste report');
    const again = stops.indexOf(stops[0] as string, 1);
    const cycle = stops.slice(0, again === -1 ? stops.length : again);
    expect(new Set(cycle).size, `double stop in ${JSON.stringify(cycle)}`).toBe(cycle.length);

    const heard = await said(page);
    expect(new Set(heard).size, `said twice: ${JSON.stringify(heard)}`).toBe(heard.length);
    await expectNoAxeViolations(page, 'all bars');
  });
  await test.step('the banner of Show as a student', async () => {
    await page.getByRole('tab', { name: 'Start' }).click();
    await newItem(page);
    await page.keyboard.type('Text');
    await runCommand(page, 'Feedback block');
    await page.evaluate(() => ((window as unknown as { __said: string[] }).__said.length = 0));
    const showAs = page.locator('[data-control-id="page.showAs"]');
    const student = await showAs
      .locator('option', { hasText: /^Student/ })
      .first()
      .innerText();
    await showAs.selectOption({ label: student });
    await expect(page.locator('[data-show-banner]')).toBeVisible();
    await sheet(page).focus();
    await waitForIdle(page);

    const stops: string[] = [];
    for (let i = 0; i < 10; i += 1) {
      await press(page, 'F6');
      stops.push(await stop(page));
    }
    const again = stops.indexOf(stops[0] as string, 1);
    const cycle = stops.slice(0, again === -1 ? stops.length : again);
    expect(new Set(cycle).size, `double stop in ${JSON.stringify(cycle)}`).toBe(cycle.length);
    const heard = (await said(page)).filter((t) => /student/i.test(t));
    expect(new Set(heard).size, `said twice: ${JSON.stringify(heard)}`).toBe(heard.length);
    expect(heard).toHaveLength(1);
    await expectNoAxeViolations(page, 'show as banner');
  });
});
