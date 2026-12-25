// The production build of the web app has its Content-Security-Policy as <meta> (csp.ts, ADR 0071).
// Under it the app works, and a PCI module (info§5.77) still runs: its frame does not take the
// srcdoc of the player (that would inherit this CSP and block the inline scripts of the player) but
// loads pci-frame.html of the build, sandboxed, with its own CSP. e2e/csp.spec.ts plays Try the test
// under the same policy.
import { expect, test, type Page } from '@playwright/test';
import { WEB_CSP } from '../csp';
import { openApp, press } from '../e2e/helpers';

const MODULE = `define(['qtiCustomInteractionContext'], function (context) {
  context.register({
    typeIdentifier: 'urn:example.com:pci:hello',
    getInstance: function (dom, config) {
      var p = document.createElement('p');
      p.setAttribute('data-hello', '');
      p.textContent = 'hello from the module';
      dom.appendChild(p);
      config.onready(this);
    },
    getResponse: function () { return { base: null }; },
    getState: function () { return ''; }
  });
});`;

const violations = (page: Page) =>
  page.evaluate(() => (window as unknown as { __csp: string[] }).__csp.slice());

test('the web build runs under its CSP, and a PCI module (info§5.77) runs in its own frame page', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { __csp: string[] }).__csp = seen;
    document.addEventListener('securitypolicyviolation', (e) => {
      seen.push(`${e.effectiveDirective} ${e.blockedURI}`);
    });
  });
  await openApp(page);
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute(
    'content',
    WEB_CSP,
  );
  // The policy is in force: a connection it forbids is reported (or "no violation" proves nothing).
  await page.evaluate(() => fetch('https://example.invalid/').catch(() => undefined));
  await expect
    .poll(() => violations(page))
    .toContainEqual(expect.stringMatching(/^connect-src https:\/\/example\.invalid/));
  await page.evaluate(() => {
    (window as unknown as { __csp: string[] }).__csp.length = 0;
  });

  await page.locator('[data-start-tile="item"]').focus();
  await press(page, 'Enter');
  await page.getByRole('button', { name: 'Insert question' }).click();
  await page.getByRole('menuitem', { name: 'Custom question' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('[data-ix="pci-insert-upload"]').setInputFiles({
    name: 'hello.js',
    mimeType: 'text/javascript',
    buffer: Buffer.from(MODULE),
  });
  await dialog.locator('[data-ix="pci-insert-type"]').fill('urn:example.com:pci:hello');
  await dialog.getByRole('button', { name: 'Insert' }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole('button', { name: 'Preview', exact: true }).first().click();
  const preview = page.locator('[data-citolab-preview]');
  await expect(preview.locator('[data-player-state="ready"]')).toBeVisible();
  await preview.getByRole('button', { name: 'Run the module' }).click();
  const frame = preview.locator('iframe');
  await expect(frame).toHaveAttribute('sandbox', 'allow-scripts');
  await expect(frame).toHaveAttribute('src', /\/pci-frame\.html$/);
  await expect(preview.frameLocator('iframe').locator('[data-hello]')).toHaveText(
    'hello from the module',
  );
  expect(await violations(page)).toEqual([]);
});

// A 1×1 PNG.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

test('info§5.69 (img): a picture from the internet loads under the CSP of the web; a script from there does not', async ({
  page,
}) => {
  // The internet, here: page.route answers for the host.
  await page.route('https://media.example.org/**', (route) =>
    route.request().url().endsWith('.png')
      ? route.fulfill({ status: 200, contentType: 'image/png', body: PNG })
      : route.fulfill({
          status: 200,
          contentType: 'text/javascript',
          body: 'window.__ran = true;',
        }),
  );
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { __csp: string[] }).__csp = seen;
    document.addEventListener('securitypolicyviolation', (e) => {
      seen.push(`${e.effectiveDirective} ${e.blockedURI}`);
    });
  });
  await openApp(page);
  const picture = await page.evaluate(
    () =>
      new Promise<string>((done) => {
        const img = document.createElement('img');
        img.alt = 'A leaf';
        img.onload = () => {
          done(`loaded ${String(img.naturalWidth)}`);
        };
        img.onerror = () => {
          done('blocked');
        };
        img.src = 'https://media.example.org/leaf.png';
        document.body.append(img);
      }),
  );
  expect(picture).toBe('loaded 1');
  // Script stays strict: the same host may not run code in the app.
  await page.evaluate(() => {
    const script = document.createElement('script');
    script.src = 'https://media.example.org/run.js';
    document.body.append(script);
  });
  await expect
    .poll(() => violations(page))
    .toContainEqual(expect.stringMatching(/^script-src(-elem)? https:\/\/media\.example\.org/));
  expect(
    await page.evaluate(() => (window as unknown as { __ran?: boolean }).__ran),
  ).toBeUndefined();
  expect((await violations(page)).filter((v) => v.startsWith('img-src'))).toEqual([]);
});
