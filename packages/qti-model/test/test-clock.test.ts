import { describe, expect, it } from 'vitest';
import { parseDocument, parseItem, QTI_ASI_NAMESPACE, rp } from '../src';

/** Clocks for the test session (info§2.8.5; the model has no clock of its own). */
describe('manual clock', () => {
  it('moves only when told, never back', () => {
    const c = rp.createManualClock(10);
    expect(c.now()).toBe(10);
    c.advance(5);
    expect(c.now()).toBe(15);
    c.set(12);
    expect(c.now()).toBe(15);
    c.set(40);
    expect(c.now()).toBe(40);
    c.advance(-3);
    c.advance(Number.NaN);
    expect(c.now()).toBe(40);
  });
});

describe('scaled clock', () => {
  const source = (): { t: number; read: () => number } => {
    const s = { t: 100, read: () => s.t };
    return s;
  };
  it('follows the injected source at the chosen speed', () => {
    const s = source();
    const c = rp.createScaledClock(s.read, { speed: 60 });
    s.t = 102;
    expect(c.now()).toBe(120);
  });
  it('changing the speed keeps the time; speed 0 stops it; advance jumps ahead', () => {
    const s = source();
    const c = rp.createScaledClock(s.read, { start: 5 });
    s.t = 110;
    expect(c.now()).toBe(15);
    c.setSpeed(0);
    s.t = 500;
    expect(c.now()).toBe(15);
    c.advance(300);
    expect(c.now()).toBe(315);
    c.setSpeed(2);
    s.t = 503;
    expect(c.now()).toBe(321);
    expect(c.speed()).toBe(2);
  });
  it('ignores an invalid speed', () => {
    const c = rp.createScaledClock(() => 0, { speed: -1 });
    expect(c.speed()).toBe(1);
    c.setSpeed(Number.NaN);
    expect(c.speed()).toBe(1);
  });
});

describe('a clock drives a test session', () => {
  it('"jump 5 minutes ahead" runs the section out of time', () => {
    const NS = QTI_ASI_NAMESPACE;
    const item = parseItem(
      `<qti-assessment-item xmlns="${NS}" identifier="q" title="q" adaptive="false" time-dependent="false"><qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/><qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice></qti-choice-interaction></qti-item-body></qti-assessment-item>`,
    ).root;
    const test = parseDocument(
      `<qti-assessment-test xmlns="${NS}" identifier="t" title="t"><qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="S" title="S" visible="true"><qti-time-limits max-time="600"/><qti-assessment-item-ref identifier="q" href="q.xml"/></qti-assessment-section></qti-test-part></qti-assessment-test>`,
    ).root;
    const clock = rp.createManualClock();
    const s = rp.createTestSession(test, { items: { 'q.xml': item }, now: clock.now });
    expect(s.position?.locked).toBeUndefined();
    clock.advance(5 * 60);
    expect(s.time().levels.find((l) => l.level === 'section')?.remaining).toBe(300);
    clock.advance(5 * 60 + 1);
    expect(s.position?.locked).toEqual({ level: 'section', identifier: 'S' });
  });
});
