// Sets up the stores, the signatures and the updates once, from any computer (docs/release.md, ADR 0077).
//
// start.sh gets what this needs and starts it. In a clone with everything installed:
//
//   pnpm --filter @qti3-editor/desktop setup:release [updater] [appstore] [dmg] [microsoft]
//
// Without a name it does the updates, and asks for Apple and Microsoft. It can be run again: what is there stays. The private keys go to GitHub
// as secrets and to a folder outside the repository, for a password manager.
import { execFileSync, spawn } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { setUpApple, setUpMicrosoft, setUpUpdater } from './steps.mjs';

const STEPS = ['updater', 'appstore', 'dmg', 'microsoft'];
const say = (text) => console.log(text);

const folder = join(homedir(), 'qti3-editor-keys');
// WSL is Linux with the browser and the downloads of Windows.
const wsl = process.platform === 'linux' && existsSync('/mnt/c/Windows/explorer.exe');
const wslpath = (flag, path) =>
  execFileSync('wslpath', [flag, path], { encoding: 'utf8', stdio: 'pipe' }).trim();

/** Opens a page in the browser. The page is also on the screen, so it may fail. */
function open(url) {
  const [command, args] = wsl
    ? ['/mnt/c/Windows/explorer.exe', [url]]
    : process.platform === 'darwin'
      ? ['open', [url]]
      : process.platform === 'win32'
        ? ['rundll32', ['url.dll,FileProtocolHandler', url]]
        : ['xdg-open', [url]];
  spawn(command, args, { stdio: 'ignore', detached: true })
    .on('error', () => {})
    .unref();
}

/** The newest file in Downloads with such a name; in WSL also in Downloads of Windows. */
function newestDownload(name) {
  const list = (path) => {
    try {
      return readdirSync(path);
    } catch {
      return [];
    }
  };
  const homes = [homedir(), ...(wsl ? list('/mnt/c/Users').map((u) => `/mnt/c/Users/${u}`) : [])];
  return homes
    .flatMap((home) =>
      list(join(home, 'Downloads')).map((file) => [file, join(home, 'Downloads', file)]),
    )
    .filter(([file]) => name.test(file))
    .map(([, path]) => ({ path, time: statSync(path).mtimeMs }))
    .sort((a, b) => b.time - a.time)[0]?.path;
}

const files = {
  /** What a person types or drags here; in WSL that can be a path of Windows. */
  localPath: (path) => (wsl && /^([a-z]:|\\\\)/i.test(path) ? wslpath('-u', path) : path),
  /** The path as the browser of the person needs it. */
  shownPath: (path) => (wsl ? wslpath('-w', path) : path),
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
  // start.sh works without a clone, so it says which repository.
  let repo = process.env['QTI3_SETUP_REPO'];
  try {
    repo ||= gh(['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner']);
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
  if (names.includes('--check')) {
    say('Everything is there.');
    return;
  }
  const unknown = names.filter((name) => !STEPS.includes(name));
  if (unknown.length)
    throw new Error(`Unknown: ${unknown.join(', ')}. Choose from ${STEPS.join(', ')}`);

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
    const all = !names.length;
    const yes = async (question) => /^y/i.test(await ask(`\n${question} (y/n)`));
    const config = JSON.parse(
      readFileSync(new URL('../src-tauri/tauri.conf.json', import.meta.url), 'utf8'),
    );
    const tools = {
      ask,
      askSecret,
      files,
      github,
      say,
      open,
      newestDownload,
      fetch: globalThis.fetch,
      makeUpdaterKey,
    };
    if (all || names.includes('updater')) await setUpUpdater(tools);
    // One question for both: they need the same account and keys.
    const apple =
      all && (await yes('Set up Apple now, the Mac App Store and the download for macOS?'));
    const appStore = apple || names.includes('appstore');
    const dmg = apple || names.includes('dmg');
    if (appStore || dmg) await setUpApple(tools, { appStore, dmg, config });
    const microsoft = all && (await yes('Set up the Microsoft Store now?'));
    if (microsoft || names.includes('microsoft')) await setUpMicrosoft(tools, { config });
    if (existsSync(folder)) {
      say(`\nPut the files in ${files.shownPath(folder)} in a password manager, then delete the folder. To run this again later, put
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
