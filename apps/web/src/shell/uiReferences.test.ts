import { resources } from '@qti3-editor/ui';
import { describe, expect, it } from 'vitest';
import { EDITOR_RESOURCES } from './editorTexts';
import { EN as SCORING_EN } from './scoring/model';

/**
 * A text that names a button, menu item or field ("Turn on “Shown to”", "Insert › Picture") must
 * name it as the app shows it, in the same language. Checked: every name between quotes and every
 * part of a path with ›. It must be the text of some label of that language, give or take the first
 * capital, a closing "…", what follows a colon or a filled-in value, and an addition in brackets
 * at the end ("Download package (.zip)").
 */

type Tree = { readonly [key: string]: string | Tree };
type Flat = Record<string, string>;

const flatten = (tree: Tree, prefix = ''): [string, string][] =>
  Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[`${prefix}${key}`, value] as [string, string]]
      : flatten(value, `${prefix}${key}.`),
  );

const named = (namespace: string, entries: [string, string][]): [string, string][] =>
  entries.map(([key, value]) => [`${namespace}:${key}`, value]);

const ENGLISH: Flat = Object.fromEntries([
  ...named('common', flatten(resources.en.common)),
  ...named('editor', Object.entries(EDITOR_RESOURCES)),
  ...named('scoring', Object.entries(SCORING_EN)),
]);

const files = import.meta.glob<Tree>('../../../../packages/ui/src/i18n/locales/*/*.json', {
  eager: true,
  import: 'default',
});

/**
 * The languages the team writes itself; the others come from a translation round. `I18N_STRICT=all`
 * (or a list such as `ar,he`) checks those too, as `translations.test.ts` does for completeness.
 */
const TEAM = ['nl', 'de', 'fr', 'es'];
const ALL = [
  ...new Set(Object.keys(files).map((path) => path.split('/').slice(-2)[0] ?? '')),
].filter((code) => code !== '' && code !== 'en');
const asked = process.env['I18N_STRICT']?.split(',').filter((code) => code !== '') ?? [];
const CHECKED = [
  ...new Set([...TEAM, ...(asked.includes('all') ? ALL : asked.filter((c) => ALL.includes(c)))]),
].sort();

function textsOf(code: string): Flat {
  const texts: Flat = { ...ENGLISH };
  for (const [path, tree] of Object.entries(files)) {
    const [folder = '', file = ''] = path.split('/').slice(-2);
    if (folder !== code) continue;
    const namespace = file.replace(/\.json$/, '');
    for (const [key, value] of flatten(tree)) texts[`${namespace}:${key}`] = value;
  }
  return texts;
}

/** Texts whose quotes hold values, file names, examples or formula words, not names of controls. */
const NOT_NAMES = [
  'editor:validation.',
  'editor:xmlEdit.',
  'editor:cp.',
  'editor:preview.feedback-not-shown',
  'editor:include.',
  'editor:rp.',
  'editor:importPlain.import.',
  'editor:packageList.report.',
  'editor:fix.CAT-02',
  'editor:page.props.inline.textBeforeHint',
  'scoring:scoring.fnd.',
  'scoring:scoring.parse.',
];

const QUOTED = /“([^”]+)”|"([^"]+)"|„([^“”]+)[“”]|«\s?([^»]+?)\s?»|‘([^’]+)’/g;
const PATH = /[^.:;,()]*?(?:\s›\s[^.:;,()›]+)+/g;

const bare = (text: string): string => {
  const plain = text
    .replace(/\{\{[^}]*\}\}|\{\w+\}/g, '')
    .replace(/…/g, '')
    .trim();
  return (plain.split(/\s*:\s/)[0] ?? '').replace(/:$/, '').trim();
};
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

function labelsOf(texts: Flat): Set<string> {
  const labels = new Set<string>();
  for (const value of Object.values(texts)) {
    for (const form of [value, value.replace(/\s*\([^)]*\)\s*…?$/, '')]) {
      const name = bare(form);
      if (name !== '' && name.charAt(0) === name.charAt(0).toUpperCase()) labels.add(name);
    }
  }
  return labels;
}

/** Every name in a text that is no label of its language. */
function wrongNames(texts: Flat): string[] {
  const labels = labelsOf(texts);
  const known = (candidate: string) => labels.has(capital(bare(candidate)));
  const wrong: string[] = [];
  for (const [key, text] of Object.entries(texts)) {
    if (NOT_NAMES.some((prefix) => key.startsWith(prefix))) continue;
    for (const match of text.matchAll(QUOTED)) {
      const name = (
        match.slice(1).find((group: string | undefined) => group !== undefined) ?? ''
      ).trim();
      if (name.includes('{') || !/\p{L}/u.test(name)) continue;
      if (!known(name)) wrong.push(`${key}: “${name}”`);
    }
    for (const match of text.matchAll(PATH)) {
      const parts = match[0].split('›').map((part) => part.trim());
      parts.forEach((part, index) => {
        const words = part.split(/\s+/);
        // The first part may follow other words ("under Rules"), the last may go on ("Tools of").
        const candidates =
          index === 0
            ? words.map((_, from) => words.slice(from).join(' '))
            : index === parts.length - 1
              ? words.map((_, to) => words.slice(0, words.length - to).join(' '))
              : [part];
        if (!candidates.some(known)) wrong.push(`${key}: › ${part}`);
      });
    }
  }
  return wrong;
}

describe('names of buttons, menus and fields in the texts', () => {
  it('are labels of the app in English', () => {
    expect(wrongNames(ENGLISH)).toEqual([]);
  });

  it.each(CHECKED)('are labels of the app in %s', (code) => {
    expect(wrongNames(textsOf(code))).toEqual([]);
  });

  it('catches a name that is no label', () => {
    expect(wrongNames({ 'editor:a': 'Shown to', 'editor:b': 'Turn on “Show as”.' })).toEqual([
      'editor:b: “Show as”',
    ]);
    expect(
      wrongNames({ 'editor:a': 'Item', 'editor:b': 'Under Item › Tools of that item.' }),
    ).toEqual(['editor:b: › Tools of that item']);
  });
});
