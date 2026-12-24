// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import {
  endAttemptOn,
  guardOutcomeProcessing,
  listenToTest,
  outcomeValue,
  pressEndAttempt,
  readTestOutcomes,
  unknownInOutcomeProcessing,
  type AttemptTarget,
} from './compat';

const handlers = () => ({
  skipped: vi.fn(),
  navigated: vi.fn(),
  endReached: vi.fn(),
  navigationFailed: vi.fn(),
});

describe('the player of 9.x and of 10.0 behind one adapter', () => {
  it('hears a test notification under its 9.x name and under its 10.0 name', () => {
    for (const type of ['cito-test-navigated', 'qc-test-navigated']) {
      const target = new EventTarget();
      const h = handlers();
      listenToTest(target, h);
      target.dispatchEvent(new CustomEvent(type));
      expect(h.navigated).toHaveBeenCalledTimes(1);
    }
  });

  it('hears a player that sends both names only once, in the family it spoke first', () => {
    const target = new EventTarget();
    const h = handlers();
    listenToTest(target, h);
    target.dispatchEvent(new CustomEvent('qc-test-navigated'));
    target.dispatchEvent(new CustomEvent('cito-test-navigated'));
    target.dispatchEvent(new CustomEvent('qc-test-end-reached'));
    target.dispatchEvent(new CustomEvent('cito-test-end-reached'));
    expect(h.navigated).toHaveBeenCalledTimes(1);
    expect(h.endReached).toHaveBeenCalledTimes(1);
  });

  it('stops listening to both names', () => {
    const target = new EventTarget();
    const h = handlers();
    listenToTest(target, h)();
    target.dispatchEvent(new CustomEvent('cito-test-items-skipped'));
    target.dispatchEvent(new CustomEvent('qc-test-items-skipped'));
    expect(h.skipped).not.toHaveBeenCalled();
  });

  it('reads the test outcomes from testContext (9.x)', () => {
    const values = readTestOutcomes({
      testContext: {
        testOutcomeVariables: [
          { identifier: 'SCORE', value: '2' },
          { identifier: 'FEEDBACK', value: null },
        ],
      },
    });
    expect(values).toEqual({ SCORE: '2', FEEDBACK: null });
  });

  it('reads each declared test outcome with getOutcome() when testContext is gone (10.0)', () => {
    const test = document.createElement('qti-assessment-test');
    test.innerHTML =
      '<qti-outcome-declaration identifier="SCORE"></qti-outcome-declaration>' +
      '<qti-outcome-declaration identifier="FEEDBACK"></qti-outcome-declaration>' +
      '<qti-outcome-declaration identifier="TAGS"></qti-outcome-declaration>';
    const stored: Record<string, string | string[] | number | null> = {
      SCORE: 3,
      FEEDBACK: null,
      TAGS: ['A', 'B'],
    };
    const values = readTestOutcomes({
      _testElement: test,
      getOutcome: (id) => (id in stored ? { value: stored[id] ?? null } : null),
    });
    expect(values).toEqual({ SCORE: '3', FEEDBACK: null, TAGS: ['A', 'B'] });
  });

  it('ends an attempt through the player element when 10.0 offers that, else on the item (9.x)', () => {
    const bare = document.createElement('qti-assessment-item') as unknown as AttemptTarget;
    const own = vi.fn(() => true);
    Object.assign(bare, { processResponse: own });
    endAttemptOn(bare);
    expect(own).toHaveBeenCalledTimes(1);

    const wrapper = document.createElement('qti-item');
    const viaHost = vi.fn(() => true);
    Object.assign(wrapper, { endAttempt: viaHost });
    const wrapped = document.createElement('qti-assessment-item') as unknown as AttemptTarget;
    const notCalled = vi.fn(() => true);
    Object.assign(wrapped, { processResponse: notCalled });
    wrapper.append(wrapped);
    endAttemptOn(wrapped);
    expect(viaHost).toHaveBeenCalledTimes(1);
    expect(notCalled).not.toHaveBeenCalled();
  });

  it('[info§5.45] presses an end-attempt interaction with the event the item answers', () => {
    const host = document.createElement('div');
    host.innerHTML =
      '<qti-end-attempt-interaction response-identifier="HINTREQUEST"></qti-end-attempt-interaction>';
    document.body.append(host);
    const heard = vi.fn();
    host.addEventListener('end-attempt', (e) => {
      heard((e as CustomEvent<unknown>).detail);
    });
    expect(pressEndAttempt(host, 'HINTREQUEST')).toBe(true);
    expect(heard).toHaveBeenCalledWith({ responseIdentifier: 'HINTREQUEST', countAttempt: true });
    expect(pressEndAttempt(host, 'OTHER')).toBe(false);
    host.remove();
  });

  it.each([
    ['0', false],
    [' false ', false],
    ['1', true],
    ['true', true],
  ])('[info§5.45.3] count-attempt="%s" is read as xs:boolean', (value, countAttempt) => {
    const host = document.createElement('div');
    host.innerHTML = `<qti-end-attempt-interaction response-identifier="HINT_1" count-attempt="${value}"></qti-end-attempt-interaction>`;
    document.body.append(host);
    const heard = vi.fn();
    host.addEventListener('end-attempt', (e) => {
      heard((e as CustomEvent<unknown>).detail);
    });
    pressEndAttempt(host, 'HINT_1');
    expect(heard).toHaveBeenCalledWith({ responseIdentifier: 'HINT_1', countAttempt });
    host.remove();
  });

  it('[info§5.45.3] a button with count-attempt="false" ends an attempt that does not count', () => {
    const host = document.createElement('div');
    host.innerHTML =
      '<qti-end-attempt-interaction response-identifier="HINT_1" count-attempt="false"></qti-end-attempt-interaction>';
    document.body.append(host);
    const heard = vi.fn();
    host.addEventListener('end-attempt', (e) => {
      heard((e as CustomEvent<unknown>).detail);
    });
    pressEndAttempt(host, 'HINT_1');
    expect(heard).toHaveBeenCalledWith({ responseIdentifier: 'HINT_1', countAttempt: false });
    host.remove();
  });

  it('reports an error of response processing that runs inside the press', () => {
    const host = document.createElement('div');
    host.innerHTML =
      '<qti-end-attempt-interaction response-identifier="HINTREQUEST"></qti-end-attempt-interaction>';
    document.body.append(host);
    host.addEventListener('end-attempt', () => {
      throw new Error('player threw');
    });
    expect(() => pressEndAttempt(host, 'HINTREQUEST')).toThrow('player threw');
    host.remove();
  });

  it('catches an error of outcome processing the player runs itself, once per message', () => {
    class Test {
      calls = 0;
      outcomeProcessing(): boolean {
        this.calls += 1;
        throw new TypeError('e.calculate is not a function');
      }
      submitItem(): boolean {
        // What 10.0 does after every item of an individual part.
        return this.outcomeProcessing();
      }
    }
    const test = new Test();
    const report = vi.fn();
    const guard = guardOutcomeProcessing(test, report);
    expect(test.submitItem()).toBe(false);
    expect(test.submitItem()).toBe(false);
    expect(report).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledWith('e.calculate is not a function');
    // The caller that asks for the outcomes gets the error itself.
    expect(() => guard.run()).toThrow('e.calculate is not a function');
    guard.restore();
    expect(() => test.submitItem()).toThrow();
    expect(test.calls).toBe(4);
  });

  it('[info§5.95] reads a container that qti-multiple nested, with whole variables as members', () => {
    // 9.6.2: qti-multiple(qti-variable FEEDBACK, qti-base-value HINT_X) after a hint.
    const nested = [[{ value: 'HINT_A', baseType: 'identifier' }], 'HINT_B'];
    expect(outcomeValue(nested)).toEqual(['HINT_A', 'HINT_B']);
    expect(outcomeValue([{ value: ['X', 'Y'] }, null])).toEqual(['X', 'Y']);
    expect(outcomeValue('1')).toBe('1');
    expect(outcomeValue(2)).toBe('2');
    expect(outcomeValue(null)).toBeNull();
    expect(outcomeValue({ cardinality: 'single' })).toBeNull();
  });
});

describe('unknownInOutcomeProcessing', () => {
  it('[asi-3.0.1:qti-outcome-processing] names the outcome processing elements the player has no element for', () => {
    if (!customElements.get('qti-sum'))
      customElements.define('qti-sum', class extends HTMLElement {});
    const test = document.createElement('qti-test');
    test.innerHTML = `<qti-assessment-test><qti-outcome-processing>
      <qti-set-outcome-value identifier="MAXSCORE"><qti-sum><qti-outcome-maximum outcome-identifier="SCORE"/></qti-sum></qti-set-outcome-value>
    </qti-outcome-processing><qti-test-part><qti-unrelated/></qti-test-part></qti-assessment-test>`;
    // qti-set-outcome-value is not defined here either; qti-unrelated is outside outcome processing.
    expect(unknownInOutcomeProcessing(test)).toEqual([
      'qti-set-outcome-value',
      'qti-outcome-maximum',
    ]);
  });
});
