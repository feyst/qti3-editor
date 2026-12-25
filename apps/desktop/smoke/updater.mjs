// Help > Check for updates… (ADR 0004, docs/release.md). Only a build with the Cargo feature `updater`
// has it. Set QTI3_SMOKE_UPDATER=on when QTI3_SMOKE_APP is such a build; otherwise the scenario checks
// that the item is not there.
import { assert, step } from './harness.mjs';
import { bodyText, newItem, pollPage } from './app.mjs';

const ITEM = /^\s*Check for updates…/;

/** The texts of the items in the open Help menu. */
async function helpItems(session) {
  await session.click(await session.waitFor('[role="menubar"] [data-title-id="help"]'));
  await session.waitFor('[role="menu"] [role="menuitem"]');
  return session.script(
    `return [...document.querySelectorAll('[role="menu"] [role="menuitem"]')]
       .filter((e) => e.getClientRects().length > 0)
       .map((e) => e.textContent.trim());`,
  );
}

export const updaterScenarios = {
  async 'updater-menu'(h) {
    const withUpdater = process.env.QTI3_SMOKE_UPDATER === 'on';
    const session = await h.session();
    await newItem(session);
    const flag = await session.script('return window.__QTI3_UPDATER__ === true');
    assert(flag === withUpdater, `window.__QTI3_UPDATER__ is ${flag}, wanted ${withUpdater}`);
    const items = await helpItems(session);
    const has = items.some((text) => ITEM.test(text));
    assert(
      has === withUpdater,
      `Help has ${has ? '' : 'no '}"Check for updates…" (items: ${items.join(' | ')})`,
    );
    step(`Help ${has ? 'has' : 'has no'} "Check for updates…"; the flag is ${flag}`);
    if (!withUpdater) {
      await session.close();
      return;
    }

    await session.click(await session.waitForText('[role="menu"] [role="menuitem"]', ITEM.source));
    await session.waitForText('[role="dialog"]', 'Check for updates');
    step('the window Check for updates opened');
    // The build has the placeholder endpoint of tauri.updater.conf.json: the check fails, the app stays.
    await pollPage(session, 'the check to end', 30_000, async () =>
      /Could not check for updates|You have the latest version|is available/.test(
        await bodyText(session),
      ),
    );
    const text = (await bodyText(session)).replace(/\s+/g, ' ');
    step(
      `the check ended: ${text.match(/Could not check for updates[^.]*\.|You have the latest version\.|Version \S+ is available\./)?.[0]}`,
    );
    await session.close();
  },
};
