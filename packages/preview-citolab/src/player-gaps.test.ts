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

const ref = (id: string) => `<qti-assessment-item-ref identifier="${id}" href="${id}.xml"/>`;

/** A linear part with item x, then a nonlinear part whose first section has a false pre-condition. */
const TEST = `<qti-assessment-test xmlns="${NS}" identifier="t" title="t">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="s0" title="s" visible="true">${ref('x')}</qti-assessment-section>
  </qti-test-part>
  <qti-test-part identifier="p2" navigation-mode="nonlinear" submission-mode="individual">
    <qti-assessment-section identifier="s1" title="s" visible="true">
      <qti-pre-condition><qti-base-value base-type="boolean">false</qti-base-value></qti-pre-condition>${ref('a')}
    </qti-assessment-section>
    <qti-assessment-section identifier="s2" title="s" visible="true">${ref('b')}</qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;

type BareTest = HTMLElement & { navigateTo(type: 'item', id: string): void };

/** Walks TEST from x to a in a bare `qti-test`; returns the navigation events as "name id". */
async function walk(): Promise<string[]> {
  vi.stubGlobal('fetch', () =>
    Promise.resolve(
      new Response(item('<p>x</p>'), { headers: { 'content-type': 'application/xml' } }),
    ),
  );
  const test = document.createElement('qti-test') as BareTest;
  test.setAttribute('navigate', 'item');
  const navigation = document.createElement('test-navigation');
  const container = document.createElement('test-container') as HTMLElement & { testXML: string };
  navigation.append(container);
  test.append(navigation);
  const seen: string[] = [];
  for (const name of ['cito-test-navigated', 'qc-test-navigated'])
    test.addEventListener(name, (e) => {
      const { detail } = e as CustomEvent<{ type?: string; id?: string }>;
      if (detail.type === 'item') seen.push(`${name} ${String(detail.id)}`);
    });
  const reached = (id: string) =>
    vi.waitFor(
      () => {
        expect(seen.at(-1)).toMatch(new RegExp(`navigated ${id}$`));
      },
      {
        timeout: 5000,
      },
    );
  try {
    container.testXML = TEST;
    document.body.append(test);
    await vi.waitFor(
      () => {
        expect(seen).not.toHaveLength(0);
      },
      { timeout: 5000 },
    );
    test.navigateTo('item', 'x');
    await reached('x');
    test.navigateTo('item', 'a');
    await reached('[ab]');
    return seen;
  } finally {
    test.remove();
    vi.unstubAllGlobals();
  }
}

describe('what the bare player still leaves to the adapter', () => {
  it('[info§2.8.3] it applies a pre-condition inside a nonlinear part (row 26, issue 24)', async () => {
    // Right would be a: in nonlinear mode the rule is ignored.
    expect((await walk()).at(-1)).toContain('navigated b');
  }, 20_000);

  it('[info§5.159] it speaks the cito-test events, not qc-test (row 22)', async () => {
    const seen = await walk();
    expect(seen.every((s) => s.startsWith('cito-'))).toBe(true);
  }, 20_000);

  it('[info§5.159] a test has testContext and the item copy hook (rows 21 and 23)', () => {
    const test = document.createElement('qti-test');
    expect('postLoadTransformCallback' in test).toBe(true);
    expect('testContext' in test).toBe(true);
  });

  it('[info§5.106] it has no pci-sandbox option (row 6)', () => {
    expect('pciSandbox' in document.createElement('qti-item')).toBe(false);
  });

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
