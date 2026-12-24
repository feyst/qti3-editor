// What a user does in the app, shared by the scenarios.
import { poll } from './webdriver.mjs';

export const bodyText = (session) => session.script('return document.body.innerText');
export const documentText = (session) =>
  session.script('return document.querySelector("[role=document]")?.innerText ?? ""');

export async function newItem(session) {
  await session.click(await session.waitFor('[data-start-tile="item"]'));
  await session.waitFor('[role="document"]');
}

/** Alt+Q, the command search: the first command that matches wins. */
export async function runCommand(session, query) {
  await session.chord(['Alt'], 'q');
  await session.keys(query);
  await poll(`a command for "${query}"`, 10_000, () => session.exists('[role="option"]'));
  await session.press('Enter');
}

/** poll() that says what the page showed when it gave up. */
export async function pollPage(session, what, ms, fn) {
  try {
    return await poll(what, ms, fn);
  } catch (error) {
    const page = (await bodyText(session).catch(() => '')).replace(/\s+/g, ' ');
    throw new Error(`${error.message}\nThe page says (end): ${page.slice(-500)}`);
  }
}

export const savedStatus = (session) => async () => /Saved \d\d:\d\d/.test(await bodyText(session));
