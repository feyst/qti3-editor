// Right to left, the filled-in values around an arrow are isolated (FSI … PDI), so that the arrow
// follows the direction of the line also between two Latin values (spec-analist, 26 December).
import { describe, expect, it } from 'vitest';
import { isolateArrowValues } from './arrows';
import { createI18n } from './index';

const FSI = '\u2068';
const PDI = '\u2069';
const texts = {
  pair: '{{from}} ← {{to}}',
  'change.setting': '{{name}}: «{{from}}» → «{{to}}»',
  done: `${FSI}{{from}}${PDI} ← {{to}}`,
  plain: '{{name}}, {{count}}',
  fixed: 'bold ← strong',
  nested: { both: '{{a}} ↔ {{ b }}' },
};

describe('values around an arrow, right to left (WCAG 1.3.2 meaningful sequence)', () => {
  it('[WCAG 1.3.2] isolates every filled-in value of a text with an arrow', () => {
    expect(isolateArrowValues(texts)).toEqual({
      pair: `${FSI}{{from}}${PDI} ← ${FSI}{{to}}${PDI}`,
      'change.setting': `${FSI}{{name}}${PDI}: «${FSI}{{from}}${PDI}» → «${FSI}{{to}}${PDI}»`,
      done: `${FSI}{{from}}${PDI} ← ${FSI}{{to}}${PDI}`,
      plain: '{{name}}, {{count}}',
      fixed: 'bold ← strong',
      nested: { both: `${FSI}{{a}}${PDI} ↔ ${FSI}{{ b }}${PDI}` },
    });
  });

  it('[WCAG 1.3.2] the isolates stand around the value as it is filled in', () => {
    const i18n = createI18n();
    i18n.addResourceBundle('he', 'common', isolateArrowValues({ pair: '{{from}} ← {{to}}' }));
    const t = i18n.getFixedT('he') as (key: string, values: Record<string, string>) => string;
    expect(t('pair', { from: 'RESPONSE', to: 'SCORE' })).toBe(
      `${FSI}RESPONSE${PDI} ← ${FSI}SCORE${PDI}`,
    );
  });
});
