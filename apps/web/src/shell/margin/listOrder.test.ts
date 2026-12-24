// The list the margin and F8 get is in the order of `inMarginOrder` (ADR 0052, decision 3): a real
// error comes before a warning and a to-do, whatever their order in the document.
import { parseItem, validation } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { problemsOf } from '../problems';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
// In the document: an empty answer (a to-do) before a printed variable that does not exist (PV-01).
const ITEM = `<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" adaptive="false" time-dependent="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
<qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A"/><qti-simple-choice identifier="B">Blue</qti-simple-choice></qti-choice-interaction>
<p><qti-printed-variable identifier="NOPE"/></p></qti-item-body></qti-assessment-item>`;

describe('the problems of a document', () => {
  it('lists the errors first, not the order of the document', () => {
    const found = validation.validate(parseItem(ITEM), { draft: true });
    expect(found[0]?.severity).not.toBe('error');
    const listed = problemsOf(found).map((p) => p.severity);
    expect(listed[0]).toBe('error');
    expect(listed).toEqual(
      [...listed].sort(
        (a, b) => ['error', 'warning', 'note'].indexOf(a) - ['error', 'warning', 'note'].indexOf(b),
      ),
    );
  });
});
