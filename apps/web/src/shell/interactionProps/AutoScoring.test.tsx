// @vitest-environment jsdom
import { resetSectionState } from '@qti3-editor/ui';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { PageProperties } from '../PageProperties';
import { mount, sampleItem, stubLayout, type Mounted } from '../panel/panelHarness';

// Doorloop "punten geven" 3.2 and 3.3 (samenhang-2026-12-12/doorloop-punten.md).
const gapMatch = (mapping = '') =>
  sampleItem(`<qti-gap-match-interaction response-identifier="RESPONSE" max-associations="2">
  <qti-gap-text identifier="W1" match-max="1">blue</qti-gap-text>
  <qti-gap-text identifier="W2" match-max="1">green</qti-gap-text>
  <p>The sky is <qti-gap identifier="G1"/> and the grass is <qti-gap identifier="G2"/>.</p>
</qti-gap-match-interaction>`).replace(
    '<qti-item-body>',
    `<qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="directedPair">
  <qti-correct-response><qti-value>W1 G1</qti-value><qti-value>W2 G2</qti-value></qti-correct-response>${mapping}
</qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
<qti-item-body>`,
  );

beforeAll(stubLayout);
let current: Mounted | null = null;
afterEach(() => {
  cleanup();
  current?.destroy();
  current = null;
  resetSectionState();
});

function correctSection(source: string): HTMLElement {
  current = mount(source, { node: 'gap_match_interaction' });
  const r = render(current.render((doc) => <PageProperties doc={doc} />));
  const section = r.container.querySelector<HTMLElement>('section[data-section-id="correct"]');
  if (!section) throw new Error('no section Correct answer and points');
  return section;
}

describe('Drag words into gaps: points in Correct answer and points', () => {
  it('[asi-3.0.1:qti-gap-match-interaction | asi-3.0.1:qti-mapping] offers Points per answer…, read from the question and not from what the panel holds (3.2)', () => {
    const section = correctSection(gapMatch());
    expect(section.querySelector('[data-control-id="scoring.perAnswer"]')?.textContent).toBe(
      'Points per answer…',
    );
  });

  it('says that two gaps are all or nothing, under the points (3.3)', () => {
    const section = correctSection(gapMatch());
    const hint = section.querySelector('[data-hint="scoring.allOrNothing"]');
    expect(hint?.textContent).toBe(
      'All gaps right: 1 point. One gap wrong: 0 points. For points per gap, choose Points per answer…',
    );
  });

  it('[asi-3.0.1:qti-map-entry] with points per answer the hint is gone', () => {
    const section = correctSection(
      gapMatch(
        '<qti-mapping default-value="0"><qti-map-entry map-key="W1 G1" mapped-value="1"/><qti-map-entry map-key="W2 G2" mapped-value="1"/></qti-mapping>',
      ),
    );
    expect(section.querySelector('[data-hint="scoring.allOrNothing"]')).toBeNull();
    expect(section.textContent).toContain('Each answer has its own points.');
  });
});
