// Builds ../index.html: head.html (CSS of step 11 variant A, ADR 0031) + the tokens + body.html + fn.js (step-4 formula
// notation) + app.js + the four sample items. `--check` fails when ../index.html differs from the sources.
import { readFileSync, writeFileSync, copyFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(path.join(here, f), 'utf8');
copyFileSync(path.join(here, '../../00b-visuele-herziening/definitief/tokens.json'), path.join(here, 'src/tokens/tokens.json'));
execFileSync('node', [path.join(here, 'scripts/build-tokens.mjs')], { stdio: 'ignore' });
const tokens = read('src/tokens/tokens.css').replace(/@font-face\s*\{[^}]*\}\s*/g, '');
const samples = Object.fromEntries(readdirSync(path.join(here, 'samples')).sort().map((f) => [f.replace('.xml', ''), read('samples/' + f)]));
const app = ['fn.js', 'app.js'].map(read).join('\n')
  .replace("if (typeof module !== 'undefined') module.exports = { FN, GROUPS, parseFormula, printFormula, checkExpr, fits, sayExpr, plainType, FormulaError };", '')
  .replace('/*SAMPLES*/null', JSON.stringify(samples).replace(/</g, '\\u003c'));
const out = read('head.html').replace('/*TOKENS*/', tokens.trim()) + read('body.html') + '<script>\n' + app + '</script>\n</body>\n</html>\n';
const target = path.join(here, '..', 'index.html');
if (process.argv.includes('--check')) { if (readFileSync(target, 'utf8') !== out) { console.error('index.html differs from the sources: run node build.mjs'); process.exit(1); } console.log('index.html matches the sources'); }
else { writeFileSync(target, out); console.log(`wrote index.html (${Math.round(out.length / 1024)} kB)`); }
