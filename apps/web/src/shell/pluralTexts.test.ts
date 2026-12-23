// Every text with a number in it has a form for one and for the others (i18next plural, `_one` and
// `_other`): "1 rows" is a bug. A text with `{{count}}` and no plural forms fails here.
import { describe, expect, it } from 'vitest';
import { i18n } from '../i18n';
import './editorTexts';

type Tree = Record<string, unknown>;

function flatten(tree: Tree, prefix = ''): Array<[string, string]> {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[`${prefix}${key}`, value] as [string, string]]
      : value && typeof value === 'object'
        ? flatten(value as Tree, `${prefix}${key}.`)
        : [],
  );
}

/**
 * A number that counts something: `{{count}}` followed by a word ("3 items"). "of {{count}}",
 * "up to {{count}}" or "{{count}} of {{total}}" read the same for one and for many.
 */
const COUNTED =
  /\{\{count\}\}\s+(?!of\b|×|to do|in\b|not\b|without\b|more\b|left\b|locked\b|changed\b|correct(?!\s+(answers|pairs)))[a-z(“]/i;

/** Texts that are only shown for two or more ("in all 3 places"): there is no singular. */
const ALWAYS_MANY = new Set([
  'editor:editor.interaction.markCorrect.ask',
  'editor:editor.speech.dontRead.all',
  'editor:editor.speech.emphasise.all',
  'editor:editor.speech.done.dontReadMany',
  'editor:editor.speech.done.emphasiseMany',
  'editor:editor.speech.done.soundsMany',
]);

const SUFFIX = /_(zero|one|two|few|many|other)$/;

describe('plural forms of the texts', () => {
  const all = Object.entries((i18n.store.data['en'] ?? {}) as Tree).flatMap(([ns, tree]) =>
    flatten(tree as Tree, `${ns}:`),
  );
  const keys = new Set(all.map(([key]) => key));

  it('the texts are loaded', () => {
    expect(all.length).toBeGreaterThan(1000);
  });

  it('a text with {{count}} has plural forms, and every form has its other', () => {
    const bad = all
      .filter(([, value]) => COUNTED.test(value))
      .map(([key]) => key)
      .filter((key) => !ALWAYS_MANY.has(key))
      .filter((key) => {
        // `x_one` with `x_other` or a plain `x` (i18next uses it for the others).
        const base = key.replace(SUFFIX, '');
        return !(keys.has(`${base}_one`) && (keys.has(base) || keys.has(`${base}_other`)));
      });
    expect(bad).toEqual([]);
  });

  it('a plural form is never a bare "0 things (0 items)" list: no zero in a form for others', () => {
    const zeroLists = all.filter(([, value]) => /\b0 [a-z]+ \(0 /.test(value));
    expect(zeroLists).toEqual([]);
  });

  it('another number parameter is not followed by a noun either ("1 rows"): use count or "label: value"', () => {
    const bad = all.filter(([, value]) =>
      /\{\{(rows|columns|areas|pairs|words|gaps|items|lines|points|times|paragraphs|lists|tables|places|options|answers|cells|values|tries|decimals|characters|digits|seconds|minutes|hours|days|steps|figures)\}\}\s+(?!of\b|by\b|min\b|and\b|deleted\b|pasted\b|selected\b)[a-z]/i.test(
        value,
      ),
    );
    expect(bad).toEqual([]);
  });

  it('no "thing(s)" either', () => {
    expect(all.filter(([, value]) => /[a-z]\((s|es)\)/.test(value))).toEqual([]);
  });
});
