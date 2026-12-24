// ADR 0071: a PCI module runs in a sandboxed frame with a CSP that loads nothing. Spec: info§5.77
// (qti-portable-custom-interaction: the module is code of the package); impl§3.7.12 (modules).
import { describe, expect, it } from 'vitest';
import { loadPreviewRenderer } from './renderer';
import {
  moduleDataUrl,
  PCI_ELEMENTS,
  PCI_FRAME_CSP,
  pciForPlayer,
  pciSandboxReady,
  sandboxPciFrames,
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
