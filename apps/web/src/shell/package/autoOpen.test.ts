import { cp, parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { packageNeedsLook } from './autoOpen';

/** A package of one choice question with this response declaration and processing. */
function packageOf(declaration: string, body = '') {
  const pkg = cp.createPackage({ identifier: 'p' });
  const xml = `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q" title="q" adaptive="false" time-dependent="false" xml:lang="en"><qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">${declaration}</qti-response-declaration><qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/><qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-prompt>Which?</qti-prompt><qti-simple-choice identifier="A">Yes</qti-simple-choice><qti-simple-choice identifier="B">No</qti-simple-choice></qti-choice-interaction></qti-item-body>${body}</qti-assessment-item>`;
  cp.addItem(pkg, parseItem(xml), { path: 'q.xml' });
  return cp.toPackageData(pkg).data.files;
}
const CORRECT = '<qti-correct-response><qti-value>A</qti-value></qti-correct-response>';
const MATCH =
  '<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>';

describe('[ADR 0051] whether an opened package shows its packing list', () => {
  it('[ADR 0013] does for work that is still to do, such as a missing correct answer', () => {
    const answerless = packageOf('', MATCH);
    expect(packageNeedsLook(answerless, null)).toBe(true);
  });

  it('does not for a package with nothing under “Not right yet”', () => {
    expect(packageNeedsLook(packageOf(CORRECT, MATCH), null)).toBe(false);
  });
});
