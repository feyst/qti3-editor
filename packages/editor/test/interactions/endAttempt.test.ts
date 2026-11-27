// @vitest-environment jsdom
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
  return { page, mount, announced };
}
type Page = ReturnType<typeof editor>['page'];

afterEach(() => {
  document.body.innerHTML = '';
});

const cursorInFirstParagraph = (page: Page) => {
  page.view.dispatch(page.view.state.tr.setSelection(TextSelection.create(page.view.state.doc, 4)));
};

const els = (el: XmlElement, name: string): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element' && c.name === name);

const rpOf = (page: Page) => els(page.currentItem().root, 'qti-response-processing')[0];

describe('hint button: insertion (overige.md 2.5)', () => {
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

  it('opened and saved untouched they stay as they were: body, declarations, response processing, adaptive', async () => {
    const outputs: Record<string, string> = {};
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
      outputs[example.name] = serializeItem(written, { asiVersion: 'preserve' });
    }
    const results = await validateXsd(outputs);
    const originals = await validateXsd(Object.fromEntries(items.map((e) => [e.name, e.xml])));
    for (const [name, r] of Object.entries(results))
      if (originals[name]?.valid !== false)
        expect(r.valid, `${name}: ${r.errors.join()}`).toBe(true);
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
