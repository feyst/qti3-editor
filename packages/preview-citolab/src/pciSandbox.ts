/**
 * PCI modules run in a frame of their own origin (ADR 0071). The Citolab player puts a module in an
 * `iframe` with `srcdoc` and without `sandbox`: such a frame has the origin of the app, so the code
 * of a package could reach its storage and its document. Citolab has no option for that, so its
 * two public methods are wrapped once per page:
 * - `createIframe`: the frame gets `sandbox="allow-scripts"` before it is put in the document;
 * - `generateIframeContent`: the document of the frame starts with a CSP that loads nothing.
 * Player and frame only talk through `postMessage`, which works across origins.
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
        if (node instanceof HTMLIFrameElement) node.setAttribute('sandbox', PCI_FRAME_SANDBOX);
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
  const file = pci.file;
  return {
    ...pci,
    file: (href) => {
      const url = file(href);
      return url?.startsWith('data:') ? url : undefined;
    },
  };
}

/** A module file as the frame can load it: the text as a `data:` address. */
export const moduleDataUrl = (text: string): string =>
  `data:text/javascript;charset=utf-8,${encodeURIComponent(text)}`;
