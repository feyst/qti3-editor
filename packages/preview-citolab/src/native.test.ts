import { beforeAll, describe, expect, it } from 'vitest';
import { adaptForPlayer } from './adapt';
import { loadPreviewRenderer, PREVIEW_ITEM_ELEMENT } from './index';
import { expandTemplateValues } from './template-values';

/**
 * What the real player 10.0.0-next.106 does with an item that is not adapted (jsdom), per detour of
 * the adapter: a detour is only kept when the raw player fails here. A test marked "still" pins the
 * defect of the player and fails the day Citolab repairs it: that day the detour can go.
 */

// jsdom has no form validity on ElementInternals; the player asks it before it scores.
beforeAll(() => {
  const proto = (
    globalThis as unknown as { ElementInternals?: { prototype: Record<string, unknown> } }
  ).ElementInternals?.prototype;
  if (!proto) return;
  proto['setValidity'] ??= () => undefined;
  proto['checkValidity'] ??= () => true;
  proto['reportValidity'] ??= () => true;
  if (!Object.getOwnPropertyDescriptor(proto, 'validity'))
    Object.defineProperty(proto, 'validity', { get: () => ({ valid: true }) });
});

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const wrap = (head: string, rp: string, body = '<p>x</p>'): string =>
  `<qti-assessment-item xmlns="${NS}" identifier="o" title="o" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>B</qti-value></qti-correct-response></qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  ${head}
  <qti-item-body>${body}<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body>
  <qti-response-processing>${rp}</qti-response-processing>
</qti-assessment-item>`;

interface Player extends HTMLElement {
  updateComplete: Promise<unknown>;
  variables: Array<{ identifier: string; value: unknown }>;
  processResponse(): boolean;
}

/** The raw player: no adaptation, as 10.0 gets the item. */
async function raw(xml: string, adapt = false): Promise<{ host: HTMLElement; item: Player }> {
  await loadPreviewRenderer();
  const { qtiTransformItem } = await import('@citolab/qti-components/qti-transformers');
  const host = document.createElement('div');
  document.body.append(host);
  const templated = new Promise<void>((resolve) => {
    host.addEventListener('qti-template-processing-complete', () => {
      resolve();
    });
    setTimeout(resolve, 3000);
  });
  const t = qtiTransformItem().parse(xml);
  host.replaceChildren(
    (adapt
      ? t.fn((d) => {
          adaptForPlayer(d);
        })
      : t
    ).htmlDoc(),
  );
  const item = host.querySelector(PREVIEW_ITEM_ELEMENT) as Player | null;
  if (!item) throw new Error('no item');
  await item.updateComplete;
  await templated;
  return { host, item };
}
const score = (item: Player): unknown =>
  item.variables.find((v) => v.identifier === 'SCORE')?.value;
const IF = (cond: string): string =>
  `<qti-response-condition><qti-response-if>${cond}<qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">2</qti-base-value></qti-set-outcome-value></qti-response-if></qti-response-condition>`;

describe('Citolab 10.0 without the adapter (adapt.ts, issue 1)', () => {
  const CTX = `<qti-context-declaration identifier="LEVEL" cardinality="single" base-type="identifier"><qti-default-value><qti-value>basic</qti-value></qti-default-value></qti-context-declaration>`;
  const LEVEL = IF(
    '<qti-match><qti-variable identifier="LEVEL"/><qti-base-value base-type="identifier">basic</qti-base-value></qti-match>',
  );
  it('still: a context declaration is not a variable the item can read', async () => {
    const { item } = await raw(wrap(CTX, LEVEL));
    item.processResponse();
    expect(score(item)).toBe('0');
  });
  it('with the adapter the item reads the context value', async () => {
    const { item } = await raw(wrap(CTX, LEVEL), true);
    item.processResponse();
    expect(score(item)).toBe('2');
  });

  it('a variable that nothing declares does not stop scoring (the declaration for it is no longer needed; its note to the author stays)', async () => {
    const { item } = await raw(
      wrap('', IF('<qti-is-null><qti-variable identifier="GHOST"/></qti-is-null>')),
    );
    expect(() => item.processResponse()).not.toThrow();
    expect(score(item)).toBe('2');
  });

  const FIELD = IF(
    '<qti-match><qti-field-value field-identifier="candidateIdentifier"><qti-variable identifier="QTI_CONTEXT"/></qti-field-value><qti-base-value base-type="string">cand</qti-base-value></qti-match>',
  );
  it('still: a field of QTI_CONTEXT is not read from an item on its own', async () => {
    const decl = `<qti-context-declaration identifier="QTI_CONTEXT" cardinality="record"><qti-default-value><qti-value field-identifier="candidateIdentifier" base-type="string">cand</qti-value></qti-default-value></qti-context-declaration>`;
    const { item } = await raw(wrap(decl, FIELD));
    item.processResponse();
    expect(score(item)).toBe('0');
  });
});

describe('Citolab 10.0 without the adapter (template-values.ts)', () => {
  const T = (extra: string, proc: string): string =>
    `<qti-template-declaration identifier="A" cardinality="single" base-type="integer" math-variable="true"/><qti-template-declaration identifier="N" cardinality="single" base-type="integer" param-variable="true"/><qti-template-processing><qti-set-template-value identifier="A"><qti-base-value base-type="integer">7</qti-base-value></qti-set-template-value><qti-set-template-value identifier="N"><qti-base-value base-type="integer">12</qti-base-value></qti-set-template-value></qti-template-processing>${extra}${proc}`;
  const BODY = `<math xmlns="http://www.w3.org/1998/Math/MathML"><mi>A</mi><mo>+</mo><mi>B</mi></math><math xmlns="http://www.w3.org/1998/Math/MathML"><apply><plus/><ci>A</ci><cn>1</cn></apply></math><div><object data="data:text/plain,x" type="text/plain" width="10" height="10"><param name="size" value="N" valuetype="DATA"/></object></div>`;
  it('still: the player expands neither math-variable (mi, ci) nor param-variable', async () => {
    const { host } = await raw(wrap(T('', ''), '', BODY));
    expect(host.querySelector('mn')).toBeNull();
    expect(host.querySelectorAll('ci')).toHaveLength(1);
    expect(host.querySelector('[name="size"]')?.getAttribute('value')).toBe('N');
  });
  it('with expandTemplateValues the values stand in the formula and the parameter', async () => {
    const { host, item } = await raw(wrap(T('', ''), '', BODY));
    expandTemplateValues(host, item.variables as never);
    expect(host.querySelector('mn')?.textContent).toBe('7');
    expect(host.querySelector('ci')).toBeNull();
    expect(host.querySelector('cn')?.textContent).toBe('7');
    expect(host.querySelector('[name="size"]')?.getAttribute('value')).toBe('12');
  });
});

describe('Citolab 10.0 test element (compat.ts, the 9.x branches)', () => {
  it('[info§5.159] speaks qc-test-*, has getOutcome and no testContext, and qti-item has endAttempt', async () => {
    await loadPreviewRenderer();
    const test = customElements.get('qti-test')?.prototype as object | undefined;
    expect(test).toBeDefined();
    expect('getOutcome' in (test ?? {})).toBe(true);
    expect('testContext' in (test ?? {})).toBe(false);
    expect('postLoadTransformCallback' in (test ?? {})).toBe(false);
    expect('endAttempt' in (customElements.get('qti-item')?.prototype ?? {})).toBe(true);
  });
});

describe('Citolab 10.0: an undeclared variable does not throw in other places either', () => {
  const cases: Record<string, string> = {
    sum: '<qti-gt><qti-sum><qti-variable identifier="GHOST"/><qti-base-value base-type="float">1</qti-base-value></qti-sum><qti-base-value base-type="float">0</qti-base-value></qti-gt>',
    match:
      '<qti-match><qti-variable identifier="GHOST"/><qti-base-value base-type="string">x</qti-base-value></qti-match>',
    not: '<qti-not><qti-is-null><qti-variable identifier="GHOST"/></qti-is-null></qti-not>',
  };
  for (const [name, cond] of Object.entries(cases))
    it(`in ${name}`, async () => {
      const { item } = await raw(wrap('', IF(cond)));
      let thrown = '';
      try {
        item.processResponse();
      } catch (e) {
        thrown = String(e);
      }
      expect(thrown).toBe('');
    });
});
