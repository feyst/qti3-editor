// @vitest-environment jsdom
import { ownDescriptions } from '@qti3-editor/editor';
import { parseItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CONTROLS } from '../controls';
import { ShellContextProvider } from '../context';
import { createTestRuntime } from '../testing';
import { OWN_ATTRIBUTES, ownControlId } from './own';
import { OwnAttributesOf } from './SharedAttributes';

/**
 * Sample over every element of ADR 0055 "Specific to this element" (info§5, ASI 3.0.1): for each element
 * with own attributes, every row that is shown is set through its real control, by the kind of the XSD
 * attribute (choice, box, number, text, address), and the element comes out with that attribute. All
 * elements go into one item that is checked against the XSD. A list of header cells (`headers`) has its
 * own tests in OwnAttributes.test.tsx.
 */
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const SOURCE = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" adaptive="false" time-dependent="false" xml:lang="en">
<qti-item-body>
<p>See <a href="https://example.org/a">link</a> <bdo dir="rtl">b</bdo> <q>q</q> <img src="a.png" alt="A cat"/></p>
<blockquote><p>quote</p></blockquote>
<table><colgroup><col/></colgroup><tbody><tr><th id="h1">h</th><td>c</td></tr></tbody></table>
<div><details><summary>S</summary><p>x</p></details></div>
<audio src="a.mp3"><source src="a.mp3" type="audio/mpeg"/></audio>
<video src="v.mp4"><source src="v.mp4" type="video/mp4"/></video>
</qti-item-body></qti-assessment-item>`;

afterEach(cleanup);

function elementsNamed(root: XmlElement, name: string): XmlElement[] {
  const found: XmlElement[] = [];
  const walk = (e: XmlElement) => {
    if (e.name === name) found.push(e);
    for (const c of e.children) if (c.kind === 'element') walk(c);
  };
  walk(root);
  return found;
}

const controlOf = (element: string, name: string) =>
  document.querySelector<HTMLInputElement & HTMLSelectElement>(
    `[data-control-id="${ownControlId(element, name)}"]`,
  );

/** The own attributes of `element` that have a row (no other control sets them), per the derivation. */
const rowsOf = (element: string) =>
  OWN_ATTRIBUTES.filter(
    (a) => a.element === element && ownControlId(a.element, a.name) in CONTROLS,
  );

describe('ADR 0055 sample: Specific to this element, every row through its control, XSD-valid (asi-3.0.1)', () => {
  const item = parseItem(SOURCE);
  const elements = [...new Set(OWN_ATTRIBUTES.map((a) => a.element))].filter(
    (e) => rowsOf(e).length > 0,
  );

  it('the elements of the sample are in the item', () => {
    for (const name of elements)
      expect(elementsNamed(item.root, name).length, name).toBeGreaterThan(0);
  });

  it.each(elements)(
    '[asi-3.0.1:%s own attributes] each row sets its attribute through the control',
    (name) => {
      const target = elementsNamed(item.root, name)[0] as XmlElement;
      let current: XmlElement = target;
      const { runtime, wrapper } = createTestRuntime();
      const Wrapper = ({ children }: { children: React.ReactNode }) =>
        wrapper({
          children: <ShellContextProvider value={runtime.context}>{children}</ShellContextProvider>,
        });
      const ui = () => (
        <OwnAttributesOf
          element={current}
          write={(next) => {
            current = next;
          }}
        />
      );
      const r = render(ui(), { wrapper: Wrapper });
      const rows = rowsOf(name);
      const written: Record<string, string> = {};
      for (const { name: attr } of rows) {
        const description = ownDescriptions(name).find((d) => d.name === attr);
        if (description?.kind === 'list') continue; // headers: OwnAttributes.test.tsx
        const control = controlOf(name, attr);
        expect(control, `${name}/@${attr} has a control`).toBeTruthy();
        if (!control) continue;
        if (control instanceof HTMLSelectElement) {
          const options = [...control.options].map((o) => o.value).filter((v) => v !== '');
          const value = options[options.length - 1] ?? '';
          fireEvent.change(control, { target: { value } });
          written[attr] = value;
        } else if ((control as HTMLInputElement).type === 'checkbox') {
          fireEvent.click(control);
          written[attr] = 'true';
        } else {
          const value =
            description?.kind === 'uri'
              ? 'https://example.org/x'
              : description?.kind === 'integer' || description?.kind === 'number'
                ? '2'
                : attr === 'type'
                  ? name === 'source'
                    ? 'audio/ogg'
                    : 'text/html'
                  : 'text';
          fireEvent.change(control, { target: { value } });
          fireEvent.blur(control);
          written[attr] = value;
        }
        r.rerender(ui());
      }
      for (const [attr, value] of Object.entries(written))
        expect(current.attributes[attr], `<${name} ${attr}>`).toBe(value);
      // The attributes the sample wrote go onto the element of the item, which is checked as a whole below.
      Object.assign(target.attributes, current.attributes);
      expect(Object.keys(written).length, name).toBeGreaterThan(0);
    },
  );

  it('the item with every own attribute set is XSD-valid (ASI 3.0.1)', async () => {
    // runs after the writes above (same item object); the page of the whole item is serialised as it is
    const path = new URL('../../../../../packages/editor/test/helpers.ts', import.meta.url)
      .pathname;
    const mod = (await import(/* @vite-ignore */ path)) as {
      validateXsd: (
        x: Record<string, string>,
      ) => Promise<Record<string, { valid: boolean; errors: string[] }>>;
    };
    const xml = serializeItem(item);
    const result = (await mod.validateXsd({ x: xml }))['x'];
    expect({ errors: result?.errors, xml: result?.valid ? '' : xml }).toEqual({
      errors: [],
      xml: '',
    });
  }, 120_000);
});
