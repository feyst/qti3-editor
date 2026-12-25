import { describe, expect, it } from 'vitest';
import nl from '../../../../../packages/ui/src/i18n/locales/nl/editor.json';
import { PACKAGE_LIST_TEXTS } from '../package/texts';
import { IMPORT_TEXTS } from './texts';

describe('words of the import bar and the packing list', () => {
  it('names one version of QTI 3: the one the editor writes', () => {
    for (const [key, text] of Object.entries(IMPORT_TEXTS))
      expect(text, key).not.toMatch(/QTI 3(?!\.0\.1)/);
  });

  it('calls a file of outcome declarations the same in the list and in the report', () => {
    const kind = PACKAGE_LIST_TEXTS['packageList.kind.outcomes'];
    expect(PACKAGE_LIST_TEXTS['packageList.report.kept.outcomes']).toContain(`a ${kind}`);
    expect(kind).not.toMatch(/outcome/i);
  });

  it('says the same in Dutch', () => {
    const dutch = Object.entries(nl as unknown as Record<string, string>);
    for (const [key, text] of dutch.filter(([k]) => k.startsWith('importReport.')))
      expect(text, key).not.toMatch(/QTI 3(?!\.0\.1)/);
    const map = new Map(dutch);
    expect(map.get('packageList.report.kept.outcomes')).toContain(
      `een ${map.get('packageList.kind.outcomes') ?? '?'}`,
    );
  });
});
