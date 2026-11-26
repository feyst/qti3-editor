import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  formatMessage,
  RULE_META,
  RULES,
  validationMessagesEn,
  XSD_MESSAGE_VARIANTS,
} from '../../src/validation';
import { problemsOf } from './builders';
import { allCases } from './cases';

const here = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(here, '../..');
interface CatalogRule {
  id: string;
  severity: string;
  specRef: string[];
  correction?: { kind: string } | null;
}
const catalog = JSON.parse(
  readFileSync(join(pkgRoot, '../../spec/rules/catalog.json'), 'utf8'),
) as {
  rules: CatalogRule[];
};

describe('rule catalog (ADR 0007)', () => {
  it('src/validation/generated/rules.ts is up to date with spec/rules/catalog.json', () => {
    execFileSync('node', ['scripts/generate-rules.ts', '--check'], { cwd: pkgRoot, stdio: 'pipe' });
  });

  it('implements every rule of the catalog, and nothing else', () => {
    const implemented = RULES.map((r) => r.id).sort();
    expect(implemented).toEqual(catalog.rules.map((r) => r.id).sort());
    expect(new Set(implemented).size).toBe(implemented.length);
    expect(Object.keys(RULE_META).sort()).toEqual(implemented);
  });

  for (const rule of catalog.rules) {
    it(`[${rule.specRef.join(' | ')}] ${rule.id} has a positive and a negative test${rule.correction ? ' and a deviation test' : ''}`, () => {
      const mine = allCases.filter((c) => c.rule === rule.id);
      expect(mine.filter((c) => c.polarity === 'positive').length, 'positive').toBeGreaterThan(0);
      expect(mine.filter((c) => c.polarity === 'negative').length, 'negative').toBeGreaterThan(0);
      if (rule.correction) {
        // ADR 0007: a test that shows where we differ from the literal Schematron.
        expect(mine.filter((c) => c.polarity === 'deviation').length, 'deviation').toBeGreaterThan(
          0,
        );
      }
    });
  }

  it('exercises every message variant of every rule in some case', () => {
    // Every variant a rule can report must be exercised by a case, so the message table is tested.
    const exercised = new Set<string>();
    for (const c of allCases) {
      for (const p of problemsOf(c)) exercised.add(p.messageKey);
    }
    const missing = RULES.flatMap((r) => r.messages.map((m) => `validation.${r.id}.${m}`)).filter(
      (k) => !exercised.has(k),
    );
    expect(missing).toEqual([]);
  });
});

describe('English messages', () => {
  it('has exactly one text for every message variant of the rules and of the XSD check', () => {
    const keys = [
      ...RULES.flatMap((r) => r.messages.map((m) => `validation.${r.id}.${m}`)),
      ...XSD_MESSAGE_VARIANTS.map((m) => `validation.XSD.${m}`),
    ].sort();
    expect(Object.keys(validationMessagesEn).sort()).toEqual(keys);
  });

  it('fills every placeholder from the parameters of real problems', () => {
    for (const c of allCases) {
      for (const p of problemsOf(c)) {
        const text = formatMessage(p);
        expect(text, p.messageKey).not.toMatch(/\{\w+\}/);
        expect(text.length).toBeGreaterThan(5);
      }
    }
  });

  it('carries the severity and spec references of the catalog on every problem', () => {
    for (const c of allCases.filter((x) => x.polarity !== 'positive')) {
      for (const p of problemsOf(c)) {
        expect(p.specRef).toEqual(RULE_META[p.ruleId]?.specRef);
        expect(['error', 'warning', 'note']).toContain(p.severity);
      }
    }
  });
});

describe('[info§5.69.2#DataCharacteristic_Img.Attr_alt] ALT-01 and export', () => {
  it('blocks export while the marker is there, and the marker never reaches an exportable document', async () => {
    const { parseDocument } = await import('../../src');
    const { blocksExport, validate } = await import('../../src/validation');
    const { body, item } = await import('./builders');
    const marked = parseDocument(
      item(body('<p><img src="a.png" alt="" data-qte-needs-description="true"/></p>')),
    );
    expect(blocksExport(validate(marked, { only: ['ALT-01'] }))).toBe(true);
    const described = parseDocument(item(body('<p><img src="a.png" alt="A cat"/></p>')));
    expect(blocksExport(validate(described, { only: ['ALT-01'] }))).toBe(false);
  });
});
