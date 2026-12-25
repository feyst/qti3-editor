// @vitest-environment jsdom
// The line above "Not right yet" about work to do, and the number in its heading (desktop
// walkthrough 2026-12-25, M2).
import '../editorTexts';
import { cleanup, render, screen } from '@testing-library/react';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestRuntime } from '../testing';
import { attentionOf, resetCheckup } from './attention';
import { indexPackage } from './lines';
import { NotRightYet } from './NotRightYet';

afterEach(cleanup);

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

describe('a to-do in "Not right yet"', () => {
  it('is counted in the heading, and the line about it promises no error on save', () => {
    const pkg = cp.createPackage({ identifier: 'PKG-todo' });
    cp.addItem(
      pkg,
      parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q1" title="Q1" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"/>
  <qti-item-body><p><qti-text-entry-interaction response-identifier="RESPONSE"/></p></qti-item-body>
</qti-assessment-item>`),
      { path: 'items/q1.xml' },
    );
    cp.finalizePackage(pkg);
    const index = indexPackage(pkg);
    resetCheckup();
    const list = attentionOf(pkg, index);
    expect([list.todo, list.flat.length]).toEqual([1, 1]);
    const nothing = () => undefined;
    const { wrapper } = createTestRuntime();
    render(
      <NotRightYet
        list={list}
        pkg={pkg}
        index={index}
        onFix={nothing}
        onUseFile={nothing}
        onSetLanguages={nothing}
        onOpen={nothing}
      />,
      { wrapper },
    );
    expect(screen.getByRole('heading', { name: 'Not right yet (1)' })).toBeTruthy();
    expect(document.querySelector('[data-attention-todo]')?.textContent).toBe(
      '1 thing is still to do. Finish it before you export.',
    );
  });
});
