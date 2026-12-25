/**
 * The Content-Security-Policy of the web app (ADR 0071, the CSP of the web app). The same rules as
 * the app window on desktop (`app.security.csp` in `apps/desktop/src-tauri/tauri.conf.json`)
 * wherever the platform allows it:
 * - `img-src` and `media-src` also allow `https:`: media from the internet in an item;
 * - `connect-src` names the app itself instead of the command channel of Tauri;
 * - `frame-src` has no scheme of its own: the frame of a PCI module loads `pci-frame.html` of the
 *   build, which has its own, stricter CSP;
 * - no `frame-ancestors`: a `<meta>` CSP ignores it (CSP3 §6.4.2). A host that can send headers
 *   should send it as `frame-ancestors 'none'`.
 * The build writes it as the first element of `<head>` of `index.html` (`vite.config.ts`).
 */
export const WEB_CSP = [
  "default-src 'self'",
  // Pictures, sound and video from the internet are valid QTI and run no code: the web allows
  // them (lead decision 2026-12-25). Desktop does not (ADR 0071).
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob: https:",
  "style-src 'self' 'unsafe-inline'",
  "connect-src 'self' blob:",
  "frame-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
].join('; ');
