// @vitest-environment jsdom
/**
 * What the bare Citolab player still does, or does not do, that a workaround of ours answers
 * (`docs/team/citolab-10-overstap.md`, "Welke test wordt rood"). No adapter here: these tests go red
 * as soon as an update of qti-components changes it, so the workaround can be looked at again.
 * A red test is news, not a fault: remove the workaround it names, then the test.
 * The gaps that need a real browser are in `../watch/cases.mjs`.
 */
import { qtiTransformItem } from '@citolab/qti-components';
import { describe, expect, it, vi } from 'vitest';
import { fakeInternals } from './jsdom-internals';

fakeInternals();

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const item = (body: string, declarations = '') =>
  `<qti-assessment-item xmlns="${NS}" identifier="g" title="g" adaptive="false" time-dependent="false" xml:lang="en">${declarations}<qti-item-body>${body}</qti-item-body></qti-assessment-item>`;

describe('what the bare player still leaves to the adapter', () => {
  it('[info§5.106] the document of a PCI frame has no Content-Security-Policy (row 7)', () => {
    const pci = document.createElement('qti-portable-custom-interaction') as unknown as {
      generateIframeContent(): string;
    };
    expect(pci.generateIframeContent()).not.toContain('Content-Security-Policy');
  });

  it('[impl§5.1.1] a text entry keeps every key to itself (row 31)', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    host.append(
      qtiTransformItem()
        .parse(
          item(
            '<p><qti-text-entry-interaction response-identifier="T"/></p>',
            '<qti-response-declaration identifier="T" cardinality="single" base-type="string"/>',
          ),
        )
        .htmlDoc(),
    );
    const heard = vi.fn();
    window.addEventListener('keydown', heard);
    try {
      const entry = () => host.querySelector('qti-text-entry-interaction');
      const input = await vi.waitFor(() => {
        const field = entry()?.shadowRoot?.querySelector('input');
        if (!field) throw new Error('no input yet');
        return field;
      });
      const key = () => new KeyboardEvent('keydown', { key: 'F5', bubbles: true, composed: true });
      // The control: the same key on the element around the field does arrive.
      entry()?.dispatchEvent(key());
      expect(heard).toHaveBeenCalledTimes(1);
      input.dispatchEvent(key());
      expect(heard).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener('keydown', heard);
      host.remove();
    }
  });
});
