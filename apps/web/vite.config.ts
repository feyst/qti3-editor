/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import license from 'rollup-plugin-license';
import { defineConfig, type Plugin } from 'vite';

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

export default defineConfig(({ mode }) => {
  const isTauri = mode === 'tauri';
  const isE2e = mode === 'e2e';
  const platformDir = isTauri ? 'tauri' : isE2e ? 'e2e' : 'web';
  return {
    plugins: [
      react(),
      licenseFiles(),
      license({
        thirdParty: {
          includePrivate: false,
          output: {
            file: fileURLToPath(
              new URL(
                `./${isTauri ? 'dist-tauri' : isE2e ? 'dist-e2e' : 'dist'}/THIRD-PARTY-NOTICES.txt`,
                import.meta.url,
              ),
            ),
            template: (dependencies) =>
              dependencies
                .map((dep) =>
                  [
                    `${dep.name ?? 'unknown'}@${dep.version ?? ''}`,
                    `License: ${dep.license ?? 'UNKNOWN'}`,
                    dep.licenseText ?? '',
                    dep.noticeText ? `NOTICE:\n${dep.noticeText}` : '',
                  ]
                    .filter(Boolean)
                    .join('\n\n'),
                )
                .join(`\n\n${'-'.repeat(78)}\n\n`),
          },
        },
      }),
    ],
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
      include: ['src/**/*.test.{ts,tsx}'],
      environment: 'jsdom',
    },
  };
});
