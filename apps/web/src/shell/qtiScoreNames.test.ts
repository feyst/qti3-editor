import { describe, expect, it } from 'vitest';
import { i18n } from '../i18n';
import './editorTexts';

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
