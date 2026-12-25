/**
 * The wiring of the test preview around the player (Citolab checklist 21, 23, 24, 29 and 30,
 * docs/team/citolab-10-overstap.md), with a stand-in for `qti-test`: what reaches the player of a
 * rubric block for another audience, and what comes back as the test outcomes.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountPreviewTest, type PreviewTest, type PreviewTestOptions } from './test';

vi.mock('./renderer', () => ({
  loadPreviewRenderer: () => Promise.resolve(),
  ensureStyles: () => Promise.resolve(),
}));

type Transform = (
  transformer: { fn(f: (d: Document) => void): unknown },
  itemRef: Element,
) => unknown;

class FakeTest extends HTMLElement {
  static fails = false;
  postLoadTransformCallback: Transform | null = null;
  outcomeProcessing(): boolean {
    if (FakeTest.fails) throw new TypeError('i.calculate is not a function');
    return true;
  }
  get _testElement(): Element | undefined {
    const xml = this.testXml();
    // The real player's test element is part of the page; so is this one.
    return xml
      ? document.importNode(
          new DOMParser().parseFromString(xml, 'application/xml').documentElement,
          true,
        )
      : undefined;
  }
  getOutcome(identifier: string): { value: string } | null {
    return identifier === 'SCORE' ? { value: '2' } : null;
  }
  testXml(): string | null {
    const container = this.querySelector('test-container') as unknown as { testXML?: string };
    return container.testXML ?? null;
  }
}
customElements.define('qti-test', FakeTest);

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const TEST = `<qti-assessment-test xmlns="${NS}" identifier="t" title="T">
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-outcome-declaration identifier="MAX" cardinality="single" base-type="float"/>
  <qti-test-part identifier="p" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="S" title="S" visible="true">
      <qti-rubric-block view="candidate scorer" use="instructions"><qti-content-body><p>For both</p></qti-content-body></qti-rubric-block>
      <qti-rubric-block view="scorer" use="scoring"><qti-content-body><p>Model answer</p></qti-content-body></qti-rubric-block>
    </qti-assessment-section>
  </qti-test-part>
  <qti-outcome-processing>
    <qti-set-outcome-value identifier="MAX"><qti-outcome-maximum outcome-identifier="SCORE"/></qti-set-outcome-value>
  </qti-outcome-processing>
</qti-assessment-test>`;

let preview: PreviewTest | undefined;
afterEach(() => {
  preview?.dispose();
  preview = undefined;
  FakeTest.fails = false;
  document.body.replaceChildren();
});

async function mount(options: Partial<PreviewTestOptions> = {}) {
  const host = document.body.appendChild(document.createElement('div'));
  const mounted = mountPreviewTest(host, TEST, { seed: '1', ...options });
  const player = await vi.waitUntil(() => host.querySelector<FakeTest>('qti-test'));
  player.dispatchEvent(
    new CustomEvent('qc-test-navigated', { detail: { type: 'item', id: 'q1' } }),
  );
  preview = await mounted;
  return { player, preview };
}

describe('rubric blocks in the test preview (info§5.120.2, §5.160.1: view is a list)', () => {
  it('hands the player a test in which a block for the candidate among others is for the candidate', async () => {
    const { player, preview } = await mount();
    const xml = player.testXml() ?? '';
    const views = [
      ...new DOMParser()
        .parseFromString(xml, 'application/xml')
        .querySelectorAll('qti-rubric-block'),
    ].map((block) => block.getAttribute('view'));
    expect(views).toEqual(['candidate', 'scorer']);
    expect(preview.notShown()).toEqual([
      { element: 'qti-rubric-block', use: 'scoring', views: ['scorer'], text: 'Model answer' },
    ]);
  });

  it('gives each item copy the same treatment, without catalog cards and stimulus refs', async () => {
    const { player } = await mount();
    const copy = new DOMParser().parseFromString(
      `<qti-assessment-item xmlns="${NS}" identifier="q1" title="q"><qti-assessment-stimulus-ref identifier="s" href="s.xml"/><qti-item-body><qti-rubric-block view="candidate tutor" use="instructions"><qti-content-body><p>x</p></qti-content-body></qti-rubric-block><qti-catalog-info/></qti-item-body></qti-assessment-item>`,
      'application/xml',
    );
    const ref = document.createElement('qti-assessment-item-ref');
    ref.setAttribute('identifier', 'q1');
    player.postLoadTransformCallback?.(
      {
        fn(f) {
          f(copy);
          return this;
        },
      },
      ref,
    );
    expect(copy.querySelector('qti-rubric-block')?.getAttribute('view')).toBe('candidate');
    expect(copy.querySelector('qti-catalog-info')).toBeNull();
    expect(copy.querySelector('qti-assessment-stimulus-ref')).toBeNull();
  });
});

describe('the test outcomes from the player (info§5.102 qti-outcome-processing)', () => {
  it('runs the outcome processing when asked and reads every declared outcome', async () => {
    const { preview } = await mount();
    expect(preview.outcomes()).toEqual({ ok: true, values: { SCORE: '2', MAX: null } });
  });

  it('says why it stopped and which element the player does not know, and keeps what it has', async () => {
    const { preview } = await mount();
    FakeTest.fails = true;
    expect(preview.outcomes()).toEqual({
      ok: false,
      error: 'i.calculate is not a function',
      // The stand-in registers no QTI elements at all, so every one in the rules is unknown.
      unknown: ['qti-set-outcome-value', 'qti-outcome-maximum'],
      values: { SCORE: '2', MAX: null },
    });
  });

  it('reports an error of a run the player starts itself through onError, not as an uncaught one', async () => {
    const onError = vi.fn();
    const { player } = await mount({ onError });
    FakeTest.fails = true;
    expect(player.outcomeProcessing()).toBe(false);
    expect(onError).toHaveBeenCalledWith('i.calculate is not a function');
  });
});
