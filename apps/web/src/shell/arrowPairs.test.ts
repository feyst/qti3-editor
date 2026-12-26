// Arrows the app writes itself follow the language: right to left they point left, with each side
// isolated, so that the first one is read first also when both are Latin.
import { cp, parseItem } from '@qti3-editor/qti-model';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { i18n, loadLanguage } from '../i18n';
import './editorTexts';
import { buildArrivalReport } from './package/report';
import { traceText } from './scoring/values';

const pair = (from: string, to: string) => `\u2068${from}\u2069 ← \u2068${to}\u2069`;

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
/** A package with a 3.0.0 item: opening it rewrites the schema location. */
function oldPackage(): { path: string; bytes: Uint8Array }[] {
  const p = cp.createPackage({ identifier: 'PKG-old' });
  cp.addItem(
    p,
    parseItem(
      `<qti-assessment-item xmlns="${NS}" identifier="q1" title="Q" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body><p>Q</p></qti-item-body></qti-assessment-item>`,
    ),
    { path: 'items/q1.xml' },
  );
  return cp.toPackageData(p).data.files.map((f) =>
    f.path === 'items/q1.xml'
      ? {
          path: f.path,
          bytes: cp.textToBytes(
            cp
              .bytesToText(f.bytes)
              .replace(
                '<qti-assessment-item ',
                `<qti-assessment-item xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="${NS} imsqti_asiv3p0_v1p0.xsd" `,
              ),
          ),
        }
      : f,
  );
}

describe('arrows written by the app, right to left (WCAG 1.3.2 meaningful sequence)', () => {
  beforeAll(async () => {
    await loadLanguage('he');
    await i18n.changeLanguage('he');
  });
  afterAll(async () => {
    await i18n.changeLanguage('en');
  });

  it('[WCAG 1.3.2] a trace cell of the scoring rules', () => {
    const tr = (key: string) => key;
    expect(
      traceText(
        {
          st: 'taken',
          v: { cardinality: 'single', baseType: 'boolean', value: true },
        },
        'branch',
        false,
        tr,
      ).cell,
    ).toBe(pair('TRUE', 'yes'));
  });

  it('[WCAG 1.3.2] what the arrival report names as rewritten', () => {
    const report = buildArrivalReport(oldPackage(), 'Old.zip');
    expect(report?.adapted.find((e) => e.key === 'report.adapted.documents')?.qn).toBe(
      pair('xsi:schemaLocation', 'imsqti_asiv3p0p1_v1p0.xsd'),
    );
  });
});
