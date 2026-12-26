import { parseItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { EditorState, TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import {
  attributePartsOf,
  changeMarkHere,
  lineBreakHere,
  marksHere,
  withAttributePart,
} from '../src/page/attributeParts';
import { initialDoc, writeItem } from '../src/view/itemBridge';
import { validateXsd } from './helpers';

/** The attributes of marks, line breaks and parts of an object (ADR 0008, addition 2026-12-26). */
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const open = (body: string) => {
  const item = parseItem(
    `<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body>${body}</qti-item-body></qti-assessment-item>`,
  );
  let state = EditorState.create({ doc: initialDoc(item) });
  return {
    get state() {
      return state;
    },
    caret(text: string, offset = 1) {
      let at = -1;
      state.doc.descendants((n, pos) => {
        if (at < 0 && n.isText && n.text?.includes(text)) at = pos + n.text.indexOf(text) + offset;
      });
      state = state.apply(state.tr.setSelection(TextSelection.create(state.doc, at)));
    },
    apply(tr: Parameters<EditorState['apply']>[0] | undefined) {
      if (!tr) throw new Error('no change');
      state = state.apply(tr);
    },
    xml: () => serializeItem(writeItem(item, state.doc), { asiVersion: 'preserve' }),
  };
};

describe('attributes of a mark', () => {
  it('go to the whole marked stretch, also where another mark begins in it', () => {
    const page = open('<p>a <em>one <strong>two</strong> three</em> b <em>other</em></p>');
    page.caret('two');
    const em = marksHere(page.state).find((m) => m.type.name === 'em');
    if (!em) throw new Error('no em');
    page.apply(changeMarkHere(page.state, em, { id: 'e1' }));
    expect(page.xml()).toContain(
      '<em id="e1">one <strong>two</strong> three</em> b <em>other</em>',
    );
  });

  it('give an id once when the mark is written in pieces because another one overlaps it', () => {
    const page = open('<p><em>one <strong>two</strong></em><strong> three</strong></p>');
    page.caret('one');
    const em = marksHere(page.state)[0];
    if (!em) throw new Error('no em');
    page.apply(changeMarkHere(page.state, em, { id: 'e1' }));
    page.caret('three');
    const strong = marksHere(page.state)[0];
    if (!strong) throw new Error('no strong');
    page.apply(changeMarkHere(page.state, strong, { id: 's1' }));
    expect(page.xml()).toContain(
      '<em id="e1">one <strong id="s1">two</strong></em><strong> three</strong>',
    );
  });

  it('at the border of two stretches go to the one before the caret', () => {
    const page = open('<p><em id="a">one</em><em id="b">two</em></p>');
    page.caret('one', 3);
    const em = marksHere(page.state)[0];
    if (!em) throw new Error('no em');
    page.apply(changeMarkHere(page.state, em, { id: 'c' }));
    expect(page.xml()).toContain('<em id="c">one</em><em id="b">two</em>');
  });
});

describe('attributes of a line break', () => {
  it('are read, kept and found next to the caret', () => {
    const page = open('<p>one<br class="x" id="b1"/>two</p>');
    expect(page.xml()).toContain('one<br class="x" id="b1"/>two');
    page.caret('one', 3);
    expect(lineBreakHere(page.state)?.node.attrs['id']).toBe('b1');
    page.caret('two', 0);
    expect(lineBreakHere(page.state)?.node.attrs['id']).toBe('b1');
    page.caret('two', 2);
    expect(lineBreakHere(page.state)).toBeUndefined();
  });
});

describe('the XSD', () => {
  it('[asi-3.0.1:em/@id] [asi-3.0.1:br/@id] accepts what is written on a mark, a line break and a section', async () => {
    const page = open(
      '<section id="s1" class="x"><p>a <em>one <strong>two</strong></em><br id="b1" class="x"/>c</p></section>',
    );
    page.caret('two');
    for (const mark of [...marksHere(page.state)])
      page.apply(changeMarkHere(page.state, mark, { id: `m-${mark.type.name}`, class: 'x' }));
    const results = await validateXsd({ item: page.xml() });
    expect(results['item']?.errors).toEqual([]);
  });
});

describe('parts of an object', () => {
  const part = (name: string, children: XmlElement['children'] = []): XmlElement => ({
    ...parseRoot,
    name,
    children,
  });
  const parseRoot = {
    kind: 'element',
    name: 'x',
    ns: NS,
    attributes: {},
    children: [],
  } as unknown as XmlElement;

  it('lists the prompt and answers, not the HTML in them or the lists of Match', () => {
    const xml = part('qti-match-interaction', [
      part('qti-prompt', [part('p')]),
      part('qti-simple-match-set', [part('qti-simple-associable-choice')]),
    ]);
    expect(attributePartsOf(xml).map((p) => [p.element.name, p.path])).toEqual([
      ['qti-prompt', [0]],
      ['qti-simple-associable-choice', [1, 0]],
    ]);
  });

  it('replaces one part and leaves the rest as it was', () => {
    const xml = part('ruby', [part('rb'), part('rt')]);
    const next = withAttributePart(xml, [1], { ...part('rt'), attributes: { id: 't' } });
    expect(next.children[0]).toBe(xml.children[0]);
    expect((next.children[1] as XmlElement).attributes).toEqual({ id: 't' });
    expect(withAttributePart(xml, [5], part('rt'))).toBe(xml);
  });
});
