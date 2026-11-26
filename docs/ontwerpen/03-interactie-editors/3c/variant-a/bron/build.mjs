// Builds ../index.html from shell.html (markup and style), app.js (behaviour) and pizza-shading.xml
// (the "existing" PCI item that File › Open loads; inlined so the page also works from disk).
// `node build.mjs --check` fails when ../index.html is not what the sources give.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(path.join(here, f), 'utf8');
const app = read('app.js').replace('/*PCI_SAMPLE*/null', JSON.stringify(read('pizza-shading.xml')).replace(/</g, '\\u003c'));
const out = read('shell.html') + '<script>\n' + app + '</script>\n</body>\n</html>\n';
const target = path.join(here, '..', 'index.html');
if (process.argv.includes('--check')) {
  if (readFileSync(target, 'utf8') !== out) { console.error('index.html differs from the sources: run node build.mjs'); process.exit(1); }
  console.log('index.html matches the sources');
} else { writeFileSync(target, out); console.log('wrote ' + path.relative(process.cwd(), target)); }
