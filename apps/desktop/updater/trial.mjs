// The proof that an installed app updates itself (updater-trial.yml, Windows): starts the installed old
// version, waits for the bar that says there is a newer one, and chooses to install it as a user would.
// The workflow then checks that the new version runs.
//
//   node updater/trial.mjs <installed program> <version to wait for> <folder with latest.json and the installer>
import { spawn } from 'node:child_process';
import { createReadStream, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { basename, join } from 'node:path';

const [program, version, folder] = process.argv.slice(2);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

const server = createServer((request, response) => {
  const file = join(folder, basename(decodeURIComponent(request.url ?? '')));
  console.log(`asked for ${request.url}`);
  if (!existsSync(file)) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200);
  createReadStream(file).pipe(response);
}).listen(8123, '127.0.0.1');

const app = spawn(program, [], {
  detached: true,
  stdio: 'ignore',
  env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=9222' },
});
let ended = false;
app.on('exit', () => (ended = true));

/** Runs an expression in the page of the app, over the DevTools protocol of WebView2. */
async function evaluate(expression) {
  const pages = await (await fetch('http://127.0.0.1:9222/json')).json();
  const page = pages.find((p) => p.type === 'page');
  if (!page) throw new Error('no page yet');
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  try {
    return await new Promise((done, fail) => {
      socket.onerror = () => fail(new Error('no connection to the page'));
      socket.onopen = () =>
        socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression } }));
      socket.onmessage = (event) => done(JSON.parse(event.data).result?.result?.value);
    });
  } finally {
    socket.close();
  }
}

async function until(what, seconds, check) {
  for (let i = 0; i < seconds; i += 1) {
    if (await check().catch(() => false)) {
      console.log(`ok: ${what}`);
      return;
    }
    await sleep(1000);
  }
  const text = await evaluate('document.body.innerText').catch(String);
  throw new Error(`Waited ${seconds} s for: ${what}. The page says:\n${text}`);
}

const press = (label) =>
  evaluate(`(() => {
    const button = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === ${JSON.stringify(label)});
    button?.click();
    return Boolean(button);
  })()`);

await until(`the bar offers version ${version}`, 90, () =>
  evaluate(
    `Boolean(document.querySelector('.qe-infobar')?.textContent.includes(${JSON.stringify(version)}))`,
  ),
);
await until('Show update', 10, () => press('Show update'));
await until('Install and restart', 30, () => press('Install and restart'));
await until('the old version closed', 120, async () => ended);
server.close();
server.closeAllConnections();
process.exit(0);
