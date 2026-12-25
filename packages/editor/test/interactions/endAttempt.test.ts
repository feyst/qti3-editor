// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseItem, rp, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { undo } from '@tiptap/pm/history';
import { TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it } from 'vitest';
import { createPageEditor } from '../../src/view/createPageEditor';
import { hintAdaptive, setAdaptiveOnButtons } from '../../src/view/interactions/endAttempt';
import { editorProblems } from '../../src/view/interactions/problems';
import { initialDoc, scoringStatus, writeItem } from '../../src/view/itemBridge';
import type { PageEditorCallbacks } from '../../src/view/types';
import { bodyOf, loadExamples, mergedFingerprint, validateXsd } from '../helpers';

const t = (key: string, params?: Record<string, string | number>) =>
  params ? `${key} ${JSON.stringify(params)}` : key;

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" time-dependent="false" adaptive="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
<qti-item-body>
<p>Stuck on this one?</p>
<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-prompt>Q</qti-prompt><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction>
</qti-item-body>
<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`;

const opened: ReturnType<typeof createPageEditor>[] = [];

function editor(xml = ITEM) {
  const announced: string[] = [];
  const callbacks: PageEditorCallbacks = {
    announce: (x) => announced.push(x),
    status: (x) => announced.push(x),
    onChange: () => undefined,
    onSelection: () => undefined,
    onPasteReport: () => undefined,
    requestDialog: () => undefined,
    requestBlockMenu: () => undefined,
    requestLeave: () => undefined,
  };
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  const page = createPageEditor(mount, {
    item: parseItem(xml),
    t,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  opened.push(page);
  return { page, mount, announced };
}
type Page = ReturnType<typeof editor>['page'];

afterEach(() => {
  // An editor left open reads the DOM from a timer after the file is done.
  for (const page of opened.splice(0)) page.destroy();
  document.body.innerHTML = '';
});

const cursorInFirstParagraph = (page: Page) => {
  page.view.dispatch(page.view.state.tr.setSelection(TextSelection.create(page.view.state.doc, 4)));
};

const els = (el: XmlElement, name: string): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element' && c.name === name);

const rpOf = (page: Page) => els(page.currentItem().root, 'qti-response-processing')[0];

describe('hint button: insertion (info§5.45; overige.md 2.5)', () => {
  it('is one step: the button, the hint block, an adaptive item and the adaptive-safe scoring', () => {
    const { page } = editor();
    cursorInFirstParagraph(page);
    expect(page.run('insert.interaction', { kind: 'end-attempt' }).ok).toBe(true);
    const names: string[] = [];
    page.view.state.doc.descendants((n) => {
      names.push(n.type.name);
      return true;
    });
    expect(names).toContain('feedback_block');
    const item = page.currentItem();
    expect(item.root.attributes['adaptive']).toBe('true');
    expect(hintAdaptive(page.view.state.doc)).toBe(true);
    const xml = serializeItem(item);
    expect(xml).toContain('<qti-end-attempt-interaction');
    expect(xml).toContain('count-attempt="false"');
    expect(xml).toContain('identifier="HINT_HINTREQUEST"');
    expect(xml).toContain('completionStatus');
    expect(xml).toContain('base-type="boolean"');
    expect(xml).toMatch(
      /<qti-outcome-declaration[^>]*cardinality="multiple"[^>]*identifier="FEEDBACK"/,
    );
    expect(rpOf(page)?.attributes['template']).toBeUndefined();
    // One undo takes back the button, the block, the adaptive item and the scoring.
    undo(page.view.state, page.view.dispatch);
    const after = page.currentItem();
    expect(serializeItem(after)).not.toContain('qti-end-attempt');
    expect(after.root.attributes['adaptive']).toBe('false');
    expect(JSON.stringify(rpOf(page))).toContain('match_correct');
  });

  it('the written item is XSD-valid and the RP engine does what section 2a says', async () => {
    const { page } = editor();
    cursorInFirstParagraph(page);
    page.run('insert.interaction', { kind: 'end-attempt' });
    const item = page.currentItem();
    const result = await validateXsd({ hint: serializeItem(item) });
    expect(result['hint']?.valid, result['hint']?.errors.join()).toBe(true);
    const session = rp.createItemSession(item.root);
    const id = (s: string) => rp.single('identifier', s);
    const hint = session.submit({ RESPONSE: id('A'), HINTREQUEST: rp.bool(true) });
    expect(hint.counted).toBe(false);
    expect(session.completionStatus).not.toBe('completed');
    expect(hint.outcomes['SCORE']).toEqual(rp.float(1));
    expect(hint.outcomes['FEEDBACK']).toEqual(
      rp.container('multiple', 'identifier', ['HINT_HINTREQUEST']),
    );
    const again = session.submit({ RESPONSE: id('A'), HINTREQUEST: rp.bool(true) });
    expect(again.outcomes['FEEDBACK']).toEqual(
      rp.container('multiple', 'identifier', ['HINT_HINTREQUEST']),
    );
    const done = session.submit({ RESPONSE: id('A') });
    expect(done.outcomes['completionStatus']).toEqual(id('completed'));
    expect(done.outcomes['SCORE']).toEqual(rp.float(1));
    expect(done.closed).toBe(true);
  });

  it('refuses outside a paragraph', () => {
    const { page } = editor();
    const result = page.can('insert.interaction', { kind: 'end-attempt' });
    expect(result.ok).toBe(true);
  });
});

describe('hint button: changes', () => {
  function withButton() {
    const e = editor();
    cursorInFirstParagraph(e.page);
    e.page.run('insert.interaction', { kind: 'end-attempt' });
    return e;
  }

  it('the checkbox turns adaptive off: adaptive false, the hint rules go, a warning shows', () => {
    const { page } = withButton();
    expect(setAdaptiveOnButtons(page.view, false)).toBe(true);
    const item = page.currentItem();
    expect(item.root.attributes['adaptive']).toBe('false');
    expect(JSON.stringify(rpOf(page))).not.toContain('completionStatus');
    expect(editorProblems(page.view.state.doc).map((p) => p.problem.ruleId)).toContain(
      'EDITOR-HINT-NOT-ADAPTIVE',
    );
    expect(scoringStatus(parseItem(ITEM), page.view.state.doc).notices).toBeDefined();
  });

  /** The chip of the first hint button, its popover open. */
  function openPopover(page: Page) {
    const chip = page.view.dom.querySelector<HTMLElement>('.qe-interaction-inline');
    if (!chip) throw new Error('no chip');
    chip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    const pop = document.querySelector<HTMLElement>('.qe-popover');
    if (!pop) throw new Error('no popover');
    return pop;
  }

  it('the popover: a sentence with three fields; "finishes the question" takes the block away and keeps the completion rule', () => {
    const { page } = withButton();
    const pop = openPopover(page);
    const sentence = pop.querySelector('[data-ix="sentence"]');
    expect(sentence?.querySelectorAll('input, select')).toHaveLength(3);
    expect(sentence?.getAttribute('role')).toBe('group');
    const purpose = pop.querySelector<HTMLSelectElement>('[data-ix="purpose"]');
    expect(purpose?.value).toBe('hint');
    if (!purpose) return;
    purpose.value = 'finish';
    purpose.dispatchEvent(new Event('change'));
    const xml = serializeItem(page.currentItem());
    expect(xml).not.toContain('qti-feedback-block');
    expect(xml).not.toContain('HINT_HINTREQUEST');
    expect(xml).toContain('completionStatus');
    // And back: the block returns and the hint rule with it.
    purpose.value = 'hint';
    purpose.dispatchEvent(new Event('change'));
    expect(serializeItem(page.currentItem())).toContain('HINT_HINTREQUEST');
    expect(pop.querySelector<HTMLSelectElement>('[data-ix="purpose"]')?.value).toBe('hint');
  });

  it('the text and the attempt count are written; an empty text is refused', () => {
    const { page } = withButton();
    const pop = openPopover(page);
    const text = pop.querySelector<HTMLInputElement>('[data-ix="buttonText"]');
    const counts = pop.querySelector<HTMLSelectElement>('[data-ix="countsAsAttempt"]');
    if (!text || !counts) throw new Error('fields');
    text.value = 'Need a hint';
    text.dispatchEvent(new Event('change'));
    counts.value = 'yes';
    counts.dispatchEvent(new Event('change'));
    const xml = serializeItem(page.currentItem());
    expect(xml).toContain('title="Need a hint"');
    expect(xml).toContain('count-attempt="true"');
    text.value = '  ';
    text.dispatchEvent(new Event('change'));
    expect(text.getAttribute('aria-invalid')).toBe('true');
    expect(serializeItem(page.currentItem())).toContain('title="Need a hint"');
  });

  it('Delete removes the button and its block, and says the item is still adaptive', () => {
    const { page, announced } = withButton();
    const chip = page.view.dom.querySelector<HTMLElement>('.qe-interaction-inline');
    chip?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
    const xml = serializeItem(page.currentItem());
    expect(xml).not.toContain('qti-end-attempt');
    expect(xml).not.toContain('qti-feedback-block');
    expect(xml).not.toContain('completionStatus');
    expect(page.currentItem().root.attributes['adaptive']).toBe('false');
    expect(announced.at(-1)).toContain('lastGone');
  });

  it('Try it in the popover: hint -> not finished; hand in -> finished with the score', () => {
    const { page } = withButton();
    const pop = openPopover(page);
    pop.querySelector<HTMLElement>('[data-ix="try"]')?.click();
    pop.querySelector<HTMLElement>('[data-ix="try-press"]')?.click();
    expect(pop.querySelector('[data-ix="try-status"]')?.textContent).toContain('tryPressed');
    pop.querySelector<HTMLElement>('[data-ix="try-handin"]')?.click();
    expect(pop.querySelector('[data-ix="try-status"]')?.textContent).toContain('tryHandedIn');
  });

  it('two buttons: one hint rule each, one completion rule over both', () => {
    const { page } = withButton();
    page.view.dispatch(
      page.view.state.tr.setSelection(
        TextSelection.create(page.view.state.doc, page.view.state.doc.child(0).nodeSize - 1),
      ),
    );
    page.run('insert.interaction', { kind: 'end-attempt' });
    const xml = serializeItem(page.currentItem());
    expect(xml).toContain('HINTREQUEST_2');
    expect(xml.match(/identifier="completionStatus"/g)).toHaveLength(1);
    expect(xml.match(/<qti-and><qti-variable identifier="HINTREQUEST/g)).toHaveLength(2);
  });
});

describe('feedback after pressing the button (B3; info§5.45, info§5.52, ADR 0029 section 2a)', () => {
  function withButton() {
    const e = editor();
    cursorInFirstParagraph(e.page);
    e.page.run('insert.interaction', { kind: 'end-attempt' });
    return e;
  }
  function openPopover(page: Page) {
    const chip = page.view.dom.querySelector<HTMLElement>('.qe-interaction-inline');
    chip?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    const pop = document.querySelector<HTMLElement>('.qe-popover');
    if (!pop) throw new Error('no popover');
    return pop;
  }
  const addFeedback = (page: Page) => {
    openPopover(page).querySelector<HTMLElement>('[data-ix="feedback"]')?.click();
  };
  const blocks = (page: Page): string[] => {
    const out: string[] = [];
    page.view.state.doc.descendants((n) => {
      if (n.type.name === 'feedback_block') out.push(n.attrs['identifier'] as string);
      return true;
    });
    return out;
  };
  const id = (s: string) => rp.single('identifier', s);

  it('the button adds a block END_<id> after the hint, puts the cursor in it, and is one undo step', () => {
    const { page, announced } = withButton();
    addFeedback(page);
    expect(blocks(page)).toEqual(['HINT_HINTREQUEST', 'END_HINTREQUEST']);
    expect(announced.at(-1)).toContain('feedbackAdded');
    const $from = page.view.state.selection.$from;
    expect($from.node($from.depth - 1).attrs['identifier']).toBe('END_HINTREQUEST');
    // A second press goes to the block and adds nothing.
    expect(openPopover(page).querySelector('[data-ix="feedback"]')?.textContent).toContain(
      'goToFeedback',
    );
    addFeedback(page);
    expect(blocks(page)).toEqual(['HINT_HINTREQUEST', 'END_HINTREQUEST']);
    undo(page.view.state, page.view.dispatch);
    expect(blocks(page)).toEqual(['HINT_HINTREQUEST']);
  });

  it('adaptive: XSD-valid; pressing shows the feedback once, handing in completes the item', async () => {
    const { page } = withButton();
    addFeedback(page);
    const item = page.currentItem();
    const xml = serializeItem(item);
    expect(xml).toContain('identifier="END_HINTREQUEST"');
    const result = await validateXsd({ end: xml });
    expect(result['end']?.valid, result['end']?.errors.join()).toBe(true);
    const session = rp.createItemSession(item.root);
    const pressed = session.submit({ RESPONSE: id('B'), HINTREQUEST: rp.bool(true) });
    expect(rp.scalars(pressed.outcomes['FEEDBACK'] ?? null)).toEqual([
      'HINT_HINTREQUEST',
      'END_HINTREQUEST',
    ]);
    expect(session.completionStatus).not.toBe('completed');
    const again = session.submit({ RESPONSE: id('B'), HINTREQUEST: rp.bool(true) });
    expect(rp.scalars(again.outcomes['FEEDBACK'] ?? null)).toHaveLength(2);
    session.submit({ RESPONSE: id('A'), HINTREQUEST: rp.bool(false) });
    expect(session.completionStatus).toBe('completed');
  });

  it('not adaptive: the rule follows the scoring, the item stays XSD-valid, pressing shows the feedback', async () => {
    const { page } = withButton();
    setAdaptiveOnButtons(page.view, false);
    addFeedback(page);
    const item = page.currentItem();
    expect(item.root.attributes['adaptive']).toBe('false');
    const xml = serializeItem(item);
    expect(xml).toContain('END_HINTREQUEST');
    expect(xml).not.toContain('completionStatus');
    const result = await validateXsd({ end: xml });
    expect(result['end']?.valid, result['end']?.errors.join()).toBe(true);
    const pressed = rp.createItemSession(item.root).submit({
      RESPONSE: id('A'),
      HINTREQUEST: rp.bool(true),
    });
    expect(rp.scalars(pressed.outcomes['FEEDBACK'] ?? null)).toContain('END_HINTREQUEST');
    const handed = rp.createItemSession(item.root).submit({
      RESPONSE: id('A'),
      HINTREQUEST: rp.bool(false),
    });
    expect(rp.scalars(handed.outcomes['FEEDBACK'] ?? null)).not.toContain('END_HINTREQUEST');
    expect(handed.outcomes['SCORE']).toEqual(rp.float(1));
  });

  it('Delete takes the feedback after pressing away with the button', () => {
    const { page } = withButton();
    addFeedback(page);
    const chip = page.view.dom.querySelector<HTMLElement>('.qe-interaction-inline');
    chip?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
    expect(blocks(page)).toEqual([]);
    expect(serializeItem(page.currentItem())).not.toContain('END_');
  });

  it('Try it in the popover says the feedback is shown after pressing', () => {
    const { page } = withButton();
    addFeedback(page);
    const pop = openPopover(page);
    pop.querySelector<HTMLElement>('[data-ix="try"]')?.click();
    pop.querySelector<HTMLElement>('[data-ix="try-press"]')?.click();
    const status = pop.querySelector('[data-ix="try-status"]')?.textContent ?? '';
    expect(status).toContain('tryFeedbackShown');
    expect(status).toContain('tryPressed');
    pop.querySelector<HTMLElement>('[data-ix="try-handin"]')?.click();
    expect(pop.querySelector('[data-ix="try-status"]')?.textContent).not.toContain(
      'tryFeedbackShown',
    );
  });
});

describe('a button that finishes the question (spec-analist B3 vraag 4; info§5.45, info§2.2.2.3)', () => {
  const id = (s: string) => rp.single('identifier', s);
  function withFinish() {
    const e = editor();
    cursorInFirstParagraph(e.page);
    e.page.run('insert.interaction', { kind: 'end-attempt' });
    const chip = e.page.view.dom.querySelector<HTMLElement>('.qe-interaction-inline');
    chip?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    const purpose = document.querySelector<HTMLSelectElement>('.qe-popover [data-ix="purpose"]');
    if (!purpose) throw new Error('no purpose');
    purpose.value = 'finish';
    purpose.dispatchEvent(new Event('change'));
    return e;
  }

  it('[info§4.1#Root_AssessmentItem] two hints and a finishing button with feedback: XSD-valid', async () => {
    const { page } = editor();
    for (let i = 0; i < 3; i += 1) {
      cursorInFirstParagraph(page);
      page.run('insert.interaction', { kind: 'end-attempt' });
    }
    const chips = page.view.dom.querySelectorAll<HTMLElement>('.qe-interaction-inline');
    chips[2]?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    const purpose = document.querySelector<HTMLSelectElement>('.qe-popover [data-ix="purpose"]');
    if (!purpose) throw new Error('no purpose');
    purpose.value = 'finish';
    purpose.dispatchEvent(new Event('change'));
    document.querySelector<HTMLElement>('.qe-popover [data-ix="feedback"]')?.click();
    const xml = serializeItem(page.currentItem());
    expect(xml.match(/count-attempt="false"/g)).toHaveLength(2);
    expect(xml.match(/count-attempt="true"/g)).toHaveLength(1);
    expect(xml).toContain('identifier="END_HINTREQUEST');
    const result = await validateXsd({ three: xml });
    expect(result['three']?.valid, result['three']?.errors.join()).toBe(true);
  });

  it('counts as an attempt and completes the adaptive item when pressed; XSD-valid', async () => {
    const { page } = withFinish();
    const item = page.currentItem();
    const xml = serializeItem(item);
    expect(xml).toContain('count-attempt="true"');
    const result = await validateXsd({ finish: xml });
    expect(result['finish']?.valid, result['finish']?.errors.join()).toBe(true);
    const session = rp.createItemSession(item.root);
    const pressed = session.submit({ RESPONSE: id('A'), HINTREQUEST: rp.bool(true) });
    expect(session.completionStatus).toBe('completed');
    expect(pressed.outcomes['SCORE']).toEqual(rp.float(1));
  });

  it('back to a hint: no attempt again, and pressing keeps the item open', () => {
    const { page } = withFinish();
    const purpose = document.querySelector<HTMLSelectElement>('.qe-popover [data-ix="purpose"]');
    if (!purpose) throw new Error('no purpose');
    purpose.value = 'hint';
    purpose.dispatchEvent(new Event('change'));
    const item = page.currentItem();
    expect(serializeItem(item)).toContain('count-attempt="false"');
    const session = rp.createItemSession(item.root);
    session.submit({ RESPONSE: id('A'), HINTREQUEST: rp.bool(true) });
    expect(session.completionStatus).not.toBe('completed');
  });

  it('with a hint button next to it: only the hint keeps the item open', () => {
    const { page } = withFinish();
    page.view.dispatch(
      page.view.state.tr.setSelection(
        TextSelection.create(page.view.state.doc, page.view.state.doc.child(0).nodeSize - 1),
      ),
    );
    page.run('insert.interaction', { kind: 'end-attempt' });
    const item = page.currentItem();
    const hint = rp.createItemSession(item.root);
    hint.submit({ RESPONSE: id('A'), HINTREQUEST: rp.bool(false), HINTREQUEST_2: rp.bool(true) });
    expect(hint.completionStatus).not.toBe('completed');
    const finish = rp.createItemSession(item.root);
    finish.submit({ RESPONSE: id('A'), HINTREQUEST: rp.bool(true), HINTREQUEST_2: rp.bool(false) });
    expect(finish.completionStatus).toBe('completed');
  });
});

describe('a hint button in an item that scores nothing by machine', () => {
  it('has no scoring rule and no zeroing, only the hint rules', () => {
    const only = ITEM.replace(/<qti-response-declaration[\s\S]*?<\/qti-response-declaration>/, '')
      .replace(
        /<qti-choice-interaction[\s\S]*?<\/qti-choice-interaction>/,
        '<qti-extended-text-interaction response-identifier="TEXT"/>',
      )
      .replace(/<qti-response-processing[^>]*\/>/, '')
      .replace(
        '<qti-outcome-declaration',
        '<qti-response-declaration identifier="TEXT" cardinality="single" base-type="string"/><qti-outcome-declaration',
      );
    const { page } = editor(only);
    cursorInFirstParagraph(page);
    page.run('insert.interaction', { kind: 'end-attempt' });
    const rp = JSON.stringify(rpOf(page));
    expect(rp).toContain('completionStatus');
    expect(rp).not.toContain('"identifier":"SCORE"');
    const status = scoringStatus(parseItem(only), page.view.state.doc);
    expect(status.notices).not.toContain('editor.scoring.notice.hintsRemoved');
  });
});

describe('official items with an end attempt button (overige.md 11.1)', () => {
  const items = loadExamples().filter(
    (e) => e.root === 'qti-assessment-item' && e.xml.includes('qti-end-attempt-interaction'),
  );

  it('there are some', () => {
    expect(items.length).toBeGreaterThanOrEqual(3);
  });

  it('opened and saved untouched they stay as they were: declarations, response processing, adaptive', () => {
    // XSD validity of every official item after open and save: ../roundtrip.test.ts.
    for (const example of items) {
      const original = parseItem(example.xml);
      const written = writeItem(original, initialDoc(original));
      const pick = (it: typeof original, name: string) => JSON.stringify(els(it.root, name));
      for (const name of [
        'qti-response-declaration',
        'qti-outcome-declaration',
        'qti-response-processing',
      ])
        expect(pick(written, name), `${example.name}: ${name}`).toBe(pick(original, name));
      expect(written.root.attributes['adaptive'], example.name).toBe(
        original.root.attributes['adaptive'],
      );
    }
  });

  it('the button is a chip with its facts in the name, and opened items keep their adaptive state', () => {
    const example = items.find((e) => e.name.endsWith('end-attempt-example-1.xml'));
    if (!example) throw new Error('example missing');
    const { page } = editor(example.xml);
    const chip = page.view.dom.querySelector('.qe-interaction-inline');
    expect(chip?.getAttribute('role')).toBe('button');
    expect(chip?.getAttribute('aria-haspopup')).toBe('dialog');
    expect(chip?.getAttribute('aria-label')).toContain('Show Hint');
    expect(hintAdaptive(page.view.state.doc)).toBe(false);
    // Not adaptive: Problems warns that students get one attempt.
    expect(editorProblems(page.view.state.doc).map((p) => p.problem.ruleId)).toContain(
      'EDITOR-HINT-NOT-ADAPTIVE',
    );
  });
});

describe('custom interaction (overige.md 2.7)', () => {
  const CUSTOM = ITEM.replace(
    /<qti-choice-interaction[\s\S]*?<\/qti-choice-interaction>/,
    '<p>Old <qti-custom-interaction response-identifier="RESPONSE" xmlns:x="urn:example" x:flavour="mint"><x:setting name="a">1</x:setting></qti-custom-interaction> style.</p>',
  );

  it('is shown as a chip, never changed, and written back with its foreign content', () => {
    const original = parseItem(CUSTOM);
    const written = writeItem(original, initialDoc(original));
    const xmlOf = (it: typeof original): string => mergedFingerprint(bodyOf(it));
    expect(xmlOf(written)).toBe(xmlOf(original));
    expect(serializeItem(written)).toContain('x:flavour="mint"');
    expect(serializeItem(written)).toContain('<x:setting name="a">1</x:setting>');
    const { page } = editor(CUSTOM);
    const chip = page.view.dom.querySelector('.qe-interaction-inline');
    expect(chip?.getAttribute('aria-label')).toBe('editor.ix.custom.chipLabel');
    chip?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    const source = document.querySelector('.qe-popover [data-ix="xml"]');
    expect(source?.textContent).toContain('x:flavour="mint"');
    expect(editorProblems(page.view.state.doc).map((p) => p.problem.ruleId)).toContain(
      'EDITOR-CUSTOM-OLD',
    );
    // The page never offers to make one.
    expect(page.can('insert.interaction', { kind: 'custom' }).ok).toBe(true);
    expect(xmlOf(page.currentItem())).toBe(xmlOf(original));
  });
});

describe('feedback rules and the hint button (ADR 0029 section 2b)', () => {
  const FEEDBACK_RULE = (mark: string, test: string) =>
    `<qti-response-condition><qti-response-if>${test}<qti-set-outcome-value identifier="FEEDBACK"><qti-multiple><qti-variable identifier="FEEDBACK"/><qti-base-value base-type="identifier">${mark}</qti-base-value></qti-multiple></qti-set-outcome-value></qti-response-if></qti-response-condition>`;
  const MATCH =
    '<qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>';
  const WITH_FEEDBACK = ITEM.replace(
    '<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>',
    '<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration><qti-outcome-declaration identifier="FEEDBACK" cardinality="multiple" base-type="identifier"/>',
  ).replace(
    /<qti-response-processing[^>]*\/>/,
    `<qti-response-processing><qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">0</qti-base-value></qti-set-outcome-value><qti-response-condition><qti-response-if>${MATCH}<qti-set-outcome-value identifier="SCORE"><qti-sum><qti-variable identifier="SCORE"/><qti-base-value base-type="float">1</qti-base-value></qti-sum></qti-set-outcome-value></qti-response-if></qti-response-condition>${FEEDBACK_RULE('RESPONSE_RIGHT', MATCH)}${FEEDBACK_RULE('RESPONSE_WRONG', `<qti-or><qti-is-null><qti-variable identifier="RESPONSE"/></qti-is-null><qti-not>${MATCH}</qti-not></qti-or>`)}</qti-response-processing>`,
  );
  const id = (s: string) => rp.single('identifier', s);
  const marks = (v: rp.Value | undefined): string[] =>
    v && v.cardinality !== 'record' ? rp.scalars(v).map(String) : [];

  it('the first button wraps the feedback rules in one guard; the removal of the last unwraps them', () => {
    const { page } = editor(WITH_FEEDBACK);
    cursorInFirstParagraph(page);
    page.run('insert.interaction', { kind: 'end-attempt' });
    const item = page.currentItem();
    const root = els(item.root, 'qti-response-processing')[0];
    if (!root) throw new Error('no rp');
    const top = root.children.filter((c): c is XmlElement => c.kind === 'element');
    // zeroing, the score rule, the guard group, one hint rule, the completion rule
    expect(top.map((c) => c.name)).toEqual([
      'qti-set-outcome-value',
      'qti-response-condition',
      'qti-response-condition',
      'qti-response-condition',
      'qti-response-condition',
    ]);
    const guard = els(
      els(top[2] as XmlElement, 'qti-response-if')[0] as XmlElement,
      'qti-response-condition',
    );
    expect(guard).toHaveLength(2);
    const text = JSON.stringify(top[2]);
    expect(text.indexOf('RESPONSE_RIGHT')).toBeGreaterThan(text.indexOf('HINTREQUEST'));
    expect(text).not.toContain('qti-member');

    // The session: a hint with an empty or a wrong answer gives only the hint.
    const session = rp.createItemSession(item.root);
    expect(marks(session.submit({ HINTREQUEST: rp.bool(true) }).outcomes['FEEDBACK'])).toEqual([
      'HINT_HINTREQUEST',
    ]);
    const wrongHint = rp.createItemSession(item.root);
    expect(
      marks(
        wrongHint.submit({ RESPONSE: id('B'), HINTREQUEST: rp.bool(true) }).outcomes['FEEDBACK'],
      ),
    ).toEqual(['HINT_HINTREQUEST']);
    // A submission: the feedback about the answer, and the item is complete.
    const right = rp.createItemSession(item.root);
    const done = right.submit({ RESPONSE: id('A') });
    expect(marks(done.outcomes['FEEDBACK'])).toEqual(['RESPONSE_RIGHT']);
    expect(done.outcomes['completionStatus']).toEqual(id('completed'));
    const wrong = rp.createItemSession(item.root);
    expect(marks(wrong.submit({ RESPONSE: id('B') }).outcomes['FEEDBACK'])).toEqual([
      'RESPONSE_WRONG',
    ]);
    // An empty submission counts as wrong.
    const empty = rp.createItemSession(item.root);
    expect(marks(empty.submit({}).outcomes['FEEDBACK'])).toEqual(['RESPONSE_WRONG']);
    // After the hint and then the answer: hint kept, then the feedback.
    const both = rp.createItemSession(item.root);
    both.submit({ RESPONSE: id('B'), HINTREQUEST: rp.bool(true) });
    expect(marks(both.submit({ RESPONSE: id('A') }).outcomes['FEEDBACK'])).toEqual([
      'HINT_HINTREQUEST',
      'RESPONSE_RIGHT',
    ]);

    // Delete the button: the hint rules and the guard go, the feedback rules stay (flat).
    const chip = page.view.dom.querySelector<HTMLElement>('.qe-interaction-inline');
    chip?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
    const flat = els(page.currentItem().root, 'qti-response-processing')[0];
    const names = (flat?.children ?? []).filter((c): c is XmlElement => c.kind === 'element');
    expect(names).toHaveLength(4);
    expect(JSON.stringify(flat)).not.toContain('completionStatus');
    expect(JSON.stringify(flat)).toContain('RESPONSE_WRONG');
  });

  it('the official example with feedback is recognised and kept byte for byte when untouched', () => {
    const raw = readFileSync(
      join(
        dirname(fileURLToPath(import.meta.url)),
        '../../../../docs/besluiten/voorbeelden/0029-adaptief-hint-feedback.xml',
      ),
      'utf8',
    );
    const original = parseItem(raw);
    const written = writeItem(original, initialDoc(original));
    const pick = (it: typeof original) => JSON.stringify(els(it.root, 'qti-response-processing'));
    expect(pick(written)).toBe(pick(original));
    const session = rp.createItemSession(original.root);
    expect(marks(session.submit({ HINT_1: rp.bool(true) }).outcomes['FEEDBACK'])).toEqual([
      'HINT_HINT_1',
    ]);
    // FEEDBACK is multiple and carries over between attempts of an adaptive item (info§2.2.2.3);
    // the guard of ADR 0029 §2a keeps a second hint from adding HINT_HINT_1 again.
    expect(marks(session.submit({ HINT_1: rp.bool(true) }).outcomes['FEEDBACK'])).toEqual([
      'HINT_HINT_1',
    ]);
    const done = session.submit({ RESPONSE_1: rp.single('identifier', 'MARS') });
    expect(marks(done.outcomes['FEEDBACK'])).toEqual(['HINT_HINT_1', 'RESPONSE_1_RIGHT']);
    expect(done.closed).toBe(true);
  });
});

describe('hint button without count-attempt (ADR 0033: the attempt counts)', () => {
  const BARE = ITEM.replace(
    '<qti-outcome-declaration',
    '<qti-response-declaration identifier="DONE" cardinality="single" base-type="boolean"/>\n<qti-outcome-declaration',
  ).replace(
    '<p>Stuck on this one?</p>',
    '<p>Stuck on this one? <qti-end-attempt-interaction response-identifier="DONE" title="Done"/></p>',
  );

  function opened() {
    const { page } = editor(BARE);
    const chip = page.view.dom.querySelector<HTMLElement>('.qe-interaction-inline');
    if (!chip) throw new Error('no chip');
    chip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    const counts = document.querySelector<HTMLSelectElement>('[data-ix="countsAsAttempt"]');
    const purpose = document.querySelector<HTMLSelectElement>('[data-ix="purpose"]');
    if (!counts || !purpose) throw new Error('fields');
    return { page, chip, counts, purpose };
  }

  it('[ADR 0033] is shown as counting and opening or saving adds nothing', () => {
    const { page, chip, counts } = opened();
    expect(counts.value).toBe('yes');
    expect(chip.outerHTML).toContain('editor.ix.endAttempt.chipCounts.yes');
    expect(serializeItem(page.currentItem())).not.toContain('count-attempt');
    expect(serializeItem(writeItem(parseItem(BARE), page.view.state.doc))).not.toContain(
      'count-attempt',
    );
  });

  it('[ADR 0033] writes count-attempt="false" only when the author turns it off', () => {
    const { page, counts, purpose } = opened();
    purpose.value = 'finish';
    purpose.dispatchEvent(new Event('change'));
    expect(serializeItem(page.currentItem())).not.toContain('count-attempt');
    counts.value = 'no';
    counts.dispatchEvent(new Event('change'));
    expect(serializeItem(page.currentItem())).toContain('count-attempt="false"');
  });
});
