// What a reader sees survives opening and saving (06-teststrategie layer 2): the official examples, compared by
// `visibleForm` (spaces between words, non-breaking spaces and extra paragraphs count), as items and as the pages of
// tests and shared texts, written with the options of the page (`createPageEditor`).
import { parseItem, parseXml, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { EditorState } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { applyDocToItem } from '../src/page/mapping';
import { flowDoc } from '../src/view/flowDoc';
import { flowItem, flowNodes } from '../src/view/flowItem';
import { initialDoc, writeItem } from '../src/view/itemBridge';
import { loadExamples } from './helpers';
import { visibleDifference, visibleForm } from './visibleForm';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const examples = loadExamples();

const el = (xml: string): XmlElement => parseXml(xml).root;
const saveItem = (xml: string): string => {
  const item = parseItem(xml);
  return serializeItem(writeItem(item, initialDoc(item)), { asiVersion: 'preserve' });
};

/** A flow body (a shared text, or a rubric or feedback of a test) after a save on the page. */
const saveFlow = (body: XmlElement): XmlElement => {
  const use = body.name === 'qti-stimulus-body' ? 'stimulus' : 'testRubric';
  const item = flowItem(body.children);
  const written = applyDocToItem(item, flowDoc(initialDoc(item), use), {
    explicitParagraphs: use === 'stimulus',
    explicitWithPrinted: use !== 'stimulus',
  });
  return { ...body, children: flowNodes(written) };
};
const flowBodies = (node: XmlElement): XmlElement[] =>
  node.name === 'qti-stimulus-body' || node.name === 'qti-content-body'
    ? [node]
    : node.children.flatMap((c) => (c.kind === 'element' ? flowBodies(c) : []));

/** The values of `id` that stand on more elements than in `before`. */
const newDuplicates = (before: XmlElement, after: XmlElement): string[] => {
  const count = (node: XmlElement, into = new Map<string, number>()): Map<string, number> => {
    const id = node.attributes['id'];
    if (id !== undefined) into.set(id, (into.get(id) ?? 0) + 1);
    for (const c of node.children) if (c.kind === 'element') count(c, into);
    return into;
  };
  const was = count(before);
  return [...count(after)].filter(([id, n]) => n > (was.get(id) ?? 0)).map(([id]) => id);
};

describe('the official examples look the same after a save', () => {
  it('[info§4.1] no element is cut into pieces that share its id', () => {
    const bad = examples
      .filter((e) => e.root === 'qti-assessment-item')
      .flatMap((e) =>
        newDuplicates(el(e.xml), el(saveItem(e.xml))).map((id) => `${e.name}: ${id}`),
      );
    expect(bad).toEqual([]);
  });

  it('[info§4.1] every item', () => {
    const items = examples.filter((e) => e.root === 'qti-assessment-item');
    expect(items.length).toBeGreaterThanOrEqual(300);
    const bad = items.flatMap((e) => {
      const found = visibleDifference(el(e.xml), el(saveItem(e.xml)));
      return found ? [`${e.name}: ${found}`] : [];
    });
    expect(bad).toEqual([]);
  });

  it('[info§4.3 | info§4.4] every shared text, and every text in a test or section', () => {
    let count = 0;
    const bad = examples
      .filter((e) => e.root !== 'qti-assessment-item')
      .flatMap((e) =>
        flowBodies(el(e.xml)).flatMap((body) => {
          count += 1;
          const found = visibleDifference(body, saveFlow(body));
          return found ? [`${e.name}: ${found}`] : [];
        }),
      );
    expect(count).toBeGreaterThan(20);
    expect(bad).toEqual([]);
  });

  it('[info§4.1] a character typed in any text of an item changes only that text', () => {
    const MARK = '§';
    let typed = 0;
    const bad: string[] = [];
    for (const e of examples.filter((x) => x.root === 'qti-assessment-item')) {
      const item = parseItem(e.xml);
      const doc = initialDoc(item);
      const plain = visibleForm(el(saveItem(e.xml))).join('\n');
      const places: number[] = [];
      doc.descendants((n, pos) => {
        // An empty text has no line of its own to compare without the character.
        if (n.isTextblock && n.childCount > 0) places.push(pos + 1);
      });
      for (const at of places) {
        const edited = EditorState.create({ doc }).tr.insertText(MARK, at).doc;
        const xml = serializeItem(writeItem(item, edited), { asiVersion: 'preserve' });
        typed += 1;
        if (!xml.includes(MARK)) bad.push(`${e.name} at ${String(at)}: the character is lost`);
        else if (visibleForm(el(xml.replace(MARK, ''))).join('\n') !== plain)
          bad.push(`${e.name} at ${String(at)}: more than the character changed`);
      }
    }
    expect(typed).toBeGreaterThan(500);
    expect(bad).toEqual([]);
  });
});

describe('text that is only a special space', () => {
  // XML 1.0, 2.3: white space is space, tab, CR and LF. Any other space is a character of the author.
  const item = (body: string): string =>
    `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false" xml:lang="en"><qti-item-body>${body}</qti-item-body></qti-assessment-item>`;
  const bodyXml = (xml: string): string =>
    /<qti-item-body>(.*)<\/qti-item-body>/s.exec(xml)?.[1] ?? '';

  it.each([
    ['a table cell', '<table><tbody><tr><td>\u00a0</td><td>\u2003</td></tr></tbody></table>'],
    ['a list item', '<ul><li>\u00a0</li></ul>'],
    ['a definition', '<dl><dt>a</dt><dd>\u00a0</dd></dl>'],
    ['a caption', '<table><caption>\u00a0</caption><tbody><tr><td>a</td></tr></tbody></table>'],
    ['text before a block', '<div>\u00a0<p>x</p></div>'],
    [
      'a cell in a hottext question',
      '<qti-hottext-interaction response-identifier="R"><table><tbody><tr><td>\u00a0</td><td><qti-hottext identifier="a">x</qti-hottext></td></tr></tbody></table></qti-hottext-interaction>',
    ],
  ])('[info§5.142] stays in %s', (_name, body) => {
    expect(bodyXml(saveItem(item(body)))).toBe(body);
  });

  it('[info§5.142] white space of the layout is still no text', () => {
    expect(bodyXml(saveItem(item('<table> <tbody><tr>\n<td> \n </td></tr></tbody></table>')))).toBe(
      '<table><tbody><tr><td/></tr></tbody></table>',
    );
  });
});

describe('loose text in a block of a shared text or a rubric', () => {
  const body = (name: string, xml: string): XmlElement =>
    el(`<${name} xmlns="${NS}">${xml}</${name}>`);
  const same = (b: XmlElement): void => {
    expect(visibleDifference(b, saveFlow(b))).toBeNull();
  };

  it('[info§4.3] a shared text keeps the text of a div, list item and cell without a paragraph', () => {
    same(
      body(
        'qti-stimulus-body',
        '<div>a <em>b</em></div><ul><li>c</li></ul><table><tbody><tr><td>d</td></tr></tbody></table>',
      ),
    );
  });

  it('[info§4.3] text directly in a shared text does get one: the body holds only blocks', () => {
    const saved = saveFlow(body('qti-stimulus-body', 'loose'));
    expect(visibleForm(saved)).toContain('<p ');
  });

  it('[info§5.161] a printed variable gets a paragraph directly in a rubric, not in a div of it', () => {
    const variable = '<qti-printed-variable identifier="SCORE"/>';
    same(body('qti-content-body', `<div>Score: ${variable}</div>`));
    expect(visibleForm(saveFlow(body('qti-content-body', `Score: ${variable}`)))).toContain('<p ');
  });
});

describe('marks that overlap', () => {
  const page = (inner: string): string =>
    `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false"><qti-item-body><p>${inner}</p></qti-item-body></qti-assessment-item>`;
  const saved = (inner: string): string => /<p>(.*)<\/p>/s.exec(saveItem(page(inner)))?.[1] ?? '';

  it.each([
    'color <span class="a" id="s1">(<strong>G</strong>)</span> is',
    'see <a href="x.html" id="s2">the <em>whole</em> page</a> now',
    '<strong>all <span id="s3">of <em>this</em></span> bold</strong>',
    '<em id="s4">one <strong id="s5">two</strong></em><strong id="s6"> three</strong>',
  ])('[info§5.20.1#DataCharacteristic_BaseSequenceXBase.Attr_id] %s stays as it is', (inner) => {
    expect(saved(inner)).toBe(inner);
  });

  it('[info§5.20.1#DataCharacteristic_BaseSequenceXBase.Attr_id] bold over the edge of an element with an id: cut once, and the id stays on one piece', () => {
    const item = parseItem(page('one <span class="a" id="s1">two three</span> four'));
    const doc = initialDoc(item);
    const strong = doc.type.schema.marks['strong'];
    if (!strong) throw new Error('no strong');
    // From the start of the line up to and with "two".
    const { tr } = EditorState.create({ doc });
    let start = -1;
    doc.descendants((n, pos) => {
      if (start < 0 && n.isText) start = pos;
    });
    const xml = serializeItem(writeItem(item, tr.addMark(start, start + 7, strong.create()).doc), {
      asiVersion: 'preserve',
    });
    expect(xml).toContain(
      '<strong>one <span class="a" id="s1">two</span></strong><span class="a"> three</span> four',
    );
  });
});
