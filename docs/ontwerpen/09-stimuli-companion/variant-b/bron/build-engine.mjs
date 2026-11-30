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
