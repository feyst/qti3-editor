import { availableParallelism } from 'node:os';
/// <reference types="vitest/config" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import license from 'rollup-plugin-license';
import { defineConfig, type Plugin, type PluginOption } from 'vite';
import { PCI_FRAME_WEB_FILE, pciFrameWebPage } from '../../packages/preview-citolab/src/pciSandbox';
import { WEB_CSP } from './csp';

/**
 * Test files that replace modules or globals (vi.mock, vi.stubGlobal, fake timers) keep their own
 * module graph. Every other file shares one per worker. Read from the sources, so no list to keep.
 */
function isolatedTests(): string[] {
  const root = fileURLToPath(new URL('./src', import.meta.url));
  return readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.test\.tsx?$/.test(file))
    .filter((file) =>
      /\bvi\.(mock|doMock|stubGlobal|stubEnv|useFakeTimers|resetModules)\(/.test(
        readFileSync(join(root, file), 'utf8'),
      ),
    )
    .map((file) => `src/${file.replaceAll('\\', '/')}`);
}

const repoFile = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));

/**
 * Distributed builds include @citolab/qti-components (GPL-3.0-only), so the build as a whole
 * is conveyed under GPL-3.0-only, while our own source stays MIT (ADR 0003).
 */
function licenseFiles(): Plugin {
  const files = {
    'LICENSE.txt': 'licenses/GPL-3.0.txt',
    'LICENSE-MIT.txt': 'licenses/MIT.txt',
    'NOTICE.txt': 'licenses/NOTICE.txt',
  };
  return {
    name: 'qti3-editor:license-files',
    apply: 'build',
    generateBundle() {
      for (const [fileName, source] of Object.entries(files)) {
        this.emitFile({ type: 'asset', fileName, source: readFileSync(repoFile(source)) });
      }
    },
  };
}

/**
 * Components that a dependency carries inside its own bundle. They are not npm dependencies, so
 * the license plugin does not see them; they are listed here by hand. Check this list when the
 * dependency is updated.
 */
const BUNDLED = [
  {
    // In @citolab/qti-components 9.6.2 (dist/chunk-*.js, "@license RequireJS 2.3.8"), for PCI modules.
    name: 'requirejs',
    version: '2.3.8',
    license: 'MIT',
    within: '@citolab/qti-components',
    text: 'licenses/bundled/requirejs-2.3.8.txt',
  },
];

const SEPARATOR = `\n\n${'-'.repeat(78)}\n\n`;

/**
 * Writes THIRD-PARTY-NOTICES.txt into the directory the build really goes to (`--outDir` on the
 * command line included, as the e2e runs of parallel agents use). The license plugin only
 * collects the text; it knows the configured directory, not the real one.
 */
function thirdPartyNotices(): PluginOption[] {
  let notices = '';
  return [
    license({
      thirdParty: {
        includePrivate: false,
        output: (dependencies) => {
          notices = [
            ...dependencies.map((dep) =>
              [
                `${dep.name ?? 'unknown'}@${dep.version ?? ''}`,
                `License: ${dep.license ?? 'UNKNOWN'}`,
                dep.licenseText ?? '',
                dep.noticeText ? `NOTICE:\n${dep.noticeText}` : '',
              ]
                .filter(Boolean)
                .join('\n\n'),
            ),
            ...BUNDLED.filter((b) => dependencies.some((dep) => dep.name === b.within)).map((b) =>
              [
                `${b.name}@${b.version} (bundled inside ${b.within})`,
                `License: ${b.license}`,
                readFileSync(repoFile(b.text), 'utf8').trim(),
              ].join('\n\n'),
            ),
          ].join(SEPARATOR);
        },
      },
    }),
    {
      name: 'qti3-editor:third-party-notices',
      apply: 'build',
      generateBundle: {
        order: 'post',
        handler() {
          this.emitFile({ type: 'asset', fileName: 'THIRD-PARTY-NOTICES.txt', source: notices });
        },
      },
    },
  ];
}

/**
 * The CSP of the web app and the page in which a PCI module runs (ADR 0071). The production build
 * gets the CSP as the first element of `<head>`; the e2e build does not, so the tests can put a
 * policy over it (`e2e/csp.spec.ts`). Desktop has its own CSP (`tauri.conf.json`) and its own
 * frame page, so it gets neither.
 */
function contentSecurity(mode: string): Plugin {
  const page = pciFrameWebPage();
  return {
    name: 'qti3-editor:content-security',
    transformIndexHtml: {
      order: 'pre',
      handler: (html, ctx) =>
        ctx.server || mode !== 'production'
          ? html
          : html.replace(
              /<head>/i,
              `<head>\n    <meta http-equiv="Content-Security-Policy" content="${WEB_CSP}" />`,
            ),
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== `/${PCI_FRAME_WEB_FILE}`) {
          next();
          return;
        }
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end(page);
      });
    },
    generateBundle() {
      if (mode === 'tauri') return;
      this.emitFile({ type: 'asset', fileName: PCI_FRAME_WEB_FILE, source: page });
    },
  };
}

const tauriConf = JSON.parse(
  readFileSync(repoFile('apps/desktop/src-tauri/tauri.conf.json'), 'utf8'),
) as { productName: string; version: string };

export default defineConfig(({ mode }) => {
  const isolated = mode === 'test' ? isolatedTests() : [];
  const isTauri = mode === 'tauri';
  const isE2e = mode === 'e2e';
  const platformDir = isTauri ? 'tauri' : isE2e ? 'e2e' : 'web';
  return {
    // Name and version of the app as the QTI 2.x import writes them as tool-name and tool-version (ADR 0067).
    define: {
      __APP_TOOL__: JSON.stringify({
        name: tauriConf.productName,
        version: tauriConf.version,
      }),
    },
    plugins: [react(), licenseFiles(), ...thirdPartyNotices(), contentSecurity(mode)],
    resolve: {
      alias: {
        // Platform implementation chosen at build time (ADR 0004).
        '#platform': fileURLToPath(
          new URL(`./src/platform/${platformDir}/index.ts`, import.meta.url),
        ),
      },
    },
    build: {
      outDir: isTauri ? 'dist-tauri' : isE2e ? 'dist-e2e' : 'dist',
      emptyOutDir: true,
    },
    server: {
      port: 5173,
      strictPort: true,
    },
    preview: {
      port: 4173,
      strictPort: true,
    },
    clearScreen: false,
    test: {
      // Local runs share the machine with the author's other work: use at most a quarter of the cores.
      ...(process.env.CI
        ? {}
        : { maxWorkers: Math.max(1, Math.floor(availableParallelism() / 4)) }),
      // Most tests need no DOM: node is the default, and a file that renders or touches the document
      // says so on its first line (`// @vitest-environment jsdom`).
      environment: 'node',
      // The first XSD validation in a worker compiles the schemas, 4 to 5 s on a CI runner, and any test
      // that validates can be that first one.
      testTimeout: 30_000,
      setupFiles: ['src/testSetup.ts'],
      // Tests that validate against the XSD take 3 to 5 s on a CI machine: over the default of 5 s now and then.
      testTimeout: 30_000,
      projects: [
        {
          extends: true,
          test: {
            name: 'shared',
            include: ['src/**/*.test.{ts,tsx}'],
            exclude: isolated,
            // One module graph per worker instead of one per file (checked with --sequence.shuffle).
            isolate: false,
          },
        },
        { extends: true, test: { name: 'isolated', include: isolated } },
      ],
    },
  };
});
