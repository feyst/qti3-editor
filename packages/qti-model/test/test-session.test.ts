import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseDocument, parseItem, QTI_ASI_NAMESPACE, rp } from '../src';
import { repoRoot } from './helpers/examples';

const NS = QTI_ASI_NAMESPACE;
const id = (s: string): rp.Value => rp.single('identifier', s);
const flt = (n: number): rp.Value => rp.float(n);
const RIGHT = { RESPONSE: id('A') };
const WRONG = { RESPONSE: id('B') };

const itemXml = (
  name: string,
  extra = '',
  adaptive = false,
): string => `<qti-assessment-item xmlns="${NS}" identifier="${name}" title="${name}" adaptive="${String(adaptive)}" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1"/>
  ${extra}
  <qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body>
  <qti-response-processing template="${rp.rpTemplateUri('match_correct')}"/>
</qti-assessment-item>`;

const itemsFor = (
  names: string[],
  extra = '',
): Record<string, ReturnType<typeof parseItem>['root']> =>
  Object.fromEntries(names.map((n) => [`items/${n}.xml`, parseItem(itemXml(n, extra)).root]));

const ref = (name: string, attrs = '', inner = ''): string =>
  `<qti-assessment-item-ref identifier="${name}" href="items/${name}.xml" ${attrs}>${inner}</qti-assessment-item-ref>`;
const section = (name: string, inner: string, attrs = ''): string =>
  `<qti-assessment-section identifier="${name}" title="${name}" visible="true" ${attrs}>${inner}</qti-assessment-section>`;
const part = (name: string, inner: string, attrs = ''): string => {
  // Defaults that the caller's attributes replace (a duplicate attribute is not well-formed XML).
  const given = (a: string): boolean => attrs.includes(`${a}=`);
  const defaults = [
    given('navigation-mode') ? '' : 'navigation-mode="linear"',
    given('submission-mode') ? '' : 'submission-mode="individual"',
  ].join(' ');
  return `<qti-test-part identifier="${name}" ${defaults} ${attrs}>${inner}</qti-test-part>`;
};
const testOf = (body: string, head = '', tail = ''): ReturnType<typeof parseDocument>['root'] =>
  parseDocument(
    `<qti-assessment-test xmlns="${NS}" identifier="t" title="t">${head}${body}${tail}</qti-assessment-test>`,
  ).root;

const NUM = (n: string, dflt = 0): string =>
  `<qti-outcome-declaration identifier="${n}" cardinality="single" base-type="float"><qti-default-value><qti-value>${String(dflt)}</qti-value></qti-default-value></qti-outcome-declaration>`;
const TOTAL = `<qti-outcome-processing><qti-set-outcome-value identifier="TOTAL"><qti-sum><qti-test-variables variable-identifier="SCORE"/></qti-sum></qti-set-outcome-value></qti-outcome-processing>`;
const BASIC_HEAD = NUM('TOTAL');

const start = (
  test: ReturnType<typeof testOf>,
  names: string[],
  options: Partial<rp.TestSessionOptions> = {},
): rp.TestSession => rp.createTestSession(test, { items: itemsFor(names), ...options });

/** Presents every item in order, answering with `answer(identifier)`; returns the order. */
const walk = (
  s: rp.TestSession,
  answer: (item: string) => Record<string, rp.Value> = () => RIGHT,
): string[] => {
  const order: string[] = [];
  for (let guard = 0; s.position && guard < 100; guard++) {
    order.push(s.position.item);
    s.submit(answer(s.position.item));
    s.next();
  }
  return order;
};
const flat = (n: rp.PlanNode): string[] =>
  n.kind === 'item' ? [n.identifier] : n.children.flatMap(flat);
const planItems = (s: rp.TestSession): string[] => s.plan.parts.flatMap(flat);

describe('test session: selection and ordering (info§2.8.4)', () => {
  const names = ['a', 'b', 'c', 'd', 'e', 'f'];
  const body = (sel: string, ord = '', attrs: Record<string, string> = {}): string =>
    part('P', section('S', `${sel}${ord}${names.map((n) => ref(n, attrs[n] ?? '')).join('')}`));

  it(`[info§5.129#Data_Selection | info§5.129.1#DataCharacteristic_Selection.Attr_select | info§5.6.2#DataCharacteristic_AssessmentItemRef.Attr_required] select picks that many; required ones are always in; the rest is left out and reported`, () => {
    const test = testOf(
      body('<qti-selection select="3"/>', '', { b: 'required="true"', e: 'required="true"' }),
    );
    for (let seed = 0; seed < 20; seed++) {
      const s = start(test, names, { seed });
      const items = planItems(s);
      expect(items).toHaveLength(3);
      expect(items).toContain('b');
      expect(items).toContain('e');
      // Chosen children keep document order without ordering.
      expect(items).toEqual([...items].sort());
      expect(s.plan.notSelected.map((x) => x.identifier).sort()).toEqual(
        names.filter((n) => !items.includes(n)).sort(),
      );
      expect(s.items().filter((i) => i.status === 'not-selected')).toHaveLength(3);
    }
  });

  it(`[info§5.129#Data_Selection | info§5.98#Data_Ordering | info§5.129.1#DataCharacteristic_Selection.Attr_select | info§5.98.1#DataCharacteristic_Ordering.Attr_shuffle] the same seed gives the same plan, other seeds give other plans`, () => {
    const test = testOf(body('<qti-selection select="2"/>', '<qti-ordering shuffle="true"/>'));
    const plan = (seed: number): string => planItems(start(test, names, { seed })).join();
    expect(plan(7)).toBe(plan(7));
    expect(new Set(Array.from({ length: 30 }, (_, i) => plan(i))).size).toBeGreaterThan(5);
  });

  it(`[info§5.129#Data_Selection | info§5.129.1#DataCharacteristic_Selection.Attr_select] select at least the number of children takes them all`, () => {
    const s = start(testOf(body('<qti-selection select="9"/>')), names);
    expect(planItems(s)).toEqual(names);
    expect(s.plan.notSelected).toEqual([]);
  });

  it(`[info§5.129#Data_Selection | info§5.129.2#DataCharacteristic_Selection.Attr_with-replacement] with-replacement can choose a child more than once; occurrences are numbered`, () => {
    const test = testOf(
      part(
        'P',
        section('S', `<qti-selection select="6" with-replacement="true"/>${ref('a')}${ref('b')}`),
      ),
    );
    const s = start(test, ['a', 'b'], { seed: 3 });
    const items = s.plan.parts[0]?.children[0]?.children ?? [];
    expect(items).toHaveLength(6);
    for (const name of ['a', 'b']) {
      const occ = items.filter((i) => i.identifier === name).map((i) => i.occurrence);
      expect(occ).toEqual(occ.map((_, i) => i + 1));
    }
    // The session presents all six, each with its own item session.
    expect(walk(s)).toHaveLength(6);
  });

  it(`[info§5.129#Data_Selection | info§5.129.1#DataCharacteristic_Selection.Attr_select | info§5.6.2#DataCharacteristic_AssessmentItemRef.Attr_required] a sub-section counts as one child`, () => {
    const test = testOf(
      part(
        'P',
        section(
          'S',
          `<qti-selection select="2"/>${ref('a')}${section('Sub', ref('b') + ref('c') + ref('d'), 'required="true"')}${ref('e')}${ref('f')}`,
        ),
      ),
    );
    for (let seed = 0; seed < 10; seed++) {
      const items = planItems(start(test, names, { seed }));
      expect(items.filter((i) => ['b', 'c', 'd'].includes(i))).toHaveLength(3);
      expect(items).toHaveLength(4);
    }
  });

  it(`[info§5.98#Data_Ordering | info§5.98.1#DataCharacteristic_Ordering.Attr_shuffle | info§5.6.3#DataCharacteristic_AssessmentItemRef.Attr_fixed] shuffle changes the order; fixed items keep their place`, () => {
    const test = testOf(
      body('', '<qti-ordering shuffle="true"/>', { a: 'fixed="true"', d: 'fixed="true"' }),
    );
    const orders = new Set<string>();
    for (let seed = 0; seed < 30; seed++) {
      const items = planItems(start(test, names, { seed }));
      expect(items[0]).toBe('a');
      expect(items[3]).toBe('d');
      expect([...items].sort()).toEqual(names);
      orders.add(items.join());
    }
    expect(orders.size).toBeGreaterThan(3);
    expect(planItems(start(testOf(body('')), names, { seed: 1 }))).toEqual(names);
  });

  it(`[info§5.98#Data_Ordering | info§5.98.1#DataCharacteristic_Ordering.Attr_shuffle | info§4.2.7#RootCharacteristic_AssessmentSection.Attr_keep-together | info§4.2.6#RootCharacteristic_AssessmentSection.Attr_visible] keep-together: an invisible section stays together when its parent shuffles; with keep-together false it dissolves`, () => {
    const make = (keep: string): ReturnType<typeof testOf> =>
      testOf(
        part(
          'P',
          section(
            'S',
            `<qti-ordering shuffle="true"/>${ref('a')}${ref('b')}<qti-assessment-section identifier="Inv" title="Inv" visible="false" keep-together="${keep}">${ref('c')}${ref('d')}${ref('e')}</qti-assessment-section>${ref('f')}`,
          ),
        ),
      );
    const contiguous = (items: string[]): boolean => {
      const at = ['c', 'd', 'e'].map((x) => items.indexOf(x)).sort((x, y) => x - y);
      return at[2] === (at[0] ?? 0) + 2;
    };
    let dissolvedSplit = false;
    for (let seed = 0; seed < 40; seed++) {
      expect(contiguous(planItems(start(make('true'), names, { seed })))).toBe(true);
      if (!contiguous(planItems(start(make('false'), names, { seed })))) dissolvedSplit = true;
    }
    expect(dissolvedSplit).toBe(true);
  });

  it(`[info§5.129#Data_Selection] an item reference without a document is reported and left out`, () => {
    const test = testOf(part('P', section('S', ref('a') + ref('zzz'))));
    const s = start(test, ['a']);
    expect(s.plan.messages.map((m) => m.code)).toEqual(['rp.item-missing']);
    expect(planItems(s)).toEqual(['a']);
  });

  it('[info§5.3#Data_AdaptiveSelection] adaptive selection is not simulated and says so', () => {
    const test = testOf(
      part('P', section('S', '<qti-adaptive-selection/>') + section('T', ref('a'))),
    );
    const s = start(test, ['a']);
    expect(s.plan.messages.map((m) => m.code)).toEqual(['rp.adaptive-selection-unsupported']);
    expect(planItems(s)).toEqual(['a']);
  });

  it('[info§7.5#Derived_AssessmentSectionRef] a section reference is inlined from options.sections', () => {
    const external = parseDocument(
      `<qti-assessment-section xmlns="${NS}" identifier="ext" title="Ext" visible="true">${ref('b')}${ref('c')}</qti-assessment-section>`,
    ).root;
    const test = testOf(
      part(
        'P',
        `${section('S', ref('a'))}<qti-assessment-section-ref identifier="R1" href="sections/ext.xml"/>`,
      ),
    );
    const s = start(test, ['a', 'b', 'c'], { sections: { 'sections/ext.xml': external } });
    expect(planItems(s)).toEqual(['a', 'b', 'c']);
    expect(s.plan.parts[0]?.children[1]?.identifier).toBe('R1');
  });
});

describe('test session: moving through the test', () => {
  it('[info§2.8.2] linear and individual: every submit runs the item and outcome processing', () => {
    const test = testOf(part('P', section('S', ref('a') + ref('b') + ref('c'))), BASIC_HEAD, TOTAL);
    const s = start(test, ['a', 'b', 'c']);
    expect(s.position?.item).toBe('a');
    expect(s.position?.navigationMode).toBe('linear');
    expect(s.position?.submissionMode).toBe('individual');
    expect(s.position?.sections).toEqual(['S']);
    expect(s.outcomes['TOTAL']).toEqual(flt(0));
    const r = s.submit(RIGHT);
    expect(r.attempt?.outcomes['SCORE']).toEqual(flt(1));
    expect(r.outcomes['TOTAL']).toEqual(flt(1));
    expect(s.next().position?.item).toBe('b');
    s.submit(WRONG);
    expect(s.outcomes['TOTAL']).toEqual(flt(1));
    s.next();
    s.submit(RIGHT);
    expect(s.outcomes['TOTAL']).toEqual(flt(2));
    expect(s.next().position).toBeNull();
    expect(s.state).toBe('closed');
    expect(s.items().every((i) => i.attempted && i.status === 'presented')).toBe(true);
  });

  it('[info§2.9] outcome processing starts from the defaults each time', () => {
    // TOTAL is set to 9 once the summed score is above 0; after a wrong first item it stays at its
    // default, and it is reset to that default before outcome processing runs again (info§2.9).
    const op = `<qti-outcome-processing><qti-outcome-condition><qti-outcome-if>
        <qti-gt><qti-sum><qti-test-variables variable-identifier="SCORE"/></qti-sum><qti-base-value base-type="float">0</qti-base-value></qti-gt>
        <qti-set-outcome-value identifier="TOTAL"><qti-base-value base-type="float">9</qti-base-value></qti-set-outcome-value>
      </qti-outcome-if></qti-outcome-condition></qti-outcome-processing>`;
    const test = testOf(part('P', section('S', ref('a') + ref('b'))), BASIC_HEAD, op);
    const s = start(test, ['a', 'b']);
    s.submit(WRONG);
    expect(s.outcomes['TOTAL']).toEqual(flt(0));
    s.next();
    s.submit(RIGHT);
    expect(s.outcomes['TOTAL']).toEqual(flt(9));
  });

  it('[info§2.8.2] simultaneous: submit keeps the responses, the part is processed when it ends', () => {
    const test = testOf(
      part('P', section('S', ref('a') + ref('b') + ref('c')), 'submission-mode="simultaneous"'),
      BASIC_HEAD,
      TOTAL,
    );
    const s = start(test, ['a', 'b', 'c']);
    const first = s.submit(RIGHT);
    expect(first.attempt).toBeNull();
    expect(s.outcomes['TOTAL']).toEqual(flt(0));
    s.next();
    s.submit(RIGHT);
    s.submit(WRONG); // changed its mind: only the last response counts
    s.next();
    s.submit(RIGHT);
    expect(s.outcomes['TOTAL']).toEqual(flt(0));
    expect(s.items().every((i) => !i.attempted)).toBe(true);
    expect(s.next().position).toBeNull();
    expect(s.outcomes['TOTAL']).toEqual(flt(2));
    expect(s.items().every((i) => i.attempted)).toBe(true);
  });

  it('[info§2.8.2] a nonlinear part lets the candidate go to any item and ignores rules on items', () => {
    const rule = `<qti-pre-condition><qti-base-value base-type="boolean">false</qti-base-value></qti-pre-condition>`;
    const test = testOf(
      part(
        'P',
        section('S', ref('a') + ref('b', '', rule) + ref('c')),
        'navigation-mode="nonlinear"',
      ),
    );
    const s = start(test, ['a', 'b', 'c']);
    expect(s.goto('c').position?.item).toBe('c');
    expect(s.goto('b').position?.item).toBe('b');
    expect(s.next().position?.item).toBe('c');
    expect(s.next().position).toBeNull();
    const linear = start(testOf(part('P', section('S', ref('a') + ref('b')))), ['a', 'b']);
    expect(linear.goto('b').messages.map((m) => m.code)).toEqual(['rp.goto-linear']);
  });
});

describe('test session: pre-conditions and branch rules (info§2.8.3, info§5.23)', () => {
  const FALSE = `<qti-base-value base-type="boolean">false</qti-base-value>`;
  const TRUE = `<qti-base-value base-type="boolean">true</qti-base-value>`;
  const pre = (e: string): string => `<qti-pre-condition>${e}</qti-pre-condition>`;
  const branch = (target: string, e = TRUE): string =>
    `<qti-branch-rule target="${target}">${e}</qti-branch-rule>`;
  const names = ['a', 'b', 'c', 'd', 'e'];

  it('[info§2.8.3.1] a false pre-condition skips the item (linear); the skipped item is selected, not attempted (ADR 0036)', () => {
    const op = `<qti-outcome-processing>
      <qti-set-outcome-value identifier="SEL"><qti-number-selected/></qti-set-outcome-value>
      <qti-set-outcome-value identifier="PRES"><qti-number-presented/></qti-set-outcome-value>
      <qti-set-outcome-value identifier="MAX"><qti-sum><qti-outcome-maximum outcome-identifier="SCORE"/></qti-sum></qti-set-outcome-value>
    </qti-outcome-processing>`;
    const head = `${NUM('SEL')}${NUM('PRES')}${NUM('MAX')}`.replaceAll(
      'base-type="float"',
      'base-type="float"',
    );
    const test = testOf(
      part('P', section('S', ref('a') + ref('b', '', pre(FALSE)) + ref('c'))),
      head,
      op,
    );
    const s = start(test, ['a', 'b', 'c']);
    expect(walk(s)).toEqual(['a', 'c']);
    expect(s.items().map((i) => [i.identifier, i.status, i.attempted])).toEqual([
      ['a', 'presented', true],
      ['b', 'skipped', false],
      ['c', 'presented', true],
    ]);
    expect(s.items()[1]?.skippedBy).toEqual({ rule: 'pre-condition', owner: 'b', index: 0 });
    // 3 selected and a maximum of 3, but only 2 presented.
    expect(s.outcomes['SEL']).toEqual(flt(3));
    expect(s.outcomes['MAX']).toEqual(flt(3));
    expect(s.outcomes['PRES']).toEqual(flt(2));
    expect(s.decisions[0]).toMatchObject({
      kind: 'pre-condition',
      owner: 'b',
      result: false,
      effect: 'skip',
    });
  });

  it('[info§2.8.3.1] a pre-condition on a section or on the part skips everything inside', () => {
    const test = testOf(
      part(
        'P1',
        section('S1', ref('a')) +
          section('S2', ref('b') + ref('c'), '')
            .replace('visible="true"', 'visible="true"')
            .replace('>', `>${pre(FALSE)}`),
      ) +
        part('P2', section('S3', ref('d')), '').replace(
          '<qti-assessment-section',
          `<qti-assessment-section`,
        ),
    );
    const s = start(test, ['a', 'b', 'c', 'd']);
    expect(walk(s)).toEqual(['a', 'd']);
    const gated = testOf(
      part('P1', section('S1', ref('a'))) +
        part('P2', section('S3', ref('d')), '').replace('>', `>${pre(FALSE)}`),
    );
    expect(walk(start(gated, ['a', 'd']))).toEqual(['a']);
  });

  it('[info§5.23] a branch rule jumps to an item or section ahead and skips what lies between', () => {
    const test = testOf(
      part(
        'P',
        section('S1', ref('a', '', branch('d')) + ref('b') + ref('c')) +
          section('S2', ref('d') + ref('e')),
      ),
    );
    const s = start(test, names);
    expect(walk(s)).toEqual(['a', 'd', 'e']);
    expect(
      s
        .items()
        .filter((i) => i.status === 'skipped')
        .map((i) => i.identifier),
    ).toEqual(['b', 'c']);
    expect(s.items()[1]?.skippedBy).toEqual({ rule: 'branch-rule', owner: 'a', index: 0 });
    const toSection = testOf(
      part(
        'P',
        section('S1', ref('a', '', branch('S2')) + ref('b')) +
          section('S2', ref('c')) +
          section('S3', ref('d')),
      ),
    );
    expect(walk(start(toSection, names))).toEqual(['a', 'c', 'd']);
  });

  it('[info§5.23] only the first true rule counts, in document order; false rules do nothing', () => {
    const test = testOf(
      part(
        'P',
        section(
          'S',
          ref('a', '', branch('b', FALSE) + branch('c') + branch('d')) +
            ref('b') +
            ref('c') +
            ref('d'),
        ),
      ),
    );
    const s = start(test, names);
    expect(walk(s)).toEqual(['a', 'c', 'd']);
    expect(s.decisions.map((d) => [d.target, d.result, d.effect])).toEqual([
      ['b', false, undefined],
      ['c', true, 'jump'],
    ]);
  });

  it('[info§5.23.1] EXIT_SECTION on an item skips the rest of its section', () => {
    const test = testOf(
      part(
        'P',
        section('S1', ref('a') + ref('b', '', branch('EXIT_SECTION')) + ref('c')) +
          section('S2', ref('d')),
      ),
    );
    expect(walk(start(test, names))).toEqual(['a', 'b', 'd']);
  });

  it('[info§5.23.1 | ADR 0037] EXIT_SECTION on a section leaves the section around it, and does nothing on a section directly in the part', () => {
    const nested = testOf(
      part(
        'P',
        section(
          'Outer',
          section('Inner', ref('a'), '').replace('>', `>${branch('EXIT_SECTION')}`) +
            ref('b') +
            section('Other', ref('c')),
        ) + section('S2', ref('d')),
      ),
    );
    expect(walk(start(nested, names))).toEqual(['a', 'd']);
    const direct = testOf(
      part(
        'P',
        section('S1', ref('a'), '').replace('>', `>${branch('EXIT_SECTION')}`) +
          section('S2', ref('b')),
      ),
    );
    const s = start(direct, names);
    expect(walk(s)).toEqual(['a', 'b']);
    expect(s.decisions.find((d) => d.kind === 'branch-rule')?.effect).toBe('ignored');
  });

  it('[info§5.23.1] EXIT_TESTPART ends the part, EXIT_TEST ends the test', () => {
    const testpart = testOf(
      part('P1', section('S1', ref('a', '', branch('EXIT_TESTPART')) + ref('b'))) +
        part('P2', section('S2', ref('c'))),
    );
    expect(walk(start(testpart, names))).toEqual(['a', 'c']);
    const exit = testOf(
      part('P1', section('S1', ref('a', '', branch('EXIT_TEST')) + ref('b'))) +
        part('P2', section('S2', ref('c'))),
    );
    const s = start(exit, names);
    expect(walk(s)).toEqual(['a']);
    expect(s.state).toBe('closed');
    expect(s.items().filter((i) => i.status === 'skipped')).toHaveLength(2);
  });

  it('[info§5.23] a target that is not ahead in the part is reported and ignored', () => {
    const test = testOf(
      part(
        'P',
        section('S', ref('a') + ref('b', '', branch('a')) + ref('c', '', branch('nowhere'))),
      ),
    );
    const s = start(test, names);
    s.submit(RIGHT);
    s.next();
    s.submit(RIGHT);
    const r = s.next();
    expect(r.messages.map((m) => m.code)).toEqual(['rp.branch-target-invalid']);
    expect(r.position?.item).toBe('c');
    const end = s.next();
    expect(end.messages.map((m) => m.code)).toEqual(['rp.branch-target-invalid']);
    expect(end.position).toBeNull();
  });

  it('[info§2.8.3] a branch rule on a test part can jump to a later part', () => {
    const test = testOf(
      part('P1', section('S1', ref('a')), '')
        .replace('</qti-test-part>', `${branch('P3')}</qti-test-part>`)
        .replace('<qti-assessment-section', `<qti-assessment-section`) +
        part('P2', section('S2', ref('b'))) +
        part('P3', section('S3', ref('c'))),
    );
    // XSD order: rules come before the sections; the session reads them wherever they stand.
    expect(walk(start(test, names))).toEqual(['a', 'c']);
  });

  it('[info§2.8.3 | ADR 0036 nr. 2] a rule in a simultaneous part still sees defaults; the rule on the part sees the points', () => {
    const lt = (n: number): string =>
      `<qti-lt><qti-variable identifier="TOTAL"/><qti-base-value base-type="float">${String(n)}</qti-base-value></qti-lt>`;
    const inside = testOf(
      part(
        'P',
        section('S', ref('a') + ref('b', '', pre(lt(1))) + ref('c')),
        'submission-mode="simultaneous"',
      ),
      BASIC_HEAD,
      TOTAL,
    );
    const s = start(inside, names);
    // After a (right) b is still evaluated against TOTAL = 0 < 1, so it is presented.
    expect(walk(s)).toEqual(['a', 'b', 'c']);
  });

  it('[info§5.23 | ADR 0037] the points of a section decide a jump: the example of ADR 0037', () => {
    const xml = readFileSync(
      join(repoRoot, 'docs/besluiten/voorbeelden/0037-sectiescore-sprong.xml'),
      'utf8',
    );
    const run = (answers: Record<string, 'A' | 'B'>): { order: string[]; s: rp.TestSession } => {
      const s = rp.createTestSession(parseDocument(xml).root, {
        items: itemsFor(['q01', 'q02', 'q03', 'q04', 'q05']),
      });
      expect(s.outcomes['SCORE_S_A']).toEqual(flt(0)); // nothing done yet: the guard
      const order: string[] = [];
      while (s.position) {
        order.push(s.position.item);
        s.submit({ RESPONSE: id(answers[s.position.item] ?? 'A') });
        s.next();
      }
      return { order, s };
    };
    const jump = run({ q01: 'A', q02: 'B', q03: 'B' });
    expect(jump.order).toEqual(['q01', 'q02', 'q03', 'q05']);
    expect(jump.s.outcomes['SCORE_S_A']).toEqual(flt(1));
    expect(jump.s.items().find((i) => i.identifier === 'q04')).toMatchObject({
      status: 'skipped',
      attempted: false,
      skippedBy: { rule: 'branch-rule', owner: 'S_A', index: 0 },
    });
    const stay = run({ q01: 'A', q02: 'A', q03: 'B' });
    expect(stay.order).toEqual(['q01', 'q02', 'q03', 'q04', 'q05']);
    expect(stay.s.outcomes['SCORE_S_A']).toEqual(flt(2));
    // After the first item only: 1 point.
    const early = rp.createTestSession(parseDocument(xml).root, {
      items: itemsFor(['q01', 'q02', 'q03', 'q04', 'q05']),
    });
    early.submit(RIGHT);
    expect(early.outcomes['SCORE_S_A']).toEqual(flt(1));
  });
});

describe('test session: item session control, attempts, time limits, template defaults', () => {
  const isc = (attrs: string): string => `<qti-item-session-control ${attrs}/>`;

  it('[info§7.19#Derived_ItemSessionControl] the nearest level that sets an attribute wins, per attribute', () => {
    const test = testOf(
      part(
        'P',
        section('S', ref('a') + ref('b', '', isc('max-attempts="1" show-solution="true"'))).replace(
          '>',
          `>${isc('max-attempts="3" allow-skipping="false"')}`,
        ),
      ).replace('>', `>${isc('max-attempts="2" show-feedback="true" allow-review="false"')}`),
    );
    const s = start(test, ['a', 'b']);
    expect(s.position?.control).toEqual({
      maxAttempts: 3,
      showFeedback: true,
      allowReview: false,
      showSolution: false,
      allowComment: false,
      allowSkipping: false,
      validateResponses: false,
    });
    s.submit(RIGHT);
    s.next();
    expect(s.position?.control).toMatchObject({
      maxAttempts: 1,
      showSolution: true,
      allowSkipping: false,
    });
  });

  it('[info§7.19.1#DerivedCharacteristic_ItemSessionControl.Attr_max-attempts] max-attempts: absent is 1, a number allows that many, 0 is unlimited', () => {
    const run = (control: string): boolean[] => {
      const test = testOf(part('P', section('S', ref('a', '', control))));
      const s = start(test, ['a']);
      return [1, 2, 3, 4].map(() => s.submit(WRONG).canRetry);
    };
    expect(run('')).toEqual([false, false, false, false]);
    expect(run(isc('max-attempts="3"'))).toEqual([true, true, false, false]);
    expect(run(isc('max-attempts="0"'))).toEqual([true, true, true, true]);
    const closed = start(testOf(part('P', section('S', ref('a')))), ['a']);
    closed.submit(WRONG);
    expect(closed.submit(RIGHT).messages.map((m) => m.code)).toContain('rp.session-closed');
  });

  it('[info§7.19.6#DerivedCharacteristic_ItemSessionControl.Attr_allow-skipping] allow-skipping false keeps the candidate on an item that was not submitted', () => {
    const test = testOf(
      part('P', section('S', ref('a') + ref('b'))).replace(
        '>',
        `>${isc('allow-skipping="false"')}`,
      ),
    );
    const s = start(test, ['a', 'b']);
    const stay = s.next();
    expect(stay.messages.map((m) => m.code)).toEqual(['rp.skipping-not-allowed']);
    expect(stay.position?.item).toBe('a');
    s.submit(WRONG);
    expect(s.next().position?.item).toBe('b');
  });

  it('[info§7.40#Derived_TimeLimits] time limits are data: the levels around the item, outermost first', () => {
    const limits = (attrs: string): string => `<qti-time-limits ${attrs}/>`;
    const test = testOf(
      part(
        'P',
        section('S', ref('a', '', limits('max-time="30"'))).replace(
          '>',
          `>${limits('min-time="5" max-time="600" allow-late-submission="true"')}`,
        ),
      ).replace('>', `>${limits('max-time="1800"')}`),
      '',
    );
    const withLimit = parseDocument(
      `<qti-assessment-test xmlns="${NS}" identifier="t" title="t"><qti-time-limits max-time="3600"/>${test.children
        .filter((c) => c.kind === 'element')
        .map((c) => serializeEl(c as never))
        .join('')}</qti-assessment-test>`,
    ).root;
    const s = start(withLimit, ['a']);
    expect(s.position?.timeLimits).toEqual([
      { level: 'test', identifier: 't', maxTime: 3600, allowLateSubmission: false },
      { level: 'part', identifier: 'P', maxTime: 1800, allowLateSubmission: false },
      { level: 'section', identifier: 'S', minTime: 5, maxTime: 600, allowLateSubmission: true },
      { level: 'item', identifier: 'a', maxTime: 30, allowLateSubmission: false },
    ]);
  });

  it('[info§5.152#Data_TemplateDefault | info§5.152.1#DataCharacteristic_TemplateDefault.Attr_template-identifier] a template default of the test sets the template variable of the item', () => {
    const extra = `<qti-template-declaration identifier="A" cardinality="single" base-type="float"/>
      <qti-outcome-declaration identifier="SEEN" cardinality="single" base-type="float"/>`;
    const item = parseItem(
      itemXml('a', extra).replace(
        `<qti-response-processing template="${rp.rpTemplateUri('match_correct')}"/>`,
        `<qti-response-processing><qti-set-outcome-value identifier="SEEN"><qti-variable identifier="A"/></qti-set-outcome-value></qti-response-processing>`,
      ),
    ).root;
    const td = `<qti-template-default template-identifier="A"><qti-variable identifier="START"/></qti-template-default>`;
    const test = testOf(part('P', section('S', ref('a', '', td))), NUM('START', 7));
    const s = rp.createTestSession(test, { items: { 'items/a.xml': item } });
    expect(s.submit(RIGHT).attempt?.outcomes['SEEN']).toEqual(flt(7));
  });
});

describe('test session: repeated items and trace', () => {
  it('[info§2.11.1.2 | info§7.47#Derived_Variable] REF.n.VAR reads the n-th occurrence of a repeated item reference', () => {
    const op = `<qti-outcome-processing>
      <qti-set-outcome-value identifier="FIRST"><qti-variable identifier="a.1.SCORE"/></qti-set-outcome-value>
      <qti-set-outcome-value identifier="SECOND"><qti-variable identifier="a.2.SCORE"/></qti-set-outcome-value>
    </qti-outcome-processing>`;
    const test = testOf(
      part('P', section('S', `<qti-selection select="2" with-replacement="true"/>${ref('a')}`)),
      `${NUM('FIRST')}${NUM('SECOND')}`,
      op,
    );
    const s = start(test, ['a']);
    s.submit(RIGHT);
    s.next();
    s.submit(WRONG);
    expect(s.outcomes['FIRST']).toEqual(flt(1));
    expect(s.outcomes['SECOND']).toEqual(flt(0));
  });

  it('[info§2.9] the trace carries what each run was for', () => {
    const events: rp.TraceEvent[] = [];
    const test = testOf(
      part(
        'P',
        section(
          'S',
          ref(
            'a',
            '',
            `<qti-pre-condition><qti-base-value base-type="boolean">true</qti-base-value></qti-pre-condition>`,
          ),
        ),
      ),
      BASIC_HEAD,
      TOTAL,
    );
    const s = start(test, ['a'], { trace: (e) => events.push(e) });
    s.submit(RIGHT);
    const contexts = [...new Set(events.map((e) => e.context))];
    expect(contexts).toEqual(['pre-condition:a', 'item:a#1', 'outcome-processing']);
  });

  it('[info§2.9] every code the test session produces has an English text', () => {
    const src = readFileSync(join(__dirname, '../src/rp/test-session.ts'), 'utf8');
    const codes = [...src.matchAll(/code: '(rp\.[a-z-]+)'/g)].map((m) => m[1] as string);
    expect(codes.length).toBeGreaterThan(5);
    for (const c of codes) expect(rp.testSessionMessagesEn[c], c).toBeDefined();
    expect(rp.formatModelMessage({ code: 'rp.goto-unknown', params: { item: 'q9' } })).toBe(
      'There is no item "q9" in the test.',
    );
  });

  it('[info§2.9] a closed test refuses further moves', () => {
    const s = start(testOf(part('P', section('S', ref('a')))), ['a']);
    s.submit(RIGHT);
    s.next();
    expect(s.state).toBe('closed');
    expect(s.submit(RIGHT).messages.map((m) => m.code)).toEqual(['rp.test-closed']);
    expect(s.next().messages.map((m) => m.code)).toEqual(['rp.test-closed']);
  });
});

describe('test session: item session control reported to the player, structure attributes (info§7.19, §4.2, §5.159)', () => {
  const isc = (attrs: string): string => `<qti-item-session-control ${attrs}/>`;
  const control = (
    attrs: string,
    on: 'part' | 'section' | 'item' = 'part',
  ): ReturnType<typeof start>['position'] => {
    const control = isc(attrs);
    const test = testOf(
      on === 'part'
        ? part('P', section('S', ref('a'))).replace('>', `>${control}`)
        : on === 'section'
          ? part('P', section('S', ref('a')).replace('>', `>${control}`))
          : part('P', section('S', ref('a', '', control))),
    );
    return start(test, ['a']).position;
  };

  it('[info§7.19.3#DerivedCharacteristic_ItemSessionControl.Attr_allow-review] allow-review defaults to true; each level can switch it, the nearest wins', () => {
    expect(control('')?.control.allowReview).toBe(true);
    expect(control('allow-review="false"', 'part')?.control.allowReview).toBe(false);
    expect(control('allow-review="false"', 'section')?.control.allowReview).toBe(false);
    expect(control('allow-review="false"', 'item')?.control.allowReview).toBe(false);
    const test = testOf(
      part('P', section('S', ref('a', '', isc('allow-review="true"')))).replace(
        '>',
        `>${isc('allow-review="false"')}`,
      ),
    );
    expect(start(test, ['a']).position?.control.allowReview).toBe(true);
  });

  it('[info§7.19.4#DerivedCharacteristic_ItemSessionControl.Attr_show-solution] show-solution defaults to false; the part, a section or the item reference can allow it', () => {
    expect(control('')?.control.showSolution).toBe(false);
    for (const on of ['part', 'section', 'item'] as const)
      expect(control('show-solution="true"', on)?.control.showSolution).toBe(true);
    expect(control('show-solution="false"')?.control.showSolution).toBe(false);
  });

  it('[info§7.19.5#DerivedCharacteristic_ItemSessionControl.Attr_allow-comment] allow-comment defaults to false; the part, a section or the item reference can allow it', () => {
    expect(control('')?.control.allowComment).toBe(false);
    for (const on of ['part', 'section', 'item'] as const)
      expect(control('allow-comment="true"', on)?.control.allowComment).toBe(true);
  });

  describe('validate-responses (info§7.19.7)', () => {
    // An item whose interaction needs a choice: the empty response is invalid (min-choices 1).
    const needsChoice = parseItem(
      itemXml('a').replace('max-choices="1"', 'min-choices="1" max-choices="1"'),
    ).root;
    const run = (attrs: string, partAttrs = ''): rp.TestSession =>
      rp.createTestSession(
        testOf(part('P', section('S', ref('a', '', attrs ? isc(attrs) : '')), partAttrs)),
        { items: { 'items/a.xml': needsChoice } },
      );

    it('[info§7.19.7#DerivedCharacteristic_ItemSessionControl.Attr_validate-responses] true: an invalid response is not accepted, no attempt is made and the candidate can try again', () => {
      const s = run('validate-responses="true"');
      const refused = s.submit({});
      expect(refused.attempt).toBeNull();
      expect(refused.canRetry).toBe(true);
      expect(refused.messages.map((m) => m.code)).toEqual([
        'rp.responses-invalid',
        'response.min-choices',
      ]);
      expect(s.items().find((i) => i.identifier === 'a')?.attempted).toBe(false);
      // A valid response goes through, and is scored as usual.
      const accepted = s.submit(RIGHT);
      expect(accepted.attempt?.outcomes['SCORE']).toEqual(flt(1));
    });

    it('[info§7.19.7#DerivedCharacteristic_ItemSessionControl.Attr_validate-responses] false (the default): invalid responses are accepted', () => {
      for (const attrs of ['', 'validate-responses="false"']) {
        const accepted = run(attrs).submit({});
        expect(accepted.attempt).not.toBeNull();
        expect(accepted.messages.map((m) => m.code)).toEqual([]);
      }
    });

    it('[info§7.19.7#DerivedCharacteristic_ItemSessionControl.Attr_validate-responses] only applies in a part with individual submission', () => {
      const s = run('validate-responses="true"', 'submission-mode="simultaneous"');
      const kept = s.submit({});
      expect(kept.messages.map((m) => m.code)).toEqual([]);
      expect(kept.canRetry).toBe(true);
    });
  });

  it('[info§4.2.1#RootCharacteristic_AssessmentSection.Attr_identifier | info§4.2.4#RootCharacteristic_AssessmentSection.Attr_title | info§4.2.6#RootCharacteristic_AssessmentSection.Attr_visible | info§5.159.1#DataCharacteristic_TestPart.Attr_identifier | info§5.159.2#DataCharacteristic_TestPart.Attr_title] the plan carries identifier, title and visibility of parts and sections', () => {
    const test = testOf(
      part(
        'P1',
        `<qti-assessment-section identifier="Sec1" title="First" visible="false">${ref('a')}</qti-assessment-section>` +
          section('Sec2', ref('b')),
        'title="Part one"',
      ),
    );
    const [p] = start(test, ['a', 'b']).plan.parts;
    expect(p).toMatchObject({ kind: 'part', identifier: 'P1', title: 'Part one' });
    expect(p?.children.map((c) => [c.identifier, c.title, c.visible])).toEqual([
      ['Sec1', 'First', false],
      ['Sec2', 'Sec2', true],
    ]);
  });

  it('[info§5.159.4#DataCharacteristic_TestPart.Attr_navigation-mode] the position says whether the part is linear or nonlinear; goto only works in a nonlinear part', () => {
    const make = (mode: string): rp.TestSession =>
      start(testOf(part('P', section('S', ref('a') + ref('b')), `navigation-mode="${mode}"`)), [
        'a',
        'b',
      ]);
    const linear = make('linear');
    expect(linear.position?.navigationMode).toBe('linear');
    expect(linear.goto('b').messages.map((m) => m.code)).toEqual(['rp.goto-linear']);
    const free = make('nonlinear');
    expect(free.position?.navigationMode).toBe('nonlinear');
    expect(free.goto('b').position?.item).toBe('b');
  });

  it('[info§4.2.3#RootCharacteristic_AssessmentSection.Attr_fixed] a fixed section keeps its place when the parent shuffles; the others move around it', () => {
    // Ordering lives on a section: the shuffled children are the sections inside "Top".
    const wrapped = testOf(
      part(
        'P',
        `<qti-assessment-section identifier="Top" title="Top" visible="false"><qti-ordering shuffle="true"/>${section('Sa', ref('a'))}<qti-assessment-section identifier="Fix" title="Fix" visible="true" fixed="true">${ref('x')}${ref('y')}</qti-assessment-section>${section('Sc', ref('c'))}${section('Sd', ref('d'))}</qti-assessment-section>`,
      ),
    );
    const moved = new Set<string>();
    for (let seed = 0; seed < 30; seed++) {
      const top = start(wrapped, ['a', 'c', 'd', 'x', 'y'], { seed }).plan.parts[0]?.children[0];
      const ids = top?.children.map((c) => c.identifier) ?? [];
      expect(ids[1]).toBe('Fix');
      moved.add(ids.join());
    }
    expect(moved.size).toBeGreaterThan(2);
  });
});

/** The XML of an element (the tests above rebuild a test with extra children). */
function serializeEl(el: {
  name: string;
  attributes: Record<string, string | undefined>;
  children: unknown[];
}): string {
  const attrs = Object.entries(el.attributes)
    .map(([k, v]) => ` ${k}="${String(v)}"`)
    .join('');
  const inner = el.children
    .map((c) => {
      const n = c as {
        kind: string;
        value?: string;
        name: string;
        attributes: Record<string, string | undefined>;
        children: unknown[];
      };
      return n.kind === 'text' ? (n.value ?? '') : serializeEl(n);
    })
    .join('');
  return `<${el.name}${attrs}>${inner}</${el.name}>`;
}

describe('highest score of a test (info§2.11.2.7 qti-outcome-maximum)', () => {
  const body = part('P', section('S', ref('A') + ref('B') + ref('C')));
  const MAXTOTAL = `<qti-outcome-processing><qti-set-outcome-value identifier="TOTAL"><qti-sum><qti-outcome-maximum outcome-identifier="SCORE"/></qti-sum></qti-set-outcome-value></qti-outcome-processing>`;

  it('[info§2.11.2.7] adds the normal-maximum of every selected item, the same as qti-outcome-maximum', () => {
    const s = start(testOf(body, BASIC_HEAD, MAXTOTAL), ['A', 'B', 'C']);
    expect(s.maximum()).toBe(3);
    s.submit(RIGHT);
    expect(s.outcomes['TOTAL']).toEqual(flt(3));
    expect(s.maximum()).toBe(3);
  });

  it('[info§2.11.2.7] is null when one item has no maximum', () => {
    const items = itemsFor(['A', 'B']);
    items['items/C.xml'] = parseItem(itemXml('C').replace(' normal-maximum="1"', '')).root;
    const s = rp.createTestSession(testOf(body, BASIC_HEAD, MAXTOTAL), { items });
    expect(s.maximum()).toBeNull();
  });

  it('[info§2.11.2.7] the result of an item submission carries the maximum of that item', () => {
    const s = start(testOf(body, BASIC_HEAD), ['A', 'B', 'C']);
    expect(s.submit(RIGHT).maximum).toBe(1);
  });
});
