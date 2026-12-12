// @vitest-environment jsdom
import { parseItem, serializeItem, SSML_NAMESPACE } from '@qti3-editor/qti-model';
import { NodeSelection } from '@tiptap/pm/state';
import { beforeAll, describe, expect, it } from 'vitest';
import { ssmlElementAt, ssmlEntries } from '../../src/a11y/ssmlElements';
import { createPageEditor } from '../../src/view/createPageEditor';
import { writeItem } from '../../src/view/itemBridge';
import { validateXsd } from '../helpers';
import { harness } from '../view-commands/harness';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const SSML = SSML_NAMESPACE;
const SPEC = 'info§2.13.2 (SSML elements), ADR 0014 nr. 7, ADR 0043';

const itemWith = (inner: string) =>
  parseItem(
    `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="${NS}" xmlns:ssml="${SSML}" identifier="i" title="t" time-dependent="false" xml:lang="en"><qti-item-body><p>Drive ${inner} now</p></qti-item-body></qti-assessment-item>`,
  );
const xmlOf = (h: ReturnType<typeof harness>) => serializeItem(writeItem(h.item, h.view.state.doc));
const valid = async (xml: string) => {
  const r = (await validateXsd({ x: xml }))['x'];
  return r?.valid === true ? [] : (r?.errors ?? ['no result']);
};

/** Selects the atom made of the SSML element (the first opaque inline node). */
function selectAtom(h: ReturnType<typeof harness>): void {
  let at = -1;
  h.view.state.doc.descendants((n, pos) => {
    if (at < 0 && n.type.name === 'opaque_inline') at = pos;
    return at < 0;
  });
  expect(at).toBeGreaterThan(-1);
  h.view.dispatch(h.view.state.tr.setSelection(NodeSelection.create(h.view.state.doc, at)));
}

const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
beforeAll(() => {
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});

describe(`SSML elements in the text (${SPEC})`, () => {
  const sub = `<ssml:sub alias="kilometres per hour">km/h</ssml:sub>`;

  it('[external:ssml:sub] info§2.13.2: an SSML element is read, kept and valid; the editor knows its name, its words and its attributes', async () => {
    const h = harness(itemWith(sub));
    const xml = xmlOf(h);
    expect(xml).toContain('<ssml:sub alias="kilometres per hour">km/h</ssml:sub>');
    expect(await valid(xml)).toEqual([]);
    selectAtom(h);
    expect(ssmlElementAt(h.view.state)).toMatchObject({
      name: 'sub',
      text: 'km/h',
      attributes: { alias: 'kilometres per hour' },
    });
  });

  it('[external:ssml:sub | external:ssml:phoneme | external:ssml:say-as | external:ssml:prosody] info§2.13.2, data-ssml 1.0 §2.3.1: Write as data-ssml turns the element into the words with data-ssml, in one step', async () => {
    const cases: [string, string, Record<string, unknown>][] = [
      [sub, 'km/h', { sub: { alias: 'kilometres per hour' } }],
      [
        `<ssml:phoneme alphabet="ipa" ph="kɪˈlɒmɪtə">km</ssml:phoneme>`,
        'km',
        { phoneme: { ph: 'kɪˈlɒmɪtə', alphabet: 'ipa' } },
      ],
      [
        `<ssml:say-as interpret-as="characters">km</ssml:say-as>`,
        'km',
        { 'say-as': { 'interpret-as': 'characters' } },
      ],
      [`<ssml:prosody rate="slow">km</ssml:prosody>`, 'km', { prosody: { rate: 'slow' } }],
    ];
    for (const [inner, words, data] of cases) {
      const h = harness(itemWith(inner));
      selectAtom(h);
      const e = ssmlEntries(h.view, h.env, 0).find((x) => x.id === 'a11y.ssml.toData');
      expect(e?.disabled).toBeUndefined();
      e?.run();
      const xml = xmlOf(h);
      expect(xml).not.toContain('ssml:');
      expect(xml).toContain(words);
      const m = /data-ssml="([^"]*)"/.exec(xml);
      expect(JSON.parse((m?.[1] ?? '').replace(/&quot;/g, '"'))).toEqual(data);
      expect(await valid(xml)).toEqual([]);
      h.undo();
      expect(xmlOf(h)).toContain('ssml:');
    }
  });

  it('[external:ssml:emphasis | external:ssml:voice] info§2.13.2: an element data-ssml cannot say is kept, and the entry says why it is off', () => {
    for (const inner of [
      `<ssml:emphasis level="strong">km</ssml:emphasis>`,
      `<ssml:voice name="x">km</ssml:voice>`,
      `<ssml:sub alias="a" xml:lang="en">km</ssml:sub>`,
    ]) {
      const h = harness(itemWith(inner));
      selectAtom(h);
      const e = ssmlEntries(h.view, h.env, 0).find((x) => x.id === 'a11y.ssml.toData');
      expect(e).toMatchObject({ disabled: true, reasonKey: 'editor.ssml.reason.cannot' });
      expect(xmlOf(h)).toContain('ssml:');
    }
  });

  it('[external:ssml:break] info§2.13.2, data-ssml 1.0 §2.3.1.1: a pause is written as the break of the word before it, and the entry says when it cannot', async () => {
    const h = harness(itemWith(`<ssml:break time="500ms" strength="weak"/>`));
    selectAtom(h);
    const e = ssmlEntries(h.view, h.env, 0).find((x) => x.id === 'a11y.ssml.toData');
    expect(e?.disabled).toBeUndefined();
    e?.run();
    const xml = xmlOf(h);
    expect(xml).not.toContain('ssml:');
    const m = /<span data-ssml="([^"]*)">Drive<\/span>\s+now/.exec(xml);
    expect(JSON.parse((m?.[1] ?? '').replace(/&quot;/g, '"'))).toEqual({
      break: { time: '500ms', strength: 'weak' },
    });
    expect(await valid(xml)).toEqual([]);
    h.undo();
    expect(xmlOf(h)).toContain('<ssml:break');
    // no word before it
    const first = harness(
      parseItem(
        `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="${NS}" xmlns:ssml="${SSML}" identifier="i" title="t" time-dependent="false" xml:lang="en"><qti-item-body><p><ssml:break time="1s"/>Start</p></qti-item-body></qti-assessment-item>`,
      ),
    );
    selectAtom(first);
    expect(
      ssmlEntries(first.view, first.env, 0).find((x) => x.id === 'a11y.ssml.toData'),
    ).toMatchObject({ disabled: true, reasonKey: 'editor.ssml.reason.noWord' });
    // the word before it has a pause already
    const twice = harness(
      parseItem(
        `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="${NS}" xmlns:ssml="${SSML}" identifier="i" title="t" time-dependent="false" xml:lang="en"><qti-item-body><p>Go <span data-ssml="{&quot;break&quot;:{&quot;time&quot;:&quot;1s&quot;}}">now</span><ssml:break time="2s"/> again</p></qti-item-body></qti-assessment-item>`,
      ),
    );
    selectAtom(twice);
    expect(
      ssmlEntries(twice.view, twice.env, 0).find((x) => x.id === 'a11y.ssml.toData'),
    ).toMatchObject({ disabled: true, reasonKey: 'editor.ssml.reason.hasBreak' });
  });

  it('[external:ssml:s | external:ssml:p | external:ssml:speak | external:ssml:mark | external:ssml:audio] info§2.13.2: Remove the SSML markup keeps the words and nothing else', async () => {
    const h = harness(itemWith(`<ssml:s>km <ssml:emphasis>per</ssml:emphasis> hour</ssml:s>`));
    selectAtom(h);
    ssmlEntries(h.view, h.env, 0)
      .find((x) => x.id === 'a11y.ssml.unwrap')
      ?.run();
    const xml = xmlOf(h);
    expect(xml).not.toContain('ssml:');
    expect(xml).toContain('Drive km per hour now');
    expect(await valid(xml)).toEqual([]);
  });

  /** Remove the SSML markup on `inner`: the words stay, nothing of the markup, XSD-valid, one undo back. */
  async function unwrapKeepsWords(name: string, inner: string, words: string): Promise<void> {
    const h = harness(itemWith(inner));
    selectAtom(h);
    expect(ssmlElementAt(h.view.state)).toMatchObject({ name });
    const entry = ssmlEntries(h.view, h.env, 0).find((x) => x.id === 'a11y.ssml.unwrap');
    expect(entry?.disabled).toBeUndefined();
    entry?.run();
    const xml = xmlOf(h);
    expect(xml).not.toContain('ssml:');
    expect(xml).not.toMatch(/level=|gender=|name="x"/);
    expect(xml).toContain(words);
    expect(await valid(xml)).toEqual([]);
    h.undo();
    expect(xmlOf(h)).toContain(`<ssml:${name}`);
  }

  it('[external:ssml:emphasis] info§2.13.2: Remove the SSML markup unwraps emphasis with its attributes, keeps the words, is XSD-valid, and one undo brings it back', async () => {
    await unwrapKeepsWords(
      'emphasis',
      `<ssml:emphasis level="strong">km</ssml:emphasis>`,
      'Drive km now',
    );
  });

  it('[external:ssml:voice] info§2.13.2: Remove the SSML markup unwraps voice with its attributes, keeps the words, is XSD-valid, and one undo brings it back', async () => {
    await unwrapKeepsWords(
      'voice',
      `<ssml:voice name="x" gender="female">km</ssml:voice>`,
      'Drive km now',
    );
  });

  it('[external:ssml:emphasis | external:ssml:voice] info§2.13.2: removing nested markup keeps the words of the emphasis and of the voice inside it', async () => {
    await unwrapKeepsWords(
      'emphasis',
      `<ssml:emphasis>km <ssml:voice name="x">per</ssml:voice> hour</ssml:emphasis>`,
      'Drive km per hour now',
    );
  });

  it('[external:ssml:sub] info§2.13.2: SSML is the namespace the ASI schema imports (2001/10); an element in 2010/10 is not SSML', () => {
    expect(SSML_NAMESPACE).toBe('http://www.w3.org/2001/10/synthesis');
    const other = harness(
      parseItem(
        `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="${NS}" xmlns:x="http://www.w3.org/2010/10/synthesis" identifier="i" title="t" time-dependent="false" xml:lang="en"><qti-item-body><p>Drive <x:sub alias="a">km</x:sub> now</p></qti-item-body></qti-assessment-item>`,
      ),
    );
    selectAtom(other);
    expect(ssmlElementAt(other.view.state)).toBeNull();
    const same = harness(itemWith(sub));
    selectAtom(same);
    expect(ssmlElementAt(same.view.state)).not.toBeNull();
  });

  it('no entries when the selection is not an SSML element', () => {
    const h = harness(itemWith(sub));
    expect(ssmlEntries(h.view, h.env, 0)).toEqual([]);
  });

  it('[external:ssml:sub | external:ssml:s] info§2.13.2: the page shows the words of an SSML element as a dotted word with a name that says it is marked', () => {
    const mount = document.createElement('div');
    document.body.append(mount);
    const e = createPageEditor(mount, {
      item: itemWith(`${sub} and <ssml:s>one</ssml:s>`),
      t: (k, p) => (p ? `${k} ${JSON.stringify(p)}` : k),
      itemLanguage: 'en',
      label: 'x',
      describedBy: 'h',
      callbacks: {
        announce: () => undefined,
        status: () => undefined,
        onChange: () => undefined,
        onSelection: () => undefined,
        onPasteReport: () => undefined,
        requestDialog: () => undefined,
        requestBlockMenu: () => undefined,
        requestLeave: () => undefined,
      },
    });
    const atoms = [...e.view.dom.querySelectorAll<HTMLElement>('[data-ssml]')];
    expect(atoms.map((a) => a.dataset['ssml'])).toEqual(['sub', 's']);
    expect(atoms[0]?.textContent).toBe('km/h');
    expect(atoms[0]?.getAttribute('aria-label')).toBe(
      'editor.ssml.object {"name":"sub","words":"km/h"}',
    );
    expect(atoms[0]?.tabIndex).toBe(0);
    mount.remove();
  });
});
