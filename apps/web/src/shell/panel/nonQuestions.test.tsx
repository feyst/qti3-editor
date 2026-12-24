// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { serializeItem } from '@qti3-editor/qti-model';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { resetSectionState } from '@qti3-editor/ui';
import { PageProperties } from '../PageProperties';
import { mount, sampleItem, stubLayout, type Mounted } from './panelHarness';

/**
 * The General and Look sections of a picture and an equation (properties-opbouw.md section 4):
 * every control writes the attribute it names, and the row `class` is in Look, not in Attributes.
 */
const IMG = '<img src="images/plant.png" alt="A plant" width="600" height="300"/>';
const MATHML = 'xmlns="http://www.w3.org/1998/Math/MathML"';

let current: Mounted | null = null;
beforeAll(stubLayout);
afterEach(() => {
  cleanup();
  current?.destroy();
  current = null;
  resetSectionState();
});

const control = (id: string) => document.querySelector<HTMLElement>(`[data-control-id="${id}"]`);
const xml = (m: Mounted) => serializeItem(m.editor.currentItem());
const tag = (out: string, name: string) =>
  new RegExp(`<${name}(?:[^>"]|"[^"]*")*>`).exec(out)?.[0] ?? '';

describe('Picture: General and Look', () => {
  it('shows the file and writes width and height; Keep proportions moves the other side', () => {
    current = mount(sampleItem(`<p>${IMG}</p>`), { node: 'image' });
    const r = render(current.render((doc) => <PageProperties doc={doc} />));
    expect((control('page.picture.file') as HTMLInputElement).value).toBe('images/plant.png');
    fireEvent.change(control('page.picture.width') as HTMLInputElement, {
      target: { value: '300' },
    });
    expect(tag(xml(current), 'img')).toContain('width="300"');
    expect(tag(xml(current), 'img')).toContain('height="150"');
    r.rerender(current.render((doc) => <PageProperties doc={doc} />));
    fireEvent.click(control('page.picture.proportions') as HTMLInputElement);
    fireEvent.change(control('page.picture.height') as HTMLInputElement, {
      target: { value: '90' },
    });
    expect(tag(xml(current), 'img')).toContain('width="300"');
    expect(tag(xml(current), 'img')).toContain('height="90"');
  });

  it('Change picture… asks the page for its dialog', () => {
    current = mount(sampleItem(`<p>${IMG}</p>`), { node: 'image' });
    render(current.render((doc) => <PageProperties doc={doc} />));
    const asked: unknown[] = [];
    const run = current.editor.run.bind(current.editor);
    current.editor.run = (id, args) => {
      asked.push(id);
      return run(id, args);
    };
    fireEvent.click(control('page.picture.change') as HTMLElement);
    expect(asked).toEqual(['block.enter']);
  });

  it('the style names row is in Look and no longer in Attributes', () => {
    current = mount(sampleItem(`<p>${IMG}</p>`), { node: 'image' });
    const r = render(current.render((doc) => <PageProperties doc={doc} />));
    const look = r.container.querySelector('section[data-section-id="look"]');
    const more = r.container.querySelector('section[data-section-id="more"]');
    expect(look?.querySelector('[data-control-id="page.attr.class"]')).not.toBeNull();
    expect(more?.querySelector('[data-control-id="page.attr.class"]')).toBeNull();
  });
});

describe('Equation: General and Look', () => {
  it('Edit equation… asks the page for its dialog and the section Look is drawn', () => {
    current = mount(sampleItem(`<p>Sum <math ${MATHML}><mi>A</mi></math></p>`), { node: 'math' });
    const r = render(current.render((doc) => <PageProperties doc={doc} />));
    const asked: unknown[] = [];
    const run = current.editor.run.bind(current.editor);
    current.editor.run = (id, args) => {
      asked.push(id);
      return run(id, args);
    };
    fireEvent.click(control('page.equation.edit') as HTMLElement);
    expect(asked).toEqual(['block.enter']);
    expect(r.container.querySelector('section[data-section-id="look"]')).not.toBeNull();
  });

  it('"Read aloud as…" points to the alternatives in the tab Accessibility', () => {
    current = mount(sampleItem(`<p>Sum <math ${MATHML}><mi>A</mi></math></p>`), { node: 'math' });
    render(current.render((doc) => <PageProperties doc={doc} />));
    fireEvent.click(document.querySelector('[data-pointer="alternatives"]') as HTMLElement);
    expect(current.calls).toEqual(['openProperties:accessibility']);
  });
});

describe('Drawn value: the pointer to Scoring › Variables', () => {
  it('"Use in equations…" opens the scoring view', () => {
    current = mount(
      sampleItem('<p>Value <qti-printed-variable identifier="N"/> here.</p>').replace(
        '<qti-item-body>',
        '<qti-template-declaration identifier="N" cardinality="single" base-type="float"/><qti-item-body>',
      ),
      { node: 'printed_variable' },
    );
    render(current.render((doc) => <PageProperties doc={doc} />));
    fireEvent.click(document.querySelector('[data-pointer="variables"]') as HTMLElement);
    expect(current.calls).toEqual(['setView:scoring']);
  });
});
