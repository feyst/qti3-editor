import { describe, expect, it } from 'vitest';
import { parseDocument } from '../../src';
import type { XmlDocument } from '../../src/xml/nodes';
import { validate } from '../../src/validation';
import { buildPackage } from './builders';

const aDoc = (pkg: ReturnType<typeof buildPackage>): XmlDocument => {
  const doc = pkg.documents?.get('a.xml');
  if (!doc) throw new Error('no a.xml');
  return doc;
};

const XI = 'xmlns:xi="http://www.w3.org/2001/XInclude"';
const NS = 'xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"';
const item = (body: string): string =>
  `<qti-assessment-item ${NS} ${XI} identifier="i1" title="T" time-dependent="false"><qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/><qti-item-body>${body}</qti-item-body></qti-assessment-item>`;

describe('INC-02 (info§2.12): a fragment satisfies the rules in the context of the item', () => {
  it('reports a fragment problem at the xi:include with its own rule id, severity and the href', () => {
    const pkg = buildPackage({
      files: {
        'a.xml': item('<p>x</p><xi:include href="sub/f.xml"/>'),
        'sub/f.xml': `<div ${NS}><qti-text-entry-interaction response-identifier="NOPE"/></div>`,
      },
    });
    const problems = validate(aDoc(pkg), {
      package: pkg,
      documentPath: 'a.xml',
    });
    const forwarded = problems.filter((p) => p.params['fragment'] !== undefined);
    expect(forwarded.map((p) => p.ruleId)).toContain('BIND-01');
    expect(forwarded.every((p) => p.params['fragment'] === 'sub/f.xml')).toBe(true);
    const bind = forwarded.find((p) => p.ruleId === 'BIND-01');
    expect(bind?.severity).toBe('error');
    expect(bind?.path).toContain('include');
    // The fragment is not validated on its own (and the include is not blamed twice).
    expect(problems.filter((p) => p.ruleId === 'INC-02')).toHaveLength(0);
  });

  it('does not report what the item has on its own, and follows a nested include', () => {
    const pkg = buildPackage({
      files: {
        'a.xml': item(
          '<qti-text-entry-interaction response-identifier="NOPE"/><xi:include href="f.xml"/>',
        ),
        'f.xml': `<div ${NS} ${XI}><xi:include href="g.xml"/></div>`,
        'g.xml': `<div ${NS}><qti-text-entry-interaction response-identifier="NOPE2"/></div>`,
      },
    });
    // Without the package nothing can be followed.
    const alone = validate(parseDocument(item('x<xi:include href="f.xml"/>')), {});
    expect(alone.filter((p) => p.params['fragment'] !== undefined)).toHaveLength(0);
    const own = validate(aDoc(pkg), {
      package: pkg,
      documentPath: 'a.xml',
    });
    const fromFragment = own.filter((p) => p.params['fragment'] !== undefined);
    expect(fromFragment.length).toBeGreaterThan(0);
    for (const p of fromFragment) expect(JSON.stringify(p.params)).toContain('NOPE2');
    expect(fromFragment.some((p) => JSON.stringify(p.params).includes('"NOPE"'))).toBe(false);
  });
});
