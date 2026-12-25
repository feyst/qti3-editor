/**
 * PCI modules run in a frame of their own origin (ADR 0071). The Citolab player puts a module in an
 * `iframe` with `srcdoc` and without `sandbox`: such a frame has the origin of the app, so the code
 * of a package could reach its storage and its document. Citolab has no option for that, so its
 * two public methods are wrapped once per page:
 * - `createIframe`: the frame gets `sandbox="allow-scripts"` before it is put in the document;
 * - `generateIframeContent`: the document of the frame starts with a CSP that loads nothing.
 * Player and frame only talk through `postMessage`, which works across origins. The frame loads a
 * page of its own instead of `srcdoc` (`setPciFramePage`): a scheme of its own on desktop, a file of
 * the build on the web.
 * When Citolab no longer has these methods, modules do not run at all (`pciForPlayer`).
 */
import type { PciOptions } from './adapt';

/** The only rights of the frame: scripts, in an opaque origin (no `allow-same-origin`). */
export const PCI_FRAME_SANDBOX = 'allow-scripts';

/** Nothing is loaded from anywhere: the module and its files come as `data:` addresses. */
export const PCI_FRAME_CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline' data:",
  "style-src 'unsafe-inline' data:",
  'img-src data:',
  'font-src data:',
  'media-src data:',
  "connect-src 'none'",
  "form-action 'none'",
].join('; ');

const CSP_META = `<meta http-equiv="Content-Security-Policy" content="${PCI_FRAME_CSP}" />`;
const MARK = '__qePciSandbox';

/** The elements of the player that run a module in a frame. */
export const PCI_ELEMENTS = [
  'qti-portable-custom-interaction',
  'qti-portable-custom-interaction-test',
] as const;

interface FramePrototype {
  createIframe?: (this: HTMLElement) => void;
  generateIframeContent?: (this: HTMLElement) => string;
  [MARK]?: true;
}

/** The CSP as the first element of `<head>` (once; the test variant calls the base method too). */
export function withFrameCsp(html: string): string {
  if (html.includes(CSP_META)) return html;
  const head = /<head(\s[^>]*)?>/i.exec(html);
  if (!head) return `${CSP_META}${html}`;
  const at = head.index + head[0].length;
  return `${html.slice(0, at)}${CSP_META}${html.slice(at)}`;
}

const own = (o: object, key: PropertyKey): boolean => Object.prototype.hasOwnProperty.call(o, key);

/** Wraps the methods `proto` itself defines; the ones it inherits are wrapped on their own class. */
function wrap(proto: FramePrototype): boolean {
  if (own(proto, MARK)) return true;
  const create = proto.createIframe;
  const content = proto.generateIframeContent;
  if (typeof create !== 'function' || typeof content !== 'function') return false;
  if (own(proto, 'generateIframeContent'))
    proto.generateIframeContent = function generateIframeContent(this: HTMLElement): string {
      return withFrameCsp(content.call(this));
    };
  if (own(proto, 'createIframe'))
    proto.createIframe = function createIframe(this: HTMLElement): void {
      // Citolab makes the frame and appends it to the element: the sandbox has to be there first,
      // or the first document of the frame would already have the origin of the app.
      const had = own(this, 'appendChild');
      const previous: unknown = had ? Reflect.get(this, 'appendChild') : undefined;
      const append = this.appendChild.bind(this);
      this.appendChild = <T extends Node>(node: T): T => {
        if (node instanceof HTMLIFrameElement) {
          node.setAttribute('sandbox', PCI_FRAME_SANDBOX);
          if (frameAddress !== null) loadFromFramePage(node, frameAddress);
        }
        return append(node);
      };
      try {
        create.call(this);
      } finally {
        if (had) Reflect.set(this, 'appendChild', previous);
        else delete (this as { appendChild?: unknown }).appendChild;
      }
    };
  Object.defineProperty(proto, MARK, { value: true });
  return true;
}

/** Where the frame loads from instead of `srcdoc`, or null (`srcdoc`, only in unit tests). */
let frameAddress: string | null = null;

/**
 * A `srcdoc` frame takes over the CSP of the app, which blocks the inline scripts of the player and
 * cannot be widened for them. So the frame loads a page of its own, with this CSP, and gets the
 * document of the player as a message. On desktop the page comes from a scheme of its own
 * (`apps/desktop/src-tauri/src/pci_frame.rs`, the CSP as a header, no IPC); on the web it is a file
 * of the build ({@link PCI_FRAME_WEB_FILE}, the CSP as `<meta>`). Both keep the sandbox.
 */
export function setPciFramePage(address: string | null): void {
  frameAddress = address;
}

/** The address of the frame page on desktop: Windows serves a custom scheme over http. */
export const pciFramePage = (windows: boolean): string =>
  windows ? 'http://qti-pci.localhost/' : 'qti-pci://localhost/';

/** The frame page of the web build, next to `index.html` (ADR 0071, the CSP of the web app). */
export const PCI_FRAME_WEB_FILE = 'pci-frame.html';

/**
 * The script of the frame page: only a message from the window that holds the frame, once, is
 * written. The same as in `PAGE` of `pci_frame.rs` (a test compares them).
 */
export const PCI_FRAME_SCRIPT = `(function () {
  var done = false;
  addEventListener('message', function (event) {
    var data = event.data;
    if (done || event.source !== parent || !data || data.source !== 'qti-pci-host' || typeof data.html !== 'string') return;
    done = true;
    document.open();
    document.write(data.html);
    document.close();
    parent.postMessage({ source: 'qti-pci-frame', written: true }, '*');
  });
  parent.postMessage({ source: 'qti-pci-frame', ready: true }, '*');
})();`;

/**
 * The frame page of the web build. Static hosting sends no headers of ours, so the CSP is the
 * first element, before the script; it stays in force after `document.write`.
 */
export const pciFrameWebPage = (): string =>
  `<!doctype html>\n${CSP_META}\n<meta charset="utf-8">\n<title>Custom question</title>\n<script>\n${PCI_FRAME_SCRIPT}\n</script>\n`;

/**
 * Moves the `srcdoc` of the player to the frame page: the page asks for the document, writes it and
 * says so, and only then does the player hear that its frame has loaded (it posts the markup and
 * the module on `load`).
 */
function loadFromFramePage(frame: HTMLIFrameElement, address: string): void {
  const html = frame.srcdoc;
  const loaded = frame.onload;
  frame.removeAttribute('srcdoc');
  frame.onload = null;
  const listen = (event: MessageEvent): void => {
    if (event.source === null || event.source !== frame.contentWindow) return;
    const data = event.data as { source?: unknown; ready?: unknown; written?: unknown } | null;
    if (!data || data.source !== 'qti-pci-frame') return;
    if (data.ready === true)
      // The frame has an opaque origin: it cannot be named as the target.
      frame.contentWindow.postMessage({ source: 'qti-pci-host', html }, '*');
    else if (data.written === true) {
      window.removeEventListener('message', listen);
      loaded?.call(frame, new Event('load'));
    }
  };
  window.addEventListener('message', listen);
  frame.src = address;
}

let ready = false;

/**
 * Wraps the PCI elements of the player that are registered in `registry`. True when every one of
 * them runs its module in a sandbox; false when one could not be wrapped (then no module runs).
 */
export function sandboxPciFrames(registry: CustomElementRegistry = customElements): boolean {
  let ok = true;
  let found = false;
  for (const name of PCI_ELEMENTS) {
    const ctor = registry.get(name);
    if (!ctor) continue;
    found = true;
    // From the base class up: the test variant extends it and calls its methods through `super`.
    const chain: FramePrototype[] = [];
    for (
      let proto = ctor.prototype as FramePrototype | null;
      proto && proto !== HTMLElement.prototype;
      proto = Object.getPrototypeOf(proto) as FramePrototype | null
    )
      if (own(proto, 'createIframe') || own(proto, 'generateIframeContent')) chain.unshift(proto);
    if (chain.length === 0 || !chain.every(wrap)) ok = false;
  }
  ready = found && ok;
  return ready;
}

/** Whether modules may run: the frames of the player are sandboxed. */
export const pciSandboxReady = (): boolean => ready;

/**
 * The PCI options as the player gets them: without a sandbox nothing runs, and a module is only
 * loaded from a `data:` address (an address of the app or of the internet would be fetched).
 */
export function pciForPlayer(
  pci: PciOptions | undefined,
  sandboxed = ready,
): PciOptions | undefined {
  if (!pci?.file) return pci;
  if (!sandboxed) return { notice: pci.notice };
  const { file, scripts } = pci;
  const inFrame = (url: string | undefined) => url?.startsWith('data:') === true;
  return {
    ...pci,
    file: (href) => {
      const url = file(href);
      return inFrame(url) ? url : undefined;
    },
    ...(scripts
      ? { scripts: (href: string) => scripts(href).filter((script) => inFrame(script.url)) }
      : {}),
  };
}

/** A module file as the frame can load it: the text as a `data:` address. */
export const moduleDataUrl = (text: string): string =>
  `data:text/javascript;charset=utf-8,${encodeURIComponent(text)}`;
