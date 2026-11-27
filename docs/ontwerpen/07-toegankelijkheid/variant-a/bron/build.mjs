// Builds ../index.html: shell.html + the ADR 0031 tokens + app.js + samples/wind.xml + the list of package files
// (../media). Tokens: 00b-visuele-herziening/definitief/tokens.json → src/tokens/ → scripts/build-tokens.mjs (an
// unchanged copy of packages/ui/scripts/build-tokens.mjs). `node build.mjs --check` fails when ../index.html differs.
import { readFileSync, writeFileSync, copyFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(path.join(here, f), 'utf8');
copyFileSync(path.join(here, '../../../00b-visuele-herziening/definitief/tokens.json'), path.join(here, 'src/tokens/tokens.json'));
execFileSync('node', [path.join(here, 'scripts/build-tokens.mjs')], { stdio: 'ignore' });
const tokens = read('src/tokens/tokens.css').replace(/@font-face\s*\{[^}]*\}\s*/g, '');
const pkg = readdirSync(path.join(here, '..', 'media')).sort().map((f) => 'media/' + f);
const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
const app = read('app.js').replace('/*SAMPLE*/null', json(read('samples/wind.xml'))).replace('/*PKG*/null', json(pkg));
const out = read('shell.html').replace('/*TOKENS*/', tokens.trim()) + '<script>\n' + app + '</script>\n</body>\n</html>\n';
const target = path.join(here, '..', 'index.html');
if (process.argv.includes('--check')) { if (readFileSync(target, 'utf8') !== out) { console.error('index.html differs from the sources: run node build.mjs'); process.exit(1); } console.log('index.html matches the sources'); }
else { writeFileSync(target, out); console.log('wrote ' + path.relative(process.cwd(), target) + ` (${Math.round(out.length / 1024)} kB)`); }
