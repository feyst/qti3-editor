import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { VOCABULARY } from './vocabulary';

/** Every English UI text of the app and the packages: `'key': 'text'` pairs in sources and common.json. */
const ROOT = join(process.cwd(), '../..'); // vitest runs in apps/web

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist') continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(path);
  }
  return out;
}

const PAIR = /'([A-Za-z0-9_.-]+)'\s*:\s*(?:\n\s*)?('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*")/g;

function flatten(value: unknown, prefix = ''): [string, string][] {
  if (typeof value === 'string') return [[prefix.slice(0, -1), value]];
  if (value && typeof value === 'object')
    return Object.entries(value).flatMap(([k, v]) => flatten(v, `${prefix}${k}.`));
  return [];
}

function collect(): { file: string; key: string; text: string }[] {
  const out: { file: string; key: string; text: string }[] = [];
  const dirs = [join(ROOT, 'apps/web/src')].concat(
    readdirSync(join(ROOT, 'packages')).map((p) => join(ROOT, 'packages', p, 'src')),
  );
  for (const dir of dirs) {
    try {
      statSync(dir);
    } catch {
      continue;
    }
    for (const file of walk(dir)) {
      const source = readFileSync(file, 'utf8');
      for (const m of source.matchAll(PAIR))
        out.push({ file: relative(ROOT, file), key: m[1] ?? '', text: (m[2] ?? '').slice(1, -1) });
    }
  }
  const common = JSON.parse(
    readFileSync(join(ROOT, 'packages/ui/src/i18n/locales/en/common.json'), 'utf8'),
  ) as unknown;
  for (const [key, text] of flatten(common)) out.push({ file: 'common.json', key, text });
  return out;
}

/** Every string in UI source files, for the rule that no ADR number reaches a teacher. */
function literals(): { file: string; key: string; text: string }[] {
  const out: { file: string; key: string; text: string }[] = [];
  const dirs = [join(ROOT, 'apps/web/src')].concat(
    ['editor', 'qti-model', 'ui'].map((p) => join(ROOT, 'packages', p, 'src')),
  );
  for (const dir of dirs)
    for (const file of walk(dir)) {
      const code = readFileSync(file, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|\s)\/\/.*$/gm, '$1');
      for (const m of code.matchAll(/'((?:[^'\\\n]|\\.)*)'/g))
        out.push({ file: relative(ROOT, file), key: '', text: m[1] ?? '' });
    }
  return out;
}

/** A text a person reads: not an i18n key, a QTI name or a type name that happens to sit in a pair. */
function isUiText(text: string, keyed: boolean): boolean {
  if (/^[a-z][\w-]*(\.[\w-]+)+$/.test(text)) return false; // another key
  if (/DType$/.test(text)) return false;
  return keyed || /\s/.test(text) || /^[A-Z]/.test(text);
}

const TEXTS = collect();

describe('word list (docs/specs/woordenlijst.md)', () => {
  it('finds the texts it checks', () => {
    expect(TEXTS.length).toBeGreaterThan(3000);
  });
  it('No ADR numbers in any string of the UI sources', () => {
    const found = literals()
      .filter((t) => /\bADR \d{4}\b/.test(t.text))
      .map((t) => `${t.file}: ${t.text.slice(0, 80)}`);
    expect(found).toEqual([]);
  });
  for (const rule of VOCABULARY) {
    it(`${rule.concept}: no rejected variant in the English UI texts`, () => {
      const found = TEXTS.filter((t) =>
        (rule.keys ?? rule.keyPrefixes)
          ? (rule.keys?.includes(t.key) ?? false) ||
            (!(rule.allow ?? []).includes(t.key) &&
              (rule.keyPrefixes?.some((p) => t.key.startsWith(p)) ?? false))
          : !(rule.allow ?? []).includes(t.key),
      )
        .filter((t) => isUiText(t.text, rule.keys !== undefined || rule.keyPrefixes !== undefined))
        .filter((t) => rule.reject.test(t.text.replace(/\{\{?[^}]*\}\}?/g, '')))
        .map((t) => `${t.file} ${t.key}: ${t.text}`);
      expect(found).toEqual([]);
    });
  }
});
