// A minimal W3C WebDriver client (fetch only, no dependencies) for the tauri-driver smoke test.
const ELEMENT = 'element-6066-11e4-a52e-4f735466cecf';

export class Session {
  constructor(base, id) {
    this.base = base;
    this.id = id;
  }

  static async create(base, application) {
    const res = await call('POST', `${base}/session`, {
      capabilities: { alwaysMatch: { 'tauri:options': { application } } },
    });
    return new Session(base, res.sessionId);
  }

  cmd(method, path, body) {
    return call(method, `${this.base}/session/${this.id}${path}`, body);
  }

  async find(css) {
    const el = await this.cmd('POST', '/element', { using: 'css selector', value: css });
    return el[ELEMENT];
  }

  async findAll(css) {
    const els = await this.cmd('POST', '/elements', { using: 'css selector', value: css });
    return els.map((e) => e[ELEMENT]);
  }

  /** The first displayed element matching `css` whose text matches the regular expression `pattern`. */
  async findByText(css, pattern) {
    const el = await this.script(
      `const re = new RegExp(arguments[1]);
       return [...document.querySelectorAll(arguments[0])].find(
         (e) => re.test(e.textContent) && e.getClientRects().length > 0) ?? null;`,
      css,
      pattern,
    );
    return el ? el[ELEMENT] : null;
  }

  /** Polls for a displayed element matching `css` whose text matches `pattern`; returns its id. */
  waitForText(css, pattern, timeoutMs = 20_000) {
    return poll(`${css} with text ${pattern}`, timeoutMs, () => this.findByText(css, pattern));
  }

  async exists(css) {
    return (await this.findAll(css)).length > 0;
  }

  /** Polls until `css` matches a displayed element; returns its id. */
  async waitFor(css, timeoutMs = 20_000) {
    return poll(`element ${css}`, timeoutMs, async () => {
      for (const id of await this.findAll(css)) {
        if (await this.cmd('GET', `/element/${id}/displayed`)) return id;
      }
      return null;
    });
  }

  click(id) {
    return this.cmd('POST', `/element/${id}/click`, {});
  }

  text(id) {
    return this.cmd('GET', `/element/${id}/text`);
  }

  /** Types into the focused element (no element id): `text` is typed key by key. */
  keys(text) {
    return this.cmd('POST', '/actions', {
      actions: [
        {
          type: 'key',
          id: 'kbd',
          actions: [...text].flatMap((ch) => [
            { type: 'keyDown', value: ch },
            { type: 'keyUp', value: ch },
          ]),
        },
      ],
    });
  }

  /** A chord such as Ctrl+S: modifiers are held while `key` is pressed. */
  chord(modifiers, key) {
    const mod = { Ctrl: '\uE009', Shift: '\uE008', Alt: '\uE00A' };
    return this.cmd('POST', '/actions', {
      actions: [
        {
          type: 'key',
          id: 'kbd',
          actions: [
            ...modifiers.map((m) => ({ type: 'keyDown', value: mod[m] })),
            { type: 'keyDown', value: key },
            { type: 'keyUp', value: key },
            ...modifiers.reverse().map((m) => ({ type: 'keyUp', value: mod[m] })),
          ],
        },
      ],
    });
  }

  press(key) {
    const keys = { Enter: '\uE007', Escape: '\uE00C', Tab: '\uE004' };
    const value = keys[key] ?? key;
    return this.cmd('POST', '/actions', {
      actions: [
        {
          type: 'key',
          id: 'kbd',
          actions: [
            { type: 'keyDown', value },
            { type: 'keyUp', value },
          ],
        },
      ],
    });
  }

  script(source, ...args) {
    return this.cmd('POST', '/execute/sync', { script: source, args });
  }

  /** The window handles WebDriver knows. */
  handles() {
    return this.cmd('GET', '/window/handles');
  }

  currentHandle() {
    return this.cmd('GET', '/window');
  }

  switchTo(handle) {
    return this.cmd('POST', '/window', { handle });
  }

  /** Closes the window as the user does (the app gets its close request and quits cleanly). */
  closeWindow() {
    return this.cmd('DELETE', '/window').catch(() => {});
  }

  async close() {
    await call('DELETE', `${this.base}/session/${this.id}`).catch(() => {});
  }
}

export async function poll(what, timeoutMs, fn) {
  const end = Date.now() + timeoutMs;
  let last;
  while (Date.now() < end) {
    try {
      const v = await fn();
      if (v) return v;
    } catch (e) {
      last = e;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${what}${last ? `: ${last.message}` : ''}`);
}

async function call(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: { 'content-type': 'application/json' },
    // No command may hang the run.
    signal: AbortSignal.timeout(60_000),
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${url}: ${json.value?.message ?? res.status}`);
  return json.value;
}
