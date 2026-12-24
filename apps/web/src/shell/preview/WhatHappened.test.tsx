// @vitest-environment jsdom
// Feedbacks that share their outcome and identifier (a block that shows, one that hides and a
// pop-up, info§5.52, §5.53, §5.89) are each named by their own words in the margin of Try it.
import type { PlayerResult } from '@qti3-editor/preview-citolab';
import { parseItem } from '@qti3-editor/qti-model';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestRuntime } from '../testing';
import { defaultScenario, startSitting } from './sitting';
import { WhatHappened } from './WhatHappened';

afterEach(cleanup);

const words = (element: string, showHide: string, text: string): string =>
  `<${element} outcome-identifier="FEEDBACK" identifier="right" show-hide="${showHide}"><qti-content-body><p>${text}</p></qti-content-body></${element}>`;

const ITEM =
  parseItem(`<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="f" title="F" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>B</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-simple-choice identifier="A">a</qti-simple-choice>
      <qti-simple-choice identifier="B">b</qti-simple-choice>
    </qti-choice-interaction>
    ${words('qti-feedback-block', 'show', 'Solved.')}
    ${words('qti-feedback-block', 'hide', 'Not solved yet.')}
  </qti-item-body>
  <qti-response-processing>
    <qti-set-outcome-value identifier="FEEDBACK"><qti-base-value base-type="identifier">right</qti-base-value></qti-set-outcome-value>
  </qti-response-processing>
  ${words('qti-modal-feedback', 'show', 'Well done.')}
</qti-assessment-item>`);

const shown = (kind: 'block' | 'modal', on: boolean) => ({
  kind,
  outcomeIdentifier: 'FEEDBACK',
  identifier: 'right',
  shown: on,
});

describe('the margin of Try it with feedbacks that share outcome and identifier', () => {
  it('names each by its own words and compares each with its own in the player', () => {
    const entry = startSitting(ITEM, defaultScenario()).submit({ RESPONSE: ['B'] });
    const player: PlayerResult = {
      ok: true,
      outcomes: {},
      numAttempts: 1,
      feedback: [shown('block', true), shown('block', false), shown('modal', true)],
    };
    const { wrapper } = createTestRuntime();
    const { container } = render(
      <WhatHappened
        entries={[
          { entry, player, differs: false, doneDiffers: false, notCompared: false, timed: false },
        ]}
        question={ITEM}
        outside=""
        nullScore=""
        onFix={() => undefined}
      />,
      { wrapper },
    );
    const lines = [...container.querySelectorAll('[data-attempt-feedback]')].map(
      (li) => li.textContent,
    );
    expect(lines).toEqual([
      expect.stringContaining('“Solved.” shows'),
      expect.stringContaining('“Not solved yet.”'),
      expect.stringContaining('“Well done.” shows'),
    ]);
    expect(lines[1]).not.toContain('“Solved.”');
    expect(container.querySelector('[data-players-differ-feedback]')).toBeNull();
  });
});
