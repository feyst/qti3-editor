import { findInDocument, parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { structureHits } from './structureRows';

// Find in the Structure view (docs/ontwerpen/find-replace/rationale.md §4): the rows that hold a
// result are marked, the current result is on the deepest row; no counts.
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const ITEM = parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="s1" title="Green" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>B</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-item-body>
    <p>A leaf is green.</p>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>Which pigment?</qti-prompt>
      <qti-simple-choice identifier="A">Xanthophyll</qti-simple-choice>
      <qti-simple-choice identifier="B">Chlorophyll</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-modal-feedback outcome-identifier="FEEDBACK" identifier="x" show-hide="show">Well done</qti-modal-feedback>
</qti-assessment-item>`);

const hits = (query: string, at = 0) =>
  structureHits(ITEM, findInDocument(ITEM, query).matches, at);

describe('Structure rows that hold results', () => {
  it('text in a paragraph marks Item text only', () => {
    const h = hits('leaf');
    expect([...h.rows]).toEqual(['itemText']);
    expect(h.current).toBe('itemText');
  });

  it('text in a question marks the question and Item text above it; the question is current', () => {
    const h = hits('Chlorophyll');
    expect([...h.rows].sort()).toEqual(['itemText', 'itemText/q0']);
    expect(h.current).toBe('itemText/q0');
  });

  it('pop-up feedback has its own row', () => {
    expect([...hits('Well done').rows]).toEqual(['feedback']);
  });

  it('no results, no marks', () => {
    const h = hits('zzz');
    expect(h.rows.size).toBe(0);
    expect(h.current).toBeNull();
  });
});
