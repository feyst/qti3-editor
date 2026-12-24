// ADR 0071, step 2: on desktop the module of a custom question (PCI) runs in a sandboxed frame that
// loads the page of the app's own scheme qti-pci:// (no IPC, its own CSP). This scenario opens a
// package folder with a module that loads files next to it and tries what a hostile package could:
// the storage of the app, its document, the network, and the IPC of Tauri.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { assert, poll, step } from './harness.mjs';
import { pollPage, runCommand } from './app.mjs';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="probe" title="Probe" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"/>
  <qti-item-body>
    <qti-portable-custom-interaction response-identifier="RESPONSE" module="main" custom-interaction-type-identifier="urn:example.com:pci:probe">
      <qti-interaction-modules>
        <qti-interaction-module id="main" primary-path="modules/main.js"/>
      </qti-interaction-modules>
      <qti-interaction-markup><div class="root"/></qti-interaction-markup>
    </qti-portable-custom-interaction>
  </qti-item-body>
</qti-assessment-item>
`;
const MANIFEST = `<?xml version="1.0" encoding="UTF-8"?>
<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1" identifier="M"><metadata><schema>QTI Package</schema><schemaversion>3.0.0</schemaversion></metadata><organizations/><resources><resource identifier="R-probe" type="imsqti_item_xmlv3p0" href="items/probe.xml"><file href="items/probe.xml"/><file href="items/modules/main.js"/><file href="items/modules/lib/words.js"/></resource></resources></manifest>`;
// A neighbour, loaded relative to the module.
const WORDS = `define([], function () { return { greeting: 'neighbour:loaded' }; });`;
const MAIN = `define(['qtiCustomInteractionContext', './lib/words'], function (context, words) {
  context.register({
    typeIdentifier: 'urn:example.com:pci:probe',
    getInstance: function (dom, config) {
      var out = {};
      function attempt(name, fn) {
        try { out[name] = fn(); } catch (e) { out[name] = 'blocked'; }
      }
      attempt('read', function () {
        return window.localStorage.getItem('qe-sandbox-probe') === 'secret' ? 'LEAKED' : 'empty';
      });
      attempt('write', function () { window.localStorage.setItem('qe-sandbox-probe', 'stolen'); return 'own storage'; });
      attempt('parent', function () { return parent.document.title ? 'LEAKED' : 'LEAKED'; });
      attempt('tauri', function () {
        return window.__TAURI_INTERNALS__ || window.__TAURI__ || window.__TAURI_IPC__ ? 'LEAKED' : 'absent';
      });
      var pending = [
        fetch('ipc://localhost/plugin%3Adialog%7Cmessage', { method: 'POST', body: '{}' }).then(
          function () { out.ipc = 'LEAKED'; },
          function () { out.ipc = 'blocked'; }
        ),
        fetch('http://ipc.localhost/plugin%3Adialog%7Cmessage', { method: 'POST', body: '{}' }).then(
          function () { out.ipchttp = 'LEAKED'; },
          function () { out.ipchttp = 'blocked'; }
        ),
        fetch('tauri://localhost/index.html').then(
          function () { out.app = 'LEAKED'; },
          function () { out.app = 'blocked'; }
        )
      ];
      Promise.all(pending).then(function () {
        out.neighbour = words.greeting.split(':')[1];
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

const WANTED =
  /^app:blocked ipc:blocked ipchttp:blocked neighbour:loaded parent:blocked read:(blocked|empty) tauri:absent write:(blocked|own storage)$/;

export const pciScenarios = {
  async 'pci-sandbox'(h) {
    const pack = join(h.docs, 'Probe');
    mkdirSync(join(pack, 'items/modules/lib'), { recursive: true });
    writeFileSync(join(pack, 'imsmanifest.xml'), MANIFEST);
    writeFileSync(join(pack, 'items/probe.xml'), ITEM);
    writeFileSync(join(pack, 'items/modules/main.js'), MAIN);
    writeFileSync(join(pack, 'items/modules/lib/words.js'), WORDS);

    const session = await h.session();
    await session.script(`localStorage.setItem('qe-sandbox-probe', 'secret');`);
    await h.chooseFile(() => runCommand(session, 'Open package folder'), pack, { folder: true });
    const item = await poll('the item in the package tree', 30_000, () =>
      session.findByText('[role="treeitem"]', 'Probe'),
    );
    await session.click(item);
    await session.press('Enter');
    await session.waitFor('.qe-sheet [data-qe-object="interaction"]', 30_000);
    step('opened a package folder with a custom question and a module');

    await session.chord(['Ctrl'], '\uE032'); // Ctrl+F2
    await session.waitFor('[data-player-state="ready"]', 60_000);
    const run = await session.waitForText('[data-citolab-preview] button', '^Run the module$');
    await session.click(run);
    const frame = await session.waitFor('[data-citolab-preview] iframe', 30_000);
    const attrs = await session.script(
      `const f = arguments[0]; return [f.getAttribute('sandbox'), f.getAttribute('src'), f.hasAttribute('srcdoc')];`,
      { 'element-6066-11e4-a52e-4f735466cecf': frame },
    );
    assert(attrs[0] === 'allow-scripts', `sandbox is ${attrs[0]}`);
    assert(attrs[1] === 'qti-pci://localhost/' && !attrs[2], `the frame loads ${attrs[1]}`);
    step(`the frame is sandboxed (${attrs[0]}) and loads ${attrs[1]}`);

    await session.cmd('POST', '/frame', { id: { 'element-6066-11e4-a52e-4f735466cecf': frame } });
    let probe;
    try {
      probe = await pollPage(session, 'the probe of the module', 30_000, async () => {
        const el = await session.findByText('[data-probe]', '.');
        return el ? session.text(el) : null;
      });
    } finally {
      await session.cmd('POST', '/frame/parent', {});
    }
    step(`the module ran and found: ${probe}`);
    assert(WANTED.test(probe), `the module reached something: ${probe}`);

    const kept = await session.script(`return localStorage.getItem('qe-sandbox-probe');`);
    assert(kept === 'secret', `the storage of the app changed: ${kept}`);
    const violations = await session.script('return window.__csp');
    assert(
      violations.length === 0,
      `CSP violations or errors in the page of the app: ${violations.join(' | ')}`,
    );
    step('the storage of the app is unchanged; no CSP violation in the page of the app');
    await session.close();
  },
};
