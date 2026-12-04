// node build-engine.mjs  →  engine.js (uses the repo's vite/rolldown; no new dependencies)
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../../..');
const { build } = await import(pathToFileURL(path.join(ROOT, 'apps/web/node_modules/vite/dist/node/index.js')).href);
await build({
  configFile: false, logLevel: 'warn', root: HERE,
  build: { outDir: HERE, emptyOutDir: false, minify: true, lib: { entry: path.join(HERE, 'engine-entry.ts'), name: 'QtiEngine', formats: ['iife'], fileName: () => 'engine.js' } },
});
console.log('built engine.js');
// The preview player: Citolab qti-components (ADR 0001), its CDN build unchanged, wrapped in a
// function so that its top-level helpers do not become globals; it exposes `QtiComponents`.
import fs from 'fs';
const CDN = path.join(ROOT, 'node_modules/.pnpm/@citolab+qti-components@9.6.2/node_modules/@citolab/qti-components/cdn/index.global.js');
fs.writeFileSync(path.join(HERE, 'player.js'), '/* @citolab/qti-components 9.6.2, GPL-3.0-only (ADR 0001, ADR 0003). Unchanged CDN build. */\n(function(){\n' + fs.readFileSync(CDN, 'utf8') + '\n;window.QtiComponents=QtiComponents;})();\n');
console.log('built player.js');
