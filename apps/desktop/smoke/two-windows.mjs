// Two real windows of the desktop app (File > New window): Exit (ADR 0013) and the recovery of unsaved
// work after a crash (schil.md §7, ADR 0013, ADR 0059).
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { assert, files, poll, sleep, step } from './harness.mjs';
import { bodyText, documentText, newItem, pollPage, runCommand, savedStatus } from './app.mjs';

const CTRL_Q = [['Ctrl'], 'q'];
const CLOSE = '[data-dialog-id="close-window"]';
/** A heartbeat is stale after 20 s: before that the work of a killed app still counts as in use. */
const STALE_MS = 25_000;

/** A small saved package folder with two questions. */
function writePackage(pack) {
  const ns = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
  const head = '<?xml version="1.0" encoding="UTF-8"?>\n';
  mkdirSync(join(pack, 'items'), { recursive: true });
  const resources = ['a', 'b'].map((id) => {
    writeFileSync(
      join(pack, `items/${id}.xml`),
      `${head}<qti-assessment-item xmlns="${ns}" identifier="${id}" title="Question ${id}" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body><p>Body of ${id}</p></qti-item-body></qti-assessment-item>`,
    );
    return `<resource identifier="R-${id}" type="imsqti_item_xmlv3p0" href="items/${id}.xml"><file href="items/${id}.xml"/></resource>`;
  });
  writeFileSync(
    join(pack, 'imsmanifest.xml'),
    `${head}<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1" identifier="M"><metadata><schema>QTI Package</schema><schemaversion>3.0.0</schemaversion></metadata><organizations/><resources>${resources.join('')}</resources></manifest>`,
  );
}

/** File > New window; returns both handles and leaves the driver in the new window. */
async function secondWindow(session) {
  const first = await session.currentHandle();
  await runCommand(session, 'New window');
  const second = await poll('a second window', 30_000, async () =>
    (await session.handles()).find((handle) => handle !== first),
  );
  await session.switchTo(second);
  await session.waitFor('[data-start-tile="item"]', 60_000);
  return { first, second };
}

async function work(session, handle, text) {
  await session.switchTo(handle);
  await newItem(session);
  await session.keys(text);
  await poll(`"${text}" in the document`, 10_000, async () =>
    (await documentText(session)).includes(text),
  );
}

/**
 * The text of every recovery folder on disk, one entry per folder; '' while a copy is not complete. The app
 * writes meta.json last and it names the zip that counts (recovery-fs.ts): a kill before that write leaves
 * nothing to recover, so a zip alone is no copy.
 */
function copies(h) {
  const dir = join(h.appData, 'recovery');
  return files(dir).map((id) => {
    let generation;
    try {
      ({ generation } = JSON.parse(readFileSync(join(dir, id, 'meta.json'), 'utf8')));
    } catch {
      return '';
    }
    const zip = join(dir, id, `package.${generation}.zip`);
    return spawnSync('unzip', ['-p', zip], { encoding: 'utf8' }).stdout ?? '';
  });
}

const copied = (h, text) =>
  poll(`a recovery copy with "${text}"`, 60_000, () => copies(h).some((c) => c.includes(text)));

async function gone(h, what, ms = 20_000) {
  await poll(`the app to end (${what})`, ms, () => h.appPids().length === 0).catch((error) => {
    // Say what is still there: a flaky end of the app is hard to reproduce.
    throw new Error(
      `${error.message}; processes: ${h.appPids()}; windows: ${[...h.windows()].join(' / ')}; ` +
        `last close button: ${h.lastClose ?? 'none'}`,
    );
  });
  step(`${what}: the app has ended`);
}

/** The X window of the first window of the app (call before a second one is opened). */
const xWindow = (h) => [...h.windows().keys()][0];

/** The author is in that window: without a window manager nothing else moves the focus there. */
async function goTo(h, session, handle, id) {
  await session.switchTo(handle);
  h.xdotool('windowfocus', '--sync', id);
  await poll('the focus in the window', 5_000, () => session.script('return document.hasFocus()'));
}

/** The window that asks Save / Don't save / Cancel; it must be the focused one. */
async function asked(session, h) {
  const handle = await poll('a window asking about unsaved work', 20_000, async () => {
    for (const h of await session.handles()) {
      await session.switchTo(h);
      if (await session.exists(CLOSE)) return h;
    }
    return null;
  }).catch(async (error) => {
    // Was the window closed without asking, or did the close button not arrive?
    const handles = await session.handles();
    throw new Error(
      `${error.message}; windows of the app: ${h ? [...h.windows()].join(' / ') : '?'}; ` +
        `handles: ${handles.length}; last close button: ${h?.lastClose ?? 'none'}`,
    );
  });
  await poll('the asking window to come to the front', 5_000, () =>
    session.script('return document.hasFocus()'),
  );
  return handle;
}

/** The window that asks after `previous` was answered. */
async function askedNext(session, previous) {
  await poll('the second question', 20_000, async () => {
    for (const handle of await session.handles()) {
      if (handle === previous) continue;
      await session.switchTo(handle);
      if (await session.exists(CLOSE)) return true;
    }
    return null;
  });
  return asked(session);
}

async function answer(session, label) {
  const button = await poll(`the button ${label}`, 5_000, () =>
    session.findByText(`${CLOSE} button`, `^${label}$`),
  );
  // The click may end the app or the window before WebDriver gets its reply.
  await session.click(button).catch(() => {});
}

const offered = async (session) => (await session.findAll('[data-open-recovered]')).length;

async function waitOffered(session, count) {
  await pollPage(session, `${count} recovered document(s)`, 30_000, async () =>
    (await offered(session)) === count ? true : null,
  );
}

async function nothingOffered(session, who) {
  await session.waitFor('[data-start-tile="item"]');
  await sleep(5000);
  assert(
    (await offered(session)) === 0,
    `${who} offers recovered work: ${await bodyText(session)}`,
  );
  step(`${who} offers nothing to recover`);
}

const startTab = async (session) =>
  session.click(await session.waitForText('[role="tab"]', '^Start'));

/** Opens the first recovered document in the list; returns its text. */
async function openRecovered(session) {
  await session.click(await session.waitFor('[data-open-recovered]'));
  await session.waitFor('[role="document"]');
  return documentText(session);
}

/** Two windows with unsaved work, both copies on disk, then the app is killed and started again. */
async function crashWithTwo(h, texts) {
  const session = await h.session();
  const { first, second } = await (async () => {
    await newItem(session);
    await session.keys(texts[0]);
    return secondWindow(session);
  })();
  await work(session, second, texts[1]);
  await session.switchTo(first);
  for (const text of texts) await copied(h, text);
  step(`two recovery copies on disk (${texts.join(', ')})`);
  await h.crash();
  await sleep(STALE_MS);
  step('the app was killed; its heartbeat is stale now');
}

const editor = '[data-xml-editor] .cm-content';

async function openXml(session) {
  await session.click(await session.waitForText('button', '^XML$'));
}

/** Replaces the whole text of the XML editor, without applying it. */
async function typeXml(session, change) {
  await session.waitFor(editor);
  const before = await session.script('return document.querySelector("[data-xml-view]").value');
  await session.click(await session.find(editor));
  await session.chord(['Ctrl'], 'a');
  await session.script('document.execCommand("insertText", false, arguments[0])', change(before));
}

const draftFiles = (h) => {
  const dir = join(h.appData, 'recovery-drafts');
  return spawnSync('grep', ['-rh', '', dir], { encoding: 'utf8' }).stdout ?? '';
};

/** XML that does not parse: the end tag of the paragraph with `text` is wrong. */
async function draft(h, session, text) {
  await openXml(session);
  await typeXml(session, (xml) => {
    assert(xml.includes(`${text}</p>`), `no paragraph "${text}" in the XML`);
    return xml.replace(`${text}</p>`, `${text}</q>`);
  });
  await session.waitFor('[data-xml-pending]');
  await poll(`the draft of "${text}" on disk`, 30_000, () => draftFiles(h).includes(`${text}</q>`));
}

async function restoreDraft(session, text) {
  await openXml(session);
  await session.waitFor('[data-xml-kept]');
  await session.click(await session.waitForText('[data-xml-kept] button', 'Restore XML'));
  await poll('the restored XML', 10_000, async () =>
    (await session.script(`return document.querySelector('${editor}').textContent`)).includes(
      `${text}</q>`,
    ),
  );
}

export const twoWindowScenarios = {
  async 'exit-clean'(h) {
    const session = await h.session();
    await secondWindow(session);
    await session.chord(...CTRL_Q).catch(() => {});
    await gone(h, 'Ctrl+Q with two windows without changes');
  },

  async 'exit-discard-both'(h) {
    const session = await h.session();
    const main = xWindow(h);
    await newItem(session);
    await session.keys('Alpha text');
    const { first, second } = await secondWindow(session);
    await work(session, second, 'Bravo text');
    await goTo(h, session, first, main);
    await copied(h, 'Alpha text');
    await copied(h, 'Bravo text');
    await session.chord(...CTRL_Q);

    const one = await asked(session);
    step('one window asks and has the focus');
    await answer(session, "Don't save");
    await askedNext(session, one);
    step('the other window asks next and has the focus');
    await answer(session, "Don't save");
    await gone(h, "Don't save in both windows");
    assert(copies(h).length === 0, `recovery copies left after Don't save: ${copies(h).length}`);

    await sleep(STALE_MS);
    await h.restart();
    await nothingOffered(await h.session(), 'the next start');
  },

  async 'exit-cancel'(h) {
    const session = await h.session();
    const main = xWindow(h);
    await newItem(session);
    await session.keys('Alpha text');
    const { first, second } = await secondWindow(session);
    await work(session, second, 'Bravo text');
    await goTo(h, session, first, main);
    // File > Exit through the command search ("Exit" alone also finds "Stop scoring").
    await session.chord(['Alt'], 'q');
    await session.keys('Exit');
    await session.click(await session.waitForText('[role="option"]', 'File › Exit'));

    // Which window is asked first is the app's choice: the one that hears Cancel must keep its work, and
    // so must the other one if it is still open (it may have closed after its Don't save).
    const one = await asked(session);
    await answer(session, "Don't save");
    const two = await askedNext(session, one);
    await answer(session, 'Cancel');
    await sleep(3000);
    assert(h.appPids().length > 0, 'the app ended after Cancel');
    const open = await session.handles();
    assert(open.includes(two), 'the window that said Cancel is gone');
    for (const handle of open) {
      await session.switchTo(handle);
      const text = handle === first ? 'Alpha text' : 'Bravo text';
      assert((await documentText(session)).includes(text), `"${text}" is gone after Cancel`);
      assert(!(await session.exists(CLOSE)), 'a question is still open after Cancel');
    }
    step(`Cancel in the second question: the app stays, ${open.length} window(s) with their work`);
  },

  async 'exit-cancel-first'(h) {
    const session = await h.session();
    const main = xWindow(h);
    await newItem(session);
    await session.keys('Alpha text');
    const { first, second } = await secondWindow(session);
    await work(session, second, 'Bravo text');
    await goTo(h, session, first, main);
    await session.chord(...CTRL_Q);
    await asked(session);
    await answer(session, 'Cancel');
    await sleep(3000);
    assert(h.appPids().length > 0, 'the app ended after Cancel');
    assert((await session.handles()).length === 2, 'a window closed after Cancel');
    for (const [handle, text] of [
      [first, 'Alpha text'],
      [second, 'Bravo text'],
    ]) {
      await session.switchTo(handle);
      assert((await documentText(session)).includes(text), `"${text}" is gone after Cancel`);
      assert(!(await session.exists(CLOSE)), 'the other window was asked after Cancel');
    }
    step('Cancel in the first question: nobody else is asked, both windows stay with their work');
  },

  async 'exit-save-as'(h) {
    const session = await h.session();
    await newItem(session);
    await session.keys('Charlie text');
    await session.chord(...CTRL_Q);
    await asked(session);
    const dialog = await h.nativeDialog(() => answer(session, 'Save'));
    await h.dismiss(dialog, 'Escape');
    await sleep(3000);
    assert(h.appPids().length > 0, 'the app ended although Save as was cancelled');
    assert((await documentText(session)).includes('Charlie text'), 'the work is gone');
    assert(files(h.docs).length === 0, `written after Cancel: ${files(h.docs)}`);
    step('Cancel in Save as stops Exit; the work is still there');

    await session.chord(...CTRL_Q);
    await asked(session);
    await h.chooseFile(() => answer(session, 'Save'), join(h.docs, 'charlie'));
    await gone(h, 'Save with a chosen file');
    const zip = join(h.docs, 'charlie.zip');
    const saved = spawnSync('unzip', ['-p', zip, 'question.xml'], { encoding: 'utf8' }).stdout;
    assert(saved.includes('Charlie text'), `the saved file lacks the text: ${files(h.docs)}`);
    step('the chosen file holds the work');
  },

  async 'exit-while-loading'(h) {
    const session = await h.session();
    await runCommand(session, 'New window');
    await session.chord(...CTRL_Q).catch(() => {});
    await gone(h, 'Exit while the second window is still loading', 15_000);
  },

  // A recovered package is not in its file: Exit must ask, also when nothing is typed after the recovery.
  async 'recovery-then-exit'(h) {
    const pack = join(h.docs, 'Pack');
    writePackage(pack);
    const onDisk = () => readFileSync(join(pack, 'items/a.xml'), 'utf8');
    let session = await h.session();
    await h.chooseFile(() => runCommand(session, 'Open package folder'), pack, { folder: true });
    const entry = await poll('the package tree', 30_000, () =>
      session.findByText('[role="treeitem"]', 'Question a'),
    );
    await session.click(entry);
    await session.click(await session.waitForText('[role="document"] p', 'Body of a'));
    await session.keys('\uE010'); // End
    await session.keys(' Golf text');
    await copied(h, 'Golf text');
    assert(!onDisk().includes('Golf text'), 'the file was written without Save');
    await h.crash();
    await sleep(STALE_MS);
    step('a saved package was changed, not saved, and the app was killed');

    session = await h.session();
    await waitOffered(session, 1);
    await session.click(await session.waitFor('[data-open-recovered]'));
    await poll('the recovered change', 30_000, async () => {
      const item = await session.findByText('[role="treeitem"]', 'Question a');
      if (item && !(await documentText(session)).includes('Golf text')) await session.click(item);
      return (await documentText(session)).includes('Golf text');
    });
    await poll('"•" in the window title', 10_000, () =>
      [...h.windows().values()].some((name) => name.startsWith('• ')),
    );
    step('recovered: the change is back and the title says it is not saved');

    await session.chord(...CTRL_Q);
    await asked(session, h);
    assert(h.appPids().length > 0, 'the app ended without an answer');
    await answer(session, 'Cancel');
    await sleep(3000);
    assert(h.appPids().length > 0, 'the app ended after Cancel');
    step('Ctrl+Q right after the recovery asks to save; Cancel keeps the app');

    await session.chord(...CTRL_Q);
    await asked(session, h);
    await answer(session, 'Save');
    await gone(h, 'Exit, Save after a recovery');
    assert(onDisk().includes('Golf text'), 'Save on Exit did not write the recovered change');
    step('Save writes the recovered change to the folder it came from');
  },

  // ---- the close button of a window ----

  async 'close-button-clean'(h) {
    await h.session();
    h.closeButton(xWindow(h));
    await gone(h, 'close button, no changes');
  },

  async 'close-button-cancel-dont-save'(h) {
    const session = await h.session();
    const main = xWindow(h);
    await newItem(session);
    await session.keys('Echo text');
    await copied(h, 'Echo text');
    h.closeButton(main);
    await asked(session);
    h.closeButton(main); // clicked again while the question is open
    await sleep(2000);
    assert(
      await session.exists(CLOSE),
      'the question went after a second click on the close button',
    );
    assert(h.appPids().length > 0, 'the app ended without an answer');
    await answer(session, 'Cancel');
    await sleep(2000);
    assert(h.appPids().length > 0, 'the app ended after Cancel');
    assert(!(await session.exists(CLOSE)), 'the question is still open after Cancel');
    assert((await documentText(session)).includes('Echo text'), 'the work is gone after Cancel');
    step('close button with changes asks; Cancel keeps the window and its work');

    h.closeButton(main);
    await asked(session);
    await answer(session, "Don't save");
    await gone(h, "close button, Don't save");
    assert(copies(h).length === 0, `recovery copies left after Don't save: ${copies(h).length}`);
    assert(files(h.docs).length === 0, `written although not saved: ${files(h.docs)}`);
    await sleep(STALE_MS);
    await h.restart();
    await nothingOffered(await h.session(), 'the next start');
  },

  async 'close-button-save'(h) {
    const session = await h.session();
    const main = xWindow(h);
    await newItem(session);
    await session.keys('Foxtrot text');
    h.closeButton(main);
    await asked(session);
    await h.chooseFile(() => answer(session, 'Save'), join(h.docs, 'foxtrot'));
    await gone(h, 'close button, Save');
    const zip = join(h.docs, 'foxtrot.zip');
    const saved = spawnSync('unzip', ['-p', zip, 'question.xml'], { encoding: 'utf8' }).stdout;
    assert(saved.includes('Foxtrot text'), `the saved file lacks the text: ${files(h.docs)}`);
    step('the chosen file holds the work');
  },

  async 'close-button-two-windows'(h) {
    const session = await h.session();
    const main = xWindow(h);
    await newItem(session);
    await session.keys('Alpha text');
    const { first, second } = await secondWindow(session);
    const other = await poll('the X window of the second window', 10_000, () =>
      [...h.windows().keys()].find((id) => id !== main),
    );
    await work(session, second, 'Bravo text');

    h.closeButton(other);
    await asked(session, h);
    await session.switchTo(first);
    assert(!(await session.exists(CLOSE)), 'the first window asks although the second was closed');
    await session.switchTo(second);
    await answer(session, 'Cancel');
    await sleep(2000);
    assert((await session.handles()).length === 2, 'a window closed after Cancel');
    step('close button of the second window: only that one asks, Cancel keeps both');

    h.closeButton(other);
    await asked(session, h);
    await answer(session, "Don't save");
    await poll('the second window to go', 20_000, async () =>
      (await session.handles()).length === 1 ? true : null,
    );
    await session.switchTo(first);
    assert((await documentText(session)).includes('Alpha text'), 'the first window lost its work');
    assert(!(await session.exists(CLOSE)), 'the first window asks too');
    assert(h.appPids().length > 0, 'the app ended with a window still open');
    step("Don't save closes only that window; the first keeps its work");

    // The main window closes with changes while a second one without changes stays.
    // The handle of the second window goes before its X window does: wait for that too, or `last` is
    // the window that is closing and the close button is sent to nobody.
    await poll('one X window', 10_000, () => h.windows().size === 1);
    const third = (await secondWindow(session)).second;
    const last = await poll('the X window of the new window', 10_000, () =>
      [...h.windows().keys()].find((id) => id !== main),
    );
    await goTo(h, session, first, main);
    h.closeButton(main);
    await asked(session, h);
    await answer(session, "Don't save");
    await poll('the main window to go', 20_000, async () =>
      (await session.handles()).length === 1 ? true : null,
    );
    assert(h.appPids().length > 0, 'closing the main window ended the app with a window open');
    await session.switchTo(third);
    await session.waitFor('[data-start-tile="item"]');
    step('the main window closes; the other one stays and works');
    h.closeButton(last);
    await gone(h, 'close button of the last, clean window');
  },

  // ---- recovery with two windows (model-pakket, 1-6) ----

  async 'recovery-both-once'(h) {
    await crashWithTwo(h, ['Alpha text', 'Bravo text']);
    const session = await h.session();
    await waitOffered(session, 2);
    step('both documents are offered after the crash');
    const one = await openRecovered(session);
    await startTab(session);
    await waitOffered(session, 1);
    const other = await openRecovered(session);
    assert(
      ['Alpha text', 'Bravo text'].every((t) => `${one}\n${other}`.includes(t)),
      `not both came back: ${one} / ${other}`,
    );
    step('each came back once');
    await secondWindow(session);
    await nothingOffered(session, 'a window opened afterwards');
  },

  async 'recovery-old-list'(h) {
    await crashWithTwo(h, ['Alpha text', 'Bravo text']);
    const session = await h.session();
    await waitOffered(session, 2);
    const { first, second } = await secondWindow(session);
    await waitOffered(session, 2);
    await session.switchTo(first);
    const taken = await openRecovered(session);

    await session.switchTo(second);
    const title = await session.script(
      'return document.querySelector("[data-open-recovered]").closest("section").innerText',
    );
    step(`the old list still shows: ${title.split('\n')[0]}`);
    // The list is in the order of the first window: its first entry is the one taken there.
    const message = await h.nativeDialog(async () =>
      session.click(await session.find('[data-open-recovered]')),
    );
    await h.dismiss(message, 'Return');
    await waitOffered(session, 1);
    assert(
      !(await session.exists('[role="document"]')),
      `the old list opened a document although it was taken (${taken})`,
    );
    step('a message box (its text cannot be read from outside) and no tab in the second window');
  },

  async 'recovery-discard-old-list'(h) {
    await crashWithTwo(h, ['Alpha text', 'Bravo text']);
    let session = await h.session();
    await waitOffered(session, 2);
    const { first, second } = await secondWindow(session);
    await waitOffered(session, 2);
    await session.switchTo(first);
    const taken = await openRecovered(session);
    const text = ['Alpha text', 'Bravo text'].find((t) => taken.includes(t));

    await session.switchTo(second);
    const stale = await session.script(
      'return document.querySelector("[data-open-recovered]").closest("section").innerText',
    );
    assert(stale.includes(text), `the old list does not show "${text}" first: ${stale}`);
    await session.click(await session.waitForText('section button', '^Discard$'));
    await sleep(3000);
    assert(
      copies(h).some((c) => c.includes(text)),
      `Discard on an old list removed the copy of "${text}" that the other window has open`,
    );
    step(`the copy of "${text}" is still there`);
    await h.crash();
    await sleep(STALE_MS);
    session = await h.session();
    await poll('the kept copy to be offered again', 30_000, async () =>
      (await offered(session)) > 0 ? true : null,
    );
    step('after a second crash it is offered again');
  },

  async 'recovery-hidden-window'(h) {
    const session = await h.session();
    const main = [...h.windows().keys()][0];
    await newItem(session);
    await session.keys('Alpha text');
    await copied(h, 'Alpha text');
    // There is no window manager on the virtual display, so "minimise" is unmapping the X window.
    h.xdotool('windowunmap', '--sync', main);
    await poll('the page to be hidden', 10_000, async () =>
      (await session.script('return document.visibilityState')) === 'hidden' ? true : null,
    );
    step('the first window is hidden; waiting 75 s');
    await sleep(75_000);
    await secondWindow(session);
    await nothingOffered(session, 'a new window while the hidden one has unsaved work');
  },

  async 'recovery-drafts-same-file'(h) {
    let session = await h.session();
    await newItem(session);
    await session.keys('Hello');
    await h.chooseFile(() => session.chord(['Ctrl'], 's'), join(h.docs, 'exam'));
    await poll('the Saved status', 30_000, savedStatus(session));
    await session.chord(...CTRL_Q).catch(() => {});
    await gone(h, 'Exit after saving');
    await h.restart();

    const zip = join(h.docs, 'exam.zip');
    const openFile = async () => {
      await h.chooseFile(() => session.chord(['Ctrl'], 'o'), zip);
      await poll('the opened file', 30_000, async () =>
        (await documentText(session)).includes('Hello'),
      );
    };
    session = await h.session();
    await openFile();
    const { first, second } = await secondWindow(session);
    await openFile();
    await session.switchTo(first);
    await draft(h, session, 'Hello');
    await session.switchTo(second);
    await session.click(await session.find('[role="document"] p'));
    await session.keys('\uE010 again'); // End
    await draft(h, session, 'Hello again');

    // The first window takes its text back: only its own draft goes.
    await session.switchTo(first);
    await typeXml(session, (xml) => xml);
    await poll('the draft of the first window to go', 20_000, () =>
      draftFiles(h).includes('Hello</q>') ? null : true,
    );
    assert(draftFiles(h).includes('Hello again</q>'), 'the draft of the second window is gone');
    step('the draft of the second window stays when the first takes its text back');

    await h.crash();
    await sleep(STALE_MS);
    session = await h.session();
    await openFile();
    await restoreDraft(session, 'Hello again');
    step("after the crash the second window's XML is offered and restored");
  },

  async 'recovery-draft-twice'(h) {
    let session = await h.session();
    await newItem(session);
    await session.keys('Delta text');
    await copied(h, 'Delta text');
    await draft(h, session, 'Delta text');
    await h.crash();
    await sleep(STALE_MS);

    session = await h.session();
    await waitOffered(session, 1);
    await openRecovered(session);
    await secondWindow(session);
    await nothingOffered(session, 'a second window while the recovery is open in the first');
    assert(draftFiles(h).includes('Delta text</q>'), 'the second window removed the draft');
    await h.crash();
    await sleep(STALE_MS);

    session = await h.session();
    await waitOffered(session, 1);
    await openRecovered(session);
    await restoreDraft(session, 'Delta text');
    step('recovered again after a second crash, and "Restore XML" works');
  },
};
