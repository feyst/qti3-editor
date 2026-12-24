// @vitest-environment jsdom
// The Draws table (ADR 0045, ADR 0054 section 1): a variable that is filled into equations has a
// row of its own with the drawn values (info§2.3.3, info§5.151.5 math-variable).
import { parseItem } from '@qti3-editor/qti-model';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ShellContextProvider } from '../context';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { DrawsPanel } from './DrawsPanel';

afterEach(cleanup);

const ITEM =
  parseItem(`<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-template-declaration identifier="a" cardinality="single" base-type="integer" math-variable="true"/>
  <qti-template-processing><qti-set-template-value identifier="a"><qti-random-integer min="2" max="9"/></qti-set-template-value></qti-template-processing>
  <qti-item-body><p>Work out <math xmlns="http://www.w3.org/1998/Math/MathML"><mi>a</mi></math>.</p></qti-item-body>
</qti-assessment-item>`);

const cells = (selector: string) =>
  [...document.querySelectorAll(`[data-draws] ${selector} td`)].map((c) => c.textContent);

describe('Draws: a value filled into equations (ADR 0054 section 1)', () => {
  it('has its own row with the drawn values', () => {
    const { runtime, wrapper } = createTestRuntime();
    runtime.store.getState().newItem();
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('no doc');
    const controller = {
      page: { currentItem: () => ITEM, editor: () => undefined },
      packageData: () => undefined,
    };
    const context = { ...runtime.context, controller } as unknown as typeof runtime.context;
    render(<DrawsPanel doc={doc} />, {
      wrapper: ({ children }) =>
        wrapper({
          children: <ShellContextProvider value={context}>{children}</ShellContextProvider>,
        }),
    });
    const values = cells('tr[data-variable="a"]');
    expect(values).toHaveLength(5);
    expect(cells('tr[data-filled="math:a"]')).toEqual(values);
    expect(
      document.querySelector('[data-draws] tr[data-filled="math:a"] th')?.textContent,
    ).toContain('«a» in equations');
  });
});
