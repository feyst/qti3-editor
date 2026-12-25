// ADR 0071: a PCI module runs in a sandboxed frame with a CSP that loads nothing. Spec: info§5.77
// (qti-portable-custom-interaction: the module is code of the package); impl§3.7.12 (modules).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadPreviewRenderer } from './renderer';
import {
  moduleDataUrl,
  PCI_ELEMENTS,
  PCI_FRAME_CSP,
  PCI_FRAME_SCRIPT,
  PCI_FRAME_WEB_FILE,
  pciForPlayer,
  pciFramePage,
  pciFrameWebPage,
  pciSandboxReady,
  sandboxPciFrames,
  setPciFramePage,
  withFrameCsp,
} from './pciSandbox';

interface FrameElement extends HTMLElement {
  createIframe(): void;
  generateIframeContent(): string;
  responseIdentifier: string;
}

describe('the frames of the Citolab player are sandboxed (real classes)', () => {
  it('every PCI element of the player is wrapped once the renderer loads', async () => {
    await loadPreviewRenderer();
    expect(pciSandboxReady()).toBe(true);
    for (const name of PCI_ELEMENTS) expect(customElements.get(name), name).toBeDefined();
    // Again: nothing is wrapped twice.
    expect(sandboxPciFrames()).toBe(true);
  });

  for (const name of PCI_ELEMENTS) {
    it(`${name}: the frame has the sandbox before it is in the document, and the CSP first in head`, async () => {
      await loadPreviewRenderer();
      // A real element of the player, not in the document: no rendering, no module.
      const host = document.createElement(name) as unknown as FrameElement;
      host.responseIdentifier = 'RESPONSE';
      const seen: (string | null)[] = [];
      const append = host.appendChild.bind(host);
      host.appendChild = <T extends Node>(node: T): T => {
        if (node instanceof HTMLIFrameElement) seen.push(node.getAttribute('sandbox'));
        return append(node);
      };
      const html = host.generateIframeContent();
      const head = html.indexOf('<head>');
      const meta = html.indexOf('Content-Security-Policy');
      expect(head).toBeGreaterThanOrEqual(0);
      expect(meta).toBeGreaterThan(head);
      expect(meta).toBeLessThan(html.indexOf('<script'));
      expect(html.split('Content-Security-Policy')).toHaveLength(2);
      try {
        host.createIframe();
      } catch {
        // The test variant wants more of a real element after the frame is made; the frame is there.
      }
      expect(seen).toEqual(['allow-scripts']);
      const frame = host.querySelector('iframe');
      expect(frame?.getAttribute('sandbox')).toBe('allow-scripts');
      expect(frame?.getAttribute('sandbox')).not.toContain('allow-same-origin');
    });
  }
});

describe('a player without the methods runs no module (fail closed)', () => {
  it('a class without createIframe is refused', () => {
    const registry = {
      get: (name: string) =>
        name === 'qti-portable-custom-interaction'
          ? class extends HTMLElement {
              generateIframeContent(): string {
                return '<html><head></head></html>';
              }
            }
          : undefined,
    } as unknown as CustomElementRegistry;
    expect(sandboxPciFrames(registry)).toBe(false);
    expect(pciSandboxReady()).toBe(false);
  });

  it('an empty registry is refused too', () => {
    expect(sandboxPciFrames({ get: () => undefined } as unknown as CustomElementRegistry)).toBe(
      false,
    );
  });
});

describe('desktop: the frame loads the page of its own scheme (ADR 0071, step 2)', () => {
  afterEach(() => {
    setPciFramePage(null);
  });

  it('the address of the page per system', () => {
    expect(pciFramePage(false)).toBe('qti-pci://localhost/');
    expect(pciFramePage(true)).toBe('http://qti-pci.localhost/');
  });

  it('the CSP of the page (Rust) is the CSP of the frame', () => {
    const rust = readFileSync(
      join(
        dirname(fileURLToPath(import.meta.url)),
        '../../../apps/desktop/src-tauri/src/pci_frame.rs',
      ),
      'utf8',
    );
    expect(rust).toContain(`pub const CSP: &str = "${PCI_FRAME_CSP}";`);
    expect(rust).toContain(`<script>\n${PCI_FRAME_SCRIPT}\n</script>`);
    expect(rust).toContain("data.source !== 'qti-pci-host'");
    expect(rust).toContain("source: 'qti-pci-frame', written: true");
  });

  it('the document goes to the page as a message; the player hears load only once it is written', () => {
    let loads = 0;
    class Player extends HTMLElement {
      createIframe(): void {
        const frame = document.createElement('iframe');
        frame.onload = () => {
          loads += 1;
        };
        frame.srcdoc = this.generateIframeContent();
        this.appendChild(frame);
      }
      generateIframeContent(): string {
        return '<html><head></head><body>player</body></html>';
      }
    }
    customElements.define('qe-test-pci-desktop', Player);
    const registry = {
      get: (name: string) => (name === 'qti-portable-custom-interaction' ? Player : undefined),
    } as unknown as CustomElementRegistry;
    expect(sandboxPciFrames(registry)).toBe(true);
    setPciFramePage('qti-pci://localhost/');
    const host = new Player();
    document.body.appendChild(host);
    host.createIframe();
    const frame = host.querySelector('iframe');
    if (!frame?.contentWindow) throw new Error('no frame');
    expect(frame.getAttribute('sandbox')).toBe('allow-scripts');
    expect(frame.hasAttribute('srcdoc')).toBe(false);
    expect(frame.getAttribute('src')).toBe('qti-pci://localhost/');
    const sent = vi.spyOn(frame.contentWindow, 'postMessage').mockImplementation(() => undefined);
    const from = (source: MessageEventSource | null, data: unknown) => {
      window.dispatchEvent(new MessageEvent('message', { data, source }));
    };
    // Someone else, or a message of another kind: nothing happens.
    from(window, { source: 'qti-pci-frame', ready: true });
    from(frame.contentWindow, { source: 'other', ready: true });
    expect(sent).not.toHaveBeenCalled();
    from(frame.contentWindow, { source: 'qti-pci-frame', ready: true });
    expect(sent).toHaveBeenCalledTimes(1);
    const [message] = sent.mock.calls[0] as [{ source: string; html: string }];
    expect(message.source).toBe('qti-pci-host');
    expect(message.html).toContain('player');
    expect(message.html).toContain('Content-Security-Policy');
    expect(loads).toBe(0);
    from(frame.contentWindow, { source: 'qti-pci-frame', written: true });
    expect(loads).toBe(1);
    // Once: a second "written" does not start the player again.
    from(frame.contentWindow, { source: 'qti-pci-frame', written: true });
    expect(loads).toBe(1);
    host.remove();
  });

  it('on the web nothing moves: the frame keeps its srcdoc', async () => {
    await loadPreviewRenderer();
    expect(sandboxPciFrames()).toBe(true);
    setPciFramePage(null);
    const host = document.createElement(PCI_ELEMENTS[0]) as unknown as FrameElement;
    host.responseIdentifier = 'RESPONSE';
    host.createIframe();
    const frame = host.querySelector('iframe');
    expect(frame?.hasAttribute('srcdoc')).toBe(true);
    expect(frame?.hasAttribute('src')).toBe(false);
  });
});

describe('what the player gets', () => {
  const file = (href: string) =>
    ({
      'a.js': 'data:text/javascript,1',
      'b.js': 'blob:http://app/1',
      'c.js': 'https://example.org/c.js',
    })[href];

  it('without a sandbox only the notice', () => {
    expect(pciForPlayer({ notice: 'n', file }, false)).toEqual({ notice: 'n' });
  });

  it('with a sandbox only data: addresses', () => {
    const pci = pciForPlayer({ notice: 'n', file }, true);
    expect(pci?.file?.('a.js')).toBe('data:text/javascript,1');
    expect(pci?.file?.('b.js')).toBeUndefined();
    expect(pci?.file?.('c.js')).toBeUndefined();
  });

  it('the files next to a module too: only data: addresses', () => {
    const scripts = () => [
      { path: 'a', url: 'data:text/javascript,1' },
      { path: 'b', url: 'blob:http://app/1' },
      { path: 'c', url: 'https://example.org/c.js' },
    ];
    const pci = pciForPlayer({ notice: 'n', file, scripts }, true);
    expect(pci?.scripts?.('a.js')).toEqual([{ path: 'a', url: 'data:text/javascript,1' }]);
    expect(pciForPlayer({ notice: 'n', file, scripts }, false)).toEqual({ notice: 'n' });
  });

  it('nothing asked, nothing changed', () => {
    expect(pciForPlayer({ notice: 'n' }, true)).toEqual({ notice: 'n' });
    expect(pciForPlayer(undefined, true)).toBeUndefined();
  });

  it('a module file as a data: address keeps its text', () => {
    const url = moduleDataUrl('define([], () => "ü%#");');
    expect(url.startsWith('data:text/javascript;charset=utf-8,')).toBe(true);
    expect(decodeURIComponent(url.slice(url.indexOf(',') + 1))).toBe('define([], () => "ü%#");');
  });

  it('the CSP loads nothing and goes in once', () => {
    expect(PCI_FRAME_CSP).toContain("default-src 'none'");
    expect(PCI_FRAME_CSP).toContain("connect-src 'none'");
    const once = withFrameCsp('<html><head><title>x</title></head></html>');
    expect(withFrameCsp(once)).toBe(once);
    expect(once.indexOf('Content-Security-Policy')).toBeLessThan(once.indexOf('<title>'));
  });
});

describe('web: the frame page is a file of the build (ADR 0071, the CSP of the web app)', () => {
  it('impl§3.8.2.2 (a PCI in its own frame): the CSP comes before the script, and the script is that of the desktop page', () => {
    const page = pciFrameWebPage();
    const csp = page.indexOf(
      `<meta http-equiv="Content-Security-Policy" content="${PCI_FRAME_CSP}" />`,
    );
    expect(csp).toBeGreaterThan(0);
    expect(csp).toBeLessThan(page.indexOf('<script>'));
    expect(page).toContain(`<script>\n${PCI_FRAME_SCRIPT}\n</script>`);
    expect(PCI_FRAME_WEB_FILE).toBe('pci-frame.html');
  });
});
