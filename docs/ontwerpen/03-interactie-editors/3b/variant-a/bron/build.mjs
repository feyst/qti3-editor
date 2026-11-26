// Builds ../index.html from shell.html (markup and style) and app.js (behaviour).
// `node build.mjs --check` fails when ../index.html is not what the sources give.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url));
const out = readFileSync(path.join(here, 'shell.html'), 'utf8') + '<script>\n' + readFileSync(path.join(here, 'app.js'), 'utf8') + '</script>\n</body>\n</html>\n';
const target = path.join(here, '..', 'index.html');
if (process.argv.includes('--check')) {
  if (readFileSync(target, 'utf8') !== out) { console.error('index.html differs from the sources: run node build.mjs'); process.exit(1); }
  console.log('index.html matches the sources');
} else { writeFileSync(target, out); console.log('wrote ' + path.relative(process.cwd(), target)); }
