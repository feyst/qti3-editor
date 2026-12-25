/**
 * Fixes per rule (design step 11, variant C finding 9): the small edits a problem offers. A fix is
 * a pure edit of a copy of the document (`applyFix` never changes its input); the caller validates
 * again afterwards. The model produces no sentences: `labelKey` plus `params` go through i18n
 * (`fixMessagesEn` has the English texts), `input` says whether the fix needs a value from the
 * user. `all` marks fixes that are safe to apply to every problem of the rule at once.
 *
 * More rules with fixes are in `fixes-more.ts` (numbers that contradict each other, attributes to set or
 * take off) and `fixes-structure.ts` (parts in the wrong place, names, links).
 *
 * Rules with fixes: ALT-01, DETAILS-01 (only where the parent takes a div), MINMAX-01, ID-01, AUTH-02, AUTH-08, ARIA-02, OUTCOME-01, EXT-01, AUTH-05 (only `scored-by-person`),
 * AUTH-16, BIND-03, PKG-07, INC-01, FB-01 (only `identifier-never-set`), and PREV-02 (a preview
 * signal: `previewSignalProblem` turns it into a problem to hand to `fixesFor`).
 */
import type { ModelMessage } from '../messages';
import type { XmlDocument, XmlElement } from '../xml/nodes';
import { acceptsOrder, allowsChild, placesFor } from '../allows-child';
import { QTI_ASI_NAMESPACE } from '../namespaces';
import { attr, isQ, qDescendants, textOf } from './context';
import { validate } from './engine';
import { resolvePath } from './path';
import { checkSerializable } from './serializable';
import { NEEDS_DESCRIPTION_ATTRIBUTE } from './rules/structure';
import { isNamedOutsideDeclarations } from './rules/variables';
import { resolvePackagePath } from './refs';
import type { PackageInfo, Problem } from './types';
import { BIND_02_LABELS, CREATE_MAKERS, CREATE_MESSAGES_EN } from './fixes-create';
import { PACKAGE_MAKERS, PACKAGE_MESSAGES_EN } from './fixes-package';
import { ELEMENT_MAKERS, ELEMENT_MESSAGES_EN } from './fixes-elements';
import { MORE_MAKERS, MORE_MESSAGES_EN } from './fixes-more';
import { STRUCTURE_MAKERS, STRUCTURE_MESSAGES_EN } from './fixes-structure';
import {
  allElements,
  def,
  drop,
  elements,
  parentOf,
  remove,
  type FixDef,
  type Maker,
} from './fix-kit';

export interface FixInput {
  /** `text`: free text; `language`: a language code (`nl`, `en-GB`). */
  readonly kind: 'text' | 'language';
  readonly labelKey: string;
}

export interface Fix {
  /** Stable within a rule: `fix.<RULE>.<id>` is the label key. */
  readonly id: string;
  readonly labelKey: string;
  readonly params: Readonly<Record<string, string | number>>;
  readonly input?: FixInput;
  /** Safe to apply to all problems of this rule in the file. */
  readonly all?: boolean;
  /** The fix changes other files of the package too: {@link FixResult.files}. */
  readonly package?: true;
  /**
   * The fix changes the label of the document in the package list, not the document (PKG-04: the
   * title of the question is leading). The caller renames the label from `from` to `to`;
   * {@link applyFix} does not do it.
   */
  readonly onLabel?: { readonly from: string; readonly to: string };
  /**
   * The fix is known but cannot be done now: show it disabled with this reason (`reasonKey` is a
   * `fix.*` key). {@link applyFix} refuses it.
   */
  readonly blocked?: {
    readonly reasonKey: string;
    readonly params: Readonly<Record<string, string>>;
  };
}

/** What a fix may need to know about the package the document is part of. */
export interface FixContext {
  readonly package?: PackageInfo;
  /** Path of the document in the package. */
  readonly documentPath?: string;
}

export interface FixResult {
  /** The edited copy; the input document when the fix did not apply (see `error`). */
  readonly document: XmlDocument;
  /**
   * The other documents of the package a fix over more files changed, as edited copies by package
   * path (`Fix.package`). The caller writes them with `document` as one step.
   */
  readonly files?: ReadonlyMap<string, XmlDocument>;
  readonly error?: ModelMessage;
}

/**
 * The children of `parent` with its `template` elements moved after the rest, when that is a change
 * and the order then fits the content model of the parent; otherwise `undefined`.
 */
function templatesToEnd(
  path: readonly string[],
  parent: XmlElement,
): XmlElement['children'] | undefined {
  const isTemplate = (n: XmlElement['children'][number]): boolean =>
    n.kind === 'element' && n.name === 'template';
  const moved = [
    ...parent.children.filter((n) => !isTemplate(n)),
    ...parent.children.filter(isTemplate),
  ];
  if (moved.every((n, i) => n === parent.children[i])) return undefined;
  const names = moved.filter((n): n is XmlElement => n.kind === 'element');
  return acceptsOrder(
    path,
    names.map((n) => ({ name: n.name, ns: n.ns ?? QTI_ASI_NAMESPACE })),
  )
    ? moved
    : undefined;
}

/** The elements from the root down to the parent of `target`, or `undefined` when it is not in the tree. */
function chainTo(root: XmlElement, target: XmlElement): XmlElement[] | undefined {
  for (const c of elements(root)) {
    if (c === target) return [root];
    const below = chainTo(c, target);
    if (below) return [root, ...below];
  }
  return undefined;
}

const divAround = (details: XmlElement): XmlElement => ({
  ...details,
  name: 'div',
  attributes: {},
  namespaces: {},
  children: [details],
});

/**
 * Where a details goes that stands in a paragraph or an inline element: after the nearest ancestor
 * that is a block, in that block's parent, in a div when the parent does not take details itself.
 * `index` is the position of that block in `chain`.
 */
function moveTarget(
  chain: readonly XmlElement[],
): { readonly index: number; readonly wrap: boolean } | undefined {
  for (let i = chain.length - 1; i >= 1; i--) {
    const block = chain[i] as XmlElement;
    const above = chain.slice(0, i).map((c) => c.name);
    if (placesFor(above, block.name) === 'inline') continue;
    if (allowsChild(above, 'details')) return { index: i, wrap: false };
    return allowsChild(above, 'div') ? { index: i, wrap: true } : undefined;
  }
  return undefined;
}

/** Constants a `qti-set-outcome-value` of `outcome` assigns as a plain `qti-base-value`. */
function assignedConstants(root: XmlElement, outcome: string): string[] {
  const out: string[] = [];
  for (const r of allElements(root)) {
    if (!isQ(r, 'qti-set-outcome-value') || attr(r, 'identifier') !== outcome) continue;
    const b = elements(r)[0];
    if (b && isQ(b, 'qti-base-value')) {
      const v = textOf(b).trim();
      if (!out.includes(v)) out.push(v);
    }
  }
  return out;
}

/**
 * The tests (paths) of the package that read the outcome `name` of the item at `documentPath`:
 * through a variable mapping of a reference to the item, through `ref.NAME` in an expression, or
 * through test variables, which read the name from every item of the test.
 */
function testsReading(pkg: PackageInfo, documentPath: string, name: string): string[] {
  const readers: string[] = [];
  for (const [path, doc] of pkg.documents ?? []) {
    if (!isQ(doc.root, 'qti-assessment-test', 'qti-assessment-section')) continue;
    const all = [doc.root, ...qDescendants(doc.root)];
    const refs = all.filter(
      (e) =>
        isQ(e, 'qti-assessment-item-ref') &&
        resolvePackagePath(path, attr(e, 'href') ?? '') === documentPath,
    );
    if (refs.length === 0) continue;
    const refIds = refs.map((r) => attr(r, 'identifier') ?? '');
    const prefixed = new RegExp(
      `^(${refIds.map(escapeRegExp).join('|')})(\\.\\d+)?\\.${escapeRegExp(name)}$`,
    );
    const reads =
      refs.some((r) =>
        qDescendants(r, 'qti-variable-mapping').some((m) => attr(m, 'source-identifier') === name),
      ) ||
      all.some(
        (e) =>
          (isQ(e, 'qti-variable', 'qti-default') && prefixed.test(attr(e, 'identifier') ?? '')) ||
          (isQ(e, 'qti-test-variables') && attr(e, 'variable-identifier') === name),
      );
    if (reads) readers.push(path);
  }
  return readers;
}

const escapeRegExp = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const BASE_MAKERS: Readonly<Record<string, Maker>> = {
  'DECL-04': (el, doc, problem, context) => {
    // Only the declaration goes. A template variable the item still names, and an outcome a test
    // may read, are shown with the reason instead.
    const isOutcome = problem.messageKey.endsWith('unused-outcome');
    const name = attr(el, 'identifier') ?? '';
    const remove_ = def('remove-declaration', 'DECL-04', (e, d) => {
      remove(d, e);
      return undefined;
    });
    const blocked = (reasonKey: string, params: Record<string, string> = {}): FixDef => ({
      ...remove_,
      blocked: { reasonKey: `fix.DECL-04.reason.${reasonKey}`, params },
      run: () => ({ code: 'fix.blocked' }),
    });
    if (!isOutcome) {
      return [isNamedOutsideDeclarations(doc.root, name) ? blocked('read-in-item') : remove_];
    }
    if (isNamedOutsideDeclarations(doc.root, name)) return [blocked('read-in-item')];
    if (!context.package || context.documentPath === undefined) return [blocked('needs-package')];
    const readers = testsReading(context.package, context.documentPath, name);
    return [readers.length > 0 ? blocked('read-by-test', { tests: readers.join(', ') }) : remove_];
  },
  'DETAILS-01': (el, doc) => {
    // ADR 0055: a details where the schema does not take it goes in a div, when the parent takes a div;
    // in a paragraph or an inline element it moves after the block it stands in.
    const chain = chainTo(doc.root, el);
    if (!chain) return [];
    const names = chain.map((c) => c.name);
    if (allowsChild(names, 'div')) {
      return [
        def('wrap-in-div', 'DETAILS-01', (e, d) => {
          const p = parentOf(d.root, e);
          if (!p) return { code: 'fix.gone' };
          p.children = p.children.map((c) => (c === e ? divAround(e) : c));
          return undefined;
        }),
      ];
    }
    return moveTarget(chain) === undefined
      ? []
      : [
          def('move-after-block', 'DETAILS-01', (e, d) => {
            const c = chainTo(d.root, e);
            const target = c && moveTarget(c);
            const owner = parentOf(d.root, e);
            if (!c || !target || !owner) return { code: 'fix.gone' };
            const container = c[target.index - 1];
            if (!container) return { code: 'fix.gone' };
            owner.children = owner.children.filter((x) => x !== e);
            const at = container.children.indexOf(c[target.index] as XmlElement);
            container.children.splice(at + 1, 0, target.wrap ? divAround(e) : e);
            return undefined;
          }),
        ];
  },
  'CHILD-01': (el, doc) => {
    // Templates belong after the other content (info§5.150); offered only when that makes the row fit.
    const chain = chainTo(doc.root, el);
    const parent = chain?.[chain.length - 1];
    if (
      !chain ||
      !parent ||
      !templatesToEnd(
        chain.map((c) => c.name),
        parent,
      )
    )
      return [];
    return [
      def('move-templates-to-end', 'CHILD-01', (e, d) => {
        const c = chainTo(d.root, e);
        const p = c?.[c.length - 1];
        if (!c || !p) return { code: 'fix.gone' };
        const moved = templatesToEnd(
          c.map((x) => x.name),
          p,
        );
        if (!moved) return { code: 'fix.gone' };
        p.children = moved;
        return undefined;
      }),
    ];
  },
  'ALT-01': () => [
    def(
      'save-description',
      'ALT-01',
      (el, _d, v) => {
        if (!v?.trim()) return { code: 'fix.ALT-01.need-description' };
        el.attributes['alt'] = v.trim();
        drop(el, NEEDS_DESCRIPTION_ATTRIBUTE);
        return undefined;
      },
      { input: { kind: 'text', labelKey: 'fix.ALT-01.description-label' } },
    ),
    def(
      'decorative',
      'ALT-01',
      (el) => {
        el.attributes['alt'] = '';
        drop(el, NEEDS_DESCRIPTION_ATTRIBUTE);
        return undefined;
      },
      { all: true },
    ),
  ],
  'MINMAX-01': (el) => {
    const min = attr(el, 'min-choices') ?? attr(el, 'min-associations');
    const max = attr(el, 'max-choices') ?? attr(el, 'max-associations');
    const kind = attr(el, 'min-choices') !== undefined ? 'choices' : 'associations';
    return [
      def(
        'lower-max',
        'MINMAX-01',
        (e) => {
          e.attributes[`max-${kind}`] = min;
          return undefined;
        },
        { params: { value: min ?? '' } },
      ),
      def(
        'raise-min',
        'MINMAX-01',
        (e) => {
          e.attributes[`min-${kind}`] = max;
          return undefined;
        },
        { params: { value: max ?? '' } },
      ),
    ];
  },
  'ID-01': () => [
    def(
      'new-identifier',
      'ID-01',
      (el, doc) => {
        const used = new Set(allElements(doc.root).map((e) => attr(e, 'identifier')));
        let n = 1;
        while (used.has(`choice-${String(n)}`)) n++;
        el.attributes['identifier'] = `choice-${String(n)}`;
        return undefined;
      },
      { all: true },
    ),
  ],
  'AUTH-02': () => [
    def(
      'remove',
      'AUTH-02',
      (el, doc) => {
        remove(doc, el);
        return undefined;
      },
      { all: true },
    ),
  ],
  'AUTH-08': () => [
    def(
      'remove',
      'AUTH-08',
      (el, doc) => {
        remove(doc, el);
        return undefined;
      },
      { all: true },
    ),
  ],
  'ARIA-02': () => [
    def(
      'remove-role',
      'ARIA-02',
      (el) => {
        drop(el, 'role');
        return undefined;
      },
      { all: true },
    ),
  ],
  'OUTCOME-01': (el, _doc, problem) => {
    if (problem.messageKey === 'validation.OUTCOME-01.maximum-not-positive') {
      return [
        def('remove-normal-maximum', 'OUTCOME-01', (e) => {
          drop(e, 'normal-maximum');
          return undefined;
        }),
      ];
    }
    const max = attr(el, 'normal-maximum');
    const min = attr(el, 'normal-minimum');
    const mastery = Number(attr(el, 'mastery-value'));
    const to = max !== undefined && mastery > Number(max) ? max : min;
    return [
      ...(to === undefined
        ? []
        : [
            def(
              'move-into-range',
              'OUTCOME-01',
              (e) => {
                e.attributes['mastery-value'] = to;
                return undefined;
              },
              { params: { value: to } },
            ),
          ]),
      def('remove-mastery', 'OUTCOME-01', (e) => {
        drop(e, 'mastery-value');
        return undefined;
      }),
    ];
  },
  'AUTH-05': (_el, _doc, problem) =>
    problem.messageKey === 'validation.AUTH-05.scored-by-person'
      ? [
          def('mark-scored-by-person', 'AUTH-05', (e) => {
            e.attributes['external-scored'] = 'human';
            return undefined;
          }),
        ]
      : [],
  'PKG-07': () => [
    def('remove', 'PKG-07', (el, doc) => {
      remove(doc, el);
      return undefined;
    }),
  ],
  'AUTH-21': (el) => {
    // ADR 0011: the attribute wins; the class follows it.
    const direction = attr(el, 'orientation');
    if (direction !== 'horizontal' && direction !== 'vertical') return [];
    return [
      def('use-orientation-attribute', 'AUTH-21', (e) => {
        const tokens = (attr(e, 'class') ?? '')
          .split(/\s+/)
          .filter((t) => t !== '' && !t.startsWith('qti-orientation-'));
        e.attributes['class'] = [...tokens, `qti-orientation-${direction}`].join(' ');
        return undefined;
      }),
    ];
  },
  'INC-01': (_el, _doc, problem) => {
    const name = problem.messageKey === 'validation.INC-01.parse-text' ? 'parse' : 'xpointer';
    return [
      def(
        'remove-attribute',
        'INC-01',
        (e) => {
          drop(e, name);
          return undefined;
        },
        { params: { attribute: name } },
      ),
    ];
  },
  'EXT-01': (el, _doc, problem) => {
    const name = String(problem.params['attribute'] ?? '');
    const off = def(
      'remove-attribute',
      'EXT-01',
      (e) => {
        drop(e, name);
        return undefined;
      },
      { params: { attribute: name } },
    );
    if (name === 'lang' && attr(el, 'xml:lang') === undefined)
      return [
        def(
          'lang-to-xml-lang',
          'EXT-01',
          (e) => {
            e.attributes['xml:lang'] = e.attributes['lang'];
            drop(e, 'lang');
            return undefined;
          },
          { params: { value: attr(el, 'lang') ?? '' } },
        ),
        off,
      ];
    return [off];
  },
  'AUTH-16': (_el, _doc, problem) =>
    problem.messageKey === 'validation.AUTH-16.no-language'
      ? [
          def(
            'set-language',
            'AUTH-16',
            (el, _d, v) => {
              if (!v?.trim()) return { code: 'fix.AUTH-16.need-language' };
              el.attributes['xml:lang'] = v.trim();
              return undefined;
            },
            { input: { kind: 'language', labelKey: 'fix.AUTH-16.language-label' } },
          ),
        ]
      : [],
  'BIND-03': (el, _doc, problem) => {
    const makeMultiple = def('make-multiple', 'BIND-03', (e, d) => {
      const id = attr(e, 'response-identifier');
      const decl = allElements(d.root).find(
        (x) => isQ(x, 'qti-response-declaration') && attr(x, 'identifier') === id,
      );
      if (decl) decl.attributes['cardinality'] = 'multiple';
      return undefined;
    });
    // Several gaps need a container; there is no most-choices to lower on a gap match.
    if (problem.messageKey === 'validation.BIND-03.gaps-need-multiple') return [makeMultiple];
    // Association interactions limit with max-associations, choice interactions with max-choices.
    const limit = attr(el, 'max-associations') !== undefined ? 'max-associations' : 'max-choices';
    return [
      def('one-choice', 'BIND-03', (e) => {
        e.attributes[limit] = '1';
        return undefined;
      }),
      makeMultiple,
    ];
  },
  'PREV-02': (el, doc) => {
    // ADR 0052 addition B: the shape `qti-is-null` -> 0 after the other rules, so SCORE is 0 with
    // no answer, as other players give. A response processing with a template has no rules of its own.
    if (!isQ(el, 'qti-response-processing') || attr(el, 'template') !== undefined) return [];
    const decl = qDescendants(doc.root, 'qti-outcome-declaration').find(
      (d) => attr(d, 'identifier') === 'SCORE',
    );
    const base = decl ? attr(decl, 'base-type') : undefined;
    if (base !== 'float' && base !== 'integer') return [];
    return [
      def('zero-when-null', 'PREV-02', (e) => {
        const ns = e.ns;
        const make = (
          name: string,
          attributes: Record<string, string> = {},
          children: XmlElement['children'] = [],
        ): XmlElement => ({
          kind: 'element',
          name,
          prefix: e.prefix,
          ns,
          namespaces: {},
          attributes,
          children,
        });
        const condition = make('qti-response-condition', {}, [
          make('qti-response-if', {}, [
            make('qti-is-null', {}, [make('qti-variable', { identifier: 'SCORE' })]),
            make('qti-set-outcome-value', { identifier: 'SCORE' }, [
              make('qti-base-value', { 'base-type': base }, [{ kind: 'text', value: '0' }]),
            ]),
          ]),
        ]);
        e.children.push(condition);
        return undefined;
      }),
    ];
  },
  'FB-01': (el, doc, problem) => {
    if (problem.messageKey !== 'validation.FB-01.identifier-never-set') return [];
    const outcome = attr(el, 'outcome-identifier') ?? '';
    const current = attr(el, 'identifier');
    return assignedConstants(doc.root, outcome)
      .filter((v) => v !== current)
      .slice(0, 4)
      .map((v) =>
        def(
          `show-when-${v}`,
          'FB-01',
          (e) => {
            e.attributes['identifier'] = v;
            return undefined;
          },
          { params: { outcome, value: v } },
        ),
      );
  },
};

const MAKERS: Readonly<Record<string, Maker>> = {
  ...BASE_MAKERS,
  ...MORE_MAKERS,
  ...ELEMENT_MAKERS,
  ...CREATE_MAKERS,
  ...PACKAGE_MAKERS,
  ...STRUCTURE_MAKERS,
};

/** Counts the errors of a document by rule and variant, XSD errors included. */
function errorCounts(doc: XmlDocument): Map<string, number> {
  const out = new Map<string, number>();
  for (const p of [...validate(doc), ...checkSerializable(doc)]) {
    if (p.severity !== 'error') continue;
    out.set(p.messageKey, (out.get(p.messageKey) ?? 0) + 1);
  }
  return out;
}

/**
 * Puts the fixes in the order the UI shows them (ADR 0052, herstelpunt 3). Each fix is tried on a
 * copy and the document is validated again: a fix that makes a new error (more errors of some kind
 * than before: MINMAX-01 "most 3" on a single response makes BIND-03) goes last, and a fix that
 * leaves the problem standing goes after the ones that solve it. Otherwise the order of the
 * rule's table stays. A fix that needs a value from the user cannot be tried and keeps its place.
 * So the fix that fits the answer type comes first without a rule knowing about answer types.
 */
function ranked(doc: XmlDocument, problem: Problem, defs: FixDef[]): FixDef[] {
  if (defs.length < 2) return defs;
  const before = errorCounts(doc);
  const scored = defs.map((f, index) => {
    if (f.input || f.onLabel) return { f, index, rank: 0 };
    const copy = structuredClone(doc);
    const el = resolvePath(copy, problem.location);
    if (!el || f.run(el, copy, undefined)) return { f, index, rank: 0 };
    const after = errorCounts(copy);
    const worse = [...after].some(([k, n]) => n > (before.get(k) ?? 0));
    const stays = (after.get(problem.messageKey) ?? 0) >= (before.get(problem.messageKey) ?? 0);
    return { f, index, rank: (worse ? 2 : 0) + (stays ? 1 : 0) };
  });
  return scored.sort((x, y) => x.rank - y.rank || x.index - y.index).map((x) => x.f);
}

/**
 * The fixes of a problem, best first (see {@link ranked}); empty when the rule has none or the
 * tree changed under the path.
 */
export function fixesFor(doc: XmlDocument, problem: Problem, context: FixContext = {}): Fix[] {
  const make = MAKERS[problem.ruleId];
  const el = resolvePath(doc, problem.location);
  if (!make || !el) return [];
  const places = problem.also ? problem.also.length + 1 : 1;
  return ranked(doc, problem, make(el, doc, problem, context)).map((f) => ({
    id: f.id,
    labelKey: f.labelKey,
    // A fix of a merged note holds for every place it stands for: the label says how many.
    params: f.all && places > 1 ? { ...f.params, count: places } : f.params,
    ...(f.input ? { input: f.input } : {}),
    ...(f.all ? { all: true as const } : {}),
    ...(f.runPackage ? { package: true as const } : {}),
    ...(f.onLabel ? { onLabel: f.onLabel } : {}),
    ...(f.blocked ? { blocked: f.blocked } : {}),
  }));
}

/**
 * Applies fix `fixId` of `problem` to a copy of `doc`. `input` is the value the fix asked for.
 * The problem list must be computed again afterwards.
 */
export function applyFix(
  doc: XmlDocument,
  problem: Problem,
  fixId: string,
  input?: string,
  context: FixContext = {},
): FixResult {
  const copy = structuredClone(doc);
  const el = resolvePath(copy, problem.location);
  const fix = el
    ? MAKERS[problem.ruleId]?.(el, copy, problem, context).find((f) => f.id === fixId)
    : undefined;
  if (!el || !fix) return { document: doc, error: { code: 'fix.gone' } };
  if (fix.onLabel) return { document: doc, error: { code: 'fix.on-label' } };
  // A merged to-do note stands for more places: a fix that is safe for all of them holds for each.
  const others = fix.all
    ? (problem.also ?? []).flatMap((path) => {
        const other = resolvePath(copy, path);
        return other ? [other] : [];
      })
    : [];
  for (const target of [el, ...others]) {
    const error = fix.run(target, copy, input);
    if (error) return { document: doc, error };
  }
  if (!fix.runPackage) return { document: copy };
  const files = new Map<string, XmlDocument>();
  const edit = (path: string): XmlDocument | undefined => {
    const held = files.get(path);
    if (held) return held;
    const original = context.package?.documents?.get(path);
    if (!original) return undefined;
    const made = structuredClone(original);
    files.set(path, made);
    return made;
  };
  const error = fix.runPackage(edit);
  return error ? { document: doc, error } : { document: copy, files };
}

/** English texts of the `fix.*` label keys and errors; `{name}` is replaced from `params`. */
export const fixMessagesEn: Readonly<Record<string, string>> = {
  ...MORE_MESSAGES_EN,
  ...ELEMENT_MESSAGES_EN,
  ...CREATE_MESSAGES_EN,
  ...PACKAGE_MESSAGES_EN,
  ...STRUCTURE_MESSAGES_EN,
  ...BIND_02_LABELS,
  'fix.gone': 'This problem is gone: the document changed.',
  'fix.DECL-04.remove-declaration': 'Delete the variable',
  'fix.DECL-04.reason.read-in-item': 'The item still refers to this variable.',
  'fix.DECL-04.reason.needs-package': 'A test may read this result. Open the package to delete it.',
  'fix.DECL-04.reason.read-by-test': 'The test {tests} reads this result.',
  'fix.blocked': 'This cannot be done now.',
  'fix.on-label': 'This changes the name in the packing list, not the file itself.',
  'fix.ALT-01.save-description': 'Save the description',
  'fix.ALT-01.description-label': 'What the picture shows',
  'fix.ALT-01.need-description': 'Type what the picture shows first, or choose "It is decoration".',
  'fix.ALT-01.decorative': 'It is decoration',
  'fix.MINMAX-01.lower-max': 'Make the maximum {value}',
  'fix.MINMAX-01.raise-min': 'Make the minimum {value}',
  'fix.ID-01.new-identifier': 'Give it an identifier of its own',
  'fix.AUTH-02.remove': 'Delete the empty answer',
  'fix.AUTH-02.remove_one': 'Delete the empty answer',
  'fix.AUTH-02.remove_other': 'Delete the {count} empty answers',
  'fix.AUTH-05.mark-scored-by-person': 'Mark the score as given by a person',
  'fix.AUTH-08.remove': 'Delete the empty feedback',
  'fix.PKG-08.use-ref-identifiers': 'Give each question the identifier of its reference',
  'fix.AUTH-08.remove_one': 'Delete the empty feedback',
  'fix.AUTH-08.remove_other': 'Delete the {count} empty feedback texts',
  'fix.ARIA-02.remove-role': 'Take the role off',
  'fix.OUTCOME-01.move-into-range': 'Make it {value}',
  'fix.OUTCOME-01.remove-normal-maximum': 'Take the maximum off',
  'fix.DETAILS-01.wrap-in-div': 'Put it in a section',
  'fix.DETAILS-01.move-after-block': 'Move after the paragraph',
  'fix.CHILD-01.move-templates-to-end': 'Move the hidden HTML parts to the end',
  'fix.OUTCOME-01.remove-mastery': 'Take the mastery value off',
  'fix.PKG-07.remove': 'Delete the element from the file metadata',
  'fix.EXT-01.lang-to-xml-lang': 'Make "{value}" the language of the item',
  'fix.EXT-01.remove-attribute': 'Take it off',
  'fix.AUTH-21.use-orientation-attribute': 'Use the orientation attribute',
  'fix.INC-01.remove-attribute': 'Take the {attribute} setting off the included file',
  'fix.AUTH-16.set-language': 'Set the language',
  'fix.AUTH-16.language-label': 'Language of the question',
  'fix.AUTH-16.need-language': 'Choose a language first.',
  'fix.BIND-03.one-choice': 'Allow one answer only',
  'fix.BIND-03.make-multiple': 'Let the question hold several answers',
  'fix.PREV-02.zero-when-null': 'Give a score of 0 when it is empty',
};

/** Text of a fix (`fix.FB-01.show-when-*` has one pattern for every value). */
export function formatFix(fix: Pick<Fix, 'labelKey' | 'params'>): string {
  const many = Number(fix.params['count']) > 1 ? fixMessagesEn[`${fix.labelKey}_other`] : undefined;
  const text =
    many ??
    fixMessagesEn[fix.labelKey] ??
    (fix.labelKey.startsWith('fix.FB-01.show-when-')
      ? 'Show it when {outcome} is "{value}"'
      : fix.labelKey);
  return text.replace(/\{(\w+)\}/g, (whole, n: string) => String(fix.params[n] ?? whole));
}
