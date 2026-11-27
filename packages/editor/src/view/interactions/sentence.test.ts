// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { makeInput, renderSentence, sentenceField, SENTENCES } from './sentence';
import { MAX_FIELDS, resolveSentence } from './sentence';
import './index';
import { OVERIGE_TEXTS } from './texts-overige';

const lookup =
  (table: Record<string, string>) =>
  (key: string, params: Record<string, string | number> = {}) => {
    const raw = table[key];
    if (raw === undefined) return key;
    return raw.replaceAll(/\{\{(\w+)\}\}/g, (_m, name: string) => String(params[name] ?? ''));
  };

describe('sentence with fields (overige.md section 1)', () => {
  it('puts the same controls on the placeholders, in the order of the translation', () => {
    const host = document.createElement('div');
    const a = sentenceField(host, 'a', () =>
      makeInput({ name: 'a', kind: 'text', commit: () => undefined }),
    );
    const b = sentenceField(host, 'b', () =>
      makeInput({ name: 'b', kind: 'text', commit: () => undefined }),
    );
    const draw = (table: Record<string, string>) => {
      renderSentence(host, {
        t: lookup(table),
        key: 'test.s',
        groupLabel: 'g',
        parts: { a, b },
      });
    };
    draw({ 'test.s': 'First {{a}} then {{b}}.' });
    expect(host.textContent).toBe('First  then .');
    expect(host.firstElementChild).toBe(a);
    draw({ 'test.s': 'Omgekeerd {{b}} voor {{a}}.' });
    expect(host.querySelector('[data-ix]')).toBe(b);
    expect(host.querySelectorAll('input').length).toBe(2);
    expect(host.getAttribute('role')).toBe('group');
  });

  it('keeps the field in the document while only a fixed text changes', () => {
    const host = document.createElement('div');
    const a = sentenceField(host, 'a', () =>
      makeInput({ name: 'a', kind: 'text', commit: () => undefined }),
    );
    let name = 'RESPONSE';
    const draw = () => {
      renderSentence(host, {
        t: lookup({ 'test.f': 'Value {{a}} stored in {{n}}.' }),
        key: 'test.f',
        groupLabel: 'g',
        parts: { a, n: { text: name, label: 'Name' } },
      });
    };
    draw();
    a.focus();
    name = 'RESPONSE_2';
    draw();
    expect(host.textContent).toContain('RESPONSE_2');
    expect(host.contains(a)).toBe(true);
  });

  it('falls back to a labelled list when the locale gives no sentence', () => {
    const host = document.createElement('div');
    const a = sentenceField(host, 'a', () =>
      makeInput({ name: 'a', kind: 'text', commit: () => undefined }),
    );
    a.setAttribute('aria-label', 'Lowest value');
    renderSentence(host, {
      t: lookup({ 'test.n': '' }),
      key: 'test.n',
      groupLabel: 'g',
      parts: { a },
    });
    expect(host.dataset['mode']).toBe('list');
    expect(host.querySelector('dt')?.textContent).toBe('Lowest value');
    expect(host.querySelector('dd input')).toBe(a);
  });

  it('marks a refused value with aria-invalid and keeps the field', () => {
    const input = makeInput({ name: 'x', kind: 'number', commit: () => false });
    input.value = '5';
    input.dispatchEvent(new Event('change'));
    expect(input.getAttribute('aria-invalid')).toBe('true');
  });
});

describe('every sentence of 3c', () => {
  const table = OVERIGE_TEXTS;
  it('is one key with all placeholders and at most six fields', () => {
    for (const [key, { fields, fixed }] of SENTENCES) {
      expect(fields.length, key).toBeLessThanOrEqual(MAX_FIELDS);
      const plural = Object.keys(table).filter((k) => k === key || k.startsWith(`${key}_`));
      expect(plural.length, `${key} has an English text`).toBeGreaterThan(0);
      for (const k of plural) {
        const out = resolveSentence(lookup(table), k, { count: 2 }, [...fields, ...fixed]);
        for (const n of [...fields, ...fixed]) expect(out, `${k} {{${n}}}`).toContain(`${n}`);
      }
    }
  });
});
