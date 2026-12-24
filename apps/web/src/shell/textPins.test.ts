// The pins on the texts of the UI, in one file: each block below reads the same loaded texts and
// checks one rule of docs/specs/01 or the woordenlijst on all of them.
import { describe, expect, it } from 'vitest';
import { i18n } from '../i18n';
import './editorTexts';
import { TRY_VIEW_TEXTS } from './preview/texts';
import { createTestRuntime } from './testing';

// ---- productName ----
{
  // The product is called "QTI 3 Editor" everywhere; the name lives in one key (app.name).
  describe('the product name in the Help menu and About', () => {
    it('is the name of the app, from one i18n key', () => {
      const name = i18n.t('app.name');
      expect(name).toBe('QTI 3 Editor');
      expect(i18n.t('menu.help.help')).toBe(`${name} help`);
      expect(i18n.t('menu.help.about')).toBe(`About ${name}`);
      expect(i18n.t('dialog.about.title')).toBe(`About ${name}`);
    });

    it('About names the player of the preview, which the preview itself does not', () => {
      expect(i18n.t('dialog.about.player')).toContain('Citolab qti-components');
    });
  });
}

// ---- sittingTexts ----
{
  describe('Preview settings in teacher words (woordenlijst W19, regel 3)', () => {
    it('names the values from outside Student, Test and Environment; QTI_CONTEXT only with Show QTI names', () => {
      const t = TRY_VIEW_TEXTS as Record<string, string>;
      expect(t['tryView.props.context.candidateIdentifier']).toBe('Student');
      expect(t['tryView.props.context.testIdentifier']).toBe('Test');
      expect(t['tryView.props.context.environmentIdentifier']).toBe('Environment');
      for (const [key, text] of Object.entries(t)) {
        if (key.startsWith('tryView.props.context.')) expect(text).not.toContain('QTI_CONTEXT');
      }
    });
  });
}

// ---- qtiScoreNames ----
{
  // Woordenlijst W17b and W17c, rule 3: a teacher reads Score and Maximum, never SCORE or MAXSCORE.
  // The QTI names appear only with View › Show QTI names (the screen then adds them itself, as Try
  // scoring does), in tooltips and in the XML view, never in a text of the UI.
  const QTI_NAMES = /\b(MAX)?SCORE\b/;

  /**
   * Texts that may name them, with the reason.
   * A text added here needs a reason; a new text with SCORE or MAXSCORE fails this test.
   */
  const KNOWN: Record<string, string> = {
    // The formula of an own rule is written in QTI names: SCORE is what the author types there.
    'testView.own.dlg.formulaHint': 'formula syntax',
  };

  function texts(): [string, string][] {
    const data = (i18n.store.data as Record<string, Record<string, unknown>>)['en'] ?? {};
    const out: [string, string][] = [];
    const walk = (o: unknown, key: string) => {
      if (typeof o === 'string') out.push([key, o]);
      else if (o && typeof o === 'object')
        for (const [k, v] of Object.entries(o)) walk(v, key ? `${key}.${k}` : k);
    };
    for (const bundle of Object.values(data)) walk(bundle, '');
    return out;
  }

  describe('SCORE and MAXSCORE are not in the texts of the UI (woordenlijst W17b, W17c)', () => {
    it('no text names them, apart from the known ones', () => {
      const found = texts().filter(([key, text]) => QTI_NAMES.test(text) && !(key in KNOWN));
      expect(found.map(([key, text]) => `${key}: ${text}`)).toEqual([]);
    });

    it('the known ones are still there (remove them here once they are rewritten)', () => {
      const all = new Map(texts());
      for (const key of Object.keys(KNOWN))
        expect(QTI_NAMES.test(all.get(key) ?? ''), key).toBe(true);
    });
  });
}

// ---- textsLater ----
{
  /**
   * "No later" (docs/specs/01, docs/team/inventaris-later-2026-12-23.md): no UI text promises something for a
   * later build or design step. OPEN holds what is still being built; it only gets shorter.
   */
  const PROMISE =
    /\bstep \d+\b|\bcomes? (with|later)\b|\barrives? with\b|\bnot (yet )?built\b|\bnot yet\b/i;

  const OPEN: readonly string[] = [];

  function texts(node: unknown, prefix: string): [string, string][] {
    if (typeof node === 'string') return [[prefix, node]];
    return Object.entries(node as Record<string, unknown>).flatMap(([key, value]) =>
      texts(value, prefix ? `${prefix}.${key}` : key),
    );
  }

  describe('UI texts promise nothing for later', () => {
    it('[docs/specs/01] every English text, apart from the open list', () => {
      createTestRuntime();
      const all = texts(i18n.getDataByLanguage('en'), '');
      // The editor and shell texts are registered, so this test can fail on them.
      expect(all.some(([key]) => key.endsWith('editor.ix.scoring.reason.media'))).toBe(true);
      expect(all.some(([key]) => key.endsWith('page.props.media.gives'))).toBe(true);
      const found = all.filter(([, text]) => PROMISE.test(text)).map(([key]) => key);
      expect(found.filter((key) => !OPEN.includes(key))).toEqual([]);
      expect(OPEN.filter((key) => !found.includes(key))).toEqual([]);
    });
  });
}

// ---- pluralTexts ----
{
  // Every text with a number in it has a form for one and for the others (i18next plural, `_one` and
  // `_other`): "1 rows" is a bug. A text with `{{count}}` and no plural forms fails here.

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
}
