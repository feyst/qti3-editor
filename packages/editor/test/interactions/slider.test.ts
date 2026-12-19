// @vitest-environment jsdom
import { createItem, parseItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { nodeType } from '../../src/page/schemaAccess';
import { createPageEditor } from '../../src/view/createPageEditor';
import {
  applyIntent,
  createSlider,
  fmt,
  kindOf,
  middleOf,
  modelOf,
  readSliderState,
  snapTo,
  sliderFacts,
} from '../../src/view/interactions';
import { withAttr } from '../../src/view/interactions/model';
import { initialDoc, pageProblemsFor, writeItem } from '../../src/view/itemBridge';
import type { PageEditorCallbacks } from '../../src/view/types';
import { bodyOf, loadExamples, mergedFingerprint, validateXsd } from '../helpers';

const t = (key: string, params?: Record<string, string | number>) =>
  params ? `${key} ${JSON.stringify(params)}` : key;

const callbacks: PageEditorCallbacks = {
  announce: () => undefined,
  status: () => undefined,
  onChange: () => undefined,
  onSelection: () => undefined,
  onPasteReport: () => undefined,
  requestDialog: () => undefined,
  requestBlockMenu: () => undefined,
  requestLeave: () => undefined,
};

function editor() {
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  const page = createPageEditor(mount, {
    item: createItem({ identifier: 'i', title: 't', lang: 'en' }),
    t,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  page.run('insert.interaction', { kind: 'slider' });
  return { page, mount };
}

type Page = ReturnType<typeof editor>['page'];

const slider = (page: Page) => {
  const found: { xml: XmlElement; key: string[]; state: Record<string, unknown>; pos: number }[] =
    [];
  page.view.state.doc.descendants((n, pos) => {
    if (n.type.name === 'interaction')
      found.push({
        xml: n.attrs['xml'] as XmlElement,
        key: n.attrs['key'] as string[],
        state: (n.attrs['editor'] as Record<string, unknown> | undefined) ?? {},
        pos,
      });
    return true;
  });
  const last = found.at(-1);
  if (!last) throw new Error('no slider');
  return last;
};

/** Applies an intent the way the page does: one transaction on the node. */
function intend(page: Page, intent: Parameters<typeof applyIntent>[4]) {
  const s = slider(page);
  const change = applyIntent(t, s.xml, s.key, s.state, intent);
  page.setNodeAttrs(s.pos, {
    xml: change.xml,
    key: change.key,
    editor: { ...s.state, ...change.state },
  });
  return change;
}

const xmlOfPage = (page: Page) => serializeItem(page.currentItem());

describe('slider model', () => {
  const shape = { lo: 0, hi: 100, step: 10 };
  it('snaps to the nearest step inside the bounds', () => {
    expect(snapTo(shape, 84)).toBe(80);
    expect(snapTo(shape, 86)).toBe(90);
    expect(snapTo(shape, -5)).toBe(0);
    expect(snapTo({ lo: 0, hi: 95, step: 10 }, 99)).toBe(90);
    expect(snapTo({ lo: 0, hi: 1, step: 0.1 }, 0.3)).toBe(0.3);
  });

  it('middle of a range is rounded down to a step', () => {
    expect(middleOf(shape, [80, 90])).toBe(80);
    expect(middleOf({ lo: 0, hi: 100, step: 5 }, [80, 90])).toBe(85);
  });

  it('MINMAX-05: the other end moves along and the notice says so', () => {
    const { xml } = createSlider('RESPONSE');
    const up = applyIntent(t, xml, [], {}, { lower: 150 });
    expect(up.xml?.attributes['lower-bound']).toBe('150');
    expect(up.xml?.attributes['upper-bound']).toBe('150');
    expect(up.announce).toContain('movedUpper');
    const down = applyIntent(t, xml, [], {}, { upper: 0 });
    expect(down.xml?.attributes['lower-bound']).toBe('0');
    const lower = applyIntent(t, withAttr(xml, 'lower-bound', '20'), [], {}, { upper: 10 });
    expect(lower.xml?.attributes['lower-bound']).toBe('10');
    expect(lower.announce).toContain('movedLower');
  });

  it('a step with decimals makes the answer a float, with a notice', () => {
    const { xml } = createSlider('RESPONSE');
    const c = applyIntent(t, xml, [], {}, { step: 0.5 });
    expect(c.state?.['baseType']).toBe('float');
    expect(c.announce).toContain('nowFloat');
    expect(c.xml?.attributes['step']).toBe('0.5');
    expect(applyIntent(t, xml, [], {}, { step: 1 }).xml?.attributes['step']).toBeUndefined();
  });

  it('the key clicks on the nearest step and moves inside shrinking bounds', () => {
    const { xml } = createSlider('RESPONSE');
    const set = applyIntent(t, withAttr(xml, 'step', '10'), [], {}, { key: 84 });
    expect(set.key).toEqual(['80']);
    const shrink = applyIntent(t, set.xml ?? xml, ['80'], set.state ?? {}, { upper: 50 });
    expect(shrink.key).toEqual(['50']);
    expect(shrink.announce).toContain('keyMoved');
  });

  it('a range: starts at key +- one step, grows with the key, keeps the key when pulled past', () => {
    const { xml } = createSlider('RESPONSE');
    const base = applyIntent(t, withAttr(xml, 'step', '5'), [], {}, { key: 85 });
    const on = applyIntent(t, base.xml ?? xml, ['85'], base.state ?? {}, { rangeOn: true });
    expect(on.state?.['range']).toEqual([80, 90]);
    const grown = applyIntent(t, on.xml ?? xml, ['85'], on.state ?? {}, { key: 95 });
    expect(grown.state?.['range']).toEqual([80, 95]);
    const pulled = applyIntent(t, on.xml ?? xml, ['85'], on.state ?? {}, { range: [90, 100] });
    expect(pulled.key).toEqual(['85']);
    expect(pulled.announce).toContain('keyOutside');
    const off = applyIntent(t, on.xml ?? xml, ['85'], on.state ?? {}, { range: null });
    expect(off.state?.['range']).toBeNull();
  });

  it('facts name the numbers, the range and who scores', () => {
    const { xml } = createSlider('RESPONSE');
    expect(sliderFacts(t, xml, [], {})).toContain('facts.none');
    expect(sliderFacts(t, xml, ['40'], {})).toContain('facts.exact');
    expect(sliderFacts(t, xml, ['40'], { range: [30, 50] })).toContain('"from":"30"');
  });
});

describe('slider in the page', () => {
  it('is inserted with bounds 0..100, an integer single declaration and no key', () => {
    const { page } = editor();
    const xml = xmlOfPage(page);
    expect(xml).toContain('<qti-slider-interaction');
    expect(xml).toContain('lower-bound="0"');
    expect(xml).toContain('upper-bound="100"');
    expect(xml).toMatch(/<qti-response-declaration[^>]*base-type="integer"/);
    expect(xml).not.toContain('qti-correct-response');
  });

  it('draws one thumb, the sentence with its fields and the facts in the name', () => {
    const { page, mount } = editor();
    const thumbs = [...mount.querySelectorAll<HTMLElement>('[role="slider"]')].filter(
      (x) => !x.hidden,
    );
    expect(thumbs).toHaveLength(1);
    expect(thumbs[0]?.getAttribute('aria-label')).toBe('editor.ix.slider.thumb.key');
    const sentence = mount.querySelector<HTMLElement>('.qe-ix-sentence');
    expect(sentence?.getAttribute('role')).toBe('group');
    expect(sentence?.querySelectorAll('input, select')).toHaveLength(5);
    expect(page.view.dom.querySelector('[data-qe-object]')?.getAttribute('aria-label')).toContain(
      'facts.none',
    );
  });

  it('keys: arrows one step, Page keys ten, Home/End, Delete clears the key', () => {
    const { page, mount } = editor();
    const thumb = mount.querySelector<HTMLElement>('[data-thumb="key"]');
    if (!thumb) throw new Error('no thumb');
    const press = (key: string) =>
      thumb.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    press('ArrowRight');
    expect(slider(page).key).toEqual(['0']);
    press('ArrowRight');
    expect(slider(page).key).toEqual(['1']);
    press('PageUp');
    expect(slider(page).key).toEqual(['11']);
    press('End');
    expect(slider(page).key).toEqual(['100']);
    press('ArrowRight');
    expect(slider(page).key).toEqual(['100']);
    press('Home');
    expect(slider(page).key).toEqual(['0']);
    press('Delete');
    expect(slider(page).key).toEqual([]);
    expect(thumb.hasAttribute('aria-valuenow')).toBe(false);
  });

  it('a field of the sentence changes the XML, keeps its element and refuses a bad step', () => {
    const { page, mount } = editor();
    const field = (n: string) => mount.querySelector<HTMLInputElement>(`[data-ix="${n}"]`);
    const upper = field('highest');
    if (!upper) throw new Error('no field');
    upper.value = '50';
    upper.dispatchEvent(new Event('change'));
    expect(slider(page).xml.attributes['upper-bound']).toBe('50');
    expect(field('highest')).toBe(upper);
    const step = field('step');
    if (!step) throw new Error('no step');
    step.value = '0';
    step.dispatchEvent(new Event('change'));
    expect(step.getAttribute('aria-invalid')).toBe('true');
    expect(slider(page).xml.attributes['step']).toBeUndefined();
    step.value = '5';
    step.dispatchEvent(new Event('change'));
    expect(step.hasAttribute('aria-invalid')).toBe(false);
    expect(slider(page).xml.attributes['step']).toBe('5');
  });

  it('"a range" shows two more thumbs, the band and the range sentence', () => {
    const { page, mount } = editor();
    intend(page, { step: 5 });
    intend(page, { key: 85 });
    const counts = mount.querySelector<HTMLSelectElement>('[data-ix="counts"]');
    if (!counts) throw new Error('no counts');
    counts.value = 'range';
    counts.dispatchEvent(new Event('change'));
    expect(slider(page).state['range']).toEqual([80, 90]);
    const visible = [...mount.querySelectorAll<HTMLElement>('[role="slider"]')].filter(
      (x) => !x.hidden,
    );
    expect(visible.map((x) => x.dataset['thumb'])).toEqual(['from', 'to', 'key']);
    expect(mount.querySelector<HTMLElement>('.qe-slider-band')?.hidden).toBe(false);
    expect(mount.querySelector('.qe-ix-sentence')?.getAttribute('data-sentence-key')).toBe(
      'editor.ix.slider.sentence.range',
    );
    expect(kindOf('qti-slider-interaction')?.id).toBe('slider');
  });

  it('a pulled range past the key leaves a warning problem and the middle as correct response', async () => {
    const { page } = editor();
    intend(page, { step: 5 });
    intend(page, { key: 85 });
    intend(page, { rangeOn: true });
    intend(page, { range: [90, 100] });
    const problems = pageProblemsFor(page.currentItem(), page.view.state.doc);
    expect(problems.some((p) => p.problem.ruleId === 'EDITOR-RANGE-KEY')).toBe(true);
    const xml = xmlOfPage(page);
    expect(xml).toMatch(/<qti-correct-response>\s*<qti-value>95<\/qti-value>/);
    const result = await validateXsd({ pulled: xml });
    expect(result['pulled']?.valid, result['pulled']?.errors.join()).toBe(true);
  });
});

describe('every setting of 7.1 gives XSD-valid XML (info§5.134)', () => {
  it('bounds, step, step-label, orientation, reverse, float, starts at, correct value', async () => {
    const { page } = editor();
    const s0 = slider(page);
    let xml = withAttr(s0.xml, 'step-label', 'true');
    xml = withAttr(xml, 'orientation', 'vertical');
    xml = withAttr(xml, 'reverse', 'true');
    page.setNodeAttrs(s0.pos, { xml });
    intend(page, { lower: 0, upper: 10, step: 0.5, key: 2.5, start: 1 });
    const out = xmlOfPage(page);
    expect(out).toContain('step-label="true"');
    expect(out).toContain('orientation="vertical"');
    expect(out).toContain('reverse="true"');
    expect(out).toContain('step="0.5"');
    expect(out).toContain('base-type="float"');
    expect(out).toMatch(/<qti-default-value>\s*<qti-value>1<\/qti-value>/);
    expect(out).toMatch(/<qti-correct-response>\s*<qti-value>2.5<\/qti-value>/);
    const result = await validateXsd({ out });
    expect(result['out']?.valid, result['out']?.errors.join()).toBe(true);
    // Starts at removed again.
    intend(page, { start: null });
    expect(xmlOfPage(page)).not.toMatch(/RESPONSE[^>]*><qti-default-value/);
  });
});

describe('official slider items', () => {
  const items = loadExamples().filter(
    (e) => e.root === 'qti-assessment-item' && e.xml.includes('qti-slider-interaction'),
  );
  it('exist in the corpus', () => {
    expect(items.length).toBeGreaterThanOrEqual(2);
  });
  it('[info§5.134] open and save unchanged in meaning and stay XSD-valid; the state is read', async () => {
    for (const example of items) {
      const original = parseItem(example.xml);
      const pm = initialDoc(original);
      const written = writeItem(original, pm);
      const out = serializeItem(written, { asiVersion: 'preserve' });
      expect(mergedFingerprint(bodyOf(written))).toBe(mergedFingerprint(bodyOf(original)));
      const outside = (i: typeof written) =>
        JSON.stringify(
          i.root.children.filter((c) => c.kind !== 'element' || c.name !== 'qti-item-body'),
        );
      expect(outside(written)).toBe(outside(original));
      const result = await validateXsd({ [example.name]: out });
      expect(result[example.name]?.valid, example.name).toBe(true);
      let state: Record<string, unknown> | undefined;
      pm.descendants((n) => {
        if (n.type.name === 'interaction') state = n.attrs['editor'] as Record<string, unknown>;
        return true;
      });
      expect(state?.['baseType']).toBe('integer');
    }
  });
});

describe('opening a range item', () => {
  const rp = (lo: number, hi: number) => `
<qti-response-processing>
  <qti-response-condition><qti-response-if>
    <qti-and>
      <qti-gte><qti-variable identifier="RESPONSE"/><qti-base-value base-type="integer">${String(lo)}</qti-base-value></qti-gte>
      <qti-lte><qti-variable identifier="RESPONSE"/><qti-base-value base-type="integer">${String(hi)}</qti-base-value></qti-lte>
    </qti-and>
    <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
  </qti-response-if></qti-response-condition>
</qti-response-processing>`;
  const source = (
    key: number,
  ) => `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="s" title="s" adaptive="false" time-dependent="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="integer"><qti-default-value><qti-value>20</qti-value></qti-default-value><qti-correct-response><qti-value>${String(key)}</qti-value></qti-correct-response></qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
<qti-item-body><qti-slider-interaction response-identifier="RESPONSE" lower-bound="0" upper-bound="100" step="5"><qti-prompt>How many?</qti-prompt></qti-slider-interaction></qti-item-body>${rp(80, 90)}</qti-assessment-item>`;

  it('reads the range, the start and the base type from the declaration and the rule', () => {
    const item = parseItem(source(85));
    const body = item.root.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-item-body',
    );
    const xml = body?.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-slider-interaction',
    );
    if (!xml) throw new Error('no slider');
    expect(readSliderState(item.root, xml)).toEqual({
      baseType: 'integer',
      start: 20,
      range: [80, 90],
    });
  });

  it('is written back untouched, also with a key outside its range', () => {
    for (const key of [85, 40]) {
      const original = parseItem(source(key));
      const written = writeItem(original, initialDoc(original));
      expect(mergedFingerprint(bodyOf(written))).toBe(mergedFingerprint(bodyOf(original)));
      expect(serializeItem(written)).toBe(serializeItem(original));
    }
  });

  it('the model reads the key and range', () => {
    const { xml } = createSlider('R');
    const m = modelOf(xml, ['85'], { range: [80, 90] });
    expect(m).toMatchObject({ key: 85, range: [80, 90], lo: 0, hi: 100, step: 1 });
    expect(fmt(0.1 + 0.2)).toBe('0.3');
    expect(nodeType('doc')).toBeDefined();
  });
});
