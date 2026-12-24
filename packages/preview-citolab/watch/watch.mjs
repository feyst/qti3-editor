// Runs the case of every Citolab issue in a bare page (the npm build of @citolab/qti-components),
// in Chromium and WebKit, and says per issue whether it is still open or fixed. It compares that with
// `status.json` and exits with 1 when something changed, so a new `next` shows its news in one run.
//
//   node packages/preview-citolab/watch/watch.mjs             the installed version
//   node packages/preview-citolab/watch/watch.mjs --next      the newest `next` from npm, in a temp dir
//   node packages/preview-citolab/watch/watch.mjs --lib DIR   a package directory of your own
//   node packages/preview-citolab/watch/watch.mjs --check-release   one line: is there a new `latest` or `next`?
//   --only ID   run one case; --show   print what the page returned per case
//   add --update to write the outcome to status.json
import { execFileSync } from 'node:child_process';
import {
  createReadStream,
  existsSync,
  mkdtempSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cases } from './cases.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../../..');
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const option = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);

if (flag('--check-release')) {
  // Only the public dist-tags of the package, nothing about this project is sent.
  const statusFile = join(here, 'status.json');
  const status = JSON.parse(readFileSync(statusFile, 'utf8'));
  const seen = status.release ?? {};
  const response = await fetch(
    'https://registry.npmjs.org/-/package/@citolab/qti-components/dist-tags',
  );
  if (!response.ok) {
    console.log(`release check failed: npm answered ${String(response.status)}`);
    process.exit(2);
  }
  const tags = await response.json();
  const news = ['latest', 'next']
    .filter((t) => tags[t] !== seen[t])
    .map((t) => `${t} ${seen[t] ?? 'unknown'} -> ${tags[t]}`);
  if (news.length === 0) {
    console.log(
      `no new release: latest ${tags.latest}, next ${tags.next} (as seen in status.json)`,
    );
  } else {
    console.log(
      `NEW RELEASE: ${news.join('; ')}. Run: node packages/preview-citolab/watch/watch.mjs --next`,
    );
    if (flag('--update')) {
      status.release = { latest: tags.latest, next: tags.next };
      writeFileSync(statusFile, `${JSON.stringify(status, null, 2)}\n`);
      console.log('status.json: release updated.');
    } else process.exitCode = 1;
  }
  process.exit(process.exitCode ?? 0);
}

const only = option('--only');
let lib = option('--lib');
if (flag('--next')) {
  const dir = mkdtempSync(join(tmpdir(), 'citolab-next-'));
  execFileSync(
    'npm',
    ['install', '--prefix', dir, '--no-save', '--ignore-scripts', '@citolab/qti-components@next'],
    { stdio: 'inherit' },
  );
  lib = join(dir, 'node_modules/@citolab/qti-components');
}
lib ??= dirname(
  createRequire(join(here, '../package.json')).resolve('@citolab/qti-components/package.json'),
);
const version = JSON.parse(readFileSync(join(lib, 'package.json'), 'utf8')).version;

const playwright = await import(
  pathToFileURL(createRequire(join(repo, 'apps/web/package.json')).resolve('@playwright/test')).href
);
const { chromium, webkit } = playwright.default ?? playwright;

const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.xml': 'application/xml',
};
const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x').pathname;
  const file =
    url === '/'
      ? join(here, 'page.html')
      : url.startsWith('/lib/')
        ? join(lib, url.slice(5))
        : url.startsWith('/items/')
          ? join(here, 'items', url.slice(7))
          : null;
  if (!file || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
}).listen(0);
const port = server.address().port;

/** id -> { chromium, webkit } -> 'open' | 'fixed' | 'error: ...' */
const outcome = {};
for (const [name, type] of [
  ['chromium', chromium],
  ['webkit', webkit],
]) {
  const browser = await type.launch();
  for (const c of cases) {
    if (only && c.id !== only) continue;
    if (c.chromium && name !== 'chromium') continue;
    const page = await browser.newPage();
    try {
      await page.goto(`http://localhost:${port}/`);
      await page.waitForFunction(() => window.ready === true);
      const xml = readFileSync(join(here, 'items', c.file), 'utf8');
      let result = c.stimulus
        ? await page.evaluate((x) => window.runStimulus(x), xml)
        : c.walk
          ? await page.evaluate(([x, o]) => window.walkTest(x, o), [xml, c.walk])
          : c.test
            ? await page.evaluate((x) => window.runTest(x), xml)
            : await page.evaluate(
                ([x, o]) => window.run(x, o),
                [xml, { answers: c.answers ?? {}, score: c.score ?? true, view: c.view ?? null }],
              );
      // What only the accessibility tree or the keyboard can tell.
      if (c.probe) result = { ...result, ...(await c.probe(page)) };
      if (flag('--show')) console.log(`${name} ${c.id}: ${JSON.stringify(result)}`);
      (outcome[c.id] ??= {})[name] = c.fixed(result) ? 'fixed' : 'open';
    } catch (e) {
      (outcome[c.id] ??= {})[name] = `error: ${String(e).split('\n')[0]}`;
    } finally {
      await page.close();
    }
  }
  await browser.close();
}
server.close();

const statusFile = join(here, 'status.json');
const before = existsSync(statusFile)
  ? JSON.parse(readFileSync(statusFile, 'utf8'))
  : { version: null, issues: {} };
const now = {};
for (const c of cases.filter((x) => !only || x.id === only)) {
  const o = outcome[c.id];
  now[c.id] =
    c.chromium || o.chromium === o.webkit
      ? o.chromium
      : `differs (chromium ${o.chromium}, webkit ${o.webkit})`;
}
console.log(`@citolab/qti-components ${version} (status.json: ${before.version ?? 'none'})\n`);
let changed = 0;
for (const c of cases.filter((x) => !only || x.id === only)) {
  const was = before.issues[c.id];
  const mark = was === undefined ? 'new' : was === now[c.id] ? '' : `CHANGED from ${was}`;
  if (mark) changed += 1;
  console.log(`${c.id.padEnd(9)} ${now[c.id].padEnd(8)} ${c.title} (${c.spec}) ${mark}`);
}
if (flag('--update') && !only) {
  writeFileSync(
    statusFile,
    `${JSON.stringify({ version, issues: now, release: before.release }, null, 2)}\n`,
  );
  console.log(`\nstatus.json written for ${version}.`);
} else if (changed > 0) {
  console.log(
    `\n${String(changed)} issue(s) changed since ${before.version ?? 'the start'}. Read the list, update the issues and run with --update.`,
  );
  process.exitCode = 1;
}
