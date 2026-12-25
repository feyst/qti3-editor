/**
 * More fixes (group 5: parts that are in the wrong place, names that cannot be used and settings
 * that can only go or be chosen). Nothing the author wrote is thrown away: a question moves, hot
 * text stays as ordinary text, a place with text in it only loses its link.
 *
 * Rules: SCOPE-01, SHOW-02, DECL-01, TABLE-01 (`col-and-colgroup`), PAT-01, STIM-01
 * (`duplicate`), STIM-02, CAT-01, SSML-01, RUBRIC-02, TRACK-01.
 */
import type { XmlDocument, XmlElement, XmlNode } from '../xml/nodes';
import { attr, isQ, qDescendants } from './context';
import { allElements, def, drop, elements, parentOf, remove, type Maker } from './fix-kit';
import { INTERACTION_ELEMENTS } from '../generated/schema';
import { RESERVED } from './rules/variables';

const variantOf = (messageKey: string): string => messageKey.split('.').pop() ?? '';

/** An element without attributes, named in the namespace of `like`. */
const elementLike = (like: XmlElement, name: string, children: XmlNode[] = []): XmlElement => ({
  kind: 'element',
  name,
  prefix: like.prefix,
  ns: like.ns,
  namespaces: {},
  attributes: {},
  children,
});

/** Puts the children of `el` where `el` was. */
function unwrap(doc: XmlDocument, el: XmlElement): void {
  const parent = parentOf(doc.root, el);
  if (parent) parent.children = parent.children.flatMap((c) => (c === el ? el.children : [c]));
}

/** Text that is shown, hidden or repeated: none of it may hold a question (SHOW-02). */
const CONTAINERS = [
  'qti-feedback-block',
  'qti-feedback-inline',
  'qti-template-block',
  'qti-template-inline',
  'qti-rubric-block',
  'qti-modal-feedback',
];

/** Questions that stand in a line of text and so need a paragraph around them on their own. */
const INLINE_INTERACTIONS = [
  'qti-text-entry-interaction',
  'qti-inline-choice-interaction',
  'qti-end-attempt-interaction',
];

/** The elements from the root down to `target`, both included. */
function chainTo(root: XmlElement, target: XmlElement): XmlElement[] {
  if (root === target) return [root];
  for (const c of elements(root)) {
    const below = chainTo(c, target);
    if (below.length > 0) return [root, ...below];
  }
  return [];
}

/**
 * Where the questions of the outermost container around `el` can go: after that container in the
 * item text, or at the end of the item text for a modal feedback. Undefined when there is no such
 * place (a test, a container inside another question).
 */
function wayOut(
  root: XmlElement,
  el: XmlElement,
): { container: XmlElement; into: XmlElement } | undefined {
  const body = elements(root).find((c) => isQ(c, 'qti-item-body'));
  const chain = chainTo(root, el);
  const at = chain.findIndex((c) => isQ(c, ...CONTAINERS));
  const container = chain[at];
  if (!body || !container) return undefined;
  if (isQ(container, 'qti-modal-feedback')) return { container, into: body };
  const between = chain.slice(chain.indexOf(body) + 1, at);
  const into = chain[at - 1];
  if (!chain.includes(body) || !into || between.some((c) => c.name.startsWith('qti-')))
    return undefined;
  return { container, into };
}

const moveOut: Maker = (el, doc) => {
  if (!wayOut(doc.root, el)) return [];
  return [
    def('move-out', 'SHOW-02', (e, d) => {
      const way = wayOut(d.root, e);
      if (!way) return { code: 'fix.gone' };
      const { container, into } = way;
      // All the questions of this container at once, so that they keep their order.
      const questions = qDescendants(container).filter((q) =>
        (INTERACTION_ELEMENTS as readonly string[]).includes(q.name),
      );
      const inParagraph = isQ(into, 'p', 'span', 'qti-feedback-inline');
      const moved = questions.map((q) => {
        remove(d, q);
        return !inParagraph && INLINE_INTERACTIONS.includes(q.name)
          ? elementLike(into, 'p', [q])
          : q;
      });
      const after = into.children.indexOf(container);
      into.children.splice(after < 0 ? into.children.length : after + 1, 0, ...moved);
      return undefined;
    }),
  ];
};

const VARIABLE_NAME = /^[A-Za-z_][A-Za-z0-9_.-]*$/;
const DECLARATIONS = [
  'qti-response-declaration',
  'qti-outcome-declaration',
  'qti-template-declaration',
  'qti-context-declaration',
];

const rename: Maker = () => [
  def(
    'rename',
    'DECL-01',
    (e, doc, input) => {
      const name = input?.trim() ?? '';
      const all = allElements(doc.root);
      const taken = all.some((x) => isQ(x, ...DECLARATIONS) && attr(x, 'identifier') === name);
      if (!VARIABLE_NAME.test(name) || RESERVED.includes(name) || taken)
        return { code: 'fix.DECL-01.bad-name' };
      const old = attr(e, 'identifier') ?? '';
      e.attributes['identifier'] = name;
      // Only a reserved name takes its question along: with a double name the question keeps the
      // first declaration.
      if (RESERVED.includes(old) && isQ(e, 'qti-response-declaration'))
        for (const x of all)
          if (attr(x, 'response-identifier') === old) x.attributes['response-identifier'] = name;
      return undefined;
    },
    { input: { kind: 'text', labelKey: 'fix.DECL-01.name-input' } },
  ),
];

function enclosingTable(doc: XmlDocument, el: XmlElement): XmlElement | undefined {
  return chainTo(doc.root, el).findLast((c) => isQ(c, 'table'));
}

export const tableColumnFixes: Maker = (_el, _doc, problem) =>
  variantOf(problem.messageKey) !== 'col-and-colgroup'
    ? []
    : [
        def('keep-groups', 'TABLE-01', (e, doc) => {
          const table = enclosingTable(doc, e);
          if (!table) return { code: 'fix.gone' };
          table.children = table.children.filter((c) => !(c.kind === 'element' && isQ(c, 'col')));
          return undefined;
        }),
        def('keep-columns', 'TABLE-01', (e, doc) => {
          const table = enclosingTable(doc, e);
          if (!table) return { code: 'fix.gone' };
          table.children = table.children.flatMap((c) => {
            if (c.kind !== 'element' || !isQ(c, 'colgroup')) return [c];
            const cols = elements(c).filter((x) => isQ(x, 'col'));
            if (cols.length > 0) return cols;
            // A group that only says how many columns it spans stays as one column of that width.
            return [{ ...elementLike(c, 'col'), attributes: { ...c.attributes } }];
          });
          return undefined;
        }),
      ];

const hasContent = (el: XmlElement): boolean =>
  el.children.some((c) => c.kind === 'element' || (c.kind === 'text' && c.value.trim() !== ''));

const isOnlyContent = (root: XmlElement, el: XmlElement): boolean => {
  const parent = parentOf(root, el);
  return !!parent && !hasContent({ ...parent, children: parent.children.filter((c) => c !== el) });
};

const takeAttributeOff = (rule: string, name: string) =>
  def('take-off', rule, (e) => {
    drop(e, name);
    return undefined;
  });

const stimulusPlace: Maker = (el, doc) => {
  const own = elements(doc.root)
    .filter((c) => isQ(c, 'qti-assessment-stimulus-ref'))
    .map((c) => attr(c, 'identifier') ?? '')
    .filter((id) => id !== '');
  const choose =
    isQ(doc.root, 'qti-assessment-item') && !own.includes(attr(el, 'data-stimulus-idref') ?? '')
      ? own.map((identifier, i) => ({
          ...def(
            `use-ref-${String(i)}`,
            'STIM-02',
            (e) => {
              e.attributes['data-stimulus-idref'] = identifier;
              return undefined;
            },
            { params: { identifier } },
          ),
          labelKey: 'fix.STIM-02.use-ref',
        }))
      : [];
  return [
    ...choose,
    // An empty place goes; with text in it, or as the only content of its parent, only the link goes.
    hasContent(el) || isOnlyContent(doc.root, el)
      ? takeAttributeOff('STIM-02', 'data-stimulus-idref')
      : def('delete-place', 'STIM-02', (e, d) => {
          remove(d, e);
          return undefined;
        }),
  ];
};

const viewFor = (id: string, view: string) =>
  def(id, 'RUBRIC-02', (e) => {
    e.attributes['view'] = view;
    return undefined;
  });

export const STRUCTURE_MAKERS: Readonly<Record<string, Maker>> = {
  'SCOPE-01': (_el, _doc, problem) => [
    variantOf(problem.messageKey) === 'gap-outside-gap-match'
      ? def('delete-gap', 'SCOPE-01', (e, d) => {
          remove(d, e);
          return undefined;
        })
      : def('unwrap-hottext', 'SCOPE-01', (e, d) => {
          unwrap(d, e);
          return undefined;
        }),
  ],
  'SHOW-02': moveOut,
  'DECL-01': rename,
  'PAT-01': (el) => [
    isQ(el, 'qti-pattern-match')
      ? def(
          'set-pattern',
          'PAT-01',
          (e, _d, input) => {
            if (!input) return { code: 'fix.PAT-01.need-value' };
            e.attributes['pattern'] = input;
            return undefined;
          },
          { input: { kind: 'text', labelKey: 'fix.PAT-01.pattern-input' } },
        )
      : def('delete-pattern', 'PAT-01', (e) => {
          drop(e, 'pattern-mask');
          return undefined;
        }),
  ],
  'STIM-01': (_el, _doc, problem) =>
    variantOf(problem.messageKey) === 'duplicate'
      ? [
          def('delete-link', 'STIM-01', (e, d) => {
            remove(d, e);
            return undefined;
          }),
        ]
      : [],
  'STIM-02': stimulusPlace,
  'CAT-01': () => [takeAttributeOff('CAT-01', 'data-catalog-idref')],
  'SSML-01': () => [takeAttributeOff('SSML-01', 'data-ssml')],
  'RUBRIC-02': () => [viewFor('for-candidate', 'candidate'), viewFor('for-scorer', 'scorer')],
  'TRACK-01': () => [
    def(
      'set-language',
      'TRACK-01',
      (e, _d, input) => {
        if (!input?.trim()) return { code: 'fix.TRACK-01.need-value' };
        e.attributes['srclang'] = input.trim();
        return undefined;
      },
      { input: { kind: 'language', labelKey: 'fix.TRACK-01.language-input' } },
    ),
  ],
};

export const STRUCTURE_MESSAGES_EN: Readonly<Record<string, string>> = {
  'fix.SCOPE-01.delete-gap': 'Delete the gap',
  'fix.SCOPE-01.unwrap-hottext': 'Turn it into ordinary text',
  'fix.SHOW-02.move-out': 'Move the question out of this text',
  'fix.DECL-01.rename': 'Give this one another name',
  'fix.DECL-01.name-input': 'New name',
  'fix.DECL-01.bad-name':
    'Use a name of letters, digits and _ that no other variable has and that is not reserved.',
  'fix.TABLE-01.keep-groups': 'Keep the column groups',
  'fix.TABLE-01.keep-columns': 'Keep single columns',
  'fix.PAT-01.delete-pattern': 'Delete the pattern',
  'fix.PAT-01.set-pattern': 'Replace the pattern',
  'fix.PAT-01.pattern-input': 'New pattern',
  'fix.PAT-01.need-value': 'Give a pattern.',
  'fix.STIM-01.delete-link': 'Delete this second link',
  'fix.STIM-02.use-ref': 'Show the shared text "{identifier}" here',
  'fix.STIM-02.delete-place': 'Delete the place',
  'fix.STIM-02.take-off': 'Take off the link, keep what is there',
  'fix.CAT-01.take-off': 'Take the link off',
  'fix.SSML-01.take-off': 'Take off the read-aloud markup',
  'fix.RUBRIC-02.for-candidate': 'Show them to the student',
  'fix.RUBRIC-02.for-scorer': 'Show them to the scorer',
  'fix.TRACK-01.set-language': 'Set the language of the subtitles',
  'fix.TRACK-01.language-input': 'Language of the subtitles',
  'fix.TRACK-01.need-value': 'Give a language.',
};
