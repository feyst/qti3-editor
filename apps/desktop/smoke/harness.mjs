// The throwaway environment of the desktop smoke test: a temporary HOME, tauri-driver on the virtual
// display, and the helpers to drive the native GTK file dialogs with xdotool.
import { spawn, spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Session, poll } from './webdriver.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const tools = resolve(process.env.QTI3_SMOKE_TOOLS ?? join(here, '.tools'));
export const app = resolve(
  process.env.QTI3_SMOKE_APP ?? join(here, '../src-tauri/target/debug/qti3-editor-desktop'),
);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function checkTools() {
  for (const [what, path] of [
    ['app binary (build it first, see README.md)', app],
    ['tauri-driver', join(tools, 'bin/tauri-driver')],
    ['WebKitWebDriver', join(tools, 'bin/WebKitWebDriver')],
    ['xdotool', join(tools, 'bin/xdotool')],
  ]) {
    if (!existsSync(path)) throw new Error(`Missing ${what}: ${path}`);
  }
  if (!process.env.DISPLAY) throw new Error('No DISPLAY: run under xvfb-run -a');
}

export function step(message) {
  console.log(`  ok: ${message}`);
}

export function assert(condition, message) {
  if (!condition) throw new Error(message);
}

export const files = (dir) => (existsSync(dir) ? readdirSync(dir) : []);

/** Files of all recovery copies (meta.json, package.*.zip, intermediates.*.json). */
export const recoveryFiles = (dir) => files(dir).flatMap((id) => files(join(dir, id)));

export function unzipText(zip, entry) {
  const r = spawnSync('unzip', ['-p', zip, entry], { encoding: 'utf8' });
  assert(r.status === 0, `unzip ${entry} failed: ${r.stderr}`);
  return r.stdout;
}

const isFree = (port) =>
  new Promise((done) => {
    const server = createServer();
    server.once('error', () => done(false));
    server.listen(port, '127.0.0.1', () => server.close(() => done(true)));
  });

/**
 * The first of two neighbouring ports that are both free. Below 32768: from there on Linux hands out
 * ports to any outgoing connection, also between this check and the start of the driver.
 */
async function freePorts() {
  for (let i = 0; i < 50; i += 1) {
    const port = 20_000 + Math.floor(Math.random() * 12_000);
    if ((await isFree(port)) && (await isFree(port + 1))) return port;
  }
  throw new Error('No two neighbouring free ports between 20000 and 32000');
}

/** Waits until the display is empty: what is left of an earlier scenario is reported, not inherited. */
export async function cleanDisplay(h) {
  const left = () => [...h.displayWindows()].map(([id, name]) => `${id} "${name}"`);
  const found = left();
  if (found.length === 0) return;
  console.log(`  note: windows left by the previous scenario: ${found.join(', ')}`);
  await poll('an empty display', 15_000, () => left().length === 0);
}

/** One app environment: its own HOME (so its own app-data folder), driver and fake tools in PATH. */
export class Harness {
  constructor(name) {
    this.root = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), `qti3-smoke-${name}-`));
    this.docs = join(this.root, 'Documents');
    this.bin = join(this.root, 'bin');
    mkdirSync(this.docs);
    mkdirSync(this.bin);
    this.appData = join(this.root, 'data/org.qti3editor.desktop');
    this.env = {
      ...process.env,
      HOME: this.root,
      XDG_DATA_HOME: join(this.root, 'data'),
      XDG_CONFIG_HOME: join(this.root, 'config'),
      XDG_CACHE_HOME: join(this.root, 'cache'),
      // No session bus: on a CI runner every start of the app waited about 30 s for the desktop
      // portal and the accessibility bus to answer, which took the run past its time limit.
      DBUS_SESSION_BUS_ADDRESS: 'disabled:',
      NO_AT_BRIDGE: '1',
      GSETTINGS_BACKEND: 'memory',
      LD_LIBRARY_PATH: join(tools, 'lib'),
      // First in PATH: stand-ins for programs the app starts (see fakeProgram).
      PATH: `${this.bin}:${process.env.PATH}`,
      // The app must open on the Xvfb display, not on a Wayland session (WSLg) if there is one.
      GDK_BACKEND: 'x11',
      WAYLAND_DISPLAY: '',
      WEBKIT_DISABLE_COMPOSITING_MODE: '1',
      // No session bus: on a CI runner the app waited 30 s at every start for desktop services (portal,
      // accessibility) that never come up there.
      DBUS_SESSION_BUS_ADDRESS: 'disabled:',
      NO_AT_BRIDGE: '1',
    };
    this.driver = null;
  }

  /** A program that writes its arguments (one per line) to `<name>.args` in the temporary folder and exits. */
  fakeProgram(name) {
    const log = join(this.root, `${name}.args`);
    writeFileSync(join(this.bin, name), `#!/bin/sh\nprintf '%s\\n' "$@" >> '${log}'\n`);
    chmodSync(join(this.bin, name), 0o755);
    return log;
  }

  async start() {
    // Own process group and ports: stop() ends the driver, the native driver and the app together, and a
    // leftover of an earlier run cannot take the port.
    this.port = await freePorts();
    this.driver = spawn(
      join(tools, 'bin/tauri-driver'),
      [
        '--port',
        String(this.port),
        '--native-port',
        String(this.port + 1),
        '--native-driver',
        join(tools, 'bin/WebKitWebDriver'),
      ],
      { env: this.env, stdio: 'inherit', detached: true },
    );
    await sleep(1500);
  }

  /** Starts the app. It waits for the Start tab. */
  async session() {
    const session = await Session.create(`http://127.0.0.1:${this.port}`, app);
    await session.waitFor('[data-start-tile="item"]', 60_000);
    // Content-Security-Policy violations of the page (the console of WebKitGTK is out of reach of WebDriver).
    await session.script(`
      window.__csp = [];
      document.addEventListener('securitypolicyviolation', (e) =>
        window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
      window.addEventListener('error', (e) => window.__csp.push('error: ' + e.message));`);
    return session;
  }

  /** The processes of the app of this environment (its own HOME), not those of another run. */
  appPids() {
    const binary = realpathSync(app);
    return readdirSync('/proc')
      .filter((pid) => /^\d+$/.test(pid))
      .filter((pid) => {
        try {
          return (
            readlinkSync(`/proc/${pid}/exe`) === binary &&
            readFileSync(`/proc/${pid}/environ`, 'utf8').split('\0').includes(`HOME=${this.root}`)
          );
        } catch {
          return false;
        }
      })
      .map(Number);
  }

  stopDriver() {
    if (this.driver?.pid) {
      try {
        process.kill(-this.driver.pid, 'SIGKILL');
      } catch {
        // already gone
      }
    }
    this.driver = null;
  }

  /** The machine stops: the app gets no chance to tidy up. Starts a new driver for the next session. */
  async crash() {
    for (const pid of this.appPids()) process.kill(pid, 'SIGKILL');
    this.stopDriver();
    await this.restart();
  }

  async restart() {
    this.stopDriver();
    await sleep(500);
    await this.start();
  }

  stop(keep) {
    // A scenario may end with the app still open (Cancel on Exit): do not count on the driver taking it along.
    for (const pid of this.appPids()) {
      try {
        process.kill(pid, 'SIGKILL');
      } catch {
        // already gone
      }
    }
    this.stopDriver();
    if (keep) console.error(`Kept ${this.root}`);
    else rmSync(this.root, { recursive: true, force: true });
  }

  xdotool(...args) {
    return spawnSync(join(tools, 'bin/xdotool'), args, { env: this.env, encoding: 'utf8' }).stdout;
  }

  /** The close button of the title bar of window `id`. */
  closeButton(id) {
    const open = this.windows();
    assert(open.has(id), `close button: ${id} is not a window of the app`);
    // The title begins with "• " when the window has unsaved work: what the app knew at the click.
    this.lastClose = `${id} "${open.get(id)}" of ${[...open].map(([w, name]) => `${w} "${name}"`).join(', ')} at ${new Date().toISOString()}`;
    const r = spawnSync('python3', ['-I', join(here, 'wmclose.py'), id], {
      env: this.env,
      encoding: 'utf8',
    });
    assert(r.status === 0, `close button failed: ${r.stderr}`);
  }

  mapped(id) {
    return /Map State: IsViewable/.test(
      spawnSync('xwininfo', ['-id', id], { encoding: 'utf8' }).stdout,
    );
  }

  /**
   * The windows and dialogs of the app of this environment (id to name). The display is shared by all
   * scenarios, so a window of an earlier one must not be taken for ours.
   */
  windows() {
    const pids = new Set(this.appPids());
    return new Map(
      [...this.displayWindows()].filter(([id]) =>
        pids.has(Number(this.xdotool('getwindowpid', id).trim())),
      ),
    );
  }

  /** All top-level X windows on the display that are big enough to be a window or a dialog. */
  displayWindows() {
    const tree = spawnSync('xwininfo', ['-root', '-tree'], { encoding: 'utf8' }).stdout;
    const found = new Map();
    for (const m of tree.matchAll(/^ {5}(0x[0-9a-f]+) "([^"]+)":.*? (\d+)x(\d+)\+/gm)) {
      if (Number(m[3]) > 100 && Number(m[4]) > 100 && this.mapped(m[1])) found.set(m[1], m[2]);
    }
    return found;
  }

  /** Runs `trigger` and waits for the native window (file chooser, message box) it opens. */
  async nativeDialog(trigger) {
    const before = this.windows();
    await trigger();
    const dialog = await poll('the native file dialog', 30_000, () => {
      for (const [id, name] of this.windows()) if (!before.has(id)) return { id, name };
      return null;
    });
    step(`native dialog "${dialog.name}"`);
    this.xdotool('windowfocus', '--sync', dialog.id);
    await sleep(500);
    return dialog;
  }

  /** Presses a key in a native window and waits until it is gone. */
  async dismiss(dialog, key) {
    this.xdotool('key', key);
    await poll(`the native dialog "${dialog.name}" to close`, 10_000, () =>
      this.windows().has(dialog.id) ? null : true,
    );
  }

  /** Runs `trigger`, waits for the native file dialog it opens, and types `path` into it. */
  async chooseFile(trigger, path, { folder = false } = {}) {
    const dialog = await this.nativeDialog(trigger);
    if (folder) {
      // The folder chooser starts in Recent, where it cannot enter a typed folder: go to Home first (the
      // sidebar entry, the dialog sits at 0,0), where it can.
      this.xdotool('mousemove', '57', '60', 'click', '1');
      await sleep(1500);
    }
    this.xdotool('key', '--delay', '100', 'ctrl+l');
    await sleep(500);
    this.xdotool('type', '--delay', '20', path);
    await sleep(500);
    // The entry completes a name as selected text while one types ("Pack" becomes "Pack/items"): delete that.
    if (folder) this.xdotool('key', 'Delete');
    this.xdotool('key', 'Return');
    if (folder) {
      // A folder chooser enters the typed folder first; a second Return chooses it.
      for (let i = 0; i < 3; i += 1) {
        await sleep(1000);
        if (!this.windows().has(dialog.id)) break;
        // Delete: the entry completes the name of the only item in the folder ("items/") as selected text.
        this.xdotool('key', 'Delete');
        this.xdotool('key', 'Return');
      }
    }
    return dialog;
  }
}

export { Session, poll };
