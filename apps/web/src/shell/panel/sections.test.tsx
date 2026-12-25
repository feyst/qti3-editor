// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { resetSectionState } from '@qti3-editor/ui';
import { PageProperties } from '../PageProperties';
import { SECTION_IDS, SECTION_TITLE_KEY } from './sections';
import { editorT } from '../editorTexts';
import { mount, sampleItem, stubLayout, type Mounted, type Select } from './panelHarness';

/**
 * properties-opbouw.md section 2: every kind uses the same sections in the same order, a section
 * is drawn once, and there are no counters behind the headings. A kind that is moved to the
 * sections is listed with its exact headings; a kind that is not moved yet is a todo, so a new
 * kind cannot get a shape of its own.
 */
const TITLES = SECTION_IDS.map((id) => editorT(SECTION_TITLE_KEY[id]));

const BODY = `<h2>Title</h2><p>Text</p><ul><li><p>one</p></li></ul>`;

interface Case {
  name: string;
  source: string | null;
  select: Select;
  /** The name in the head of the tab. */
  kind: string;
  /** The headings in order. */
  sections: string[];
}

const decl = (baseType: string, cardinality = 'single') =>
  `<qti-response-declaration identifier="RESPONSE" cardinality="${cardinality}" base-type="${baseType}"/>`;
const question = (body: string, declaration: string) =>
  sampleItem(body).replace('<qti-item-body>', `${declaration}<qti-item-body>`);
const IMG = '<img src="images/plant.png" alt="A plant" width="600" height="380"/>';
const AREA = (id: string, x: number) =>
  `<qti-hotspot-choice identifier="${id}" shape="circle" coords="${String(x)},100,30"/>`;
const SPOT = (id: string, x: number) =>
  `<qti-associable-hotspot identifier="${id}" shape="circle" coords="${String(x)},100,30" match-max="1"/>`;
const PICTURE_SECTIONS = [
  'General',
  'How students answer',
  'Correct answer and points',
  'Look',
  'More',
];

/** The kinds with an answer to score, moved in step 4 (ontwerper-a); no area is chosen. */
const QUESTIONS: Case[] = [
  {
    name: 'dropdown in text',
    source: question(
      `<p>The sky is <qti-inline-choice-interaction response-identifier="RESPONSE"><qti-inline-choice identifier="A">blue</qti-inline-choice><qti-inline-choice identifier="B">green</qti-inline-choice></qti-inline-choice-interaction>.</p>`,
      decl('identifier'),
    ),
    select: { node: 'interaction_inline' },
    kind: 'Dropdown in text',
    sections: ['How students answer', 'Correct answer and points', 'Look', 'More'],
  },
  {
    name: 'short answer',
    source: question(
      `<p>Water boils at <qti-text-entry-interaction response-identifier="RESPONSE"/> degrees.</p>`,
      decl('string'),
    ),
    select: { node: 'interaction_inline' },
    kind: 'Short answer',
    sections: ['How students answer', 'Correct answer and points', 'Look', 'More'],
  },
  {
    name: 'match pairs',
    source: null,
    select: { interaction: 'match' },
    kind: 'Match pairs',
    sections: ['How students answer', 'Correct answer and points', 'Look', 'More'],
  },
  {
    name: 'connect pairs',
    source: null,
    select: { interaction: 'associate' },
    kind: 'Connect pairs',
    sections: ['How students answer', 'Correct answer and points', 'Look', 'More'],
  },
  {
    name: 'drag words into gaps',
    source: question(
      `<qti-gap-match-interaction response-identifier="RESPONSE" max-associations="1"><qti-gap-text identifier="W1" match-max="1">blue</qti-gap-text><p>The sky is <qti-gap identifier="G1"/>.</p></qti-gap-match-interaction>`,
      decl('directedPair', 'multiple'),
    ),
    select: { node: 'gap_match_interaction' },
    kind: 'Drag words into gaps',
    sections: ['How students answer', 'Correct answer and points', 'Look', 'More'],
  },
  {
    name: 'select words',
    source: question(
      `<qti-hottext-interaction response-identifier="RESPONSE" max-choices="1"><p>Pick <qti-hottext identifier="H1">this</qti-hottext> word.</p></qti-hottext-interaction>`,
      decl('identifier'),
    ),
    select: { node: 'hottext_interaction' },
    kind: 'Select words in a text',
    sections: ['How students answer', 'Correct answer and points', 'Look', 'More'],
  },
  {
    name: 'click areas',
    source: question(
      `<qti-hotspot-interaction response-identifier="RESPONSE" max-choices="1">${IMG}${AREA('A1', 100)}${AREA('A2', 300)}</qti-hotspot-interaction>`,
      decl('identifier'),
    ),
    select: { node: 'interaction' },
    kind: 'Click areas on a picture',
    sections: PICTURE_SECTIONS,
  },
  {
    name: 'put areas in order',
    source: question(
      `<qti-graphic-order-interaction response-identifier="RESPONSE">${IMG}${AREA('A1', 100)}${AREA('A2', 300)}</qti-graphic-order-interaction>`,
      decl('identifier', 'ordered'),
    ),
    select: { node: 'interaction' },
    kind: 'Put areas of a picture in order',
    sections: PICTURE_SECTIONS,
  },
  {
    name: 'connect areas',
    source: question(
      `<qti-graphic-associate-interaction response-identifier="RESPONSE" max-associations="1">${IMG}${SPOT('A1', 100)}${SPOT('A2', 300)}</qti-graphic-associate-interaction>`,
      decl('pair', 'multiple'),
    ),
    select: { node: 'interaction' },
    kind: 'Connect areas of a picture',
    sections: PICTURE_SECTIONS,
  },
  {
    name: 'drag pictures onto a picture',
    source: question(
      `<qti-graphic-gap-match-interaction response-identifier="RESPONSE">${IMG}<qti-gap-text identifier="T1" match-max="1">Duck</qti-gap-text>${SPOT('A1', 100)}</qti-graphic-gap-match-interaction>`,
      decl('directedPair', 'multiple'),
    ),
    select: { node: 'interaction' },
    kind: 'Drag pictures onto a picture',
    sections: PICTURE_SECTIONS,
  },
  {
    name: 'click a point',
    source: question(
      `<qti-select-point-interaction response-identifier="RESPONSE" max-choices="1">${IMG}</qti-select-point-interaction>`,
      decl('point'),
    ),
    select: { node: 'interaction' },
    kind: 'Click a point on a picture',
    sections: PICTURE_SECTIONS,
  },
  {
    name: 'place an object',
    source: question(
      `<qti-position-object-stage>${IMG}<qti-position-object-interaction response-identifier="RESPONSE" max-choices="1"><img src="images/duck.png" alt="A duck" width="40" height="40"/></qti-position-object-interaction></qti-position-object-stage>`,
      decl('point'),
    ),
    select: { node: 'interaction' },
    kind: 'Place an object on a picture',
    sections: ['General', 'Correct answer and points', 'Look', 'More'],
  },
];

const ANSWER_CORRECT_LOOK_MORE = [
  'How students answer',
  'Correct answer and points',
  'Look',
  'More',
];

/** The other question kinds (3c), moved after step 4 (ontwerper-a). */
const MORE_QUESTIONS: Case[] = [
  {
    name: 'long answer',
    source: null,
    select: { interaction: 'extended-text' },
    kind: 'Long answer',
    sections: ANSWER_CORRECT_LOOK_MORE,
  },
  {
    name: 'slider',
    source: null,
    select: { interaction: 'slider' },
    kind: 'Slider',
    sections: ANSWER_CORRECT_LOOK_MORE,
  },
  {
    name: 'media',
    source: null,
    select: { interaction: 'media', args: { src: 'media/song.mp3' } },
    kind: 'Audio or video',
    sections: ['General', ...ANSWER_CORRECT_LOOK_MORE],
  },
  {
    name: 'upload',
    source: null,
    select: { interaction: 'upload' },
    kind: 'File upload',
    sections: ANSWER_CORRECT_LOOK_MORE,
  },
  {
    name: 'drawing',
    source: null,
    select: { interaction: 'drawing', args: { src: 'images/plant.png', alt: 'A plant' } },
    kind: 'Drawing on a picture',
    sections: ANSWER_CORRECT_LOOK_MORE,
  },
  {
    name: 'hint button',
    source: null,
    select: { interaction: 'end-attempt' },
    kind: 'Hint button',
    sections: ANSWER_CORRECT_LOOK_MORE,
  },
  {
    name: 'custom question (PCI)',
    source: null,
    select: { interaction: 'pci', args: { module: 'mod', type: 'urn:x.com:pci:new' } },
    kind: 'Custom question (PCI)',
    sections: ANSWER_CORRECT_LOOK_MORE,
  },
  {
    name: 'custom question',
    source: null,
    select: { interaction: 'custom', args: { source: '<p>Old</p>' } },
    kind: 'Custom question',
    sections: ['General', 'Look', 'More'],
  },
];

const MATHML = 'xmlns="http://www.w3.org/1998/Math/MathML"';
const withTemplate = (body: string) =>
  sampleItem(body).replace(
    '<qti-item-body>',
    '<qti-template-declaration identifier="N" cardinality="single" base-type="float"/><qti-item-body>',
  );

/** The kinds that are not questions (properties-opbouw.md section 4), moved in step 4 (frontend-properties). */
const NOT_QUESTIONS: Case[] = [
  {
    name: 'picture',
    source: sampleItem(`<p>${IMG}</p>`),
    select: { node: 'image' },
    kind: 'Picture',
    sections: ['General', 'Look', 'More'],
  },
  {
    name: 'equation',
    source: sampleItem(`<p>Sum <math ${MATHML}><mi>A</mi><mo>+</mo><mi>B</mi></math></p>`),
    select: { node: 'math' },
    kind: 'Equation',
    sections: ['General', 'Look', 'More'],
  },
  {
    name: 'drawn value',
    source: withTemplate('<p>Value <qti-printed-variable identifier="N"/> here.</p>'),
    select: { node: 'printed_variable' },
    kind: 'Drawn value',
    sections: ['General', 'Look', 'More'],
  },
  {
    name: 'feedback',
    source: sampleItem(
      '<qti-feedback-block outcome-identifier="FEEDBACK" identifier="x" show-hide="show"><qti-content-body><p>Hi</p></qti-content-body></qti-feedback-block>',
    ),
    select: { node: 'feedback_block' },
    kind: 'Feedback',
    sections: ['General', 'Look', 'More'],
  },
  {
    name: 'instructions',
    source: sampleItem(
      '<qti-rubric-block view="scorer" use="x"><qti-content-body><p>Rule</p></qti-content-body></qti-rubric-block>',
    ),
    select: { node: 'rubric_block' },
    kind: 'Instructions',
    sections: ['General', 'Look', 'More'],
  },
  {
    name: 'embedded object',
    source: sampleItem(
      '<p>See <object data="media/a.png" type="image/png" width="10" height="10"/></p>',
    ),
    select: { node: 'opaque_inline' },
    kind: 'Embedded object',
    sections: ['General', 'Look', 'More'],
  },
  {
    name: 'included file',
    source: sampleItem(
      '<xi:include xmlns:xi="http://www.w3.org/2001/XInclude" href="fragments/note.xml"/>',
    ),
    select: { node: 'xinclude_block' },
    kind: 'Included file',
    sections: ['General', 'Look', 'More'],
  },
];

const MOVED: Case[] = [
  {
    name: 'paragraph',
    source: sampleItem(BODY),
    select: { caretIn: 'paragraph' },
    kind: 'Paragraph',
    sections: ['General', 'Look', 'More'],
  },
  {
    name: 'heading',
    source: sampleItem(BODY),
    select: { caretIn: 'heading' },
    kind: 'Heading',
    sections: ['General', 'Look', 'More'],
  },
  {
    name: 'multiple choice',
    source: null,
    select: { interaction: 'choice' },
    kind: 'Multiple choice',
    sections: ['How students answer', 'Correct answer and points', 'Look', 'More'],
  },
  {
    name: 'put in order',
    source: null,
    select: { interaction: 'order' },
    kind: 'Put in order',
    sections: ['How students answer', 'Correct answer and points', 'Look', 'More'],
  },
  ...QUESTIONS,
  ...MORE_QUESTIONS,
  ...NOT_QUESTIONS,
];

beforeAll(stubLayout);
let current: Mounted | null = null;
afterEach(() => {
  cleanup();
  current?.destroy();
  current = null;
  resetSectionState();
});

function headings(container: HTMLElement): string[] {
  return [...container.querySelectorAll('section[data-section-id] > h3 .qe-section-title')].map(
    (e) => e.textContent,
  );
}

describe('Properties: the sections of every kind', () => {
  for (const c of MOVED) {
    it(`${c.name}: head "${c.kind}", sections ${c.sections.join(' · ')}`, () => {
      current = mount(c.source, c.select);
      const r = render(current.render((doc) => <PageProperties doc={doc} />));
      expect(r.container.querySelector('[data-kind-title]')?.textContent).toBe(c.kind);
      const found = headings(r.container);
      expect(found).toEqual(c.sections);
      // fixed order, each at most once
      const positions = found.map((h) => TITLES.indexOf(h));
      expect(positions.every((p) => p >= 0)).toBe(true);
      expect([...positions].sort((a, b) => a - b)).toEqual(positions);
      expect(new Set(found).size).toBe(found.length);
      // no counters
      expect(r.container.querySelector('.qe-section-count')).toBeNull();
    });
  }

  it('short answer: Only allow, its message and the format are under More, not under How students answer (desktop walkthrough 2026-12-25, L6)', () => {
    current = mount(QUESTIONS[1]?.source ?? null, { node: 'interaction_inline' });
    const r = render(current.render((doc) => <PageProperties doc={doc} />));
    const section = (id: string, control: string) =>
      r.container.querySelector(`section[data-section-id="${id}"] [data-control-id="${control}"]`);
    for (const control of ['textEntry.pattern', 'textEntry.patternMessage', 'textEntry.format']) {
      expect(section('more', control), control).not.toBeNull();
      expect(section('answer', control), control).toBeNull();
    }
    expect(section('answer', 'textEntry.placeholder')).not.toBeNull();
  });

  it('Attributes is the last block of More', () => {
    current = mount(sampleItem(BODY), { caretIn: 'paragraph' });
    const r = render(current.render((doc) => <PageProperties doc={doc} />));
    const more = r.container.querySelector('section[data-section-id="more"]');
    const blocks = [...(more?.querySelectorAll('section[data-nested="true"]') ?? [])];
    expect(blocks.length).toBeGreaterThan(0);
    const last = more?.querySelector('.qe-section-body')?.lastElementChild;
    expect(last).toBe(blocks[blocks.length - 1]);
  });

  it('nothing selected: says so and offers Item properties', () => {
    current = mount(sampleItem(BODY), { nothing: true });
    const r = render(current.render((doc) => <PageProperties doc={doc} />));
    expect(r.container.textContent).toContain('Nothing selected.');
    expect(r.container.querySelector('[data-control-id="props.itemProperties"]')).not.toBeNull();
  });

  it('remembers what was open per section, not per kind', () => {
    current = mount(sampleItem(BODY), { caretIn: 'paragraph' });
    const first = render(current.render((doc) => <PageProperties doc={doc} />));
    const look = () =>
      first.container.querySelector<HTMLButtonElement>(
        'section[data-section-id="look"] .qe-section-toggle',
      );
    expect(look()?.getAttribute('aria-expanded')).toBe('false');
    look()?.click();
    first.unmount();
    current.destroy();
    current = mount(sampleItem(BODY), { caretIn: 'heading' });
    const second = render(current.render((doc) => <PageProperties doc={doc} />));
    expect(
      second.container
        .querySelector('section[data-section-id="look"] .qe-section-toggle')
        ?.getAttribute('aria-expanded'),
    ).toBe('true');
  });
});
