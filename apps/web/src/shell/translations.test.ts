import { writeFileSync } from 'node:fs';
import { LANGUAGE_CATALOG, resources } from '@qti3-editor/ui';
import { describe, expect, it } from 'vitest';
import { EDITOR_RESOURCES } from './editorTexts';
import { EN as SCORING_EN } from './scoring/model';

type Tree = { readonly [key: string]: string | Tree };
type Flat = Readonly<Record<string, string>>;

const flatten = (tree: Tree, prefix = ''): [string, string][] =>
  Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[`${prefix}${key}`, value] as [string, string]]
      : flatten(value, `${prefix}${key}.`),
  );

const ENGLISH: Readonly<Record<string, Flat>> = {
  common: Object.fromEntries(flatten(resources.en.common)),
  editor: EDITOR_RESOURCES,
  scoring: SCORING_EN,
};

// For translators: `I18N_DUMP=<folder>` writes the English texts that live with the code.
const dump = process.env.I18N_DUMP;
if (dump) {
  for (const [namespace, texts] of Object.entries(ENGLISH)) {
    writeFileSync(`${dump}/${namespace}.en.json`, `${JSON.stringify(texts, null, 2)}\n`);
  }
}

const files = import.meta.glob<Tree>('../../../../packages/ui/src/i18n/locales/*/*.json', {
  eager: true,
  import: 'default',
});
const translations = new Map<string, Map<string, Flat>>();
for (const [path, tree] of Object.entries(files)) {
  const [code = '', file = ''] = path.split('/').slice(-2);
  if (code === 'en') continue;
  const namespaces = translations.get(code) ?? new Map<string, Flat>();
  namespaces.set(file.replace(/\.json$/, ''), Object.fromEntries(flatten(tree)));
  translations.set(code, namespaces);
}

const CATEGORIES = ['zero', 'one', 'two', 'few', 'many', 'other'];
const SUFFIX = /^(.*)_(zero|one|two|few|many|other)$/;

/** What is filled in, without `count`: a plural form may leave the number out ("one item"). */
const slots = (text: string): string =>
  (text.match(/\{\{[^}]+\}\}|\{\w+\}|\$t\([^)]+\)/g) ?? [])
    .filter((slot) => slot !== '{{count}}')
    .sort()
    .join();

/**
 * What a translation into `code` has to have, and may have, each with the English text it answers to.
 * A plural in English is `key_one` next to `key_other` (or the bare `key`); another language has the
 * forms that `Intl.PluralRules` gives it.
 */
function expected(en: Flat, code: string) {
  const required = new Map<string, string>();
  const optional = new Map<string, string>();
  const groups = new Set(
    Object.keys(en).flatMap((key) => (key.endsWith('_one') ? [key.slice(0, -4)] : [])),
  );
  const categories = new Intl.PluralRules(code).resolvedOptions().pluralCategories;
  for (const [key, text] of Object.entries(en)) {
    const base = SUFFIX.exec(key)?.[1] ?? key;
    if (groups.has(base)) continue;
    required.set(key, text);
    if (text.includes('{{count}}')) {
      for (const c of CATEGORIES) optional.set(`${key}_${c}`, text);
    }
  }
  for (const base of groups) {
    const bare = en[`${base}_other`] === undefined;
    const other = en[`${base}_other`] ?? en[base] ?? '';
    for (const c of CATEGORIES) {
      const key = c === 'other' && bare ? base : `${base}_${c}`;
      const text = c === 'one' ? (en[`${base}_one`] ?? other) : other;
      ((categories as string[]).includes(c) ? required : optional).set(key, text);
    }
    // A bare key next to `_other` is what a call without a count shows.
    if (!bare && en[base] !== undefined) required.set(base, en[base]);
  }
  return { required, optional };
}

describe('the translated texts', () => {
  it('are in folders of languages the app knows, one of them Dutch', () => {
    const known = LANGUAGE_CATALOG.map((l) => l.code);
    expect([...translations.keys()].filter((code) => !known.includes(code))).toEqual([]);
    expect(translations.has('nl')).toBe(true);
  });
});

/**
 * New English texts come with their Dutch ones; the other languages get them in a translation round
 * and show English until then. So what they miss, or still have after the English text went away, is
 * a warning. A wrong value filled in is a defect in any language. `I18N_STRICT=de,fr` (or `all`)
 * makes the warnings fail too, for a translator checking their own work.
 */
const strictFor = (code: string): boolean => {
  const asked = process.env.I18N_STRICT?.split(',') ?? [];
  return code === 'nl' || asked.includes(code) || asked.includes('all');
};

describe.each([...translations.keys()].sort())('the texts of %s', (code) => {
  it.each(Object.keys(ENGLISH))('of %s are complete and fill in the same values', (namespace) => {
    const { required, optional } = expected(ENGLISH[namespace] ?? {}, code);
    const texts = translations.get(code)?.get(namespace) ?? {};
    const missing = [...required.keys()].filter((key) => !(key in texts));
    const unknown = Object.keys(texts).filter((key) => !required.has(key) && !optional.has(key));
    const wrong = Object.entries(texts).flatMap(([key, text]) => {
      const english = required.get(key) ?? optional.get(key);
      if (english === undefined) return [];
      const empty = text.trim() === '' && english.trim() !== '';
      return empty || slots(text) !== slots(english) ? [key] : [];
    });
    expect(wrong.slice(0, 20)).toEqual([]);
    if (strictFor(code)) {
      expect({ missing: missing.slice(0, 20), unknown: unknown.slice(0, 20) }).toEqual({
        missing: [],
        unknown: [],
      });
    } else if (missing.length + unknown.length > 0) {
      console.warn(
        `${code}/${namespace}: ${String(missing.length)} texts to translate (shown in English), ` +
          `${String(unknown.length)} no longer used`,
      );
    }
  });
});

// Walkthrough 2026-12-25, L4 and L7: the Spanish texts follow where the English ones went.
describe('the Spanish words for a teacher (walkthrough 2026-12-25)', () => {
  const es = translations.get('es')?.get('editor') ?? {};

  it('[info§2.6] a missing correct answer is given, not marked: an answer box is typed in', () => {
    const marked = Object.keys(es).filter(
      (key) =>
        /\.(AUTH-01\.no-correct-response|RPT-01\.needs-correct-response)$/.test(key) &&
        /marca/i.test(es[key] ?? ''),
    );
    expect(marked).toEqual([]);
  });

  it('[vocab§1.1.6.2] the hint at Lines around the cells names no class and no vocabulary', () => {
    expect(es['page.props.table.borderedHint']).not.toMatch(/qti-|clase|vocabulario/i);
  });
});

// The name of a question has no article in these languages, so it stands behind a colon.
describe('the name of the points table of a question', () => {
  it.each(['nl', 'de', 'fr', 'es'])(
    '[asi-3.0.1:qti-mapping] %s puts the question behind a colon, not in the middle of the sentence',
    (code) => {
      const text = translations.get(code)?.get('editor')?.['scoringView.points.howOf'];
      expect(text).toMatch(/: \{\{q\}\}$/);
    },
  );
});
