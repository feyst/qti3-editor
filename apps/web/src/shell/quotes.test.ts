// Quotation marks and the colon after "To do" follow the language of the app, they are not in the
// code (lead, batch 51: “x” in a French or German sentence, "À faire:" without its space).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { sayExpr } from '@qti3-editor/editor';
import { afterEach, describe, expect, it } from 'vitest';
import { i18n, loadLanguage } from '../i18n';
import { targetName } from './a11y/catalogTarget';
import { scoringTr } from './scoring/model';

const ROOT = join(__dirname, '../../../..');

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === 'node_modules' || name === 'locales') return [];
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe('quotation marks', () => {
  afterEach(() => i18n.changeLanguage('en'));

  it('[docs/specs/01-visie-en-uitgangspunten.md] are never put around a value in the code: a text key carries them', () => {
    const dirs = [join(ROOT, 'apps/web/src'), join(ROOT, 'packages')];
    // A template literal (`“${x}”`) or JSX (`“{x}”`); text files may hold quotes, a key decides.
    // «a» is not a quotation: it is the mark of a template field in every language (ADR 0045).
    const quotedInCode = /[“„「]\$\{|[“„「]\{[a-zA-Z]/;
    const found = dirs
      .flatMap((dir) => sources(dir))
      .filter((file) => file.includes('/src/') && !/texts?\.ts$/i.test(file))
      .flatMap((file) =>
        readFileSync(file, 'utf8')
          .split('\n')
          .flatMap((line, i) =>
            quotedInCode.test(line) ? [`${file.slice(ROOT.length + 1)}:${String(i + 1)}`] : [],
          ),
      );
    expect(found).toEqual([]);
  });

  it('[docs/specs/01-visie-en-uitgangspunten.md] are those of the language of the app, in the editor and in scoring sentences', async () => {
    expect(targetName({ kind: 'word', text: 'chat' } as never)).toBe('“chat”');
    for (const [code, word, rule] of [
      ['fr', '«\u00a0chat\u00a0»', '«\u00a0oui\u00a0»'],
      ['de', '„chat“', '„oui“'],
      ['ja', '「chat」', '「oui」'],
    ] as const) {
      await loadLanguage(code);
      await i18n.changeLanguage(code);
      expect(targetName({ kind: 'word', text: 'chat' } as never), code).toBe(word);
      const say = sayExpr(
        { q: 'base-value', a: { 'base-type': 'string' }, text: 'oui', k: [] },
        {},
        scoringTr(code),
      );
      expect(say, code).toBe(rule);
    }
  });

  it('[docs/specs/01-visie-en-uitgangspunten.md] "To do" before a problem has the colon of the language', async () => {
    expect(i18n.t('problems.todoLead')).toBe('To do: ');
    await loadLanguage('fr');
    await i18n.changeLanguage('fr');
    expect(i18n.t('problems.todoLead')).toBe('À faire\u00a0: ');
  });
});
