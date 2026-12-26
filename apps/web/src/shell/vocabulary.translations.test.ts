// The word list in the other languages (docs/specs/woordenlijst.md, "Nederlands"): per language
// the words rejected for a concept, and in every language no XML words in what reports a problem
// and how to solve it.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EDITOR_RESOURCES } from './editorTexts';
import { EN as SCORING_EN } from './scoring/model';

type Tree = { readonly [key: string]: string | Tree };
type Texts = [string, string][];

const flatten = (tree: Tree, prefix = ''): Texts =>
  Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[`${prefix}${key}`, value] as [string, string]]
      : flatten(value, `${prefix}${key}.`),
  );

const byLanguage = new Map<string, Texts>();
const add = (language: string, tree: Tree): void => {
  byLanguage.set(language, [...(byLanguage.get(language) ?? []), ...flatten(tree)]);
};

const files = import.meta.glob<Tree>('../../../../packages/ui/src/i18n/locales/*/*.json', {
  eager: true,
  import: 'default',
});
// For translators: `I18N_OUT=<folder>` also checks `<folder>/<language>/*.json` before it lands.
const out = process.env.I18N_OUT;
if (out) {
  for (const language of readdirSync(out)) {
    for (const file of readdirSync(join(out, language))) {
      if (file.endsWith('.json'))
        add(language, JSON.parse(readFileSync(join(out, language, file), 'utf8')) as Tree);
    }
  }
} else {
  for (const [path, tree] of Object.entries(files)) {
    const language = path.split('/').at(-2) ?? '';
    if (language !== 'en') add(language, tree);
  }
}
// The source the translators work from: an XML word there ends up in every language.
add('en', EDITOR_RESOURCES);
add('en', SCORING_EN);

/** Per language, by the English concept. A language without an entry only gets the XML words. */
const REJECTED: Readonly<Record<string, Readonly<Record<string, RegExp>>>> = {
  nl: {
    student: /\bstudent(en)?\b|\bkandida/i,
    'shared text': /\bstimul/i,
    question: /\binteracti/i,
    'packing list': /\bmanifest\b/i,
    instructions: /\brubri/i,
    'value from outside': /QTI_CONTEXT/,
    // W17c and accepted answers (Dutch walkthrough 2026-12-26): one word for the maximum, and an
    // answer that counts as right is not "approved".
    maximum: /\bhoogste aantal punten\b/i,
    'accepted answer': /goedgekeurd/i,
  },
  de: {
    student: /kandidat|\blernende/i,
    'shared text': /stimul/i,
    'packing list': /\bmanifest/i,
    instructions: /\brubri[ck]/i,
  },
  fr: {
    student: /\bcandidat/i,
    'shared text': /\bstimul(us|i)\b/i,
    'packing list': /\bmanifestes?\b/i,
    instructions: /\brubriques? de consignes/i,
  },
  es: {
    student: /\bcandidat[oa]/i,
    'shared text': /\best[ií]mulos?\b/i,
    'packing list': /\bmanifiestos?\b/i,
    instructions: /\br[úu]bricas? de instrucciones/i,
  },
};

/** XML words, the same in every language. */
const XML_WORDS: readonly RegExp[] = [
  /\bqti-[a-z]/,
  /data-ssml/,
  /xpointer/i,
  /parse="/,
  /\bbdo\b/i,
  /\baria-/i,
  /srclang/,
  /\bsrc\b/,
  /\borganizations\b/,
  /general\/language/,
  /\bhref\b|resourcetype/i,
];

/** Problems, their solutions and the scoring in words: teacher words only, as in English. */
const REPORTS = /^(validation|fix|marginView|packageList\.(attention|fix)|scoring\.(say|row))\./;

const found = (rejected: RegExp, among: Texts): string[] =>
  among
    .filter(([, text]) => rejected.test(text.replace(/\{\{?[^}]*\}\}?/g, '')))
    .map(([key, text]) => `${key}: ${text}`);

describe.each([...byLanguage])('the word list in %s', (language, texts) => {
  it('has no rejected word', () => {
    // The help of the formula functions names the variable as it is typed.
    const prose = texts.filter(([key]) => !key.startsWith('scoring.fnd.'));
    const wrong = Object.entries(REJECTED[language] ?? {}).flatMap(([concept, rejected]) =>
      found(rejected, prose).map((line) => `[${concept}] ${line}`),
    );
    expect(wrong).toEqual([]);
  });

  it('has no XML words in the reports', () => {
    const reports = texts.filter(([key]) => REPORTS.test(key));
    expect(XML_WORDS.flatMap((word) => found(word, reports))).toEqual([]);
  });
});

describe('the word list', () => {
  it('has translations to check', () => {
    expect(byLanguage.size).toBeGreaterThan(0);
  });
});
