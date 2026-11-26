// Bundles schema.mjs (with prosemirror-model) twice:
//   ../pastekit.js          IIFE for the prototype (global PasteKit)
//   ./dist/pastekit.mjs     ES module for paste.test.mjs (Node)
// Run from the repo root: node docs/ontwerpen/02-item-documentvlak/definitief/pastekit/build.mjs
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../../../../..');
const pnpm = resolve(repo, 'node_modules/.pnpm');
const { build } = await import(resolve(pnpm, 'vite@8.3.8_@types+node@24.19.2/node_modules/vite/dist/node/index.js'));
const alias = {
  'prosemirror-model': resolve(pnpm, 'prosemirror-model@1.25.13/node_modules/prosemirror-model/dist/index.js'),
  orderedmap: resolve(pnpm, 'prosemirror-model@1.25.13/node_modules/orderedmap/dist/index.js'),
};
for (const [format, outDir, fileName] of [['iife', resolve(here, '..'), 'pastekit.js'], ['es', resolve(here, 'dist'), 'pastekit.mjs']]) {
  await build({
    configFile: false, logLevel: 'warn', root: here,
    resolve: { alias },
    build: {
      outDir, emptyOutDir: false, minify: false,
      lib: { entry: resolve(here, 'schema.mjs'), name: 'PasteKit', formats: [format], fileName: () => fileName },
    },
  });
}
console.log('built pastekit.js and dist/pastekit.mjs');
