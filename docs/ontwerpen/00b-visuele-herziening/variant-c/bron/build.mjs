// Builds out/tokens.css from ../tokens.json with the real generator, packages/ui/scripts/build-tokens.mjs,
// without touching packages/ui: the script is read, pointed at this variant's folder and run from out/.
//   node build.mjs
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = new URL('../../../../../', import.meta.url);
const out = new URL('./out/', import.meta.url);
mkdirSync(out, { recursive: true });
copyFileSync(new URL('../tokens.json', import.meta.url), new URL('tokens.json', out));
let src = readFileSync(new URL('packages/ui/scripts/build-tokens.mjs', root), 'utf8');
const marker = "new URL('../src/tokens/', import.meta.url)";
if (!src.includes(marker)) throw new Error('build-tokens.mjs changed: the token folder is no longer where this script expects it');
src = src.replace(marker, `new URL(${JSON.stringify(pathToFileURL(fileURLToPath(out)).href)})`);
// this variant ships no font files: drop the @font-face blocks the generator writes
const gen = new URL('gen.mjs', out);
writeFileSync(gen, src);
const r = spawnSync(process.execPath, [fileURLToPath(gen)], { stdio: 'inherit' });
if (r.status) process.exit(r.status);
const cssFile = new URL('tokens.css', out);
const css = readFileSync(cssFile, 'utf8').replace(/@font-face \{[^}]*\}\n/g, '');
writeFileSync(cssFile, css);
writeFileSync(new URL('../tokens.css', import.meta.url), css.replace('GENERATED from tokens.json by scripts/build-tokens.mjs.', 'GENERATED from tokens.json by packages/ui/scripts/build-tokens.mjs (run through bron/build.mjs).'));
console.log('fonts: @font-face blocks removed (system sans on the page)');
