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

/**
 * Quotes as the languages write them: “ ” " „ “ « » » « ‘ ’ ” ”, and 「 」 『 』 ［ ］ in CJK. A " inside a
 * word is no quote (Hebrew מ"מ).
 */
const QUOTED =
  /“([^”]+)”|(?<!\p{L})"([^"]+)"(?!\p{L})|„([^“”]+)[“”]|»([^«»]+)«|«\s?([^»]+?)\s?»|‘([^’]+)’|”([^”]+)”|「([^」]+)」|『([^』]+)』|［([^］]+)］/gu;
/** A path ends at punctuation or a quote; scripts without spaces write › without them. */
const STOP = '.:;,()“”"„«»‘’「」『』［］、。，：；（）،';
const PATH = new RegExp(`[^${STOP}]*?(?:\\s?›\\s?[^${STOP}›]+)+`, 'g');
/** Scripts that write words without spaces between them. */
const SPACELESS =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;

const GRAPHEMES = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

const bare = (text: string): string => {
  const plain = text
    .replace(/\{\{[^}]*\}\}|\{\w+\}/g, '')
    .replace(/…/g, '')
    .trim();
  return (plain.split(/\s*:\s|：/)[0] ?? '').replace(/[:：]$/, '').trim();
};
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

function labelsOf(texts: Flat): Set<string> {
  const labels = new Set<string>();
  for (const value of Object.values(texts)) {
    for (const form of [value, value.replace(/\s*[(（][^)）]*[)）]\s*…?$/, '')]) {
      const name = bare(form);
      if (name !== '' && name.charAt(0) === name.charAt(0).toUpperCase()) labels.add(name);
    }
  }
  return labels;
}

/**
 * A name as a sentence bends it: a case ending (“ve Vlastnostech” for Vlastnosti), a particle
 * (변수에서 for 변수, במאפיינים for מאפיינים) or an article in front (b'Daħħal, fil-Proprjetajiet).
 * Accepted when the name starts with the label, or with the label short of a last vowel or two,
 * and adds at most four letters; in cased scripts the shared start is five letters or more.
 * Scripts without spaces do not bend this way.
 */
const ENDING = /^[aeiouyàáâãäåæèéêëěìíîïòóôõöøùúûüůýÿąęėįųūıаеиоуыэюяіїєёъьαεηιουωάέήίόύώ]{0,2}$/iu;

function bentFrom(labels: Set<string>): (name: string) => boolean {
  const byStart = new Map<string, string[]>();
  for (const label of labels) {
    const start = label.slice(0, 2);
    byStart.set(start, [...(byStart.get(start) ?? []), label]);
  }
  const stem = (name: string) =>
    (byStart.get(name.slice(0, 2)) ?? []).some((label) => {
      let same = 0;
      while (same < Math.min(label.length, name.length) && label[same] === name[same]) same++;
      // Short stems of cased scripts match too much (Kitaip is no form of Kita).
      const least = /\p{Lu}/u.test(name.charAt(0)) ? 5 : 2;
      return same >= least && ENDING.test(label.slice(same)) && name.length - same <= 4;
    });
  return (name) =>
    !SPACELESS.test(name) &&
    [
      name,
      name.replace(/^\p{L}{1,3}['’]-?|^\p{L}{1,3}-/u, ''),
      name.replace(/^[בהלמוכש]/u, ''),
      name.replace(/^[בהלמוכש]{2}/u, ''),
    ].some((form) => form !== '' && stem(capital(form)));
}

/** Every name in a text that is no label of its language. */
function wrongNames(texts: Flat): string[] {
  const labels = labelsOf(texts);
  const bent = bentFrom(labels);
  const known = (candidate: string) => {
    const name = capital(bare(candidate));
    return labels.has(name) || bent(name);
  };
  const wrong: string[] = [];
  for (const [key, text] of Object.entries(texts)) {
    if (NOT_NAMES.some((prefix) => key.startsWith(prefix))) continue;
    for (const match of text.matchAll(QUOTED)) {
      const name = (
        match.slice(1).find((group: string | undefined) => group !== undefined) ?? ''
      ).trim();
      // A path between quotes is checked part by part below.
      if (name.includes('{') || name.includes('›') || !/\p{L}/u.test(name)) continue;
      // “If … otherwise” quotes two labels at once, “File > Save as…” a menu path.
      if (!name.split(/\s[…>]\s/).every(known)) wrong.push(`${key}: “${name}”`);
    }
    for (const match of text.matchAll(PATH)) {
      const parts = match[0].split('›').map((part) => part.trim());
      parts.forEach((part, index) => {
        // The first part may follow other words ("under Rules"), the last may go on ("Tools of");
        // without spaces, letters take the place of words.
        const units = SPACELESS.test(part)
          ? Array.from(GRAPHEMES.segment(part), (piece) => piece.segment)
          : part.split(/\s+/);
        const glue = SPACELESS.test(part) ? '' : ' ';
        const candidates =
          index === 0
            ? units.map((_, from) => units.slice(from).join(glue))
            : index === parts.length - 1
              ? units.map((_, to) => units.slice(0, units.length - to).join(glue))
              : [part];
        // A part that is empty sits inside quotes next to the path, which are checked above.
        if (part === '') return;
        if (!candidates.some((candidate) => candidate.trim() !== '' && known(candidate)))
          wrong.push(`${key}: › ${part}`);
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

  it('reads the quotes, paths and word forms of other languages', () => {
    const texts = { 'editor:a': 'Insérer', 'editor:b': 'Image', 'editor:c': 'Vlastnosti' };
    expect(
      wrongNames({
        ...texts,
        'editor:d': 'Utilisez « Insérer › Image » ou ”Insérer”.',
        'editor:e': 'Najdete je ve Vlastnostech › Image.',
        'editor:f': 'Utilisez « Insérer › Tableau ».',
      }),
    ).toEqual(['editor:f: › Tableau']);
    expect(
      wrongNames({
        'editor:a': '挿入',
        'editor:b': '画像',
        'editor:c': '「挿入›画像」を使います。',
      }),
    ).toEqual([]);
  });
});
