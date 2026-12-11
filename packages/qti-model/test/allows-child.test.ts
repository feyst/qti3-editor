import { describe, expect, it } from 'vitest';
import {
  acceptsChildren,
  allowedChildren,
  allowsChild,
  allowsText,
  canInsert,
  placesFor,
  parseDocument,
  QTI_ASI_NAMESPACE,
  type ParentRef,
} from '../src';
import { MATHML_NAMESPACE } from '../src/namespaces';
import { validateXsd } from './helpers/validate';

/**
 * `allowsChild` and its relatives against the XSD validator: for a set of parent and child pairs a
 * small document is validated, and the pair counts as allowed when the validator does not say that
 * the child "is not expected" at that place. The model must give the same answer for every pair.
 */
const NS = QTI_ASI_NAMESPACE;
const ITEM = ['qti-assessment-item', 'qti-item-body'];
const XINCLUDE = 'http://www.w3.org/2001/XInclude';

interface Parent {
  readonly label: string;
  readonly path: readonly string[];
  /** The item body content with `@@` where the child goes. */
  readonly body: string;
  /** Another place in the same parent, for a child that is only allowed there (summary first). */
  readonly alt?: string;
  /** Replaces the whole item when the parent is not in the body. */
  readonly item?: string;
}
interface Child {
  readonly name: string;
  readonly ns?: string;
  readonly xml: string;
}

const CHOICE = `<qti-choice-interaction response-identifier="R" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice></qti-choice-interaction>`;
const FEEDBACK_BLOCK = `<qti-feedback-block outcome-identifier="O" identifier="x" show-hide="show"><qti-content-body><p>f</p></qti-content-body></qti-feedback-block>`;
const FEEDBACK_ATTRS = 'outcome-identifier="O" identifier="x" show-hide="show"';

const PARENTS: Parent[] = [
  { label: 'item body', path: ITEM, body: '@@' },
  { label: 'p', path: [...ITEM, 'p'], body: '<p>@@</p>' },
  { label: 'div', path: [...ITEM, 'div'], body: '<div>@@</div>' },
  { label: 'span', path: [...ITEM, 'p', 'span'], body: '<p><span>@@</span></p>' },
  { label: 'blockquote', path: [...ITEM, 'blockquote'], body: '<blockquote>@@</blockquote>' },
  { label: 'li', path: [...ITEM, 'ul', 'li'], body: '<ul><li>@@</li></ul>' },
  {
    label: 'td',
    path: [...ITEM, 'table', 'tbody', 'tr', 'td'],
    body: '<table><tbody><tr><td>@@</td></tr></tbody></table>',
  },
  {
    label: 'feedback block content',
    path: [...ITEM, 'qti-feedback-block', 'qti-content-body'],
    body: `<qti-feedback-block ${FEEDBACK_ATTRS}><qti-content-body>@@</qti-content-body></qti-feedback-block>`,
  },
  {
    label: 'details',
    path: [...ITEM, 'div', 'details'],
    body: '<div><details><summary>s</summary>@@</details></div>',
    // The summary comes first, so it is only accepted here.
    alt: '<div><details>@@<p>a</p></details></div>',
  },
  {
    label: 'summary',
    path: [...ITEM, 'div', 'details', 'summary'],
    body: '<div><details><summary>@@</summary></details></div>',
  },
  {
    label: 'rubric block',
    path: [...ITEM, 'qti-rubric-block'],
    body: '<qti-rubric-block view="candidate">@@</qti-rubric-block>',
  },
  {
    label: 'simple choice',
    path: [...ITEM, 'qti-choice-interaction', 'qti-simple-choice'],
    body: '<qti-choice-interaction response-identifier="R" max-choices="1"><qti-simple-choice identifier="A">@@</qti-simple-choice></qti-choice-interaction>',
  },
  {
    label: 'caption',
    path: [...ITEM, 'table', 'caption'],
    body: '<table><caption>@@</caption><tbody><tr><td>a</td></tr></tbody></table>',
  },
  { label: 'figure', path: [...ITEM, 'figure'], body: '<figure>@@</figure>' },
  {
    label: 'prompt',
    path: [...ITEM, 'qti-choice-interaction', 'qti-prompt'],
    body: '<qti-choice-interaction response-identifier="R" max-choices="1"><qti-prompt>@@</qti-prompt><qti-simple-choice identifier="A">a</qti-simple-choice></qti-choice-interaction>',
  },
  {
    label: 'hottext',
    path: [...ITEM, 'qti-hottext-interaction', 'p', 'qti-hottext'],
    body: '<qti-hottext-interaction response-identifier="R"><p><qti-hottext identifier="H">@@</qti-hottext></p></qti-hottext-interaction>',
  },
  {
    label: 'template block',
    path: [...ITEM, 'qti-template-block'],
    body: '<qti-template-block template-identifier="T" identifier="x" show-hide="show">@@</qti-template-block>',
  },
  {
    label: 'feedback inline',
    path: [...ITEM, 'p', 'qti-feedback-inline'],
    body: `<p><qti-feedback-inline ${FEEDBACK_ATTRS}>@@</qti-feedback-inline></p>`,
  },
  {
    label: 'modal feedback',
    path: ['qti-assessment-item', 'qti-modal-feedback'],
    body: '<p>x</p>',
    item: `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false"><qti-item-body><p>x</p></qti-item-body><qti-modal-feedback ${FEEDBACK_ATTRS}>@@</qti-modal-feedback></qti-assessment-item>`,
  },
];

const CHILDREN: Child[] = [
  { name: 'p', xml: '<p>x</p>' },
  { name: 'div', xml: '<div>x</div>' },
  { name: 'span', xml: '<span>x</span>' },
  { name: 'details', xml: '<details><summary>s</summary><p>a</p></details>' },
  { name: 'summary', xml: '<summary>s</summary>' },
  { name: 'img', xml: '<img src="a.png" alt="a"/>' },
  { name: 'ul', xml: '<ul><li>a</li></ul>' },
  { name: 'table', xml: '<table><tbody><tr><td>a</td></tr></tbody></table>' },
  { name: 'qti-choice-interaction', xml: CHOICE },
  {
    name: 'qti-text-entry-interaction',
    xml: '<qti-text-entry-interaction response-identifier="R"/>',
  },
  {
    name: 'qti-end-attempt-interaction',
    xml: '<qti-end-attempt-interaction response-identifier="R" title="Done"/>',
  },
  { name: 'qti-feedback-block', xml: FEEDBACK_BLOCK },
  {
    name: 'qti-feedback-inline',
    xml: `<qti-feedback-inline ${FEEDBACK_ATTRS}>x</qti-feedback-inline>`,
  },
  {
    name: 'qti-rubric-block',
    xml: '<qti-rubric-block view="candidate"><p>r</p></qti-rubric-block>',
  },
  {
    name: 'math',
    ns: MATHML_NAMESPACE,
    xml: `<math xmlns="${MATHML_NAMESPACE}"><mi>a</mi></math>`,
  },
];

const docOf = (p: Parent, c: Child): string =>
  p.item?.replace('@@', c.xml) ??
  `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false"><qti-item-body>${p.body.replace('@@', c.xml)}</qti-item-body></qti-assessment-item>`;

const key = (p: Parent, c: Child): string => `${p.label} / ${c.name}`;

describe('allowsChild agrees with the XSD validator', () => {
  it('[info§4.1] every pair of the set: the model says what the validator says about the place of the child', async () => {
    const docs: Record<string, string> = {};
    for (const p of PARENTS) {
      for (const c of CHILDREN) {
        docs[key(p, c)] = docOf(p, c);
        if (p.alt) docs[`${key(p, c)} (alt)`] = docOf({ ...p, body: p.alt }, c);
      }
    }
    const r = await validateXsd(docs, 'asi-3.0.1');
    const differ: string[] = [];
    const table: string[] = [];
    for (const p of PARENTS) {
      for (const c of CHILDREN) {
        const refusedIn = (k: string): boolean =>
          (r[k]?.errors ?? []).some((e) =>
            e.includes(`'{${c.ns ?? NS}}${c.name}': This element is not expected`),
          );
        const refused = refusedIn(key(p, c)) && (!p.alt || refusedIn(`${key(p, c)} (alt)`));
        const model = allowsChild(p.path, c.ns ? { name: c.name, ns: c.ns } : c.name);
        table.push(`${key(p, c)}: ${String(!refused)}`);
        if (model === refused)
          differ.push(
            `${key(p, c)}: validator ${refused ? 'refuses' : 'accepts'}, model ${String(model)}`,
          );
      }
    }
    expect(differ).toEqual([]);
    // The pairs that matter for details and summary (ADR 0055), written out.
    const says = (l: string, n: string): string | undefined =>
      table.find((t) => t.startsWith(`${l} / ${n}:`));
    // The XSD of 3.0.1 has details in flow content, but not as a direct child of the item body.
    expect(says('item body', 'details')).toBe('item body / details: false');
    expect(says('p', 'details')).toBe('p / details: false');
    expect(says('li', 'details')).toBe('li / details: true');
    expect(says('td', 'details')).toBe('td / details: true');
    expect(says('details', 'summary')).toBe('details / summary: true');
    expect(says('div', 'summary')).toBe('div / summary: false');
    expect(says('div', 'details')).toBe('div / details: true');
    expect(says('feedback block content', 'details')).toBe(
      'feedback block content / details: false',
    );
  }, 280_000);
});

describe('allowsChild, allowedChildren and allowsText', () => {
  it('[info§4.1] by name and by path give the same answer when the type does not depend on the place', () => {
    expect(allowsChild('qti-item-body', 'details')).toBe(false);
    expect(allowsChild(ITEM, 'details')).toBe(false);
    expect(allowsChild('div', 'details')).toBe(true);
    expect(allowsChild('p', 'details')).toBe(false);
    expect(allowsChild('details', 'summary')).toBe(true);
    expect(allowsChild('qti-item-body', 'qti-text-entry-interaction')).toBe(false);
    expect(allowsChild('p', 'qti-text-entry-interaction')).toBe(true);
  });

  it('[info§4.1] an unknown parent or child allows nothing; foreign elements need a namespace', () => {
    expect(allowsChild('no-such-element', 'p')).toBe(false);
    expect(allowsChild('qti-item-body', 'no-such-element')).toBe(false);
    expect(allowsChild('p', 'math')).toBe(false);
    expect(allowsChild('p', { name: 'math', ns: MATHML_NAMESPACE })).toBe(true);
    expect(allowsChild(ITEM, { name: 'math', ns: MATHML_NAMESPACE })).toBe(true);
  });

  it('[info§4.1] allowedChildren lists the names of the content model, allowsText says whether text may stand between them', () => {
    const body = allowedChildren('qti-item-body').map((c) => c.name);
    expect(body).not.toContain('details');
    expect(body).toContain('div');
    expect(body).toContain('qti-choice-interaction');
    expect(body).not.toContain('qti-text-entry-interaction');
    expect(allowedChildren('details').map((c) => c.name)).toEqual(
      expect.arrayContaining(['summary', 'p']),
    );
    expect(allowedChildren('no-such-element')).toEqual([]);
    expect(allowsText('p')).toBe(true);
    expect(allowsText('qti-item-body')).toBe(false);
    expect(allowsText('qti-assessment-test')).toBe(false);
    expect(allowsText('qti-value')).toBe(true);
  });
});

describe('acceptsChildren and canInsert follow order and numbers', () => {
  const parse = (body: string) =>
    parseDocument(
      `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false"><qti-item-body>${body}</qti-item-body></qti-assessment-item>`,
    ).root;
  const find = (root: ReturnType<typeof parse>, name: string) => {
    const walk = (e: typeof root): typeof root | undefined => {
      for (const c of e.children) {
        if (c.kind !== 'element') continue;
        if (c.name === name) return c;
        const f = walk(c);
        if (f) return f;
      }
      return undefined;
    };
    return walk(root) as typeof root;
  };

  it('[info§4.1] the content of details is one summary first, then flow', () => {
    expect(acceptsChildren('details', ['summary', 'p'])).toBe(true);
    expect(acceptsChildren('details', ['summary'])).toBe(true);
    expect(acceptsChildren('details', ['p'])).toBe(false);
    expect(acceptsChildren('details', ['p', 'summary'])).toBe(false);
    expect(acceptsChildren('details', ['summary', 'summary', 'p'])).toBe(false);
    expect(acceptsChildren('details', [])).toBe(false);
  });

  it('[info§4.1] canInsert keeps the order: a summary goes first in details, a second one nowhere', () => {
    const root = parse('<details><summary>s</summary><p>a</p></details>');
    const details = find(root, 'details');
    expect(canInsert(details, 'summary', 0)).toBe(false);
    expect(canInsert(details, 'summary', 1)).toBe(false);
    expect(canInsert(details, 'p', 2)).toBe(true);
    expect(canInsert(details, 'p', 1)).toBe(true);
    const nosummary = find(parse('<details><p>a</p></details>'), 'details');
    expect(canInsert(nosummary, 'summary', 0)).toBe(true);
    expect(canInsert(nosummary, 'summary', 1)).toBe(false);
    const empty = find(parse('<details/>'), 'details');
    expect(canInsert(empty, 'summary')).toBe(true);
    expect(canInsert(empty, 'p')).toBe(true);
  });

  it('[info§4.1] canInsert in an item: the item body goes before the response processing, once', () => {
    const root = parse('<p>x</p>');
    root.children.push({
      kind: 'element',
      name: 'qti-response-processing',
      prefix: null,
      ns: NS,
      namespaces: {},
      attributes: {},
      children: [],
    });
    expect(canInsert(root, 'qti-item-body', 0)).toBe(false);
    expect(canInsert(root, 'qti-outcome-declaration', 0)).toBe(true);
    expect(canInsert(root, 'qti-outcome-declaration')).toBe(false);
    expect(canInsert(root, 'qti-modal-feedback')).toBe(true);
    expect(canInsert(root, 'p', 0)).toBe(false);
  });

  it('[info§4.1] a path decides the type when it depends on the place (a feedback block in the body or in a rubric block)', () => {
    // Another content-body (of a modal feedback, say) takes details; this one does not.
    expect(allowsChild([...ITEM, 'qti-feedback-block', 'qti-content-body'], 'details')).toBe(false);
    expect(allowsChild('qti-content-body', 'details')).toBe(true);
    expect(allowsChild(['qti-assessment-test'], 'qti-test-part')).toBe(true);
    expect(allowsChild(['qti-assessment-test', 'qti-test-part'], 'qti-assessment-section')).toBe(
      true,
    );
    const p: ParentRef = ['qti-assessment-test', 'qti-rubric-block'];
    expect(allowsChild(p, 'qti-content-body')).toBe(true);
    expect(allowsChild(p, 'p')).toBe(false);
  });
});

describe('the questions of the editor (frontend-editor, measured against the XSD)', () => {
  const include = { name: 'include', ns: XINCLUDE };

  it('[info§4.1] xi:include as a block: not in blockquote, figure and details; in the containers of blocks', () => {
    for (const p of ['blockquote', 'figure', 'details'])
      expect(allowsChild(p, include), p).toBe(false);
    for (const p of [
      'div',
      'li',
      'td',
      'dd',
      'figcaption',
      'caption',
      'qti-content-body',
      'qti-prompt',
      'qti-simple-choice',
      'qti-item-body',
      'qti-stimulus-body',
    ])
      expect(allowsChild(p, include), p).toBe(true);
  });

  it('[info§4.1] xi:include in a line of text: not in summary, bdi, bdo and ruby; in p, headings, phrases and cells', () => {
    for (const p of ['summary', 'bdi', 'bdo', 'ruby', 'rt'])
      expect(allowsChild(p, include), p).toBe(false);
    for (const p of [
      'p',
      'h1',
      'strong',
      'span',
      'a',
      'sup',
      'li',
      'td',
      'dt',
      'figcaption',
      'caption',
      'pre',
      'qti-prompt',
      'qti-simple-choice',
      'qti-feedback-inline',
    ])
      expect(allowsChild(p, include), p).toBe(true);
  });

  it('[info§4.1] interactions, feedback and template content: where the XSD takes them', () => {
    const no = (p: string, kids: string[]) => {
      for (const k of kids) expect(allowsChild(p, k), `${p} / ${k}`).toBe(false);
    };
    const yes = (p: string, kids: string[]) => {
      for (const k of kids) expect(allowsChild(p, k), `${p} / ${k}`).toBe(true);
    };
    const BLOCKISH = ['qti-feedback-block', 'qti-template-block', 'qti-choice-interaction'];
    no('qti-rubric-block', ['qti-rubric-block', 'qti-feedback-block']);
    // a rubric block is only allowed where the item body or the test names it
    for (const p of [
      'p',
      'li',
      'td',
      'div',
      'blockquote',
      'figure',
      'details',
      'summary',
      'qti-prompt',
    ])
      expect(allowsChild(p, 'qti-rubric-block'), p).toBe(false);
    yes('qti-item-body', ['qti-rubric-block', ...BLOCKISH]);
    yes('div', BLOCKISH);
    yes('li', BLOCKISH);
    yes('td', BLOCKISH);
    no('blockquote', BLOCKISH);
    no('figure', BLOCKISH);
    no('details', BLOCKISH);
    no('qti-prompt', [...BLOCKISH, 'qti-feedback-inline']);
    no('summary', [...BLOCKISH, 'qti-feedback-inline']);
    yes('p', ['qti-feedback-inline', 'qti-template-inline', 'qti-text-entry-interaction']);
    no('p', BLOCKISH);
    // the text of a choice may hold feedback and template content, but no interaction
    yes('qti-simple-choice', ['qti-feedback-block', 'qti-feedback-inline', 'qti-template-block']);
    no('qti-simple-choice', ['qti-choice-interaction', 'qti-text-entry-interaction']);
  });

  it('[info§4.1] text between the children: where the XSD has mixed content (checked with the validator below)', () => {
    for (const p of ['p', 'div', 'li', 'td', 'blockquote', 'figure', 'summary', 'qti-content-body'])
      expect(allowsText(p), p).toBe(true);
    for (const p of ['qti-item-body', 'details', 'qti-stimulus-body', 'ul', 'table'])
      expect(allowsText(p), p).toBe(false);
  });

  it('[info§4.1] placesFor: block, inline, both or none', () => {
    expect(placesFor('qti-item-body', 'p')).toBe('block');
    expect(placesFor('div', 'p')).toBe('block');
    expect(placesFor('p', 'span')).toBe('inline');
    expect(placesFor('div', 'span')).toBe('inline');
    expect(placesFor('p', 'p')).toBe('none');
    expect(placesFor('p', 'qti-text-entry-interaction')).toBe('inline');
    expect(placesFor('qti-item-body', 'qti-text-entry-interaction')).toBe('none');
    expect(placesFor('qti-item-body', 'qti-choice-interaction')).toBe('block');
    expect(placesFor('div', 'qti-feedback-inline')).toBe('inline');
    expect(placesFor('div', 'qti-feedback-block')).toBe('block');
    // xi:include is in both groups and follows its parent
    expect(placesFor('div', include)).toBe('both');
    expect(placesFor('li', include)).toBe('both');
    expect(placesFor('qti-item-body', include)).toBe('block');
    expect(placesFor('p', include)).toBe('inline');
    expect(placesFor('summary', include)).toBe('none');
    expect(placesFor('blockquote', include)).toBe('none');
    expect(placesFor('details', 'summary')).toBe('block');
  });

  it('[info§4.1] allowsText agrees with the validator: text is refused in element-only content', async () => {
    const cases: [string, string[], string][] = [
      ['qti-item-body', ['qti-item-body'], '@@'],
      [
        'qti-content-body',
        [...ITEM, 'qti-feedback-block', 'qti-content-body'],
        `<qti-feedback-block ${FEEDBACK_ATTRS}><qti-content-body>@@</qti-content-body></qti-feedback-block>`,
      ],
      ['div', [...ITEM, 'div'], '<div>@@</div>'],
      ['li', [...ITEM, 'ul', 'li'], '<ul><li>@@</li></ul>'],
      [
        'td',
        [...ITEM, 'table', 'tbody', 'tr', 'td'],
        '<table><tbody><tr><td>@@</td></tr></tbody></table>',
      ],
      ['blockquote', [...ITEM, 'blockquote'], '<blockquote>@@</blockquote>'],
      ['figure', [...ITEM, 'figure'], '<figure>@@</figure>'],
      [
        'details',
        [...ITEM, 'div', 'details'],
        '<div><details><summary>s</summary>@@</details></div>',
      ],
      ['ul', [...ITEM, 'ul'], '<ul>@@</ul>'],
    ];
    const docs: Record<string, string> = {};
    for (const [label, , body] of cases)
      docs[label] =
        `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false"><qti-item-body>${body.replace('@@', 'words')}</qti-item-body></qti-assessment-item>`;
    const r = await validateXsd(docs, 'asi-3.0.1');
    const differ: string[] = [];
    for (const [label, path] of cases) {
      const refused = (r[label]?.errors ?? []).some((e) =>
        e.includes('Character content other than whitespace is not allowed'),
      );
      if (allowsText(path) === refused)
        differ.push(
          `${label}: validator ${refused ? 'refuses' : 'accepts'} text, model ${String(allowsText(path))}`,
        );
    }
    expect(differ).toEqual([]);
  }, 200_000);
});
