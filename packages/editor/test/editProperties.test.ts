// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseItem, replaceMatches, serializeItem } from '@qti3-editor/qti-model';
import { redo, redoDepth, undo, undoDepth } from '@tiptap/pm/history';
import type { Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { attributeSection, editAttribute } from '../src/page/sharedAttributes';
import { createPageEditor } from '../src/view/createPageEditor';
import { pageFind } from '../src/view/find';
import { conversionOptions } from '../src/view/interactions/convert';
import type { PageCommandId, PageEditor, PageEditorCallbacks } from '../src/view/types';
import { validateXsd } from './helpers';

// Property test of editing (06-teststrategie layer 2, info§4.1 and §5.1): random sequences of 5 to 30 edits through the
// editor API (insert a question, type, format, table, picture, change Properties, delete, paste, undo, redo) must keep
// five things: (1) Save is XSD-valid; (2) undoing everything gives exactly the starting document; (3) redoing to the
// end gives what the sequence ended with; (4) save, open and save again give the same bytes; (5) no interaction is
// inside another (impl§3.3).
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
  | { k: 'move'; pick: number; down: boolean }
  | { k: 'replace'; word: number; all: boolean }
  | { k: 'cell'; pick: number; id: number }
  | { k: 'feedback'; inline: boolean; at: number }
  | { k: 'key'; pick: number; value: number }
  | { k: 'convert'; pick: number; to: number }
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
const REPLACE: ReadonlyArray<readonly [string, string]> = [
  ['alpha', 'omega'],
  ['Start', 'End'],
  ['x', 'a & b <c>'],
  ['e', ''],
  ['Pasted', 'Copied'],
];
const CELL_COMMANDS: PageCommandId[] = [
  'table.mergeRight',
  'table.mergeBelow',
  'table.split',
  'table.insertRow',
  'table.insertColumn',
  'table.deleteRow',
  'table.deleteColumn',
  'table.clearCells',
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
const CORPUS = join(process.cwd(), '../conformance/clipboard-corpus');
const PASTES = [
  '<p>Pasted <b>bold</b> and <i>italic</i></p>',
  '<ul><li>one</li><li>two<ul><li>deep</li></ul></li></ul>',
  '<table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>',
  '<h2>Heading</h2><p style="color:red">Red <span style="font-family:Arial">text</span></p>',
  '<p>Line<br>break and <a href="https://example.org">link</a></p>',
  // The clipboard corpus (Word and Google Docs recordings).
  ...readdirSync(CORPUS, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => readFileSync(join(CORPUS, e.name, 'clipboard.html'), 'utf8')),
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
    if (roll < 0.09) ops.push({ k: 'insert', kind: pick(KINDS), at: r() });
    else if (roll < 0.23) ops.push({ k: 'type', text: pick(WORDS), at: r() });
    else if (roll < 0.31) ops.push({ k: 'mark', id: pick(MARKS), a: r(), b: r() });
    else if (roll < 0.36)
      ops.push({
        k: 'table',
        rows: 1 + Math.floor(r() * 4),
        columns: 1 + Math.floor(r() * 4),
        at: r(),
      });
    else if (roll < 0.4) ops.push({ k: 'image', alt: pick(['', 'A leaf', 'x & y']), at: r() });
    else if (roll < 0.48) ops.push({ k: 'props', pick: r(), row: r(), value: r() });
    else if (roll < 0.52) ops.push({ k: 'delete', pick: r() });
    else if (roll < 0.58) ops.push({ k: 'paste', html: Math.floor(r() * PASTES.length), at: r() });
    else if (roll < 0.63) ops.push({ k: 'move', pick: r(), down: r() < 0.5 });
    else if (roll < 0.67)
      ops.push({ k: 'replace', word: Math.floor(r() * REPLACE.length), all: r() < 0.5 });
    else if (roll < 0.73)
      ops.push({ k: 'cell', pick: r(), id: Math.floor(r() * CELL_COMMANDS.length) });
    else if (roll < 0.77) ops.push({ k: 'feedback', inline: r() < 0.5, at: r() });
    else if (roll < 0.81) ops.push({ k: 'key', pick: r(), value: r() });
    else if (roll < 0.85) ops.push({ k: 'convert', pick: r(), to: r() });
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

function apply(page: PageEditor, op: Op): PageEditor | undefined {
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
    case 'move': {
      const kids: number[] = [];
      view.state.doc.forEach((_n, offset) => kids.push(offset));
      const pos = kids[Math.floor(op.pick * kids.length)];
      if (pos === undefined) return;
      view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)));
      page.run(op.down ? 'block.moveDown' : 'block.moveUp');
      return;
    }
    case 'replace': {
      // Replace works on the item as a whole (the app takes it as one step of its own, outside the history of the
      // page): the page is opened again on the replaced item and that is where undo goes back to.
      const [word, to] = REPLACE[op.word] as readonly [string, string];
      const found = pageFind(page.currentItem(), view.state.doc, word);
      const targets = op.all ? found.matches : found.matches.slice(0, 1);
      if (targets.length === 0) return;
      const done = replaceMatches(
        found.item,
        targets.map((m) => m.match),
        to,
        word,
      );
      if (done.replaced === 0) return;
      page.destroy();
      return open(serializeItem(done.doc));
    }
    case 'cell': {
      const cells: number[] = [];
      view.state.doc.descendants((n, pos) => {
        if (n.type.name === 'table_cell' || n.type.name === 'table_header') cells.push(pos);
        return true;
      });
      const pos = cells[Math.floor(op.pick * cells.length)];
      if (pos === undefined) return;
      view.dispatch(
        view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(pos + 2))),
      );
      page.run(CELL_COMMANDS[op.id] as PageCommandId);
      return;
    }
    case 'feedback':
      near(page, op.at);
      page.run(op.inline ? 'insert.feedbackInline' : 'insert.feedbackBlock');
      return;
    case 'key': {
      // The scoring of a question: the correct answer, one of the identifiers of the question or none.
      const objects: { pos: number; ids: string[] }[] = [];
      view.state.doc.descendants((n, pos) => {
        const xml = n.attrs['xml'] as { children?: unknown[] } | undefined;
        if (!xml || !Array.isArray(n.attrs['key'])) return true;
        const ids: string[] = [];
        const walk = (el: { attributes?: Record<string, string>; children?: unknown[] }): void => {
          const id = el.attributes?.['identifier'];
          if (id) ids.push(id);
          for (const c of el.children ?? [])
            if (c && typeof c === 'object' && 'name' in c)
              walk(c as { attributes?: Record<string, string>; children?: unknown[] });
        };
        walk(xml);
        objects.push({ pos, ids });
        return true;
      });
      const at = objects[Math.floor(op.pick * objects.length)];
      if (!at) return;
      const id = at.ids[Math.floor(op.value * (at.ids.length + 1))];
      page.setNodeAttrs(at.pos, { key: id === undefined ? [] : [id] });
      return;
    }
    case 'convert': {
      const objects: { pos: number; node: ReturnType<typeof view.state.doc.nodeAt> }[] = [];
      view.state.doc.descendants((n, pos) => {
        if (n.type.name === 'interaction' || n.type.name === 'interaction_inline')
          objects.push({ pos, node: n });
        return true;
      });
      const at = objects[Math.floor(op.pick * objects.length)];
      if (!at?.node) return;
      const options = conversionOptions(at.node).filter((o) => o.possible);
      const to = options[Math.floor(op.to * options.length)];
      if (to) page.run('interaction.changeType', { pos: at.pos, to: to.to });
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

/** Every interaction with another interaction around it, as `inner in outer` (impl§3.3). */
function nestedInteractions(doc: PMNode): string[] {
  const out: string[] = [];
  doc.descendants((node, pos) => {
    if (!node.type.name.includes('interaction')) return true;
    const $pos = doc.resolve(pos);
    for (let d = $pos.depth; d > 0; d -= 1)
      if ($pos.node(d).type.name.includes('interaction'))
        out.push(`${node.type.name} in ${$pos.node(d).type.name}`);
    return true;
  });
  return out;
}

interface Run {
  /** The first invariant that broke, or undefined. XSD validity is checked by the caller on `saved`. */
  broken?: string;
  saved: string;
  /** What the sequence made of the item (names of the nodes in the end document), for the check that it does something. */
  nodes?: string[];
}

/** Runs a sequence and checks invariants 2 to 4 (1 needs the XSD validator, the caller does it on `saved`). */
function run(ops: readonly Op[]): Run {
  let page = open(START);
  try {
    let startDoc = page.view.state.doc;
    let startSave = save(page);
    let i = 0;
    try {
      for (; i < ops.length; i += 1) {
        const reopened = apply(page, ops[i] as Op);
        if (reopened) {
          // Replace: the page is a new one, its history starts here.
          page = reopened;
          startDoc = page.view.state.doc;
          startSave = save(page);
        }
      }
    } catch (e) {
      return {
        broken: `op ${String(i)} (${JSON.stringify(ops[i])}) threw: ${String(e)}`,
        saved: '',
      };
    }
    redoAll(page);
    const endDoc = page.view.state.doc;
    const saved = save(page);
    // impl§3.3: an interaction MUST NOT be nested or contained within any other interaction.
    const inside = nestedInteractions(endDoc);
    if (inside.length > 0)
      return { broken: `an interaction inside another: ${inside.join(', ')}`, saved };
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
    const count = (re: RegExp) => runs.filter((r) => re.test(r.result.saved)).length;
    process.stderr.write(
      `sequences with: span ${String(count(/(col|row)span=/))}, feedback ${String(count(/qti-(modal-)?feedback|<qti-feedback/))}, correct response ${String(count(/qti-correct-response/))}, replaced ${String(count(/omega|End|Copied|a &amp; b/))}\n`,
    );
    expect(runs.filter((r) => (r.result.nodes ?? []).length > 3).length).toBeGreaterThan(RUNS / 2);
  }, 900_000);
});

describe('Properties: the value of an aria-* attribute that points to an id', () => {
  // info§5.2.47 (ARIABase): aria-details, aria-describedby, aria-labelledby, aria-owns, aria-errormessage and
  // aria-activedescendant are IDREF in the ASI 3.0.1 XSD. Found by the property test (seeds 27, 33, 38 of 300).
  // Owner: model-dev (`checkAttributeValue` in qti-model/src/attributes.ts passes every aria-* value);
  // the Properties panel (frontend-properties) then shows the refusal.
  it('[info§5.2.47] a value that is not an id is refused, so Save stays XSD-valid', async () => {
    const page = open(START);
    const paragraph = page.view.state.doc.firstChild;
    if (!paragraph) throw new Error('no paragraph');
    const edit = editAttribute(paragraph, 'aria-details', 'a b');
    if (edit.ok) page.setNodeAttrs(0, edit.patch);
    const result = (await validateXsd({ x: save(page) }))['x'];
    expect(result?.valid, result?.errors.join('\n')).toBe(true);
  }, 120_000);
});

describe('a table in a gap match question', () => {
  // Found by the property test (seed 1414 of a run of 1500 from seed 1000), shrunk by removing edits while it still fails:
  // a table inserted while the cursor is in the gap match question splits the question in two. Both halves keep the same
  // response-identifier (RESPONSE_2) and the second has a `qti-gap-text` without `identifier`, so Save is not XSD-valid
  // (info§5.58.1 qti-gap-text, identifier required). The long run of the second property test (seeds 100000-109999) found
  // it four more times. Fixed: `tablePlace` and `collapsiblePlace` also ask the page schema, so the block goes after the
  // question, and the question guard (`questionGuard.ts`) refuses any change that makes a response-identifier appear twice
  // (info§2.2.2.2: one and only one interaction per response variable; the XSD does not check it).
  const shrunk: Op[] = [
    { k: 'insert', kind: 'extended-text', at: 0.8127305749803782 },
    { k: 'insert', kind: 'gap-match', at: 0.933728865114972 },
    { k: 'table', rows: 1, columns: 4, at: 0.5374336554668844 },
    { k: 'table', rows: 3, columns: 4, at: 0.2362844431772828 },
  ];
  it('[info§5.58.1] a table is refused inside the question or Save stays XSD-valid', async () => {
    const result = run(shrunk);
    expect(result.broken).toBeUndefined();
    const valid = (await validateXsd({ x: result.saved }))['x'];
    expect(valid?.errors ?? []).toEqual([]);
  }, 120_000);

  it('[info§2.2.2.2 | info§5.58.1] the four sequences of the long run keep every response-identifier once and every gap text named', () => {
    for (const seed of [100750, 102897, 104011, 105542]) {
      const result = run(generate(seed));
      expect(result.broken, String(seed)).toBeUndefined();
      expect(result.saved, String(seed)).not.toMatch(/<qti-gap-text(?![^>]*\bidentifier=)[\s>/]/);
      const ids = [...result.saved.matchAll(/response-identifier="([^"]+)"/g)].map((m) => m[1]);
      expect(new Set(ids).size, String(seed)).toBe(ids.length);
    }
  }, 120_000);
});

describe('save, open and save again', () => {
  // Found by the property test (seeds 102446 and 107926 of a run of 10000 from seed 100000), shrunk by removing edits
  // while it still fails: after underlining text in two steps, Save writes two neighbouring
  // `<span class="qti-underline">` where opening the file and saving again writes one. The two text nodes carry marks
  // the page does not see as equal (one has `qti-underline` in its classes, the other gets it on writing); fixed in `inlineToXml`. Not an XSD problem; the file differs on every second save.
  const shrunk: Op[] = [
    { k: 'paste', html: 0, at: 0.5251308751758188 },
    { k: 'type', text: 'alpha', at: 0.010828873375430703 },
    { k: 'mark', id: 'mark.underline', a: 0.7150132178794593, b: 0.3969321942422539 },
    { k: 'insert', kind: 'associate', at: 0.6632850707974285 },
    { k: 'type', text: 'x < y & z', at: 0.0811390292365104 },
    { k: 'paste', html: 0, at: 0.8058316921815276 },
    { k: 'replace', word: 4, all: true },
    { k: 'table', rows: 3, columns: 3, at: 0.7721296511590481 },
    { k: 'mark', id: 'mark.underline', a: 0.44733324041590095, b: 0.3308146495837718 },
  ];
  it('[info§4.1] gives the same bytes', () => {
    expect(run(shrunk).broken).toBeUndefined();
  });
});
