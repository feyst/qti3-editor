import { availableParallelism } from 'node:os';
/// <reference types="vitest/config" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import license from 'rollup-plugin-license';
import { defineConfig, type Plugin, type PluginOption } from 'vite';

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
    plugins: [react(), licenseFiles(), ...thirdPartyNotices()],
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
      setupFiles: ['src/testSetup.ts'],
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
