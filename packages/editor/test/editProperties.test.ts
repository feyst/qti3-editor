// @vitest-environment jsdom
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { redo, redoDepth, undo, undoDepth } from '@tiptap/pm/history';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { attributeSection, editAttribute } from '../src/page/sharedAttributes';
import { createPageEditor } from '../src/view/createPageEditor';
import type { PageCommandId, PageEditor, PageEditorCallbacks } from '../src/view/types';
import { validateXsd } from './helpers';

// Property test of editing (06-teststrategie layer 2, info§4.1 and §5.1): random sequences of 5 to 30 edits through the
// editor API (insert a question, type, format, table, picture, change Properties, delete, paste, undo, redo) must keep
// four things: (1) Save is XSD-valid; (2) undoing everything gives exactly the starting document; (3) redoing to the
// end gives what the sequence ended with; (4) save, open and save again give the same bytes.
// A fixed seed list in CI; QTI_PROP_RUNS=<n> and QTI_PROP_SEED=<first seed> make a longer run.

// jsdom has no layout: ProseMirror asks ranges and elements for their rectangles when it scrolls.
const noRects = () => [] as unknown as DOMRectList;
Range.prototype.getClientRects = noRects;
Range.prototype.getBoundingClientRect = () => new DOMRect();
Element.prototype.getClientRects = noRects;

type Op =
  | { k: 'insert'; kind: string; at: number }
  | { k: 'type'; text: string; at: number }
  | { k: 'mark'; id: string; a: number; b: number }
  | { k: 'table'; rows: number; columns: number; at: number }
  | { k: 'image'; alt: string; at: number }
  | { k: 'props'; pick: number; row: number; value: number }
  | { k: 'delete'; pick: number }
  | { k: 'paste'; html: number; at: number }
  | { k: 'undo' }
  | { k: 'redo' };

const KINDS = [
  'choice',
  'text-entry',
  'inline-choice',
  'extended-text',
  'order',
  'match',
  'associate',
  'gap-match',
  'hottext',
  'slider',
];
const MARKS = ['mark.strong', 'mark.em', 'mark.underline', 'mark.sub', 'mark.sup'];
const WORDS = ['alpha', 'beta gamma', 'x < y & z', 'Delta', '  spaced  ', 'é ü ñ', 'one two three'];
const VALUES = [
  '',
  'x1',
  'a b',
  'ltr',
  'rtl',
  'en',
  'nl',
  'qti-hide',
  'true',
  'false',
  '1',
  '3',
  'row',
  'col',
];
const PASTES = [
  '<p>Pasted <b>bold</b> and <i>italic</i></p>',
  '<ul><li>one</li><li>two<ul><li>deep</li></ul></li></ul>',
  '<table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>',
  '<h2>Heading</h2><p style="color:red">Red <span style="font-family:Arial">text</span></p>',
  '<p>Line<br>break and <a href="https://example.org">link</a></p>',
];

/** mulberry32: a small seeded generator, so a failing sequence can be run again from its seed. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generate(seed: number): Op[] {
  const r = rng(seed);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(r() * list.length)] as T;
  const n = 5 + Math.floor(r() * 26);
  const ops: Op[] = [];
  for (let i = 0; i < n; i += 1) {
    const roll = r();
    if (roll < 0.14) ops.push({ k: 'insert', kind: pick(KINDS), at: r() });
    else if (roll < 0.34) ops.push({ k: 'type', text: pick(WORDS), at: r() });
    else if (roll < 0.46) ops.push({ k: 'mark', id: pick(MARKS), a: r(), b: r() });
    else if (roll < 0.54)
      ops.push({
        k: 'table',
        rows: 1 + Math.floor(r() * 4),
        columns: 1 + Math.floor(r() * 4),
        at: r(),
      });
    else if (roll < 0.6) ops.push({ k: 'image', alt: pick(['', 'A leaf', 'x & y']), at: r() });
    else if (roll < 0.72) ops.push({ k: 'props', pick: r(), row: r(), value: r() });
    else if (roll < 0.78) ops.push({ k: 'delete', pick: r() });
    else if (roll < 0.84) ops.push({ k: 'paste', html: Math.floor(r() * PASTES.length), at: r() });
    else if (roll < 0.93) ops.push({ k: 'undo' });
    else ops.push({ k: 'redo' });
  }
  return ops;
}

const START = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="p" title="P" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body>
    <p>Start of the item</p>
  </qti-item-body>
</qti-assessment-item>`;

function open(xml: string): PageEditor {
  const noop = () => undefined;
  const callbacks: PageEditorCallbacks = {
    announce: noop,
    status: noop,
    onChange: noop,
    onSelection: noop,
    onPasteReport: noop,
    requestDialog: noop,
    requestBlockMenu: noop,
    requestLeave: noop,
  };
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  return createPageEditor(mount, {
    item: parseItem(xml),
    t: (key: string) => key,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
}

const near = (page: PageEditor, at: number): void => {
  const { doc } = page.view.state;
  const pos = Math.min(doc.content.size, Math.floor(at * (doc.content.size + 1)));
  page.view.dispatch(page.view.state.tr.setSelection(TextSelection.near(doc.resolve(pos))));
};

function apply(page: PageEditor, op: Op): void {
  const { view } = page;
  switch (op.k) {
    case 'insert':
      near(page, op.at);
      if (op.kind === 'choice') page.run('insert.choice');
      else page.run('insert.interaction', { kind: op.kind });
      return;
    case 'type':
      near(page, op.at);
      view.dispatch(view.state.tr.insertText(op.text));
      return;
    case 'mark': {
      const size = view.state.doc.content.size;
      const a = Math.floor(op.a * (size + 1));
      const b = Math.floor(op.b * (size + 1));
      const sel = TextSelection.between(
        view.state.doc.resolve(Math.min(a, b)),
        view.state.doc.resolve(Math.max(a, b)),
      );
      view.dispatch(view.state.tr.setSelection(sel));
      page.run(op.id as PageCommandId);
      return;
    }
    case 'table':
      near(page, op.at);
      page.run('insert.table', {
        rows: op.rows,
        columns: op.columns,
        header: true,
        caption: '',
        bordered: false,
      });
      return;
    case 'image':
      near(page, op.at);
      page.run('insert.image', { src: 'media/a.png', alt: op.alt, decorative: op.alt === '' });
      return;
    case 'props': {
      const nodes: { pos: number }[] = [];
      view.state.doc.descendants((node, pos) => {
        if (node.isBlock || node.isAtom) nodes.push({ pos });
        return true;
      });
      const at = nodes[Math.floor(op.pick * nodes.length)];
      const node = at ? view.state.doc.nodeAt(at.pos) : null;
      if (!at || !node) return;
      const section = attributeSection(node);
      const names = [...(section?.rows.map((r) => r.name) ?? []), 'data-topic'];
      const name = names[Math.floor(op.row * names.length)] as string;
      const value = VALUES[Math.floor(op.value * VALUES.length)] as string;
      // Known fault, kept out of the sequences so they can find others: `checkAttributeValue` lets any value through
      // for an aria-* IDREF (see the test.fails below). Only values that are an id are tried on them.
      if (name.startsWith('aria-') && value !== '' && !/^[A-Za-z_][\w.-]*$/.test(value)) return;
      const edit = editAttribute(node, name, value);
      if (edit.ok) page.setNodeAttrs(at.pos, edit.patch);
      return;
    }
    case 'delete': {
      const kids: number[] = [];
      view.state.doc.forEach((_n, offset) => kids.push(offset));
      const pos = kids[Math.floor(op.pick * kids.length)];
      if (pos === undefined) return;
      view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)));
      page.run('block.delete');
      return;
    }
    case 'paste': {
      near(page, op.at);
      const data = {
        getData: (t: string) => (t === 'text/html' ? (PASTES[op.html] as string) : ''),
      };
      const event = {
        clipboardData: data,
        preventDefault: () => undefined,
      } as unknown as ClipboardEvent;
      for (const plugin of view.state.plugins)
        plugin.props.handlePaste?.call(plugin, view, event, null as never);
      return;
    }
    case 'undo':
      undo(view.state, view.dispatch);
      return;
    case 'redo':
      redo(view.state, view.dispatch);
  }
}

const save = (page: PageEditor): string => serializeItem(page.currentItem());
const undoAll = (page: PageEditor): void => {
  while (undoDepth(page.view.state) > 0) undo(page.view.state, page.view.dispatch);
};
const redoAll = (page: PageEditor): void => {
  while (redoDepth(page.view.state) > 0) redo(page.view.state, page.view.dispatch);
};

interface Run {
  /** The first invariant that broke, or undefined. XSD validity is checked by the caller on `saved`. */
  broken?: string;
  saved: string;
  /** What the sequence made of the item (names of the nodes in the end document), for the check that it does something. */
  nodes?: string[];
}

/** Runs a sequence and checks invariants 2 to 4 (1 needs the XSD validator, the caller does it on `saved`). */
function run(ops: readonly Op[]): Run {
  const page = open(START);
  try {
    const startDoc = page.view.state.doc;
    const startSave = save(page);
    let i = 0;
    try {
      for (; i < ops.length; i += 1) apply(page, ops[i] as Op);
    } catch (e) {
      return {
        broken: `op ${String(i)} (${JSON.stringify(ops[i])}) threw: ${String(e)}`,
        saved: '',
      };
    }
    redoAll(page);
    const endDoc = page.view.state.doc;
    const saved = save(page);
    const nodes: string[] = [];
    endDoc.descendants((n) => {
      nodes.push(n.type.name);
      return true;
    });
    undoAll(page);
    if (!page.view.state.doc.eq(startDoc) || save(page) !== startSave)
      return { broken: 'undo of everything does not give the starting document', saved };
    redoAll(page);
    if (!page.view.state.doc.eq(endDoc) || save(page) !== saved)
      return { broken: 'redo to the end does not give the end of the sequence again', saved };
    const again = open(saved);
    try {
      const second = save(again);
      if (second !== saved) return { broken: 'save, open and save again gives other bytes', saved };
    } finally {
      again.destroy();
    }
    return { saved, nodes };
  } finally {
    page.destroy();
  }
}

/** Removes operations one at a time while `bad` still holds: the smallest sequence found. */
function shrink(ops: readonly Op[], bad: (o: readonly Op[]) => boolean): Op[] {
  let cur = [...ops];
  for (let again = true; again;) {
    again = false;
    for (let i = 0; i < cur.length; i += 1) {
      const without = [...cur.slice(0, i), ...cur.slice(i + 1)];
      if (without.length > 0 && bad(without)) {
        cur = without;
        again = true;
        break;
      }
    }
  }
  return cur;
}

const RUNS = Number(process.env['QTI_PROP_RUNS'] ?? 24);
const FIRST = Number(process.env['QTI_PROP_SEED'] ?? 1);

describe('editing keeps the document valid and undoable (random sequences of 5 to 30 edits)', () => {
  it(`[info§4.1] ${String(RUNS)} sequences from seed ${String(FIRST)}: XSD-valid save, undo to the start, redo to the end, same bytes after reopening`, async () => {
    const seeds = Array.from({ length: RUNS }, (_, i) => FIRST + i);
    const runs = seeds.map((seed) => ({ seed, ops: generate(seed), result: run(generate(seed)) }));
    const valid = await validateXsd(
      Object.fromEntries(
        runs.filter((r) => r.result.saved).map((r) => [String(r.seed), r.result.saved]),
      ),
    );
    const problems: string[] = [];
    for (const r of runs) {
      const bad =
        r.result.broken ??
        (valid[String(r.seed)]?.valid === false ? 'save is not XSD-valid' : undefined);
      if (bad === undefined) continue;
      const small = r.result.broken
        ? shrink(r.ops, (o) => run(o).broken === r.result.broken)
        : r.ops;
      problems.push(
        `seed ${String(r.seed)}: ${bad}\n  ${JSON.stringify(small)}\n  ${valid[String(r.seed)]?.errors[0] ?? ''}`,
      );
    }
    expect(problems.join('\n')).toBe('');
    // The generator must make something: most sequences change the item, and the kinds of edits all show up.
    const seen = new Set(runs.flatMap((r) => r.result.nodes ?? []));
    process.stderr.write(`kinds of nodes made: ${[...seen].sort().join(' ')}\n`);
    expect(runs.filter((r) => (r.result.nodes ?? []).length > 3).length).toBeGreaterThan(RUNS / 2);
  }, 900_000);
});

describe('Properties: the value of an aria-* attribute that points to an id', () => {
  // info§5.2.47 (ARIABase): aria-details, aria-describedby, aria-labelledby, aria-owns, aria-errormessage and
  // aria-activedescendant are IDREF in the ASI 3.0.1 XSD. Found by the property test (seeds 27, 33, 38 of 300).
  // Owner: model-dev (`checkAttributeValue` in qti-model/src/attributes.ts passes every aria-* value);
  // the Properties panel (frontend-properties) then shows the refusal.
  it.fails(
    '[info§5.2.47] a value that is not an id is refused, so Save stays XSD-valid',
    async () => {
      const page = open(START);
      const paragraph = page.view.state.doc.firstChild;
      if (!paragraph) throw new Error('no paragraph');
      const edit = editAttribute(paragraph, 'aria-details', 'a b');
      if (edit.ok) page.setNodeAttrs(0, edit.patch);
      const result = (await validateXsd({ x: save(page) }))['x'];
      expect(result?.valid, result?.errors.join('\n')).toBe(true);
    },
    120_000,
  );
});

describe('a table in a gap match question', () => {
  // Found by the property test (seed 1414 of a run of 1500 from seed 1000), shrunk by removing edits while it still fails:
  // a table inserted while the cursor is in the gap match question splits the question in two. Both halves keep the same
  // response-identifier (RESPONSE_2) and the second has a `qti-gap-text` without `identifier`, so Save is not XSD-valid
  // (info§5.58.1 qti-gap-text, identifier required). Owner: frontend-editor (insert rule of a table: `tablePlace`/`tableCheck`
  // should refuse inside an interaction, as it does for other blocks).
  const shrunk: Op[] = [
    { k: 'insert', kind: 'extended-text', at: 0.8127305749803782 },
    { k: 'insert', kind: 'gap-match', at: 0.933728865114972 },
    { k: 'table', rows: 1, columns: 4, at: 0.5374336554668844 },
    { k: 'table', rows: 3, columns: 4, at: 0.2362844431772828 },
  ];
  it.fails(
    '[info§5.58.1] a table is refused inside the question or Save stays XSD-valid',
    async () => {
      const result = run(shrunk);
      expect(result.broken).toBeUndefined();
      const valid = (await validateXsd({ x: result.saved }))['x'];
      expect(valid?.errors ?? []).toEqual([]);
    },
    120_000,
  );
});
