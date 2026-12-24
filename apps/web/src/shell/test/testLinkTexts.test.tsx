// @vitest-environment jsdom
// What a teacher reads about the ties between a test and its files: the ⇄ of an item with links to
// the test and the sentence at its Draws (ADR 0054 section 2; info§5.152, info§5.6.14), and who uses
// a section file that is open as a tab (info§7.5, ontwerpvraag 12.2).
import { createPackageData, textFile, zipPackage } from '@qti3-editor/platform';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { DrawsPanel } from '../template/DrawsPanel';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { TestView } from './TestView';

vi.setConfig({ testTimeout: 60_000 });

beforeAll(() => {
  // jsdom has no layout: the outline toolbar measures itself with a ResizeObserver.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(cleanup);

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const Q2 = `<qti-assessment-item xmlns="${NS}" identifier="q2" title="Question 2" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="float"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-template-declaration identifier="START" cardinality="single" base-type="float"/>
  <qti-template-declaration identifier="N" cardinality="single" base-type="integer"/>
  <qti-item-body><p><qti-printed-variable identifier="START"/> <qti-printed-variable identifier="N"/></p></qti-item-body>
  <qti-template-processing>
    <qti-set-template-value identifier="START"><qti-random-integer min="1" max="9"/></qti-set-template-value>
    <qti-set-template-value identifier="N"><qti-random-integer min="1" max="9"/></qti-set-template-value>
  </qti-template-processing>
</qti-assessment-item>`;
const EXAM = `<qti-assessment-test xmlns="${NS}" identifier="exam" title="Exam">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q2" href="../items/q2.xml">
        <qti-template-default template-identifier="START"><qti-sum><qti-base-value base-type="float">1</qti-base-value><qti-base-value base-type="float">2</qti-base-value></qti-sum></qti-template-default>
        <qti-template-default template-identifier="N"><qti-base-value base-type="integer">4</qti-base-value></qti-template-default>
      </qti-assessment-item-ref>
    </qti-assessment-section>
    <qti-assessment-section-ref identifier="S" href="../sections/more.xml"/>
  </qti-test-part>
</qti-assessment-test>`;
const SECTION = `<qti-assessment-section xmlns="${NS}" identifier="S" title="More questions" visible="true">
  <qti-assessment-item-ref identifier="q3" href="../items/q2.xml"/>
</qti-assessment-section>`;
const MANIFEST = `<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1" identifier="M">
  <metadata><schema>QTI Package</schema><schemaversion>3.0.0</schemaversion></metadata>
  <organizations/>
  <resources>
    <resource identifier="T" type="imsqti_test_xmlv3p0" href="tests/exam.xml"><file href="tests/exam.xml"/></resource>
    <resource identifier="I" type="imsqti_item_xmlv3p0" href="items/q2.xml"><file href="items/q2.xml"/></resource>
    <resource identifier="S" type="imsqti_section_xmlv3p0" href="sections/more.xml"><file href="sections/more.xml"/></resource>
  </resources>
</manifest>`;

async function openPackage() {
  const made = createTestRuntime();
  const bytes = zipPackage(
    createPackageData([
      textFile('imsmanifest.xml', MANIFEST),
      textFile('tests/exam.xml', EXAM),
      textFile('items/q2.xml', Q2),
      textFile('sections/more.xml', SECTION),
    ]),
  );
  made.controller.disk.set('/Documents/exam.zip', bytes);
  made.controller.nextPick('/Documents/exam.zip');
  await made.runtime.controller.openPackage('file');
  const open = (path: string) => {
    const summary = made.runtime.store.getState().pkg?.items.find((i) => i.id === path);
    if (!summary) throw new Error(`no ${path}`);
    made.runtime.controller.openItem(summary);
    return doc();
  };
  const doc = () => {
    const active = activeDoc(made.runtime.store.getState());
    if (!active) throw new Error('no document');
    return active;
  };
  return { ...made, open, doc };
}

describe('the ties between a test and its files, in words', () => {
  it('an item with links to the test has ⇄ in the Outline, with what comes from the test', async () => {
    const { open, wrapper } = await openPackage();
    render(<TestView doc={open('tests/exam.xml')} />, { wrapper });
    const marks = document.querySelectorAll('[data-row-links]');
    expect(marks).toHaveLength(1);
    expect(marks[0]?.textContent).toBe('⇄');
    expect(marks[0]?.getAttribute('title')).toBe(
      'Links to the test: START from the test; N from the test',
    );
  });

  it('the Draws of the item say which values the test gives, a formula or a number', async () => {
    const { runtime, open, wrapper } = await openPackage();
    const doc = open('items/q2.xml');
    const host = document.createElement('div');
    document.body.append(host);
    runtime.controller.page.mount(doc.id, host);
    render(<DrawsPanel doc={doc} />, { wrapper });
    const says = (name: string) =>
      document.querySelector(`[data-draws-from-test="${name}"]`)?.textContent;
    expect(says('START')).toBe('In the test «START» starts from a formula (Template values…).');
    expect(says('N')).toBe('In the test «N» starts at 4 (Template values…).');
    host.remove();
  });

  it('[info§7.5] a section file in a tab says which tests use it', async () => {
    const { runtime, doc, wrapper } = await openPackage();
    runtime.controller.openSectionFile('sections/more.xml');
    render(<TestView doc={doc()} />, { wrapper });
    expect(document.querySelector('[data-section-file-bar]')?.textContent).toBe(
      'Section file more.xml Used by 1 test: Exam. A change here changes every test that uses it.',
    );
  });
});
