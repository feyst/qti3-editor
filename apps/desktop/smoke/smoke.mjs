// Smoke test of the real desktop app (Tauri, WebKitGTK) on Linux, through tauri-driver (WebDriver).
//
// Scenarios (each starts its own app with its own throwaway HOME):
//   zip-roundtrip      new item, save as .zip, quit, start again, open it, the question is there; the recovery
//                      copy is gone after the save and no temporary write file is left
//   folder-save        save as a folder, then save a changed file: no .qti-editor-* files are left afterwards
//   interrupted-save   a folder with the journal and a backup of a cut-off save is put back as it was when it
//                      is opened, and the author is told
//   citolab-preview    Ctrl+F2 loads the preview player (iframe/blob) without Content-Security-Policy violations
//   open-external      Help > QTI 3 specification starts xdg-open with the 1EdTech address (a fake xdg-open)
//   (second window: the app has no way to open one yet, File > New window is marked "later")
//
// The native Save and Open dialogs cannot be driven by WebDriver and the Tauri build has no `nextPick` hook
// (that exists only in the memory platform of the e2e build), so the dialogs are driven as a user would:
// xdotool focuses the GTK file chooser, Ctrl+L, the path, Return.
//
// Needs a display (run it under `xvfb-run -a`), the binary of the app and the tools in QTI3_SMOKE_TOOLS (see
// provision.sh and README.md). Nothing is installed system-wide. QTI3_SMOKE_ONLY=name,name runs some scenarios.
import { mkdirSync, readFileSync, readdirSync, watch, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  Harness,
  assert,
  checkTools,
  files,
  poll,
  recoveryFiles,
  sleep,
  step,
  unzipText,
} from './harness.mjs';

const QUESTION = 'Which pigment makes a leaf green?';
const SPEC_URL = 'https://www.imsglobal.org/spec/qti/v3p0/info';

const bodyText = (session) => session.script('return document.body.innerText');
const documentText = (session) =>
  session.script('return document.querySelector("[role=document]")?.innerText ?? ""');

async function newItem(session) {
  await session.click(await session.waitFor('[data-start-tile="item"]'));
  await session.waitFor('[role="document"]');
}

/** Alt+Q, the command search: the first command that matches wins. */
async function runCommand(session, query) {
  await session.chord(['Alt'], 'q');
  await session.keys(query);
  await poll(`a command for "${query}"`, 10_000, () => session.exists('[role="option"]'));
  await session.press('Enter');
}

/** poll() that says what the page showed when it gave up. */
async function pollPage(session, what, ms, fn) {
  try {
    return await poll(what, ms, fn);
  } catch (error) {
    const page = (await bodyText(session).catch(() => '')).replace(/\s+/g, ' ');
    throw new Error(`${error.message}\nThe page says (end): ${page.slice(-500)}`);
  }
}

const savedStatus = (session) => async () => /Saved \d\d:\d\d/.test(await bodyText(session));

const scenarios = {
  async 'zip-roundtrip'(h) {
    let session = await h.session();
    await newItem(session);
    await session.keys(QUESTION);
    step('typed the question into a new item');

    // The recovery copy is the back-up of unsaved work: wait for it, so the save has something to remove.
    const recoveryDir = join(h.appData, 'recovery');
    await poll(
      'a recovery copy of the unsaved item',
      60_000,
      () => recoveryFiles(recoveryDir).length > 0,
    );
    step(
      `recovery copy exists before the save (${recoveryFiles(recoveryDir)
        .join(', ')
        .replace(/\.[^.]+~[^.]+\./g, '.')})`,
    );

    await session.chord(['Ctrl'], 's');
    await session.waitFor('[role="dialog"]');
    // The Save dialog of the app: One file (.zip), the name from the question. Enter saves.
    await h.chooseFile(() => session.press('Enter'), join(h.docs, 'leaf'));
    await poll('the Saved status', 30_000, savedStatus(session));
    const saved = readdirSync(h.docs);
    step(`saved: ${saved.join(', ')}`);
    const zip = saved.find((name) => name.endsWith('.zip'));
    assert(zip, `no .zip in ${h.docs}: ${saved}`);
    assert(
      saved.length === 1,
      `unexpected files next to the saved file (temporary write files?): ${saved}`,
    );
    assert(
      unzipText(join(h.docs, zip), 'qe-item.xml').includes(QUESTION),
      'the saved item does not contain the question',
    );
    assert(
      unzipText(join(h.docs, zip), 'imsmanifest.xml').includes('qe-item.xml'),
      'the manifest does not list the item',
    );
    step('the saved package has the question in qe-item.xml');

    await poll(
      'the recovery copy to be gone after the save',
      30_000,
      () => recoveryFiles(recoveryDir).length === 0,
    );
    step('the recovery copy is gone after a normal save');

    // Quit as the user does: close the window. (The live marker in recovery-live is not asserted: it is only a
    // heartbeat file that goes stale, and the app does not remove it on a window close.)
    await session.closeWindow();
    await sleep(3000);
    await session.close();
    assert(recoveryFiles(recoveryDir).length === 0, 'recovery files left after quitting');
    step('app quit; no recovery files left');

    session = await h.session();
    await poll('the saved file in Recent', 30_000, async () =>
      (await bodyText(session)).includes(zip),
    );
    step('the saved file is listed under Recent');
    await h.chooseFile(() => session.chord(['Ctrl'], 'o'), join(h.docs, zip));
    await poll('the question after opening', 30_000, async () =>
      (await documentText(session)).includes(QUESTION),
    );
    step('reopened the file: the question is in the document');
    await session.close();
  },

  async 'folder-save'(h) {
    const session = await h.session();
    await newItem(session);
    await session.keys(QUESTION);
    const folder = join(h.docs, 'Pack');
    mkdirSync(folder);

    await session.chord(['Ctrl'], 's');
    await session.waitFor('[role="dialog"]');
    await session.click(
      await session.findByText(
        '[role="dialog"] label, [role="dialog"] [role="radio"]',
        'Folder of files',
      ),
    );
    const saveButton = await session.findByText('[role="dialog"] button', '^Save$');
    await h.chooseFile(() => session.click(saveButton), folder, { folder: true });
    await poll('the Saved status', 30_000, savedStatus(session)).catch(async (error) => {
      throw new Error(
        `${error.message}\nThe page says: ${(await bodyText(session)).replace(/\s+/g, ' ').slice(-500)}\nWindows: ${[...h.windows().values()].join(', ')}`,
      );
    });
    const first = tree(folder);
    step(`saved as a folder: ${first.join(', ')}`);
    assert(
      first.some((p) => p.endsWith('imsmanifest.xml')),
      'no manifest in the saved folder',
    );
    assert(
      first.some(
        (p) => p.endsWith('.xml') && readFileSync(join(folder, p), 'utf8').includes(QUESTION),
      ),
      'the question is not in the folder',
    );
    assert(!first.some((p) => p.includes('.qti-editor-')), `leftover of a save: ${first}`);

    // Change the file and save again: the earlier version is kept as a backup and a journal is written while
    // the save runs (the files named .qti-editor-*); when it is done they are gone.
    const seen = new Set();
    const watcher = watch(folder, { recursive: true }, (_event, name) => {
      if (name?.includes('.qti-editor-')) seen.add(name);
    });
    try {
      await session.keys(' Really.');
      await session.chord(['Ctrl'], 's');
      await poll('the second save', 30_000, async () => {
        const item = first.find((p) => p.endsWith('.xml') && p !== 'imsmanifest.xml');
        return readFileSync(join(folder, item), 'utf8').includes('Really.');
      });
      await sleep(1500);
    } finally {
      watcher.close();
    }
    const second = tree(folder);
    step(
      `after the second save: ${second.join(', ')}; files of the save seen while it ran: ${[...seen].join(', ') || 'none'}`,
    );
    assert(!second.some((p) => p.includes('.qti-editor-')), `leftover of a save: ${second}`);
    assert(
      seen.size > 0,
      'no .qti-editor-* file was seen while saving a changed file (journal and backup)',
    );
    await session.close();
  },

  async 'interrupted-save'(h) {
    const ns = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
    const item = (id, text) =>
      `<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item xmlns="${ns}" identifier="${id}" title="Question ${id}" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body><p>${text}</p></qti-item-body></qti-assessment-item>`;
    const manifest = `<?xml version="1.0" encoding="UTF-8"?>\n<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1" identifier="M"><metadata><schema>QTI Package</schema><schemaversion>3.0.0</schemaversion></metadata><organizations/><resources><resource identifier="R-a" type="imsqti_item_xmlv3p0" href="items/a.xml"><file href="items/a.xml"/></resource></resources></manifest>`;
    // The state after a machine stopped halfway through a save: a.xml is the new version, b.xml was added, the
    // backup of a.xml and the journal that names both steps are still there.
    const pack = join(h.docs, 'Pack');
    mkdirSync(join(pack, 'items'), { recursive: true });
    const write = (name, text) => writeFileSync(join(pack, name), text);
    write('imsmanifest.xml', manifest);
    write('items/a.xml', item('a', 'NEW text, written by the cut-off save'));
    write('items/b.xml', item('b', 'a new file that the cut-off save made'));
    write('.qti-editor-old-0', item('a', 'OLD text, before the save'));
    write('.qti-editor-old-3', 'a backup that no step names');
    write(
      '.qti-editor-journal.json',
      JSON.stringify({
        version: 1,
        ops: [
          { path: 'items/a.xml', backup: 0 },
          { path: 'items/b.xml', backup: null },
        ],
      }),
    );

    const session = await h.session();
    await h.chooseFile(() => runCommand(session, 'Open package folder'), pack, { folder: true });
    const said =
      'The last time this package was saved, the saving was not finished. The package is now as it was after the save before that.';
    await pollPage(session, 'the notice that the save was cut off', 30_000, async () =>
      (await bodyText(session)).includes(said),
    );
    step('the author is told that the last save was not finished');
    await poll('the package tree', 30_000, () =>
      session.findByText('[role="treeitem"]', 'Question a'),
    );
    assert(
      !(await session.findByText('[role="treeitem"]', 'Question b')),
      'Question b is in the package',
    );
    step('the package shows the old state: Question a, not Question b');
    const after = tree(pack);
    assert(!after.some((p) => p.includes('.qti-editor-')), `leftovers of the save: ${after}`);
    assert(!after.includes('items/b.xml'), 'the file of the cut-off save is still there');
    assert(
      readFileSync(join(pack, 'items/a.xml'), 'utf8').includes('OLD text'),
      'a.xml was not put back',
    );
    step(`on disk: ${after.join(', ')} (a.xml is the old text, no .qti-editor-* files)`);
    await session.close();
  },

  async 'citolab-preview'(h) {
    const session = await h.session();
    await session.click(await session.waitFor('[data-start-tile="item"]'));
    await session.waitFor('[role="document"]');
    await runCommand(session, 'Multiple choice');
    await session.waitFor('.qe-sheet [data-qe-object="interaction"]');
    await session.keys('Which pigment?');
    await session.chord(['Ctrl'], '\uE032'); // Ctrl+F2 (WebDriver F2 key code)
    await session.waitFor('[data-player-state="ready"]', 60_000);
    step('the Citolab preview is ready (iframe/blob loaded)');
    const violations = await session.script('return window.__csp');
    assert(
      violations.length === 0,
      `CSP violations or errors in the page: ${violations.join(' | ')}`,
    );
    step('no Content-Security-Policy violation in the page');
    // The listener must be able to see a violation, or "none" would prove nothing: provoke one (a connection the policy forbids).
    const control = await session.script(
      `window.__csp.length = 0;
       fetch('https://example.invalid/').catch(() => {});
       return new Promise((resolve) => setTimeout(() => resolve(window.__csp.splice(0)), 1500));`,
    );
    assert(
      control.some((v) => v.startsWith('connect-src')),
      `the CSP listener saw no violation for a forbidden connection: ${control}`,
    );
    step('positive control: a forbidden connection is reported as a connect-src violation');

    await session.close();
  },

  async 'open-external'(h) {
    const log = h.fakeProgram('xdg-open');
    const session = await h.session();
    await runCommand(session, 'QTI 3 specification');
    const got = await poll('xdg-open to be started', 15_000, () => {
      try {
        return readFileSync(log, 'utf8').trim();
      } catch {
        return '';
      }
    });
    assert(got === SPEC_URL, `xdg-open got "${got}", wanted ${SPEC_URL}`);
    step(`xdg-open was started with ${got}`);
    await session.close();
  },
};

/** All files below `dir`, relative, sorted. */
function tree(dir, prefix = '') {
  return files(dir)
    .flatMap((name) => {
      const rel = prefix ? `${prefix}/${name}` : name;
      return readdirSafe(join(dir, name)) ? tree(join(dir, name), rel) : [rel];
    })
    .sort();
}

function readdirSafe(path) {
  try {
    readdirSync(path);
    return true;
  } catch {
    return false;
  }
}

checkTools();
const only = process.env.QTI3_SMOKE_ONLY?.split(',');
let failed = 0;
for (const [name, run] of Object.entries(scenarios)) {
  if (only && !only.includes(name)) continue;
  console.log(`scenario ${name}`);
  const h = new Harness(name);
  let ok = false;
  try {
    await h.start();
    await run(h);
    ok = true;
  } catch (error) {
    failed += 1;
    console.error(`SCENARIO ${name} FAILED: ${error.stack ?? error}`);
  } finally {
    h.stop(!ok && Boolean(process.env.QTI3_SMOKE_KEEP));
  }
}
console.log(failed === 0 ? 'all scenarios passed' : `${failed} scenario(s) failed`);
process.exit(failed === 0 ? 0 : 1);
