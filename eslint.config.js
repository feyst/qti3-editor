// @ts-check
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import i18next from 'eslint-plugin-i18next';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Import boundaries (ADR 0002, 0003, 0004). `no-restricted-imports` is a single rule, so each
 * scope lists its complete set of restrictions.
 */
const citolab = {
  group: ['@citolab/*'],
  message:
    '@citolab/* is GPL-3.0-only: only packages/preview-citolab and apps/* may import it (ADR 0003).',
};
const tauri = {
  group: ['@tauri-apps/*'],
  message:
    'Tauri APIs belong in packages/platform/src/tauri, apps/web/src/platform/tauri or apps/desktop only (ADR 0004).',
};
const uiAndEditor = {
  group: [
    'react',
    'react-dom',
    'react/*',
    'react-dom/*',
    '@tiptap/*',
    'prosemirror-*',
    '@qti3-editor/*',
    '!@qti3-editor/conformance', // reported by its own pattern below, with the ADR 0017 message
    '!@qti3-editor/xmllint-runner', // allowed in tests, banned in src by the pattern below
  ],
  message: 'packages/qti-model must stay free of UI, editor and app dependencies (ADR 0002).',
};
const conformance = {
  group: ['@qti3-editor/conformance', '@qti3-editor/conformance/*'],
  message:
    'packages/qti-model must not depend on the conformance harness; the dependency runs from conformance to qti-model only (ADR 0017).',
};
const xmllintRunner = {
  group: ['@qti3-editor/xmllint-runner', '@qti3-editor/xmllint-runner/*'],
  message:
    'packages/qti-model/src must not import the xmllint runner: it is for tests and tools only (ADR 0017, addendum).',
};
const restrict = (...patterns) => ['error', { patterns }];

export default defineConfig(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/dist-tauri/**',
      '**/dist-e2e/**',
      '**/dist-*/**',
      '**/dist-e2e-*/**',
      '**/playwright-report/**',
      '**/test-results/**',
      'apps/desktop/src-tauri/**',
      'docs/**',
      'spec/**',
      '.claude/**',
      '**/*.mjs',
    ],
  },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        project: [
          './packages/*/tsconfig.json',
          './apps/*/tsconfig.json',
          './apps/web/tsconfig.node.json',
        ],
        tsconfigRootDir: import.meta.dirname,
      },
      globals: { ...globals.browser },
    },
  },
  {
    files: ['eslint.config.js'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'no-restricted-imports': restrict(citolab, tauri),
    },
  },
  // Boundaries per scope.
  {
    files: ['packages/qti-model/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': restrict(citolab, tauri, uiAndEditor, conformance) },
  },
  {
    files: ['packages/qti-model/src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': restrict(citolab, tauri, uiAndEditor, conformance, xmllintRunner),
    },
  },
  {
    files: ['packages/preview-citolab/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': restrict(tauri) },
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': restrict(tauri) },
  },
  // The e2e run its XSD checks asynchronously (e2e/xsd.ts): a synchronous child process blocks the
  // worker for seconds per call, and the suite has a budget of 600 s (e2e-snoeiplan, step 4).
  {
    files: ['apps/web/e2e/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [tauri],
          paths: ['node:child_process', 'child_process'].map((name) => ({
            name,
            importNames: ['execFileSync', 'execSync', 'spawnSync'],
            message:
              'No synchronous child process in e2e: use expectXsdValid from helpers.ts, or spawn (budget 600 s).',
          })),
        },
      ],
    },
  },
  {
    files: [
      'apps/web/src/platform/tauri/**/*.{ts,tsx}',
      'packages/platform/src/tauri/**/*.{ts,tsx}',
      'apps/desktop/**/*.{ts,tsx}',
    ],
    rules: { 'no-restricted-imports': 'off' },
  },
  // Tests index into results they have just asserted on; `!` keeps them readable.
  {
    files: [
      'packages/platform/**/*.test.ts',
      'packages/platform/e2e/**/*.ts',
      'apps/desktop/test/**/*.ts',
    ],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  // UI texts only through i18n keys, never hardcoded (CLAUDE.md, ADR 0002).
  {
    files: ['packages/ui/src/**/*.tsx', 'apps/web/src/**/*.tsx'],
    ignores: ['**/*.test.tsx'],
    plugins: { i18next },
    rules: {
      'i18next/no-literal-string': ['error', { mode: 'jsx-text-only' }],
    },
  },
  prettier,
);
