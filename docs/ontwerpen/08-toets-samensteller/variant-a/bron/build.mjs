// Builds ../index.html: shell.html + the ADR 0031 tokens + the engine of packages/qti-model (bundled with rolldown:
// item sessions, test environment, outcome processing, conditions, seeded random, validation) + fn.js (the step-4
// formula notation), flow.js (stand-in test walk) and app.js + the samples. `--check` fails when ../index.html differs.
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
const engine = (await bundle.generate({ format: 'iife', name: 'QtiE', minify: true })).output[0].code;
const samples = { 'new-test.xml': read('samples/new-test.xml'), 'big-test.xml': read('samples/big-test.xml'), ...Object.fromEntries(readdirSync(path.join(here, 'samples/items')).sort().map((f) => ['items/' + f, read('samples/items/' + f)])) };
const app = ['fn.js', 'flow.js', 'app.js'].map(read).join('\n')
  .replace("if (typeof module !== 'undefined') module.exports = { FN, GROUPS, parseFormula, printFormula, checkExpr, fits, sayExpr, plainType, FormulaError };", '')
  .replace('/*SAMPLES*/null', JSON.stringify(samples).replace(/</g, '\\u003c'));
const out = read('shell.html').replace('/*TOKENS*/', tokens.trim()) + '<script>\n/* engine of packages/qti-model (MIT), bundled */\n' + engine.replace(/<\/script/g, '<\\/script') + '</script>\n<script>\n' + app + '</script>\n</body>\n</html>\n';
const target = path.join(here, '..', 'index.html');
if (process.argv.includes('--check')) { if (readFileSync(target, 'utf8') !== out) { console.error('index.html differs from the sources: run node build.mjs'); process.exit(1); } console.log('index.html matches the sources'); }
else { writeFileSync(target, out); console.log('wrote ' + path.relative(process.cwd(), target) + ` (${Math.round(out.length / 1024)} kB)`); }
