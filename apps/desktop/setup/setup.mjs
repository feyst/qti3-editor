// Sets up the stores, the signatures and the updates once, from any computer (docs/release.md, ADR 0077).
//
//   pnpm --filter @qti3-editor/desktop setup:release [updater] [appstore] [dmg] [microsoft]
//
// Without a name it asks for each. It can be run again: what is there stays. The private keys go to GitHub
// as secrets and to a folder outside the repository, for a password manager.
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { setUpApple, setUpMicrosoft, setUpUpdater } from './steps.mjs';

const STEPS = {
  updater: 'let downloaded apps update themselves',
  appstore: 'Mac App Store',
  dmg: 'sign the macOS download, so that macOS opens it without a warning',
  microsoft: 'Microsoft Store',
};
const say = (text) => console.log(text);

const folder = join(homedir(), 'qti3-editor-keys');
const files = {
  read: (name) =>
    existsSync(join(folder, name)) ? readFileSync(join(folder, name), 'utf8') : null,
  write(name, content) {
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    const path = join(folder, name);
    writeFileSync(path, content, { mode: 0o600 });
    chmodSync(path, 0o600);
    return path;
  },
  readPath(path, encoding = 'utf8') {
    try {
      return readFileSync(path, encoding);
    } catch {
      return null;
    }
  },
};

function gh(args, input) {
  return execFileSync('gh', args, {
    encoding: 'utf8',
    input: input ?? '',
    stdio: ['pipe', 'pipe', 'pipe'],
    cwd: fileURLToPath(new URL('.', import.meta.url)),
  }).trim();
}

function connectGithub() {
  let repo;
  try {
    repo = gh(['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner']);
  } catch (error) {
    throw new Error(
      `The GitHub command line tool is needed, signed in: https://cli.github.com, then "gh auth login".\n${error.stderr || error.message}`,
    );
  }
  const variables = Object.fromEntries(
    JSON.parse(gh(['variable', 'list', '--repo', repo, '--json', 'name,value'])).map((v) => [
      v.name,
      v.value,
    ]),
  );
  say(`Repository: ${repo}`);
  return {
    variable: (name) => variables[name],
    setVariable(name, value) {
      gh(['variable', 'set', name, '--repo', repo], value);
      variables[name] = value;
      say(`  GitHub variable ${name}`);
    },
    // Over standard input: arguments can be seen by other programs.
    setSecret(name, value) {
      gh(['secret', 'set', name, '--repo', repo], value);
      say(`  GitHub secret ${name}`);
    },
  };
}

function makeUpdaterKey(password) {
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const target = join(folder, 'updater.key');
  const cli = createRequire(import.meta.url).resolve('@tauri-apps/cli/tauri.js');
  execFileSync(
    process.execPath,
    [cli, 'signer', 'generate', '--ci', '--force', '-w', target, '-p', password],
    {
      stdio: 'pipe',
    },
  );
  return { key: readFileSync(target, 'utf8'), publicKey: readFileSync(`${target}.pub`, 'utf8') };
}

async function main() {
  const names = process.argv.slice(2).filter((arg) => arg !== '--');
  const unknown = names.filter((name) => !(name in STEPS));
  if (unknown.length)
    throw new Error(`Unknown: ${unknown.join(', ')}. Choose from ${Object.keys(STEPS).join(', ')}`);

  let hidden = false;
  const output = new Writable({
    write(chunk, _, done) {
      if (!hidden) process.stdout.write(chunk);
      done();
    },
  });
  const terminal = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
  // A file dragged into a terminal comes with quotes, or with backslashes before spaces.
  const clean = (text) => {
    const bare = text.trim().replace(/^(['"])(.*)\1$/, '$2');
    return process.platform === 'win32' ? bare : bare.replace(/\\ /g, ' ');
  };
  const ask = async (question) => clean(await terminal.question(`${question} `));
  const askSecret = async (question) => {
    process.stdout.write(`${question} `);
    hidden = true;
    try {
      return (await terminal.question('')).trim();
    } finally {
      hidden = false;
      process.stdout.write('\n');
    }
  };

  try {
    const github = connectGithub();
    const chosen = new Set(names);
    if (!names.length) {
      for (const [name, what] of Object.entries(STEPS)) {
        if (/^y/i.test(await ask(`Set up: ${what}? (y/n)`))) chosen.add(name);
      }
    }
    const config = JSON.parse(
      readFileSync(new URL('../src-tauri/tauri.conf.json', import.meta.url), 'utf8'),
    );
    const tools = { ask, askSecret, files, github, say, fetch: globalThis.fetch, makeUpdaterKey };
    if (chosen.has('updater')) await setUpUpdater(tools);
    if (chosen.has('appstore') || chosen.has('dmg')) {
      await setUpApple(tools, { appStore: chosen.has('appstore'), dmg: chosen.has('dmg'), config });
    }
    if (chosen.has('microsoft')) await setUpMicrosoft(tools, { config });
    if (existsSync(folder)) {
      say(`\nPut the files in ${folder} in a password manager, then delete the folder. To run this again later, put
the files back first: the certificates belong to apple-signing.key. Without updater.key
and its password, installed apps can never be updated again.`);
    }
  } finally {
    terminal.close();
  }
}

main().catch((error) => {
  console.error(`\nStopped: ${error.message}`);
  process.exitCode = 1;
});
