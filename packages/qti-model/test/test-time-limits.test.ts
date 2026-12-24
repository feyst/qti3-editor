import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseDocument, parseItem, QTI_ASI_NAMESPACE, rp } from '../src';
import { validateXsd } from './helpers/validate';

/**
 * Time limits in the test session (info§2.8.5, info§7.40 TimeLimits and its three attributes,
 * impl§4.3). A fake clock drives the session; nothing here waits for real time.
 */
const NS = QTI_ASI_NAMESPACE;
const id = (s: string): rp.Value => rp.single('identifier', s);
const RIGHT = { RESPONSE: id('A') };

const itemXml = (
  name: string,
): string => `<qti-assessment-item xmlns="${NS}" identifier="${name}" title="${name}" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1"/>
  <qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body>
  <qti-response-processing template="${rp.rpTemplateUri('match_correct')}"/>
</qti-assessment-item>`;
const itemsFor = (names: string[]): Record<string, ReturnType<typeof parseItem>['root']> =>
  Object.fromEntries(names.map((n) => [`items/${n}.xml`, parseItem(itemXml(n)).root]));

const limits = (attrs: string): string => `<qti-time-limits ${attrs}/>`;
const ref = (name: string, attrs = '', inner = ''): string =>
  `<qti-assessment-item-ref identifier="${name}" href="items/${name}.xml" ${attrs}>${inner}</qti-assessment-item-ref>`;
const section = (name: string, inner: string, lim = ''): string =>
  `<qti-assessment-section identifier="${name}" title="${name}" visible="true">${lim}${inner}</qti-assessment-section>`;
const part = (name: string, inner: string, lim = '', attrs = ''): string =>
  `<qti-test-part identifier="${name}" ${attrs.includes('navigation-mode') ? '' : 'navigation-mode="linear"'} ${attrs.includes('submission-mode') ? '' : 'submission-mode="individual"'} ${attrs}>${lim}${inner}</qti-test-part>`;
const testOf = (body: string, head = '', tail = ''): ReturnType<typeof parseDocument>['root'] =>
  parseDocument(
    `<qti-assessment-test xmlns="${NS}" identifier="t" title="t">${head}${body}${tail}</qti-assessment-test>`,
  ).root;
const NUM = (n: string): string =>
  `<qti-outcome-declaration identifier="${n}" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>`;

function timed(
  test: ReturnType<typeof testOf>,
  names: string[],
): { s: rp.TestSession; at: (t: number) => void } {
  let t = 0;
  const s = rp.createTestSession(test, { items: itemsFor(names), now: () => t });
  return {
    s,
    at: (to) => {
      t = to;
    },
  };
}
const level = (s: rp.TestSession, l: string): rp.TimeStatus | undefined =>
  s.time().levels.find((x) => x.level === l);
const record = (s: rp.TestSession, item: string): rp.ItemRecord | undefined =>
  s.items().find((i) => i.identifier === item);

describe('without a clock time limits stay data (info§7.40)', () => {
  const t = testOf(part('P', section('S', ref('q1') + ref('q2'), limits('max-time="10"'))));
  const s = rp.createTestSession(t, { items: itemsFor(['q1', 'q2']) });
  it('reports the limits and enforces nothing', () => {
    expect(s.position?.timeLimits).toEqual([
      { level: 'section', identifier: 'S', maxTime: 10, allowLateSubmission: false },
    ]);
    expect(s.time()).toEqual({ levels: [] });
    expect(s.position?.locked).toBeUndefined();
    expect(s.submit(RIGHT).attempt).not.toBeNull();
  });
});

describe('max-time of the test (info§7.40.2, impl§4.3)', () => {
  const build = (late = ''): ReturnType<typeof timed> =>
    timed(
      testOf(
        limits(`max-time="60" ${late}`) +
          part('P', section('S', ref('q1') + ref('q2') + ref('q3'))),
        NUM('TOTAL'),
      ),
      ['q1', 'q2', 'q3'],
    );
  it('counts from the start of the session and reports what is left', () => {
    const { s, at } = build();
    at(25);
    expect(level(s, 'test')).toMatchObject({
      elapsed: 25,
      maxTime: 60,
      remaining: 35,
      state: 'running',
    });
  });
  it('is not exceeded at exactly max-time, only beyond it', () => {
    const { s, at } = build();
    at(60);
    expect(level(s, 'test')?.state).toBe('running');
    expect(s.position?.locked).toBeUndefined();
    expect(s.submit(RIGHT).attempt).not.toBeNull();
    at(60.5);
    expect(level(s, 'test')).toMatchObject({ state: 'expired', remaining: 0 });
    expect(s.position?.locked).toEqual({ level: 'test', identifier: 't' });
  });
  it('refuses a submit after the limit and next() ends the test, skipping the rest', () => {
    const { s, at } = build();
    s.next();
    at(61);
    const r = s.submit(RIGHT);
    expect(r.attempt).toBeNull();
    expect(r.canRetry).toBe(false);
    expect(r.messages[0]).toMatchObject({
      code: 'rp.time-limit-exceeded',
      params: { level: 'test', identifier: 't', maxTime: 60 },
    });
    const n = s.next();
    expect(s.state).toBe('closed');
    expect(n.position).toBeNull();
    expect(n.timedOut?.map((x) => x.identifier)).toEqual(['q3']);
    expect(record(s, 'q3')?.timedOutBy).toEqual({ level: 'test', identifier: 't' });
    expect(record(s, 'q3')?.status).toBe('skipped');
  });
  it('accepts a late response when allow-late-submission is true (info§7.40.3) and flags it', () => {
    const { s, at } = build('allow-late-submission="true"');
    at(90);
    const r = s.submit(RIGHT);
    expect(r.late).toBe(true);
    expect(r.attempt).not.toBeNull();
    expect(r.messages.map((m) => m.code)).toContain('rp.late-submission-accepted');
    expect(s.position?.locked).toEqual({ level: 'test', identifier: 't' });
  });
  it('allow-late-submission defaults to false', () => {
    const { s, at } = build();
    at(90);
    expect(s.submit(RIGHT).late).toBeUndefined();
    expect(level(s, 'test')?.allowLateSubmission).toBe(false);
  });
});

describe('sections inside a part (info§2.8.5, impl§4.3)', () => {
  const tree = (): ReturnType<typeof timed> =>
    timed(
      testOf(
        part(
          'P',
          section('A', ref('q1') + ref('q2') + ref('q3'), limits('max-time="30"')) +
            section('B', ref('q4') + ref('q5'), limits('max-time="30"')),
          limits('max-time="100"'),
        ),
      ),
      ['q1', 'q2', 'q3', 'q4', 'q5'],
    );
  it('a section runs from the moment the candidate enters it', () => {
    const { s, at } = tree();
    at(10);
    expect(level(s, 'section')).toMatchObject({ identifier: 'A', elapsed: 10, remaining: 20 });
    expect(level(s, 'part')).toMatchObject({ identifier: 'P', elapsed: 10, remaining: 90 });
  });
  it('the end of a section skips its rest and starts the next section on a fresh clock', () => {
    const { s, at } = tree();
    s.submit(RIGHT);
    at(10);
    s.next();
    at(31);
    expect(s.position?.locked).toEqual({ level: 'section', identifier: 'A' });
    expect(s.submit(RIGHT).attempt).toBeNull();
    const n = s.next();
    expect(n.position?.item).toBe('q4');
    expect(n.timedOut).toEqual([{ identifier: 'q3', occurrence: 1, level: 'section', owner: 'A' }]);
    expect(record(s, 'q2')?.status).toBe('presented');
    expect(s.position?.locked).toBeUndefined();
    expect(level(s, 'section')).toMatchObject({ identifier: 'B', elapsed: 0 });
    expect(level(s, 'part')?.elapsed).toBe(31);
  });
  it('the boundary of the second section is beyond, not at, its max-time', () => {
    const { s, at } = tree();
    at(31);
    s.next();
    at(61);
    expect(level(s, 'section')).toMatchObject({ identifier: 'B', elapsed: 30, state: 'running' });
    expect(s.position?.locked).toBeUndefined();
    at(61.5);
    expect(s.position?.locked).toEqual({ level: 'section', identifier: 'B' });
  });
  it('the part limit locks the part even when the section still has time; next() ends the part', () => {
    const { s, at } = timed(
      testOf(
        part(
          'P1',
          section('A', ref('q1') + ref('q2'), limits('max-time="500"')),
          limits('max-time="40"'),
        ) + part('P2', section('B', ref('q3'))),
      ),
      ['q1', 'q2', 'q3'],
    );
    at(41);
    expect(s.position?.locked).toEqual({ level: 'part', identifier: 'P1' });
    const n = s.next();
    expect(n.position?.item).toBe('q3');
    expect(n.timedOut?.map((x) => x.identifier)).toEqual(['q2']);
    expect(record(s, 'q2')?.timedOutBy).toEqual({ level: 'part', identifier: 'P1' });
    expect(level(s, 'part')).toMatchObject({ identifier: 'P2', elapsed: 0 });
  });
  it('a nested section that runs out leaves the outer section running', () => {
    const { s, at } = timed(
      testOf(
        part(
          'P',
          section(
            'OUT',
            section('IN', ref('q1') + ref('q2'), limits('max-time="20"')) + ref('q3'),
            limits('max-time="50"'),
          ),
        ),
      ),
      ['q1', 'q2', 'q3'],
    );
    at(21);
    expect(s.position?.locked).toEqual({ level: 'section', identifier: 'IN' });
    const n = s.next();
    expect(n.position?.item).toBe('q3');
    expect(n.timedOut?.map((x) => x.identifier)).toEqual(['q2']);
    expect(s.position?.locked).toBeUndefined();
    expect(level(s, 'section')).toMatchObject({ identifier: 'OUT', elapsed: 21, remaining: 29 });
  });
  it('allow-late-submission of a section lets a late response in while the part has time', () => {
    const { s, at } = timed(
      testOf(
        part('P', section('A', ref('q1'), limits('max-time="5" allow-late-submission="true"'))),
      ),
      ['q1'],
    );
    at(9);
    const r = s.submit(RIGHT);
    expect(r.late).toBe(true);
    expect(r.messages.find((m) => m.code === 'rp.late-submission-accepted')?.params).toMatchObject({
      level: 'section',
      identifier: 'A',
    });
  });
  it('one expired level without late submission refuses even when another allows it', () => {
    const { s, at } = timed(
      testOf(
        part(
          'P',
          section('A', ref('q1'), limits('max-time="5" allow-late-submission="true"')),
          limits('max-time="8"'),
        ),
      ),
      ['q1'],
    );
    at(9);
    expect(s.submit(RIGHT).attempt).toBeNull();
  });
});

describe('items (info§7.40: the controlled time of an item is its duration)', () => {
  it('an item over its max-time cannot be submitted, but next() goes on despite allow-skipping false', () => {
    const { s, at } = timed(
      testOf(
        part(
          'P',
          ref(
            'q1',
            '',
            limits('max-time="10"') + '<qti-item-session-control allow-skipping="false"/>',
          ) + ref('q2'),
        ),
      ),
      ['q1', 'q2'],
    );
    at(11);
    expect(s.position?.locked).toEqual({ level: 'item', identifier: 'q1' });
    expect(s.submit(RIGHT).attempt).toBeNull();
    const n = s.next();
    expect(n.messages.map((m) => m.code)).not.toContain('rp.skipping-not-allowed');
    expect(n.position?.item).toBe('q2');
  });
  it('an attempt without own duration gets the time since the item was presented', () => {
    const { s, at } = timed(testOf(part('P', ref('q1') + ref('q2'))), ['q1', 'q2']);
    at(12);
    s.submit({ RESPONSE: id('B') });
    expect(s.position?.session.duration).toBe(12);
    at(20);
    s.next();
    at(27);
    s.submit(RIGHT);
    expect(s.position?.session.duration).toBe(7);
  });
  it('an explicit duration wins over the clock', () => {
    const { s, at } = timed(testOf(part('P', ref('q1'))), ['q1']);
    at(12);
    s.submit(RIGHT, { duration: 3 });
    expect(s.position?.session.duration).toBe(3);
  });
});

describe('min-time (info§7.40.1: sections and items, linear navigation only)', () => {
  it('next() is refused while an item is younger than min-time and the position stays', () => {
    const { s, at } = timed(testOf(part('P', ref('q1', '', limits('min-time="20"')) + ref('q2'))), [
      'q1',
      'q2',
    ]);
    s.submit(RIGHT);
    at(5);
    expect(level(s, 'item')).toMatchObject({ state: 'must-wait', minRemaining: 15 });
    const n = s.next();
    expect(n.position?.item).toBe('q1');
    expect(n.messages[0]).toMatchObject({
      code: 'rp.min-time-not-reached',
      params: { level: 'item', identifier: 'q1', minTime: 20, elapsed: 5 },
    });
    at(20);
    expect(s.next().position?.item).toBe('q2');
  });
  it('a section holds the candidate only where it is left, not between its own items', () => {
    const { s, at } = timed(
      testOf(
        part(
          'P',
          section('A', ref('q1') + ref('q2'), limits('min-time="30"')) + section('B', ref('q3')),
        ),
      ),
      ['q1', 'q2', 'q3'],
    );
    at(5);
    expect(s.next().position?.item).toBe('q2');
    at(10);
    const n = s.next();
    expect(n.position?.item).toBe('q2');
    expect(n.messages[0]).toMatchObject({
      code: 'rp.min-time-not-reached',
      params: { level: 'section', identifier: 'A', minTime: 30, elapsed: 10 },
    });
    at(30);
    expect(s.next().position?.item).toBe('q3');
  });
  it('a nonlinear part ignores min-time', () => {
    const { s, at } = timed(
      testOf(
        part(
          'P',
          ref('q1', '', limits('min-time="20"')) + ref('q2'),
          '',
          'navigation-mode="nonlinear"',
        ),
      ),
      ['q1', 'q2'],
    );
    at(1);
    expect(level(s, 'item')?.minRemaining).toBeUndefined();
    expect(s.next().position?.item).toBe('q2');
  });
  it('a locked scope can always be left, whatever min-time says', () => {
    const { s, at } = timed(
      testOf(
        part(
          'P',
          section('A', ref('q1'), limits('min-time="50" max-time="10"')) + section('B', ref('q2')),
        ),
      ),
      ['q1', 'q2'],
    );
    at(11);
    expect(s.next().position?.item).toBe('q2');
  });
});

describe('min-time of a part and of the test always applies (info§7.40.1, §2.8.5)', () => {
  it('a part cannot be left before its min-time, also when it is nonlinear', () => {
    for (const nav of ['linear', 'nonlinear']) {
      const { s, at } = timed(
        testOf(
          part('P1', section('A', ref('q1')), limits('min-time="40"'), `navigation-mode="${nav}"`) +
            part('P2', section('B', ref('q2'))),
        ),
        ['q1', 'q2'],
      );
      at(10);
      expect(level(s, 'part')).toMatchObject({
        identifier: 'P1',
        state: 'must-wait',
        minRemaining: 30,
      });
      const n = s.next();
      expect(n.position?.item, nav).toBe('q1');
      expect(n.messages[0], nav).toMatchObject({
        code: 'rp.min-time-not-reached',
        params: { level: 'part', identifier: 'P1', minTime: 40, elapsed: 10 },
      });
      at(40);
      expect(s.next().position?.item, nav).toBe('q2');
    }
  });
  it('moving inside the part is free', () => {
    const { s, at } = timed(
      testOf(part('P', section('A', ref('q1') + ref('q2')), limits('min-time="40"'))),
      ['q1', 'q2'],
    );
    at(1);
    expect(s.next().position?.item).toBe('q2');
  });
  it('the test cannot end before its min-time: next from the last item and finish', () => {
    const { s, at } = timed(testOf(limits('min-time="60"') + part('P', section('A', ref('q1')))), [
      'q1',
    ]);
    at(20);
    const n = s.next();
    expect(n.position?.item).toBe('q1');
    expect(n.messages[0]).toMatchObject({
      code: 'rp.min-time-not-reached',
      params: { level: 'test', identifier: 't', minTime: 60, elapsed: 20 },
    });
    expect(s.finish().messages[0]?.code).toBe('rp.min-time-not-reached');
    expect(s.state).toBe('interacting');
    at(60);
    expect(s.next().position).toBeNull();
    expect(s.state).toBe('closed');
  });
});

describe('min-time is checked against the real next step, branch rules included (info§7.40.1)', () => {
  const jump = `<qti-branch-rule target="q3"><qti-base-value base-type="boolean">true</qti-base-value></qti-branch-rule>`;
  const build = (): ReturnType<typeof timed> =>
    timed(
      testOf(
        part(
          'P',
          section('A', ref('q1', '', jump) + ref('q2'), limits('min-time="30"')) +
            section('B', ref('q3')),
        ),
      ),
      ['q1', 'q2', 'q3'],
    );
  it('a branch rule that jumps out of a section does not skip its min-time', () => {
    const { s, at } = build();
    at(5);
    const n = s.next();
    expect(n.position?.item).toBe('q1');
    expect(n.messages[0]).toMatchObject({
      code: 'rp.min-time-not-reached',
      params: { level: 'section', identifier: 'A' },
    });
    // The look-ahead changed nothing: no decision was recorded, nothing was skipped.
    expect(s.decisions).toEqual([]);
    expect(record(s, 'q2')?.status).toBe('pending');
    at(30);
    expect(s.next().position?.item).toBe('q3');
    expect(s.decisions).toHaveLength(1);
    expect(record(s, 'q2')?.status).toBe('skipped');
  });
});

describe('PNP additional testing time (impl§5.2.4, info§2.8.5)', () => {
  const build = (extraTime?: rp.ExtraTime): ReturnType<typeof timed> => {
    let t = 0;
    const s = rp.createTestSession(
      testOf(
        limits('max-time="100"') +
          part(
            'P',
            section(
              'A',
              ref('q1', '', limits('min-time="10" max-time="20"')),
              limits('max-time="40"'),
            ),
          ),
      ),
      { items: itemsFor(['q1']), now: () => t, ...(extraTime ? { extraTime } : {}) },
    );
    return {
      s,
      at: (to) => {
        t = to;
      },
    };
  };
  const max = (s: rp.TestSession, l: string): number | undefined =>
    s.time().levels.find((x) => x.level === l)?.maxTime;
  it('a multiplier scales max-time on every level and leaves min-time alone (impl§5.2.4)', () => {
    const { s, at } = build({ multiplier: 1.5 });
    expect([max(s, 'test'), max(s, 'section'), max(s, 'item')]).toEqual([150, 60, 30]);
    expect(level(s, 'item')?.minTime).toBe(10);
    at(29);
    expect(level(s, 'item')?.state).toBe('running');
    at(31);
    expect(level(s, 'item')?.state).toBe('expired');
  });
  it('fixed minutes are added to the max-time of the test only', () => {
    const { s } = build({ fixedMinutes: 15 });
    expect([max(s, 'test'), max(s, 'section'), max(s, 'item')]).toEqual([1000, 40, 20]);
  });
  it('unlimited: no max-time is enforced at any level, however late', () => {
    const { s, at } = build({ unlimited: true });
    expect([max(s, 'test'), max(s, 'section'), max(s, 'item')]).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    at(100000);
    expect(s.position?.locked).toBeUndefined();
    expect(s.submit(RIGHT).attempt).not.toBeNull();
    expect(level(s, 'item')?.minTime).toBe(10);
  });
  it('keeps the declared values in position.timeLimits', () => {
    expect(build({ multiplier: 2 }).s.position?.timeLimits.map((l) => l.maxTime)).toEqual([
      100, 40, 20,
    ]);
  });
  it('is off by default and ignores a multiplier or fixed minutes that is not a positive number', () => {
    const none = build();
    expect([max(none.s, 'test'), max(none.s, 'item')]).toEqual([100, 20]);
    for (const e of [
      { multiplier: 0 },
      { multiplier: -1 },
      { multiplier: Number.NaN },
      { fixedMinutes: -5 },
      { fixedMinutes: Number.POSITIVE_INFINITY },
    ] as const) {
      expect([max(build(e).s, 'test'), max(build(e).s, 'item')], JSON.stringify(e)).toEqual([
        100, 20,
      ]);
    }
  });
});

describe('allow-skipping (info§7.19.6)', () => {
  const noSkip = '<qti-item-session-control allow-skipping="false"/>';
  const build = (items = ['q1', 'q2']): rp.TestSession =>
    rp.createTestSession(testOf(part('P', ref('q1', '', noSkip) + ref('q2', '', noSkip))), {
      items: itemsFor(items),
    });
  it('refuses a submission with NULL or the default, without an attempt, and lets the candidate answer', () => {
    const s = build();
    for (const empty of [{}, { RESPONSE: null }]) {
      const r = s.submit(empty);
      expect(r.attempt).toBeNull();
      expect(r.canRetry).toBe(true);
      expect(r.messages[0]).toMatchObject({
        code: 'rp.skipping-not-allowed',
        params: { item: 'q1' },
      });
    }
    expect(s.position?.session.attempts).toHaveLength(0);
    expect(s.next().messages[0]?.code).toBe('rp.skipping-not-allowed');
    const ok = s.submit(RIGHT);
    expect(ok.attempt).not.toBeNull();
    expect(s.next().position?.item).toBe('q2');
  });
  it('a response equal to the declared default counts as skipped', () => {
    const q = parseItem(
      itemXml('q1').replace(
        '<qti-correct-response>',
        '<qti-default-value><qti-value>B</qti-value></qti-default-value><qti-correct-response>',
      ),
    ).root;
    const s = rp.createTestSession(testOf(part('P', ref('q1', '', noSkip))), {
      items: { 'items/q1.xml': q },
    });
    expect(s.submit({ RESPONSE: id('B') }).attempt).toBeNull();
    expect(s.submit({ RESPONSE: id('A') }).attempt).not.toBeNull();
  });
  it('is the default (true): an empty submission is accepted', () => {
    const s = rp.createTestSession(testOf(part('P', ref('q1'))), { items: itemsFor(['q1']) });
    expect(s.submit({}).attempt).not.toBeNull();
  });
  it('an item without response variables cannot be skipped, so it can always go on', () => {
    const bare = parseItem(
      `<qti-assessment-item xmlns="${NS}" identifier="q1" title="q1" adaptive="false" time-dependent="false"><qti-item-body><p>read this</p></qti-item-body></qti-assessment-item>`,
    ).root;
    const s = rp.createTestSession(testOf(part('P', ref('q1', '', noSkip) + ref('q2'))), {
      items: { 'items/q1.xml': bare, 'items/q2.xml': parseItem(itemXml('q2')).root },
    });
    expect(s.next().position?.item).toBe('q2');
  });
  it('does not apply in a simultaneous part (individual submission only)', () => {
    const s = rp.createTestSession(
      testOf(part('P', ref('q1', '', noSkip), '', 'submission-mode="simultaneous"')),
      { items: itemsFor(['q1']) },
    );
    expect(s.submit({}).canRetry).toBe(true);
    expect(s.submit({}).messages.map((m) => m.code)).not.toContain('rp.skipping-not-allowed');
  });
});

describe('the model has no clock of its own', () => {
  it('never reads Date.now, new Date or performance.now', () => {
    const src = readFileSync(join(__dirname, '../src/rp/test-session.ts'), 'utf8');
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    expect(code).not.toMatch(/Date\.now|new Date|performance\.now/);
  });
});

describe('nonlinear parts and the clock', () => {
  const nl = (): ReturnType<typeof timed> =>
    timed(
      testOf(
        part(
          'P',
          section('A', ref('q1') + ref('q2'), limits('max-time="10"')) + section('B', ref('q3')),
          '',
          'navigation-mode="nonlinear"',
        ),
      ),
      ['q1', 'q2', 'q3'],
    );
  it('a section only runs while the candidate is in it', () => {
    const { s, at } = nl();
    at(4);
    s.goto('q3');
    at(100);
    expect(level(s, 'section')).toMatchObject({ identifier: 'B', elapsed: 96 });
    s.goto('q1');
    expect(level(s, 'section')).toMatchObject({ identifier: 'A', elapsed: 4 });
    at(103);
    expect(level(s, 'section')).toMatchObject({ identifier: 'A', elapsed: 7, state: 'running' });
  });
  it('goto into a section that ran out of time is refused', () => {
    const { s, at } = nl();
    at(11);
    s.goto('q3');
    const n = s.goto('q1');
    expect(n.position?.item).toBe('q3');
    expect(n.messages[0]).toMatchObject({
      code: 'rp.time-limit-exceeded',
      params: { identifier: 'A' },
    });
  });
  it('next() skips the items of an expired section that is not the current one', () => {
    const { s, at } = timed(
      testOf(
        part(
          'P',
          section('B', ref('q3')) + section('A', ref('q1') + ref('q2'), limits('max-time="10"')),
          '',
          'navigation-mode="nonlinear"',
        ),
      ),
      ['q1', 'q2', 'q3'],
    );
    s.goto('q1');
    at(11);
    expect(s.position?.locked).toEqual({ level: 'section', identifier: 'A' });
    expect(s.goto('q3').position?.item).toBe('q3');
    s.goto('q3');
    expect(s.goto('q2').messages[0]?.code).toBe('rp.time-limit-exceeded');
    s.next();
    expect(record(s, 'q2')?.timedOutBy).toEqual({ level: 'section', identifier: 'A' });
    expect(s.state).toBe('closed');
  });
});

describe('which questions the time took (info§7.40.3; walkthrough Try the test, K7)', () => {
  // Section A runs out on q3: q1 handed in, q2 opened and left without an answer, q4 not reached.
  const run = (): ReturnType<typeof timed> => {
    const r = timed(
      testOf(
        part(
          'P',
          section('A', ref('q1') + ref('q2') + ref('q3') + ref('q4'), limits('max-time="30"')) +
            section('B', ref('q5')),
        ),
      ),
      ['q1', 'q2', 'q3', 'q4', 'q5'],
    );
    r.s.submit(RIGHT);
    r.s.next();
    r.s.next();
    r.at(31);
    expect(r.s.position?.item).toBe('q3');
    expect(r.s.submit(RIGHT).attempt).toBeNull();
    return r;
  };
  const byTime = { level: 'section', identifier: 'A' };
  it('next(): the question on screen and the ones after it in the scope, not the others', () => {
    const { s } = run();
    const n = s.next();
    expect(n.position?.item).toBe('q5');
    // The list of skipped questions stays the ones not reached.
    expect(n.timedOut?.map((x) => x.identifier)).toEqual(['q4']);
    expect(record(s, 'q3')).toMatchObject({
      status: 'presented',
      attempted: false,
      timedOutBy: byTime,
    });
    expect(record(s, 'q4')).toMatchObject({ status: 'skipped', timedOutBy: byTime });
    expect(record(s, 'q1')?.timedOutBy).toBeUndefined();
    expect(record(s, 'q2')?.timedOutBy).toBeUndefined();
    expect(record(s, 'q5')?.timedOutBy).toBeUndefined();
  });
  it('finish() in the expired section says the same; the next section is ended by finish', () => {
    const { s } = run();
    const n = s.finish();
    expect(s.state).toBe('closed');
    expect(n.timedOut?.map((x) => x.identifier)).toEqual(['q4']);
    expect(record(s, 'q3')?.timedOutBy).toEqual(byTime);
    expect(record(s, 'q4')?.timedOutBy).toEqual(byTime);
    expect(record(s, 'q2')?.timedOutBy).toBeUndefined();
    expect(record(s, 'q5')).toMatchObject({ status: 'skipped', skippedBy: { owner: 'finish' } });
    expect(record(s, 'q5')?.timedOutBy).toBeUndefined();
  });
  it('finish() when the test ran out: every question not reached', () => {
    const { s, at } = timed(
      testOf(limits('max-time="60"') + part('P', section('S', ref('q1') + ref('q2') + ref('q3')))),
      ['q1', 'q2', 'q3'],
    );
    at(61);
    const n = s.finish();
    const test = { level: 'test', identifier: 't' };
    expect(n.timedOut?.map((x) => x.identifier)).toEqual(['q2', 'q3']);
    expect(record(s, 'q1')?.timedOutBy).toEqual(test);
    expect(record(s, 'q3')?.timedOutBy).toEqual(test);
  });
  it('a question handed in before the time ran out keeps its result', () => {
    const { s, at } = timed(
      testOf(part('P', section('A', ref('q1') + ref('q2'), limits('max-time="30"')))),
      ['q1', 'q2'],
    );
    s.submit(RIGHT);
    at(31);
    s.next();
    expect(record(s, 'q1')).toMatchObject({ attempted: true });
    expect(record(s, 'q1')?.timedOutBy).toBeUndefined();
    expect(record(s, 'q2')?.timedOutBy).toEqual({ level: 'section', identifier: 'A' });
  });
  it('goto() away from a question whose section ran out marks it, as next() does (nonlinear)', () => {
    const { s, at } = timed(
      testOf(
        part(
          'P',
          section('A', ref('q1') + ref('q2'), limits('max-time="10"')) + section('B', ref('q3')),
          '',
          'navigation-mode="nonlinear"',
        ),
      ),
      ['q1', 'q2', 'q3'],
    );
    at(11);
    expect(s.submit(RIGHT).attempt).toBeNull();
    expect(s.goto('q3').position?.item).toBe('q3');
    expect(record(s, 'q1')).toMatchObject({
      status: 'presented',
      timedOutBy: { level: 'section', identifier: 'A' },
    });
    // It cannot be entered again.
    expect(s.goto('q1').messages[0]?.code).toBe('rp.time-limit-exceeded');
  });
  it('goto() from a question with time left marks nothing', () => {
    const { s, at } = timed(
      testOf(
        part(
          'P',
          section('A', ref('q1') + ref('q2'), limits('max-time="10"')),
          '',
          'navigation-mode="nonlinear"',
        ),
      ),
      ['q1', 'q2'],
    );
    at(5);
    s.goto('q2');
    expect(record(s, 'q1')?.timedOutBy).toBeUndefined();
  });
  it('with allow-late-submission the question on screen could still be handed in: no reason', () => {
    const { s, at } = timed(
      testOf(
        part(
          'P',
          section(
            'A',
            ref('q1') + ref('q2'),
            limits('max-time="10" allow-late-submission="true"'),
          ) + section('B', ref('q3')),
        ),
      ),
      ['q1', 'q2', 'q3'],
    );
    at(11);
    const n = s.next();
    expect(n.position?.item).toBe('q3');
    expect(record(s, 'q1')?.timedOutBy).toBeUndefined();
    // The questions not reached are still taken by the time.
    expect(record(s, 'q2')?.timedOutBy).toEqual({ level: 'section', identifier: 'A' });
  });
  it('nonlinear: the questions of the expired scope before the one on screen get the time as reason too', () => {
    // Section A: q1 handed in, q2 opened and left, q3 not opened, q4 on screen when A runs out.
    // Section B: q5 opened and left before; it is outside the scope and keeps "not handed in".
    const build = (): ReturnType<typeof timed> =>
      timed(
        testOf(
          part(
            'P',
            section('B', ref('q5')) +
              section('A', ref('q1') + ref('q2') + ref('q3') + ref('q4'), limits('max-time="30"')),
            '',
            'navigation-mode="nonlinear"',
          ),
        ),
        ['q1', 'q2', 'q3', 'q4', 'q5'],
      );
    const byTime = { level: 'section', identifier: 'A' };
    for (const leave of ['next', 'finish', 'goto'] as const) {
      const { s, at } = build();
      s.goto('q1');
      s.submit(RIGHT);
      s.goto('q2');
      s.goto('q4');
      at(31);
      const n = leave === 'next' ? s.next() : leave === 'finish' ? s.finish() : s.goto('q5');
      expect(
        n.timedOut?.map((x) => x.identifier),
        leave,
      ).toEqual(['q3']);
      expect(record(s, 'q1')?.timedOutBy, leave).toBeUndefined();
      expect(record(s, 'q2'), leave).toMatchObject({ status: 'presented', timedOutBy: byTime });
      expect(record(s, 'q3'), leave).toMatchObject({ status: 'skipped', timedOutBy: byTime });
      expect(record(s, 'q4'), leave).toMatchObject({ status: 'presented', timedOutBy: byTime });
      expect(record(s, 'q5')?.timedOutBy, leave).toBeUndefined();
    }
  });
  it('reachable(): the questions of an expired scope are closed, the rest of the part is open (reading 6)', () => {
    const { s, at } = timed(
      testOf(
        part(
          'P',
          section('B', ref('q1')) + section('A', ref('q2') + ref('q3'), limits('max-time="30"')),
          '',
          'navigation-mode="nonlinear"',
        ),
      ),
      ['q1', 'q2', 'q3'],
    );
    s.goto('q2');
    expect(s.reachable('q3')).toBe(true);
    at(31);
    expect(s.reachable('q3')).toBe(false);
    expect(s.reachable('q1')).toBe(true);
    expect(s.reachable('nope')).toBe(false);
    // It changes nothing: goto is refused the same way and the candidate stays.
    expect(s.goto('q3').messages.map((m) => m.code)).toEqual(['rp.time-limit-exceeded']);
    expect(s.position?.item).toBe('q2');
  });
  it('linear: a question left before the time ran out keeps "not handed in"', () => {
    const { s, at } = timed(
      testOf(part('P', section('A', ref('q1') + ref('q2') + ref('q3'), limits('max-time="30"')))),
      ['q1', 'q2', 'q3'],
    );
    s.next();
    at(31);
    s.next();
    expect(record(s, 'q1')?.timedOutBy).toBeUndefined();
    expect(record(s, 'q2')?.timedOutBy).toEqual({ level: 'section', identifier: 'A' });
    expect(record(s, 'q3')?.timedOutBy).toEqual({ level: 'section', identifier: 'A' });
  });
  it('in a simultaneous part the question on screen is not marked: its responses still count', () => {
    const { s, at } = timed(
      testOf(
        part(
          'P',
          section('S', ref('q1') + ref('q2')),
          limits('max-time="30"'),
          'submission-mode="simultaneous"',
        ),
      ),
      ['q1', 'q2'],
    );
    s.submit(RIGHT);
    at(31);
    s.next();
    expect(record(s, 'q1')?.timedOutBy).toBeUndefined();
    expect(record(s, 'q2')?.timedOutBy).toEqual({ level: 'part', identifier: 'P' });
  });
});

describe('simultaneous submission when time runs out (info§2.8.2)', () => {
  it('responses kept before the limit are scored when next() ends the part', () => {
    const t = testOf(
      part(
        'P',
        section('S', ref('q1') + ref('q2')),
        limits('max-time="30"'),
        'submission-mode="simultaneous"',
      ),
      NUM('TOTAL'),
      '<qti-outcome-processing><qti-set-outcome-value identifier="TOTAL"><qti-sum><qti-test-variables variable-identifier="SCORE"/></qti-sum></qti-set-outcome-value></qti-outcome-processing>',
    );
    const { s, at } = timed(t, ['q1', 'q2']);
    at(5);
    s.submit(RIGHT);
    s.next();
    at(40);
    expect(s.submit(RIGHT).attempt).toBeNull();
    s.next();
    expect(s.state).toBe('closed');
    expect(s.outcomes['TOTAL']).toEqual(rp.float(1));
  });
});

describe('durations in outcome processing (impl§4.3)', () => {
  it('test duration, part duration and section duration are variables of the test', () => {
    const t = testOf(
      part('P', section('S', ref('q1'))),
      NUM('D_TEST') + NUM('D_PART') + NUM('D_SECTION') + NUM('X'),
      `<qti-outcome-processing>
        <qti-set-outcome-value identifier="D_TEST"><qti-variable identifier="duration"/></qti-set-outcome-value>
        <qti-set-outcome-value identifier="D_PART"><qti-variable identifier="P.duration"/></qti-set-outcome-value>
        <qti-set-outcome-value identifier="D_SECTION"><qti-variable identifier="S.duration"/></qti-set-outcome-value>
      </qti-outcome-processing>`,
    );
    const { s, at } = timed(t, ['q1']);
    at(17);
    s.submit(RIGHT);
    expect(s.outcomes['D_TEST']).toEqual(rp.float(17));
    expect(s.outcomes['D_PART']).toEqual(rp.float(17));
    expect(s.outcomes['D_SECTION']).toEqual(rp.float(17));
  });
});

describe('the fixtures are schema-valid', () => {
  it('[asi-3.0.1] time limits at test, part, section and item level validate against the XSD', async () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="${NS} https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd" identifier="t" title="t">
  <qti-time-limits max-time="600"/>
  <qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual">
    <qti-time-limits max-time="300" allow-late-submission="true"/>
    <qti-assessment-section identifier="S" title="S" visible="true">
      <qti-time-limits min-time="10" max-time="120"/>
      <qti-assessment-item-ref identifier="q1" href="q1.xml">
        <qti-time-limits min-time="5" max-time="60"/>
      </qti-assessment-item-ref>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;
    expect((await validateXsd({ 'tl.xml': xml }, 'asi-3.0.1'))['tl.xml']?.errors).toEqual([]);
  });
});

describe('message texts', () => {
  it('has English texts for the three new codes', () => {
    for (const code of [
      'rp.time-limit-exceeded',
      'rp.late-submission-accepted',
      'rp.min-time-not-reached',
    ]) {
      expect(rp.testSessionMessagesEn[code], code).toBeTruthy();
    }
  });
});
