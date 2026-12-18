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
];

/** Kinds of properties-opbouw.md section 4 that still draw their own sections (step 4). */
const NOT_MOVED = [
  'picture',
  'equation',
  'drawn value',
  'feedback',
  'instructions',
  'long answer',
  'short answer',
  'dropdown in text',
  'slider',
  'match pairs',
  'connect pairs',
  'drag words into gaps',
  'select words',
  'click areas',
  'put areas in order',
  'connect areas',
  'drag pictures onto a picture',
  'click a point',
  'place an object',
  'media',
  'upload',
  'drawing',
  'hint button',
  'embedded object',
  'included file',
  'custom question',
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

  for (const name of NOT_MOVED) it.todo(`${name}: moved to the fixed sections (step 4)`);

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
