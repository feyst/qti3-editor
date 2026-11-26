// Shared helpers for the prototype tests. No absolute paths: everything is found from this file.
// - pw / AxeBuilder: Playwright and axe from apps/web (pnpm install in the repo first)
// - serve(): a static server on docs/, so the page loads tokens.css and images like in a browser
// - OUTDIR: where XML is written (env OUT, otherwise a fresh temp dir)
// - validate(files): spec/tools/validate.mjs (libxml2) and validate-xerces.mjs
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync, mkdtempSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';

export const here = path.dirname(fileURLToPath(import.meta.url));
let r = here; while (!existsSync(path.join(r, 'pnpm-workspace.yaml'))) { const up = path.dirname(r); if (up === r) throw new Error('repo root not found'); r = up; }
export const root = r;
const require = createRequire(path.join(root, 'apps/web/package.json'));
export const pw = require('@playwright/test');
export const { AxeBuilder } = require('@axe-core/playwright');
export const OUTDIR = process.env.OUT || mkdtempSync(path.join(os.tmpdir(), 'qte-proto-'));
mkdirSync(OUTDIR, { recursive: true });

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.wav': 'audio/wav', '.vtt': 'text/vtt', '.xml': 'application/xml' };
export async function serve() {
  const docs = path.join(root, 'docs');
  const server = createServer(async (req, res) => {
    const p = path.join(docs, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!p.startsWith(docs)) { res.writeHead(403); res.end(); return; }
    try { if ((await stat(p)).isFile()) { res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); res.end(await readFile(p)); return; } } catch { /* fall through */ }
    res.writeHead(404); res.end();
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const page = path.relative(docs, path.join(here, '..', 'index.html')).split(path.sep).join('/');
  return { url: `http://127.0.0.1:${server.address().port}/${page}`, close: () => server.close() };
}
export function validate(files) {
  const tools = path.join(root, 'spec/tools');
  return ['validate.mjs', 'validate-xerces.mjs'].map((v) => {
    try { return v + ': ' + execFileSync('node', [path.join(tools, v), ...files], { cwd: tools, encoding: 'utf8' }).trim().split('\n').pop(); }
    catch (e) { return v + ': FAILED\n' + (e.stdout || '') + (e.stderr || ''); }
  });
}
/** W3C Canonical XML 1.0 with comments (libxml2, as the round-trip tests of packages/conformance):
 * attribute order, quote style, empty-element notation and whitespace inside tags no longer matter. */
export async function canonical(xml) {
  const req = createRequire(path.join(root, 'spec/tools/package.json'));
  const { pathToFileURL } = await import('node:url');
  const { validateXML } = await import(pathToFileURL(req.resolve('xmllint-wasm')).href);
  const r = await validateXML({ xml: [{ fileName: 'x.xml', contents: xml }], normalization: 'c14n' });
  return r.normalized;
}
