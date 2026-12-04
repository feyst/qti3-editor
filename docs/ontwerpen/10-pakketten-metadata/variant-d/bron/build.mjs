// Builds ../index.html: shell.html (markup, style) + the ADR 0031 tokens + the parser and the rule catalog of
// packages/qti-model (bundled with rolldown) + model.js, app.js + the sample package in samples/.
// Tokens: ../../../00b-visuele-herziening/definitief/tokens.json is copied to src/tokens/ and turned into CSS by
// scripts/build-tokens.mjs (an unchanged copy of packages/ui/scripts/build-tokens.mjs).
// `node build.mjs --check` fails when ../index.html is not what the sources give.
import { readFileSync, writeFileSync, copyFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(path.join(here, f), 'utf8');
let root = here; while (!readdirSync(root).includes('pnpm-workspace.yaml')) root = path.dirname(root);

copyFileSync(path.join(here, '../../../00b-visuele-herziening/definitief/tokens.json'), path.join(here, 'src/tokens/tokens.json'));
execFileSync('node', [path.join(here, 'scripts/build-tokens.mjs')], { stdio: 'ignore' });
const tokens = read('src/tokens/tokens.css').replace(/@font-face\s*\{[^}]*\}\s*/g, '');

const req = createRequire(path.join(root, 'apps/web/package.json'));
const { rolldown } = await import(createRequire(req.resolve('vite')).resolve('rolldown'));
const bundle = await rolldown({ input: path.join(here, 'engine-entry.ts'), logLevel: 'silent' });
const { output } = await bundle.generate({ format: 'iife', name: 'QtiRp', minify: true });
const engine = output[0].code;

const samples = {};
(function walk(d, rel) { for (const f of readdirSync(path.join(here, d), { withFileTypes: true }).sort((x, y) => x.name.localeCompare(y.name))) { if (f.isDirectory()) walk(d + '/' + f.name, rel + f.name + '/'); else if (f.name.endsWith('.xml')) samples[rel + f.name] = read(d + '/' + f.name); } })('samples', '');
const app = ['model.js', 'app.js'].map(read).join('\n').replace('/*SAMPLES*/null', JSON.stringify(samples).replace(/</g, '\\u003c'));
const out = read('shell.html').replace('/*TOKENS*/', tokens.trim()) + '<script>\n/* parser and rule catalog of packages/qti-model (MIT), bundled */\n' + engine.replace(/<\/script/g, '<\\/script') + '</script>\n<script>\n' + app + '</script>\n</body>\n</html>\n';
const target = path.join(here, '..', 'index.html');
if (process.argv.includes('--check')) {
  if (readFileSync(target, 'utf8') !== out) { console.error('index.html differs from the sources: run node build.mjs'); process.exit(1); }
  console.log('index.html matches the sources');
} else { writeFileSync(target, out); console.log('wrote ' + path.relative(process.cwd(), target) + ` (${Math.round(out.length / 1024)} kB)`); }
