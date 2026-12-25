// The app under its Content-Security-Policy, on desktop and on the web (ADR 0071). The e2e build has
// no CSP of its own, so each test puts one over it as a header: the policy of the desktop window
// (tauri.conf.json) and that of the web app (csp.ts, which the production build writes as <meta>).
// Under each, Try the test with a picture (img) and a picture as object (shown as img,
// object-src 'none'), and the preview of a question, report no violation (H1: Try the test fetched
// its items from blob: addresses that connect-src did not allow). The desktop smoke test
// (`test-preview`) checks the real app on Linux; e2e-web/csp.spec.ts the production web build.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test, type Locator, type Page } from './fixtures';
import { WEB_CSP } from '../csp';
import { openApp, press } from './helpers';

const here = dirname(fileURLToPath(import.meta.url));
const DESKTOP_CSP = (
  JSON.parse(readFileSync(join(here, '../../desktop/src-tauri/tauri.conf.json'), 'utf8')) as {
    app: { security: { csp: string } };
  }
).app.security.csp;

const PKG = '/Documents/Leaves package.zip';
// A 1×1 PNG.
const PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  ),
  (c) => c.charCodeAt(0),
);

const item = (id: string, picture: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${id}" title="Question ${id.toUpperCase()}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <p>${picture}</p>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>Which colour is the leaf ${id.toUpperCase()}?</qti-prompt>
      <qti-simple-choice identifier="A">Green</qti-simple-choice>
      <qti-simple-choice identifier="B">Blue</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>
`;

const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="leaves" title="Leaves">
  <qti-test-part identifier="p1" navigation-mode="nonlinear" submission-mode="simultaneous">
    <qti-assessment-section identifier="S1" title="Leaves" visible="true">
      <qti-assessment-item-ref identifier="a" href="../items/a.xml"/>
      <qti-assessment-item-ref identifier="b" href="../items/b.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>
`;

/**
 * The app under `csp`, with every violation collected in `window.__csp`. Only the page of the app
 * gets it: the frame page of a PCI module has its own (and is not used here).
 */
async function underPolicy(page: Page, csp: string): Promise<void> {
  await page.route(
    (url) => url.pathname === '/' || url.pathname === '/index.html',
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: { ...response.headers(), 'content-security-policy': csp },
      });
    },
  );
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { __csp: string[] }).__csp = seen;
    document.addEventListener('securitypolicyviolation', (e) => {
      seen.push(`${e.effectiveDirective} ${e.blockedURI}`);
    });
  });
}

/** Whether the picture with alt `alt` in `where` is loaded. */
const loaded = (where: Locator, alt: string) =>
  where
    .locator(`img[alt="${alt}"]`)
    .first()
    .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)
    .catch(() => false);

const violations = (page: Page) =>
  page.evaluate(() => (window as unknown as { __csp: string[] }).__csp.slice());

for (const [where, csp] of [
  ['desktop', DESKTOP_CSP],
  ['web', WEB_CSP],
] as const)
  test(
    `under the ${where} policy Try the test and the preview of a question load without a violation`,
    // WebKit: the desktop policy only; that is the webview the app runs in (ADR 0071).
    { tag: where === 'desktop' ? ['@webkit'] : [] },
    async ({ page }) => {
      await underPolicy(page, csp);
      const files = [
        textFile('imsmanifest.xml', '<manifest/>'),
        textFile('tests/leaves.xml', TEST),
        textFile(
          'items/a.xml',
          item('a', '<img src="../media/leaf.png" alt="A leaf" width="20"/>'),
        ),
        textFile(
          'items/b.xml',
          item('b', '<object data="../media/leaf.png" type="image/png">Leaf B</object>'),
        ),
        { path: 'media/leaf.png', bytes: PNG },
      ];
      const bytes = zipPackage(createPackageData(files));
      await openApp(page);
      // The policy is in force: a connection it forbids is reported (or "no violation" proves nothing).
      await page.evaluate(() => fetch('https://example.invalid/').catch(() => undefined));
      await expect
        .poll(() => violations(page))
        .toContainEqual(expect.stringMatching(/^connect-src https:\/\/example\.invalid/));
      await page.evaluate(() => {
        (window as unknown as { __csp: string[] }).__csp.length = 0;
      });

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
      await page
        .getByRole('treeitem')
        .filter({ hasText: /leaves/i })
        .first()
        .focus();
      await press(page, 'Enter');
      await expect(page.getByRole('treegrid', { name: 'Test outline' })).toBeVisible();

      await test.step('Try the test: the items come from blob: addresses (connect-src)', async () => {
        await press(page, 'Control+F2');
        const where = page.locator('[data-test-where]');
        await expect(where).toContainText('Question 1 of 2');
        const player = page.locator('[data-test-player]');
        await expect(player.getByText('Which colour is the leaf A?')).toBeVisible();
        // The picture is loaded (img-src blob:).
        await expect.poll(() => loaded(player, 'A leaf')).toBe(true);
        const nav = page.getByRole('navigation', { name: 'Questions in this part' });
        await nav.getByRole('button', { name: 'Question 2' }).click();
        await expect(where).toContainText('Question 2 of 2');
        await expect(player.getByText('Which colour is the leaf B?')).toBeVisible();
        // The picture as object plays as an img (object-src 'none': no object of the package loads).
        await expect.poll(() => loaded(player, 'Leaf B')).toBe(true);
        await expect(player.locator('object')).toHaveCount(0);
        await expect.poll(async () => await violations(page)).toEqual([]);
      });

      await test.step('the preview of a question with a picture as object (shown as img)', async () => {
        await page.getByRole('button', { name: 'Back to editing' }).click();
        await page.getByRole('treeitem', { name: 'Question B' }).focus();
        await press(page, 'Enter');
        await expect(page.locator('.qe-sheet')).toContainText('Embedded object');
        await press(page, 'Control+F2');
        await expect(page.locator('[data-player-state="ready"]')).toHaveCount(1);
        const preview = page.locator('[data-citolab-preview]');
        await expect(preview.getByText('Which colour is the leaf B?')).toBeVisible();
        await expect.poll(() => loaded(preview, 'Leaf B')).toBe(true);
        await expect.poll(async () => await violations(page)).toEqual([]);
      });
    },
  );
