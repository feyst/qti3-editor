import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EXIT_HEARD_MS, realDeps } from './real-deps';

/**
 * A small event bus with the delivery rule of Tauri 2: an `emitTo(label)` reaches the listeners of that
 * window, and every global `listen` as well, whatever window it was meant for. An exit question heard
 * through a global listener would be asked by every window at once, the asking one included.
 */
const bus = vi.hoisted(() => {
  type Handler = (event: { payload: unknown }) => void;
  const listeners: { label: string | null; name: string; handler: Handler }[] = [];
  const state = { current: 'main', windows: ['main', 'window-2', 'window-3'] };
  const add = (label: string | null, name: string, handler: Handler) => {
    listeners.push({ label, name, handler });
    return Promise.resolve(() => undefined);
  };
  const made: { label: string; options: Record<string, unknown> }[] = [];
  class NewWindow {
    constructor(label: string, options: Record<string, unknown>) {
      made.push({ label, options });
    }
    once(name: string, handler: () => void) {
      if (name === 'tauri://created') handler();
      return Promise.resolve(() => undefined);
    }
  }
  return {
    made,
    NewWindow,
    state,
    listeners,
    listen: (name: string, handler: Handler) => add(null, name, handler),
    currentWindow: () => {
      const label = state.current;
      return {
        label,
        listen: (name: string, handler: Handler) => add(label, name, handler),
        destroy: () => Promise.resolve(),
      };
    },
    emitTo: (target: string, name: string, payload: unknown) => {
      for (const l of [...listeners])
        if (l.name === name && (l.label === null || l.label === target)) l.handler({ payload });
      return Promise.resolve();
    },
  };
});

vi.mock('@tauri-apps/api/event', () => ({ listen: bus.listen, emitTo: bus.emitTo }));
const menus = vi.hoisted(() => {
  const created: string[] = [];
  const calls: string[] = [];
  const item = (kind: string) => ({
    new: (options: { id?: string; accelerator?: string }) => {
      if (options.accelerator === 'Nope') return Promise.reject(new Error('unsupported key'));
      created.push(`${kind} ${JSON.stringify({ ...options, items: undefined })}`);
      const call = (name: string) => (value?: boolean) => {
        calls.push(`${name} ${options.id ?? kind} ${String(value)}`);
        return Promise.resolve();
      };
      return Promise.resolve({
        setEnabled: call('enabled'),
        setChecked: call('checked'),
        close: () => Promise.resolve(),
      });
    },
  });
  return { created, calls, item, setAsAppMenu: vi.fn() };
});
vi.mock('@tauri-apps/api/menu', () => ({
  Menu: {
    new: () =>
      Promise.resolve({ setAsAppMenu: menus.setAsAppMenu, close: () => Promise.resolve() }),
  },
  Submenu: menus.item('submenu'),
  MenuItem: menus.item('item'),
  CheckMenuItem: menus.item('check'),
  PredefinedMenuItem: menus.item('predefined'),
}));
vi.mock('@tauri-apps/api/window', () => ({
  getCurrentWindow: bus.currentWindow,
  getAllWindows: () => Promise.resolve(bus.state.windows.map((label) => ({ label }))),
}));
vi.mock('@tauri-apps/api/webviewWindow', () => ({
  getCurrentWebviewWindow: bus.currentWindow,
  WebviewWindow: bus.NewWindow,
}));

/** The app in one window, listening for exit questions. */
async function openWindow(label: string, ok: boolean) {
  bus.state.current = label;
  const deps = realDeps().window;
  const asked = vi.fn(() => {
    return Promise.resolve({ ok, close: false });
  });
  await deps.onExitAsk(asked);
  return { deps, asked };
}

describe('exit events between windows', () => {
  beforeEach(() => {
    bus.listeners.length = 0;
  });

  it('[W-exit] a question for one window reaches no other window, not the asking one either', async () => {
    const main = await openWindow('main', true);
    const second = await openWindow('window-2', true);
    const third = await openWindow('window-3', true);
    bus.state.current = 'main';
    await expect(main.deps.askWindowToClose('window-2')).resolves.toBe(true);
    expect(second.asked).toHaveBeenCalledTimes(1);
    expect(third.asked).not.toHaveBeenCalled();
    expect(main.asked).not.toHaveBeenCalled();
  });

  it('[W-exit] passes a Cancel of the asked window back to the asking one', async () => {
    const main = await openWindow('main', true);
    await openWindow('window-2', false);
    bus.state.current = 'main';
    await expect(main.deps.askWindowToClose('window-2')).resolves.toBe(false);
  });

  it('[W-exit] a window that is still loading and hears nothing does not hold the exit up', async () => {
    vi.useFakeTimers();
    try {
      const main = await openWindow('main', true);
      bus.state.current = 'main';
      // window-2 exists but has no listener yet.
      const answer = vi.fn();
      void main.deps.askWindowToClose('window-2').then(answer);
      await vi.advanceTimersByTimeAsync(EXIT_HEARD_MS - 1);
      expect(answer).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(answer).toHaveBeenCalledWith(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('[W-exit] waits as long as the author needs once the window heard the question', async () => {
    vi.useFakeTimers();
    try {
      const main = await openWindow('main', true);
      bus.state.current = 'window-2';
      let say: (ok: boolean) => void = () => undefined;
      await realDeps().window.onExitAsk(
        () =>
          new Promise((resolve) => {
            say = (ok) => {
              resolve({ ok, close: false });
            };
          }),
      );
      bus.state.current = 'main';
      const answer = vi.fn();
      void main.deps.askWindowToClose('window-2').then(answer);
      await vi.advanceTimersByTimeAsync(EXIT_HEARD_MS * 20);
      expect(answer).not.toHaveBeenCalled();
      bus.state.current = 'window-2';
      say(false);
      await vi.advanceTimersByTimeAsync(0);
      expect(answer).toHaveBeenCalledWith(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('[W-exit] a window whose question fails answers no instead of keeping the exit waiting', async () => {
    const main = await openWindow('main', true);
    bus.state.current = 'window-2';
    await realDeps().window.onExitAsk(() => Promise.reject(new Error('dialog broke')));
    bus.state.current = 'main';
    await expect(main.deps.askWindowToClose('window-2')).resolves.toBe(false);
  });

  it('[A1] opens a new window as large as the one it comes from', async () => {
    vi.stubGlobal('window', { innerWidth: 1280, innerHeight: 800 });
    vi.stubGlobal('document', { title: 'QTI 3 Editor' });
    try {
      await realDeps().window.openWindow('window-9', 'tauri://localhost/');
      expect(bus.made.at(-1)?.options).toMatchObject({ width: 1280, height: 800, minWidth: 800 });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('[W-exit] hears a quit of the system on this window only', async () => {
    const heard = vi.fn();
    bus.state.current = 'window-2';
    await realDeps().window.onExitRequest(heard);
    await bus.emitTo('main', 'qti3-exit-request', null);
    expect(heard).not.toHaveBeenCalled();
    await bus.emitTo('window-2', 'qti3-exit-request', null);
    expect(heard).toHaveBeenCalledOnce();
  });

  const model = (enabled: boolean, checked: boolean) => [
    {
      id: 'app',
      label: 'App',
      items: [
        { id: 'about', label: 'About', role: 'about' as const },
        { id: 'separator-1', label: '', role: 'separator' as const },
        { id: 'cmd:file.save', label: 'Save', accelerator: 'Cmd+S', enabled },
        { id: 'cmd:view.x', label: 'X', checked },
        { id: 'cmd:odd', label: 'Odd', accelerator: 'Nope' },
      ],
    },
  ];

  it('[W-menu] builds the app menu natively, our own items without a handler in the page', async () => {
    menus.created.length = 0;
    menus.setAsAppMenu.mockClear();
    await realDeps().window.setAppMenu(model(true, false), { fresh: true });
    expect(menus.created.sort()).toEqual([
      'check {"id":"cmd:view.x","text":"X","checked":false}',
      'item {"id":"cmd:file.save","text":"Save","enabled":true,"accelerator":"Cmd+S"}',
      // a key the system cannot show is left out, the item stays
      'item {"id":"cmd:odd","text":"Odd"}',
      'predefined {"item":"Separator"}',
      'predefined {"item":{"About":null},"text":"About"}',
      'submenu {"id":"app","text":"App"}',
    ]);
    expect(menus.setAsAppMenu).toHaveBeenCalledOnce();
  });

  it('[W-menu] updates only what differs, and rebuilds when asked or when the items change', async () => {
    const window = realDeps().window;
    await window.setAppMenu(model(true, false), { fresh: true });
    menus.calls.length = 0;
    menus.setAsAppMenu.mockClear();
    await window.setAppMenu(model(false, true), { fresh: false });
    expect(menus.calls).toEqual(['enabled cmd:file.save false', 'checked cmd:view.x true']);
    expect(menus.setAsAppMenu).not.toHaveBeenCalled();
    await window.setAppMenu(model(false, true), { fresh: true });
    await window.setAppMenu([{ id: 'app', label: 'Other', items: [] }], { fresh: false });
    expect(menus.setAsAppMenu).toHaveBeenCalledTimes(2);
  });

  it('[W-menu] hears a command on this window and puts the check mark back', async () => {
    const heard = vi.fn();
    bus.state.current = 'window-2';
    const window = realDeps().window;
    await window.setAppMenu(model(true, true), { fresh: true });
    await window.onMenuCommand(heard);
    menus.calls.length = 0;
    await bus.emitTo('main', 'qti3-menu-command', 'view.x');
    expect(heard).not.toHaveBeenCalled();
    await bus.emitTo('window-2', 'qti3-menu-command', 'view.x');
    expect(heard).toHaveBeenCalledWith('view.x');
    expect(menus.calls).toEqual(['checked cmd:view.x true']);
  });
});
