// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { resetSectionState } from '@qti3-editor/ui';
import { PageAccessibility } from '../PageProperties';
import { mount, sampleItem, stubLayout, type Mounted, type Select } from './panelHarness';

/** properties-opbouw.md T1: the tab Accessibility has the same five sections for every object. */
const FIVE = ['Description', 'Alternatives', 'Speech', 'Glossary', 'Screen reader'];
const BODY = '<p>Text</p><p><img src="a.png" alt="A cat"/></p>';

beforeAll(stubLayout);
let current: Mounted | null = null;
afterEach(() => {
  cleanup();
  current?.destroy();
  current = null;
  resetSectionState();
});

const cases: { name: string; source: string | null; select: Select; kind?: string }[] = [
  {
    name: 'paragraph',
    source: sampleItem(BODY),
    select: { caretIn: 'paragraph' },
    kind: 'Paragraph',
  },
  { name: 'picture', source: sampleItem(BODY), select: { node: 'image' }, kind: 'Picture' },
  {
    name: 'multiple choice',
    source: null,
    select: { interaction: 'choice' },
    kind: 'Multiple choice',
  },
  { name: 'hotspot question', source: null, select: { interaction: 'hotspot' } },
  { name: 'nothing selected', source: sampleItem(BODY), select: { nothing: true } },
];

describe('Properties › Accessibility: five fixed sections', () => {
  for (const c of cases) {
    it(`${c.name}: ${FIVE.join(' · ')}`, () => {
      current = mount(c.source, c.select);
      const r = render(current.render((doc) => <PageAccessibility doc={doc} />));
      const titles = [
        ...r.container.querySelectorAll('section[data-section-id] > h3 .qe-section-title'),
      ].map((e) => e.textContent);
      expect(titles).toEqual(FIVE);
      if (c.kind) expect(r.container.querySelector('[data-kind-title]')?.textContent).toBe(c.kind);
      // a section never sends you to another tab
      expect(r.container.textContent).not.toMatch(/are in Properties/i);
      expect(r.container.querySelector('.qe-section-count')).toBeNull();
    });
  }

  it('a picture has its description in Description; a paragraph says what can be described', () => {
    current = mount(sampleItem(BODY), { node: 'image' });
    const pic = render(current.render((doc) => <PageAccessibility doc={doc} />));
    expect(
      pic.container.querySelector(
        'section[data-section-id="a11y-description"] [data-control-id="page.image.description"]',
      ),
    ).not.toBeNull();
    pic.unmount();
    current.destroy();
    current = mount(sampleItem(BODY), { caretIn: 'paragraph' });
    const para = render(current.render((doc) => <PageAccessibility doc={doc} />));
    expect(
      para.container.querySelector('section[data-section-id="a11y-description"]')?.textContent,
    ).toContain('Pictures and equations can have a description');
  });

  it('an interaction has role and ARIA rows in Screen reader', () => {
    current = mount(null, { interaction: 'choice' });
    const r = render(current.render((doc) => <PageAccessibility doc={doc} />));
    expect(
      r.container.querySelector(
        'section[data-section-id="a11y-screenReader"] [data-control-id^="page.attr."]',
      ),
    ).not.toBeNull();
  });
});
