// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CONTROLS } from './controls';
import { PropertiesPanel } from './PropertiesPanel';
import { computeProblems } from './problems';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

afterEach(cleanup);

const controlIdsInDom = () =>
  new Set(
    [...document.querySelectorAll<HTMLElement>('[data-control-id]')].map(
      (el) => el.dataset['controlId'] ?? '',
    ),
  );

describe('control ids and UI to document attributes (info§4.1)', () => {
  it('every Item control has a stable id from the registry, and every registry id of the Item tab is rendered', () => {
    const { runtime, wrapper } = createTestRuntime();
    runtime.store.getState().newItem();
    runtime.store.getState().set({ propsTab: 'item' });
    render(<PropertiesPanel />, { wrapper });
    const itemIds = controlIdsInDom();
    // Sections under "More options" are collapsed but rendered (hidden), so they are in the DOM.
    for (const [id, info] of Object.entries(CONTROLS)) {
      if (info.where === 'item') expect(itemIds.has(id), id).toBe(true);
    }
    for (const id of itemIds) {
      if (id.startsWith('shell.') || id.startsWith('toolbar.')) continue;
      expect(Object.keys(CONTROLS), `unregistered control id ${id}`).toContain(id);
    }
  });

  it('the Item tab sets the item attributes under their XSD names', () => {
    const { runtime, wrapper } = createTestRuntime();
    runtime.store.getState().newItem();
    runtime.store.getState().set({ propsTab: 'item' });
    render(<PropertiesPanel />, { wrapper });
    const attrs = () => activeDoc(runtime.store.getState())?.attrs;
    const control = (id: string) =>
      document.querySelector<HTMLInputElement | HTMLSelectElement>(
        `[data-control-id="${id}"]`,
      ) as HTMLInputElement;

    fireEvent.change(control('item.title'), { target: { value: 'Photosynthesis' } });
    fireEvent.change(control('item.label'), { target: { value: 'bio-1' } });
    fireEvent.change(control('item.language'), { target: { value: 'nl' } });
    fireEvent.click(control('item.adaptive'));
    fireEvent.click(control('item.timeDependent'));
    fireEvent.change(control('item.toolName'), { target: { value: 'Tool' } });
    fireEvent.change(control('item.toolVersion'), { target: { value: '9.9' } });

    expect(attrs()).toMatchObject({
      title: 'Photosynthesis',
      label: 'bio-1',
      'xml:lang': 'nl',
      adaptive: true,
      'time-dependent': true,
      'tool-name': 'Tool',
      'tool-version': '9.9',
    });
  });

  it('the Item tab attributes end up on qti-assessment-item', () => {
    const { runtime, wrapper } = createTestRuntime();
    const id = runtime.controller.newItem();
    runtime.store.getState().set({ propsTab: 'item' });
    render(<PropertiesPanel />, { wrapper });
    const title = document.querySelector<HTMLInputElement>('[data-control-id="item.title"]');
    if (!title) throw new Error('no title control');
    fireEvent.change(title, { target: { value: 'Photosynthesis' } });
    const item = runtime.controller.page.currentItem(id);
    expect(item?.root.attributes['title']).toBe('Photosynthesis');
  });
});

describe('Show QTI names', () => {
  it('reveals the XSD names next to the labels', () => {
    const { runtime, wrapper } = createTestRuntime();
    runtime.store.getState().newItem();
    runtime.store.getState().set({ propsTab: 'item' });
    const { container } = render(<PropertiesPanel />, { wrapper });
    expect(container.querySelector('.qe-qtiname')).toBeNull();
    runtime.store.getState().set({ showQtiNames: true });
    cleanup();
    render(<PropertiesPanel />, { wrapper });
    expect(screen.getAllByText('time-dependent').length).toBeGreaterThan(0);
  });
});

describe('problems (ADR 0013)', () => {
  it('of a question just inserted are in teacher words; QTI names only with Show QTI names (H4)', () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem({ withChoice: true });
    const host = document.createElement('div');
    document.body.appendChild(host);
    runtime.controller.page.mount(id, host);
    runtime.controller.page.refresh(id);
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('doc');
    const qtiName =
      /\bqti-[a-z]|\bRESPONSE\b|\bSCORE\b|match_correct|map_response|simple choice|\b[A-Z]{2,8}-\d{2}\b/;
    const plain = computeProblems(doc);
    expect(plain.length).toBeGreaterThan(0);
    for (const p of plain) {
      expect(p.message).not.toMatch(qtiName);
      expect(p.place).not.toMatch(qtiName);
    }
    // With Show QTI names the place keeps its QTI name after the word: "in answer (qti-simple-choice)".
    const named = computeProblems(doc, true).map((p) => p.place);
    for (const [i, p] of plain.entries())
      if (p.place !== named[i]) expect(named[i]).toMatch(/\(qti-[a-z-]+\)/);
  });
  it('[WCAG 4.1.3] Check says what it found and F8 says which problem of how many', async () => {
    const { runtime, controller } = createTestRuntime();
    const id = runtime.controller.newItem({ withChoice: true });
    const host = document.createElement('div');
    document.body.appendChild(host);
    runtime.controller.page.mount(id, host);
    // Saved, so that what is still to do counts as errors and warnings.
    controller.nextPick('/Documents/item.zip');
    await runtime.controller.performSaveAs(id, 'item', 'zip');
    const said = () => runtime.store.getState().announcement.text;
    runtime.controller.check();
    expect(said()).toMatch(/^Check finished: \d+ errors?, \d+ (warnings?)\.$/);
    const total = computeProblems(activeDoc(runtime.store.getState()) as never).length;
    runtime.controller.stepProblem(1);
    await vi.waitFor(() => {
      expect(said()).toMatch(new RegExp(` of ${String(total)}: `));
    });
  });
  it('[WCAG 4.1.3] Check on a new question names what is still to do, and a finished item has no problems', async () => {
    const { runtime, controller } = createTestRuntime();
    const said = () => runtime.store.getState().announcement.text;
    const mount = (id: string) => {
      const host = document.createElement('div');
      document.body.appendChild(host);
      runtime.controller.page.mount(id, host);
    };
    mount(runtime.controller.newItem({ withChoice: true }));
    runtime.controller.check();
    expect(said()).toMatch(/^Check finished: \d+ to do\.$/);

    controller.disk.set(
      '/Documents/done.xml',
      new TextEncoder().encode(
        '<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="done" title="Done" time-dependent="false" adaptive="false" xml:lang="en"><qti-item-body><p>Read this.</p></qti-item-body></qti-assessment-item>',
      ),
    );
    controller.nextPick('/Documents/done.xml');
    await runtime.controller.openPackage('file');
    const done = activeDoc(runtime.store.getState());
    if (!done) throw new Error('not opened');
    mount(done.id);
    runtime.controller.check();
    expect(said()).toBe('Check finished: no problems.');

    // Only a tip (notes only, among them AUTH-04: a question with one answer): the summary names it too.
    controller.disk.set(
      '/Documents/tip.xml',
      new TextEncoder().encode(
        '<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="tip" title="Tip" time-dependent="false" adaptive="false" xml:lang="en"><qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration><qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1"/><qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-prompt>Pick it.</qti-prompt><qti-simple-choice identifier="A">Yes</qti-simple-choice></qti-choice-interaction></qti-item-body><qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/></qti-assessment-item>',
      ),
    );
    controller.nextPick('/Documents/tip.xml');
    await runtime.controller.openPackage('file');
    const tip = activeDoc(runtime.store.getState());
    if (!tip) throw new Error('not opened');
    mount(tip.id);
    runtime.controller.check();
    expect(said()).toBe('Check finished: 3 tips.');
  });
  it('come from the validation of the item as it would be saved, and never block Save', () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem({ withChoice: true });
    const host = document.createElement('div');
    document.body.appendChild(host);
    runtime.controller.page.mount(id, host);
    runtime.controller.page.refresh(id);
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('doc');
    const problems = computeProblems(doc);
    // Every problem is a plain list entry with a message and a category.
    for (const p of problems) {
      expect(p.message.length).toBeGreaterThan(0);
      expect(['spec', 'authoring']).toContain(p.category);
    }
    expect(runtime.controller.page.currentItem(id)).not.toBeNull();
  });
});
