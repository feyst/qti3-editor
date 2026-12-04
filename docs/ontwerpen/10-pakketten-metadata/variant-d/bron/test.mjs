// Runs every run*.mjs in Chromium and WebKit, then validates all XML they wrote (libxml2 + Xerces).
// Usage (from anywhere in the repo): node docs/ontwerpen/10-pakketten-metadata/variant-d/bron/test.mjs [chromium|webkit]
// A run passes when every script prints "BODY 0" (focus never on body), no check failed (○), every axe state is
// clean, there are no page errors, and both validators say "0 invalid".
import { spawnSync } from 'node:child_process';
import { readdirSync, mkdtempSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { here, validate } from './lib.mjs';

const engines = process.argv[2] ? [process.argv[2]] : ['chromium', 'webkit'];
const scripts = readdirSync(here).filter((f) => /^run.*\.mjs$/.test(f)).sort();
const out = mkdtempSync(path.join(os.tmpdir(), 'qte-proto-'));
let fail = 0;
for (const e of engines) for (const s of scripts) {
  const r = spawnSync('node', [path.join(here, s), e], { env: { ...process.env, OUT: out }, encoding: 'utf8', timeout: 600000 });
  const txt = (r.stdout || '') + (r.stderr || '');
  const lines = txt.split('\n');
  const checks = lines.filter((l) => /^\s+✓ /.test(l)).length;
  const bad = r.status !== 0 || !/BODY[^\d\n]*0\b/.test(txt) || lines.some((l) => /^○/.test(l)) || lines.some((l) => /^AXE [^:]*: (?!clean)/.test(l)) || /errors:? [1-9]/.test(txt);
  if (bad) fail++;
  console.log(`${bad ? 'FAIL' : 'ok  '} ${e.padEnd(8)} ${s}  (${checks} checks, ${lines.filter((l) => l.startsWith('AXE')).length} axe states)`);
  if (bad) console.log(lines.filter((l) => /BODY|○|AXE (?!.*clean)|rror|^\s+at /.test(l)).slice(0, 20).join('\n'));
}
const xml = [];
(function walk(d) { for (const f of readdirSync(d, { withFileTypes: true })) { if (f.isDirectory()) walk(path.join(d, f.name)); else if (f.name.endsWith('.xml')) xml.push(path.join(d, f.name)); } })(out);
const v = xml.length ? validate(xml) : ['no XML written'];
v.forEach((l) => console.log(l)); if (!xml.length || v.some((l) => !/ 0 invalid/.test(l))) fail++;
console.log(`${xml.length} XML file(s) in ${out}`);
process.exit(fail ? 1 : 0);
