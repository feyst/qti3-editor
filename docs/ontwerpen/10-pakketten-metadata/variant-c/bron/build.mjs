// Builds ../index.html: shell.html + content packaging and validation of packages/qti-model (bundled with rolldown) + fixtures.js + label.js + core.js + ui.js.
//   node build.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(path.join(here, f), 'utf8');
let root = here; while (!readdirSync(root).includes('pnpm-workspace.yaml')) root = path.dirname(root);
const req = createRequire(path.join(root, 'apps/web/package.json'));
const { rolldown } = await import(createRequire(req.resolve('vite')).resolve('rolldown'));
const bundle = await rolldown({ input: path.join(here, 'engine-entry.ts'), logLevel: 'silent' });
const { output } = await bundle.generate({ format: 'iife', name: 'QtiRp', minify: true });
const engine = output[0].code.replace(/<\/script/g, '<\\/script');
const out = read('shell.html') + '/* engine of packages/qti-model (MIT), bundled */\n' + engine + '\n</script>\n<script>\n' + read('fixtures.js') + read('label.js') + read('core.js') + read('ui.js') + '</script>\n</body>\n</html>\n';
writeFileSync(path.join(here, '..', 'index.html'), out);
console.log('wrote ../index.html (' + Math.round(out.length / 1024) + ' kB, engine ' + Math.round(engine.length / 1024) + ' kB)');
