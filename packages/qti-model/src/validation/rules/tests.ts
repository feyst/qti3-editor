import { XINCLUDE_NAMESPACE } from '../../namespaces';
import type { XmlElement } from '../../xml/nodes';
import { attr, isQ, kids, num, qDescendants } from '../context';
import { resolvePackagePath, resolveRefElement, resourceBase } from '../refs';
import type { RuleContext } from '../types';
import { defineRule } from './define';
import { parseXsBoolean } from '../../model';

const TEST_DOCS = ['test', 'section'] as const;
const STRUCTURE = [
  'qti-test-part',
  'qti-assessment-section',
  'qti-assessment-section-ref',
  'qti-assessment-item-ref',
];
const CHILDREN_OF_SECTION = [
  'qti-assessment-item-ref',
  'qti-assessment-section',
  'qti-assessment-section-ref',
];

function testPartOf(ctx: RuleContext, el: XmlElement): XmlElement | undefined {
  return ctx.closest(el, 'qti-test-part');
}

export const TEST_01 = defineRule({
  id: 'TEST-01',
  scopes: TEST_DOCS,
  messages: ['nonlinear-ignored'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el, 'qti-pre-condition', 'qti-branch-rule')) continue;
      const owner = ctx.parent(el);
      if (!owner || isQ(owner, 'qti-test-part')) continue;
      const part = testPartOf(ctx, el);
      if (part && attr(part, 'navigation-mode') === 'nonlinear') {
        report(el, 'nonlinear-ignored', { rule: el.name }, { severity: 'warning' });
      }
    }
  },
});

/** Expressions that read an outcome, which a simultaneous part has not computed yet (TEST-09). */
const OUTCOME_READERS = [
  'qti-variable',
  'qti-test-variables',
  'qti-number-correct',
  'qti-number-incorrect',
  'qti-number-presented',
  'qti-number-responded',
  'qti-number-selected',
  'qti-outcome-minimum',
  'qti-outcome-maximum',
];

export const TEST_09 = defineRule({
  id: 'TEST-09',
  scopes: TEST_DOCS,
  messages: ['reads-outcome-before-submission', 'during-feedback'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      // info§5.159.5: test feedback cannot be seen during the test; outcome processing of a
      // simultaneous part runs after submission, so `during` works as `atEnd` (info§5.157.1).
      if (isQ(el, 'qti-test-feedback') && attr(el, 'access') === 'during') {
        const owner = ctx.parent(el);
        if (
          owner &&
          isQ(owner, 'qti-test-part') &&
          attr(owner, 'submission-mode') === 'simultaneous'
        )
          report(
            el,
            'during-feedback',
            { element: attr(owner, 'identifier') ?? '' },
            { attribute: 'access' },
          );
        continue;
      }
      if (!isQ(el, 'qti-pre-condition', 'qti-branch-rule')) continue;
      const owner = ctx.parent(el);
      if (!owner || !isQ(owner, 'qti-assessment-item-ref', 'qti-assessment-section')) continue;
      const part = testPartOf(ctx, el);
      // Nonlinear parts ignore these rules altogether: TEST-01.
      if (
        !part ||
        attr(part, 'submission-mode') !== 'simultaneous' ||
        attr(part, 'navigation-mode') === 'nonlinear'
      )
        continue;
      if (qDescendants(el, ...OUTCOME_READERS).length > 0) {
        report(el, 'reads-outcome-before-submission', {
          element: attr(owner, 'identifier') ?? '',
          kind: el.name === 'qti-pre-condition' ? 'pre-condition' : 'branch rule',
        });
      }
    }
  },
});

export const TEST_02 = defineRule({
  id: 'TEST-02',
  scopes: TEST_DOCS,
  messages: [
    'unknown-target',
    'part-target',
    'other-part',
    'needs-part',
    'not-forward',
    'exit-section-at-top',
  ],
  check(ctx, report) {
    const exits = ['EXIT_SECTION', 'EXIT_TESTPART', 'EXIT_TEST'];
    for (const rule of ctx.elements) {
      if (!isQ(rule, 'qti-branch-rule')) continue;
      const target = attr(rule, 'target')?.trim();
      const owner = ctx.parent(rule);
      // EXIT_SECTION on a top-level section has no enclosing section to leave (ADR 0037).
      if (target === 'EXIT_SECTION' && owner && isQ(owner, 'qti-assessment-section')) {
        const up = ctx.parent(owner);
        if (up && isQ(up, 'qti-test-part')) {
          report(rule, 'exit-section-at-top', {}, { attribute: 'target', severity: 'warning' });
        }
      }
      if (target === undefined || exits.includes(target) || !owner) continue;
      const isPart = isQ(owner, 'qti-test-part');
      const scope = isPart ? ctx.root : (testPartOf(ctx, owner) ?? ctx.root);
      const names = isPart ? ['qti-test-part'] : CHILDREN_OF_SECTION;
      const candidates = ctx.elements.filter(
        (e) =>
          isQ(e, ...names) &&
          attr(e, 'identifier') === target &&
          (isPart || scope === ctx.root || ctx.ancestors(e).includes(scope)),
      );
      if (candidates.length === 0) {
        // The identifier may exist, but be of a kind this rule cannot jump to (info§2.8.3.2).
        const named = (...kinds: string[]) =>
          ctx.elements.some((e) => isQ(e, ...kinds) && attr(e, 'identifier') === target);
        const wrong = isPart
          ? named(...CHILDREN_OF_SECTION) && 'needs-part'
          : (named('qti-test-part') && 'part-target') ||
            (named(...CHILDREN_OF_SECTION) && 'other-part');
        report(rule, wrong || 'unknown-target', { target }, { attribute: 'target' });
        continue;
      }
      const ownerEnd = (): number => {
        let last = ctx.order(owner);
        for (const e of ctx.elements)
          if (ctx.ancestors(e).includes(owner)) last = Math.max(last, ctx.order(e));
        return last;
      };
      const end = ownerEnd();
      if (!candidates.some((c) => ctx.order(c) > end))
        report(rule, 'not-forward', { target }, { attribute: 'target' });
    }
  },
});

export const TEST_03 = defineRule({
  id: 'TEST-03',
  scopes: TEST_DOCS,
  messages: ['required-exceeds-select', 'select-exceeds-children'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el, 'qti-selection')) continue;
      const section = ctx.parent(el);
      const select = num(attr(el, 'select'));
      if (!section || select === undefined) continue;
      const children = kids(section, ...CHILDREN_OF_SECTION).filter((c) => isQ(c));
      const required = children.filter((c) => parseXsBoolean(attr(c, 'required')) === true).length;
      if (required > select)
        report(el, 'required-exceeds-select', { select, required }, { attribute: 'select' });
      if (parseXsBoolean(attr(el, 'with-replacement')) !== true && select > children.length) {
        report(
          el,
          'select-exceeds-children',
          { select, children: children.length },
          { attribute: 'select' },
        );
      }
    }
  },
});

export const TEST_04 = defineRule({
  id: 'TEST-04',
  scopes: TEST_DOCS,
  messages: ['duplicate', 'dot-in-identifier'],
  check(ctx, report) {
    const seen = new Set<string>();
    const add = (id: string, el: XmlElement | undefined): void => {
      if (seen.has(id) && el)
        report(el, 'duplicate', { identifier: id }, { attribute: 'identifier' });
      seen.add(id);
    };
    for (const el of ctx.elements) {
      if (!isQ(el, ...STRUCTURE)) continue;
      const id = attr(el, 'identifier');
      if (id === undefined) continue;
      if (id.includes('.'))
        report(el, 'dot-in-identifier', { identifier: id }, { attribute: 'identifier' });
      add(id, el);
      if (isQ(el, 'qti-assessment-section-ref')) {
        const inserted = resolveRefElement(ctx, el);
        if (!inserted) continue;
        const sectionIds = [inserted.root, ...qDescendants(inserted.root, ...STRUCTURE)]
          .map((e) => attr(e, 'identifier'))
          .filter((v): v is string => v !== undefined);
        for (const sid of sectionIds) add(sid, el);
      }
    }
  },
});

export const TEST_05 = defineRule({
  id: 'TEST-05',
  scopes: TEST_DOCS,
  messages: ['adaptive-in-simultaneous'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el, 'qti-assessment-item-ref')) continue;
      const part = testPartOf(ctx, el);
      if (part && attr(part, 'submission-mode') === 'simultaneous') {
        const item = resolveRefElement(ctx, el);
        if (item && parseXsBoolean(attr(item.root, 'adaptive')) === true) {
          report(
            el,
            'adaptive-in-simultaneous',
            { identifier: attr(el, 'identifier') ?? '' },
            { attribute: 'href' },
          );
        }
      }
    }
  },
});

export const TEST_06 = defineRule({
  id: 'TEST-06',
  scopes: TEST_DOCS,
  messages: ['individual-only', 'linear-only'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      const part = testPartOf(ctx, el);
      if (!part) continue;
      if (isQ(el, 'qti-item-session-control') && attr(part, 'submission-mode') !== 'individual') {
        for (const a of ['allow-skipping', 'validate-responses']) {
          if (attr(el, a) !== undefined && attr(part, 'submission-mode') !== undefined) {
            report(el, 'individual-only', { attribute: a }, { attribute: a, severity: 'warning' });
          }
        }
      }
      if (isQ(el, 'qti-time-limits') && attr(el, 'min-time') !== undefined) {
        const owner = ctx.parent(el);
        if (
          owner &&
          isQ(owner, 'qti-assessment-section', 'qti-assessment-item-ref') &&
          attr(part, 'navigation-mode') === 'nonlinear'
        ) {
          report(el, 'linear-only', {}, { attribute: 'min-time', severity: 'warning' });
        }
      }
    }
  },
});

const ROOT_FOR: Readonly<Record<string, string>> = {
  'qti-assessment-item-ref': 'qti-assessment-item',
  'qti-assessment-section-ref': 'qti-assessment-section',
};

export const TEST_07 = defineRule({
  id: 'TEST-07',
  scopes: ['item', 'test', 'section'],
  messages: ['file-missing', 'wrong-root', 'unknown-weight', 'unknown-source-variable'],
  check(ctx, report) {
    const pkg = ctx.options.package;
    for (const el of ctx.elements) {
      if (!isQ(el)) continue;
      const expected = ROOT_FOR[el.name];
      const href = attr(el, 'href');
      if (expected && href !== undefined && pkg) {
        const path = resolvePackagePath(ctx.options.documentPath, href);
        if (path !== undefined) {
          if (!pkg.entries.includes(path)) {
            report(el, 'file-missing', { href }, { attribute: 'href' });
          } else {
            const target = pkg.documents?.get(path);
            if (target && !isQ(target.root, expected)) {
              report(
                el,
                'wrong-root',
                { href, expected, found: target.root.name },
                { attribute: 'href' },
              );
            }
          }
        }
      }
      if (ctx.kind === 'test' && attr(el, 'weight-identifier') !== undefined) {
        const w = attr(el, 'weight-identifier') as string;
        const id = attr(el, 'identifier') ?? '';
        const dot = id.indexOf('.');
        const refs = ctx.elements.filter(
          (r) =>
            isQ(r, 'qti-assessment-item-ref') &&
            (dot === -1 || attr(r, 'identifier') === id.slice(0, dot)),
        );
        const known = refs.some((r) =>
          kids(r, 'qti-weight').some((x) => attr(x, 'identifier') === w),
        );
        if (!known) report(el, 'unknown-weight', { weight: w }, { attribute: 'weight-identifier' });
      }
      if (isQ(el, 'qti-variable-mapping')) {
        const ref = ctx.closest(el, 'qti-assessment-item-ref');
        const item = ref ? resolveRefElement(ctx, ref) : undefined;
        const source = attr(el, 'source-identifier');
        if (item && source !== undefined) {
          const known = kids(item.root, 'qti-outcome-declaration').some(
            (d) => attr(d, 'identifier') === source,
          );
          if (!known)
            report(
              el,
              'unknown-source-variable',
              { identifier: source },
              { attribute: 'source-identifier' },
            );
        }
      }
    }
  },
});

export const STIM_01 = defineRule({
  id: 'STIM-01',
  scopes: ['item'],
  messages: ['duplicate', 'file-missing', 'wrong-root', 'not-a-resource', 'wrong-resource-type'],
  check(ctx, report) {
    const seen = new Set<string>();
    const pkg = ctx.options.package;
    for (const el of kids(ctx.root, 'qti-assessment-stimulus-ref')) {
      const id = attr(el, 'identifier');
      if (id !== undefined) {
        if (seen.has(id)) report(el, 'duplicate', { identifier: id }, { attribute: 'identifier' });
        seen.add(id);
      }
      const href = attr(el, 'href');
      if (href === undefined || !pkg) continue;
      const path = resolvePackagePath(ctx.options.documentPath, href);
      if (path === undefined) continue;
      // One cause, one report: a missing file is not also "not a resource" (STIM-01 owns the
      // stimulus refs of an item; TEST-07 owns the item and section refs of a test).
      if (!pkg.entries.includes(path)) {
        report(el, 'file-missing', { href }, { attribute: 'href' });
        continue;
      }
      const target = pkg.documents?.get(path);
      if (target && !isQ(target.root, 'qti-assessment-stimulus')) {
        // One cause, one report: a file that is not a stimulus is not also "not a stimulus resource".
        report(el, 'wrong-root', { href, found: target.root.name }, { attribute: 'href' });
        continue;
      }
      const resources = pkg.manifest ? qResources(pkg.manifest.root) : undefined;
      const own = resources?.filter((r) => {
        const h = attr(r, 'href');
        return (
          pkg.manifest !== undefined &&
          h !== undefined &&
          resolvePackagePath(`${resourceBase(pkg.manifest.root, r)}x`, h) === path
        );
      });
      if (own && !own.some((r) => (attr(r, 'type') ?? '').includes('stimulus'))) {
        // A resource exists but with another type (e.g. an item type), or there is none at all.
        if (own.length > 0) {
          report(
            el,
            'wrong-resource-type',
            { href, type: attr(own[0] as XmlElement, 'type') ?? '' },
            { attribute: 'href' },
          );
        } else {
          report(el, 'not-a-resource', { href }, { attribute: 'href' });
        }
      }
    }
  },
});

function qResources(manifest: XmlElement): XmlElement[] {
  const out: XmlElement[] = [];
  for (const rs of kids(manifest, 'resources')) out.push(...kids(rs, 'resource'));
  return out;
}

export const TEST_08 = defineRule({
  id: 'TEST-08',
  scopes: TEST_DOCS,
  messages: ['empty-section'],
  // A new test starts with one empty section: that is work to do, not a mistake (walkthrough 19).
  unfinished: ['empty-section'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el, 'qti-assessment-section')) continue;
      const any = el.children.some(
        (c) =>
          c.kind === 'element' &&
          ((isQ(c) && CHILDREN_OF_SECTION.includes(c.name)) ||
            (c.ns === XINCLUDE_NAMESPACE && c.name === 'include')),
      );
      if (!any) report(el, 'empty-section');
    }
  },
});
