#!/usr/bin/env node
// License gate (ADR 0003): every installed JS package must carry a license from the allowlist,
// and `@citolab/*` (GPL-3.0-only) is the only GPL package. Reads the package.json files in
// node_modules/.pnpm, so it works offline and sees transitive dependencies. Rust has its own
// gate: apps/desktop/src-tauri/deny.toml (cargo-deny).
//
// SPDX expressions: `A OR B` passes when one side is allowed, `A AND B` when both are.
// Usage: node scripts/check-licenses.mjs [--list]
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const ALLOWED = new Set([
  'MIT',
  'ISC',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'Apache-2.0',
  '0BSD',
  'Unicode-3.0',
  'Zlib',
  'BlueOak-1.0.0', // permissive (minimatch and friends)
  'Python-2.0', // argparse
  'CC0-1.0',
  'MIT-0',
]);
// Reviewed single cases outside the list (MPL-2.0 is allowed only after review, ADR 0003). Each needs a reason.
const REVIEWED = new Map([
  ['caniuse-lite', 'CC-BY-4.0: browser-support data, used at build time only'],
  [
    'axe-core',
    'MPL-2.0: file-level copyleft, GPL-compatible; used by the e2e accessibility tests only, not shipped',
  ],
  ['@axe-core/playwright', 'MPL-2.0: e2e tests only, not shipped'],
  ['lightningcss', 'MPL-2.0: CSS build tool (Vite), not shipped'],
  ['lightningcss-linux-x64-gnu', 'MPL-2.0: platform binary of lightningcss, build only'],
  ['spdx-exceptions', 'CC-BY-3.0: license-id data of a dev dependency, not shipped'],
  ['spdx-ranges', '(MIT AND CC-BY-3.0): dev dependency, not shipped'],
  ['spdx-expression-validate', '(MIT AND CC-BY-3.0): dev dependency, not shipped'],
  ['trusted-types', 'W3C-20150513: type definitions, no runtime code'],
]);
// Spellings of an SPDX id that the packages use.
const ALIASES = new Map([['BSD 3-Clause', 'BSD-3-Clause']]);
// The one explicit GPL exception, and only in the packages ADR 0003 names.
const GPL_PACKAGES = /^@citolab\//;

function licenseOf(pkg) {
  const l = pkg.license ?? pkg.licenses;
  if (typeof l === 'string') return ALIASES.get(l) ?? l;
  if (Array.isArray(l)) return l.map((x) => (typeof x === 'string' ? x : x.type)).join(' OR ');
  if (l && typeof l === 'object') return l.type;
  return undefined;
}

function allowed(expr, name) {
  if (GPL_PACKAGES.test(name) && expr === 'GPL-3.0-only') return true;
  const tokens = expr.replace(/[()]/g, ' ').trim().split(/\s+/);
  // Split on OR first (lowest precedence), then AND.
  const ors = [[]];
  for (const t of tokens) {
    if (t === 'OR') ors.push([]);
    else if (t !== 'AND') ors.at(-1).push(t);
  }
  return ors.some(
    (ands) => ands.length > 0 && ands.every((id) => ALLOWED.has(id.replace(/\+$/, ''))),
  );
}

const store = join(root, 'node_modules/.pnpm');
if (!existsSync(store)) {
  console.error('node_modules/.pnpm not found: run pnpm install first');
  process.exit(2);
}
const seen = new Map();
for (const entry of readdirSync(store)) {
  const modules = join(store, entry, 'node_modules');
  if (!existsSync(modules)) continue;
  for (const dir of readdirSync(modules)) {
    const dirs = dir.startsWith('@')
      ? readdirSync(join(modules, dir)).map((d) => join(dir, d))
      : [dir];
    for (const d of dirs) {
      const file = join(modules, d, 'package.json');
      if (!existsSync(file)) continue;
      let pkg;
      try {
        pkg = JSON.parse(readFileSync(file, 'utf8'));
      } catch {
        continue;
      }
      if (!pkg.name || pkg.name.startsWith('@qti3-editor/')) continue;
      seen.set(`${pkg.name}@${pkg.version}`, { name: pkg.name, license: licenseOf(pkg) });
    }
  }
}

const bad = [];
const counts = new Map();
for (const [id, { name, license }] of seen) {
  counts.set(license ?? 'NONE', (counts.get(license ?? 'NONE') ?? 0) + 1);
  if (license && allowed(license, name)) continue;
  if (REVIEWED.has(name)) continue;
  bad.push(`${id}: ${license ?? 'no license field'}`);
}
if (process.argv.includes('--list'))
  for (const [l, n] of [...counts].sort((a, b) => b[1] - a[1]))
    console.log(String(n).padStart(5), l);
if (bad.length > 0) {
  console.error(
    `License check failed (ADR 0003): ${String(bad.length)} package(s) outside the allowlist`,
  );
  for (const b of bad.sort()) console.error(`  ${b}`);
  process.exit(1);
}
console.log(`License check passed: ${String(seen.size)} packages.`);
