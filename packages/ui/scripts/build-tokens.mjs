// Generates src/tokens/tokens.css from src/tokens/tokens.json (visual guideline, ADR 0005).
// Run: pnpm --filter @qti3-editor/ui tokens        Check: node scripts/build-tokens.mjs --check
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = new URL('../src/tokens/', import.meta.url);
const tokens = JSON.parse(readFileSync(new URL('tokens.json', dir), 'utf8'));
const outFile = new URL('tokens.css', dir);

const themed = { ...tokens.color, ...tokens.page };
const decl = (name, value) => `  --qe-${name}: ${value};`;
const themeBlock = (mode, indent = '') =>
  [...Object.entries(themed), ...Object.entries(tokens.shadow)]
    .map(([name, v]) => `${indent}${decl(name, v[mode])}`)
    .join('\n');

// View > Dark page (ADR 0005): in the dark theme only, and never over the system colours.
const darkPageBlock = (indent = '') =>
  Object.entries(tokens.darkPage)
    .map(([name, value]) => `${indent}${decl(name, value)}`)
    .join('\n');

// The preview stays as it is without Dark page: the player paints white surfaces of its own.
const previewBlock = (indent = '') =>
  Object.entries(tokens.page)
    .map(([name, v]) => `${indent}${decl(name, v.dark)}`)
    .join('\n');

const fc = tokens.forcedColors;
const forced = {
  canvas: 'Canvas',
  chrome: 'Canvas',
  panel: 'Canvas',
  surface: fc.surface,
  text: fc.text,
  'text-muted': fc.text,
  rule: fc.rule,
  'rule-strong': fc.text,
  'ctrl-border': fc['ctrl-border'],
  hover: 'Canvas',
  pressed: 'ButtonFace',
  accent: fc.accent,
  'accent-weak': 'Canvas',
  'sel-text': fc.text,
  'on-accent': fc['on-accent'],
  focus: fc.focus,
  error: fc.text,
  'error-weak': 'Canvas',
  warn: fc.text,
  'warn-weak': 'Canvas',
  ok: fc.text,
  note: fc.text,
  'page-bg': 'Canvas',
  'page-text': fc.text,
  'page-muted': fc.text,
  'page-rule': fc.rule,
  'page-object-rule': fc.text,
  'page-control': fc.text,
  'page-accent': fc.accent,
  'page-on-accent': fc['on-accent'],
  'page-focus': fc.text,
  'page-error': fc.text,
  'page-error-weak': 'Canvas',
  'page-warn': fc.text,
  'page-warn-weak': 'Canvas',
  'page-ok': fc.text,
  'page-ok-weak': 'Canvas',
  'menu-shadow': 'none',
  'page-shadow': `0 0 0 1px ${fc.text}`,
};

const fonts = Object.entries(tokens.font).map(([k, v]) => decl(k, v));
// Sizes are rem (1rem = 13px, the UI base size) so they follow the "Interface size" setting
// (schil.md section 14). The page text keeps its own size (--qe-fs-page, see app.css).
const KEEP_PX = new Set(['radius', 'focus-width', 'focus-offset']);
const rem = (key, value) => {
  const m = /^([\d.]+)px$/.exec(value);
  if (!m || KEEP_PX.has(key)) return value;
  return `${Number((Number(m[1]) / 13).toFixed(4))}rem`;
};
const sizes = Object.entries(tokens.size).map(([k, v]) => decl(k, rem(k, v.value)));

const css = `/* QTI 3 Editor design tokens (visual guideline, ADR 0005).
   GENERATED from tokens.json by scripts/build-tokens.mjs. Do not edit by hand.
   Prefix --qe- = QTI editor. The page tokens (--qe-page-*) keep the page light in the dark theme,
   unless View > Dark page is on (data-page). */

@font-face {
  font-family: "Source Serif 4";
  src: url("fonts/SourceSerif4Variable-Roman.ttf.woff2") format("woff2-variations"), url("fonts/SourceSerif4Variable-Roman.ttf.woff2") format("woff2");
  font-weight: 200 900; font-style: normal; font-display: swap;
}
@font-face {
  font-family: "Source Serif 4";
  src: url("fonts/SourceSerif4Variable-Italic.ttf.woff2") format("woff2-variations"), url("fonts/SourceSerif4Variable-Italic.ttf.woff2") format("woff2");
  font-weight: 200 900; font-style: italic; font-display: swap;
}

:root {
  color-scheme: light;
${themeBlock('light')}
${fonts.join('\n')}
${sizes.join('\n')}
}

/* Dark: follows the OS unless the user picked a theme (data-theme on <html>). */
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    color-scheme: dark;
${themeBlock('dark', '  ')}
  }
}
:root[data-theme="dark"] {
  color-scheme: dark;
${themeBlock('dark')}
}

/* View > Dark page: data-page on <html> makes the page follow the dark theme too. */
@media (forced-colors: none) and (prefers-color-scheme: dark) {
  :root:not([data-theme="light"])[data-page="dark"] {
${darkPageBlock('  ')}
  }
  :root:not([data-theme="light"])[data-page="dark"] .qe-preview {
${previewBlock('  ')}
  }
  :root:not([data-theme="light"])[data-page="dark"] .qe-sheet ::placeholder {
    color: var(--qe-page-muted);
  }
}
@media (forced-colors: none) {
  :root[data-theme="dark"][data-page="dark"] {
${darkPageBlock('  ')}
  }
  :root[data-theme="dark"][data-page="dark"] .qe-preview {
${previewBlock('  ')}
  }
  :root[data-theme="dark"][data-page="dark"] .qe-sheet ::placeholder {
    color: var(--qe-page-muted);
  }
}

/* Windows contrast themes and other forced-colour modes: system colours only.
   Selection and "on" states keep an outline or border, never a fill alone (richtlijn.md section 10). */
@media (forced-colors: active) {
  :root {
${Object.entries(forced)
  .map(([k, v]) => `    --qe-${k}: ${v};`)
  .join('\n')}
  }
}

@media (prefers-reduced-motion: reduce) {
  :root { --qe-motion: 0ms; --qe-motion-menu: 0ms; }
}
`;

if (process.argv.includes('--check')) {
  let current = '';
  try {
    current = readFileSync(outFile, 'utf8');
  } catch {
    /* missing */
  }
  if (current !== css) {
    console.error('tokens.css is out of date: run `pnpm --filter @qti3-editor/ui tokens`.');
    process.exit(1);
  }
} else {
  writeFileSync(outFile, css);
  console.log(`wrote ${fileURLToPath(outFile)}`);
}
