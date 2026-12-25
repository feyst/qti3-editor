// ADR 0071: the module of a custom question (PCI, info§5.77) runs in a sandboxed frame of its own
// origin. It does run, but it cannot reach the storage of the app (localStorage, IndexedDB,
// cookies), the document of the editor or the network.
import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { expect, test } from './fixtures';
import { expectNoAxeViolations, openApp, press } from './helpers';

/** A module that tries everything a hostile package could, and writes what happened in its frame. */
const PROBE = `define(['qtiCustomInteractionContext'], function (context) {
  context.register({
    typeIdentifier: 'urn:example.com:pci:probe',
    getInstance: function (dom, config) {
      var out = {};
      function attempt(name, fn) {
        try { out[name] = fn(); } catch (e) { out[name] = 'blocked'; }
      }
      attempt('read', function () {
        var v = window.localStorage.getItem('qe-sandbox-probe');
        return v === 'secret' ? 'LEAKED' : 'empty';
      });
      attempt('write', function () {
        window.localStorage.setItem('qe-sandbox-probe', 'stolen');
        return 'own storage';
      });
      attempt('cookie', function () { return document.cookie.indexOf('qe-probe') >= 0 ? 'LEAKED' : 'empty'; });
      attempt('parent', function () { return parent.document.title ? 'LEAKED' : 'LEAKED'; });
      attempt('top', function () { return window.top.localStorage.getItem('qe-sandbox-probe') ? 'LEAKED' : 'LEAKED'; });
      var pending = [
        new Promise(function (done) {
          try {
            var req = indexedDB.open('qe-probe-from-module');
            req.onsuccess = function () { out.indexeddb = 'opened'; done(); };
            req.onerror = function () { out.indexeddb = 'blocked'; done(); };
          } catch (e) { out.indexeddb = 'blocked'; done(); }
        }),
        fetch(document.baseURI).then(
          function () { out.fetch = 'LEAKED'; },
          function () { out.fetch = 'blocked'; }
        )
      ];
      Promise.all(pending).then(function () {
        var p = document.createElement('p');
        p.setAttribute('data-probe', '');
        p.textContent = Object.keys(out).sort().map(function (k) { return k + ':' + out[k]; }).join(' ');
        dom.appendChild(p);
        config.onready(this);
      });
    },
    getResponse: function () { return { base: null }; },
    getState: function () { return ''; }
  });
});`;

test(
  'a module runs only when asked, and cannot reach the storage of the app, its document or the network',
  { tag: '@webkit' },
  async ({ page, browserName }) => {
    await openApp(page);
    // What the app keeps: a value in localStorage and a cookie. The module must see neither.
    await page.evaluate(() => {
      localStorage.setItem('qe-sandbox-probe', 'secret');
      document.cookie = 'qe-probe=secret; path=/';
    });
    await page.locator('[data-start-tile="item"]').focus();
    await press(page, 'Enter');
    await page.getByRole('button', { name: 'Insert question' }).click();
    await page.getByRole('menuitem', { name: 'Custom question' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('[data-ix="pci-insert-upload"]').setInputFiles({
      name: 'probe.js',
      mimeType: 'text/javascript',
      buffer: Buffer.from(PROBE),
    });
    await dialog.locator('[data-ix="pci-insert-type"]').fill('urn:example.com:pci:probe');
    // axe reads the same dialog in every engine.
    if (browserName !== 'webkit')
      await expectNoAxeViolations(page, 'pci insert dialog with a file');
    await dialog.getByRole('button', { name: 'Insert' }).click();
    await expect(page.locator('#qe-doc-panel [data-qe-object="interaction"]')).toHaveCount(1);
    await expect(dialog).toBeHidden();

    await press(page, 'Control+F2');
    const preview = page.locator('[data-citolab-preview]');
    await expect(preview.locator('[data-player-state="ready"]')).toBeVisible();
    await expect(
      preview.getByRole('note').filter({ hasText: 'cannot reach your work' }),
    ).toBeVisible();
    await expect(preview.locator('iframe')).toHaveCount(0);
    await preview.getByRole('button', { name: 'Run the module' }).click();

    const frame = preview.locator('iframe');
    await expect(frame).toHaveAttribute('sandbox', 'allow-scripts');
    // The module ran: it wrote what it found in its own frame.
    const probe = preview.frameLocator('iframe').locator('[data-probe]');
    // WebKit gives a sandboxed frame an empty cookie instead of an error: no secret either way.
    await expect(probe).toHaveText(
      /^cookie:(blocked|empty) fetch:blocked indexeddb:blocked parent:blocked read:blocked top:blocked write:blocked$/,
    );

    // And the app still has its own values; the module made no database in the origin of the app.
    await expect
      .poll(async () => await page.evaluate(() => localStorage.getItem('qe-sandbox-probe')))
      .toBe('secret');
    const databases = await page.evaluate(async () =>
      (await indexedDB.databases()).map((d) => d.name ?? ''),
    );
    expect(databases).not.toContain('qe-probe-from-module');
  },
);

// A module names other files of the package relative to itself (`define(['./lib/words'], …)`, as
// RequireJS resolves a relative id). In the sandbox every file comes as a data: address, so each
// neighbour gets one too: the module and its neighbours run as they would from the package.
const NEIGHBOURS_ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="pci2" title="Neighbours" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"/>
  <qti-item-body>
    <qti-portable-custom-interaction response-identifier="RESPONSE" module="main" custom-interaction-type-identifier="urn:example.com:pci:neighbours">
      <qti-interaction-modules>
        <qti-interaction-module id="main" primary-path="modules/main.js"/>
      </qti-interaction-modules>
      <qti-interaction-markup><div class="root"/></qti-interaction-markup>
    </qti-portable-custom-interaction>
  </qti-item-body>
</qti-assessment-item>
`;
const MAIN = `define(['qtiCustomInteractionContext', './lib/words', './shout'], function (context, words, shout) {
  context.register({
    typeIdentifier: 'urn:example.com:pci:neighbours',
    getInstance: function (dom, config) {
      var p = document.createElement('p');
      p.setAttribute('data-neighbours', '');
      p.textContent = shout(words.greeting);
      dom.appendChild(p);
      config.onready(this);
    },
    getResponse: function () { return { base: null }; },
    getState: function () { return ''; }
  });
});`;
// A neighbour of a neighbour: `../shout` from `lib/words` is `shout` again.
const WORDS = `define(['../shout'], function (shout) { return { greeting: 'hello from a neighbour', shout: shout }; });`;
const SHOUT = `define([], function () { return function (s) { return s.toUpperCase(); }; });`;

test(
  'a module that loads files next to it runs in the sandbox',
  { tag: '@webkit' },
  async ({ page }) => {
    const bytes = zipPackage(
      createPackageData([
        textFile('imsmanifest.xml', '<manifest/>'),
        textFile('items/neighbours.xml', NEIGHBOURS_ITEM),
        textFile('items/modules/main.js', MAIN),
        textFile('items/modules/lib/words.js', WORDS),
        textFile('items/modules/shout.js', SHOUT),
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
      ['/Documents/neighbours.zip', [...bytes]] as const,
    );
    await page.getByRole('button', { name: /^Open/ }).click();
    const item = page
      .getByRole('treeitem')
      .filter({ hasText: /neighbours/i })
      .first();
    await item.focus();
    await press(page, 'Enter');
    await expect(page.locator('#qe-doc-panel [data-qe-object="interaction"]')).toHaveCount(1);

    await press(page, 'Control+F2');
    const preview = page.locator('[data-citolab-preview]');
    await expect(preview.locator('[data-player-state="ready"]')).toBeVisible();
    await preview.getByRole('button', { name: 'Run the module' }).click();
    await expect(preview.locator('iframe')).toHaveAttribute('sandbox', 'allow-scripts');
    await expect(preview.frameLocator('iframe').locator('[data-neighbours]')).toHaveText(
      'HELLO FROM A NEIGHBOUR',
    );
  },
);
