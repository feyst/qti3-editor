// @vitest-environment jsdom
import { parseItem, serializeItem, type ItemDocument } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import {
  cardProblem,
  catalogOf,
  extSupportName,
  glossaryIdBase,
  readCatalogs,
  removeCard,
  setSpokenCard,
  spokenCardOf,
  uniqueCatalogId,
  upsertCard,
} from '../../src/a11y/catalog';
import {
  catalogBlockAt,
  catalogRefCount,
  catalogWordTarget,
  linkCatalogBlock,
  linkCatalogWords,
  otherWordPlaces,
  unlinkCatalog,
  wordOccurrences,
} from '../../src/a11y/catalogBody';
import { catalogEntries } from '../../src/a11y/catalogMenu';
import { writeItem } from '../../src/view/itemBridge';
import { validateXsd } from '../helpers';
import { harness } from '../view-commands/harness';

const CAT = 'info§5.26 to §5.29, §5.63; impl§3.7.10.2; spec-brief 1';

const valid = async (xml: string) => {
  const r = (await validateXsd({ x: xml }))['x'];
  return r?.valid === true ? [] : (r?.errors ?? ['no result']);
};

function setup(text = 'The average speed is not the speed. Average speed again.') {
  const h = harness();
  h.view.dispatch(h.view.state.tr.insertText(text, 1));
  const xml = () => serializeItem(writeItem(h.item, h.view.state.doc));
  /** The whole item as Save writes it, parsed back. */
  const item = (): ItemDocument => writeItem(h.item, h.view.state.doc);
  const select = (from: number, to = from) => {
    h.view.dispatch(h.view.state.tr.setSelection(TextSelection.create(h.view.state.doc, from, to)));
  };
  return { h, xml, item, select };
}

describe(`catalog model (${CAT})`, () => {
  it('[asi-3.0.1:qti-card] a glossary card makes qti-catalog-info, the catalog with its id and the card; XSD-valid', async () => {
    const { item } = setup();
    const next = upsertCard(item(), 'glossary-average-speed', {
      support: 'glossary-on-screen',
      text: 'How far you go in one hour.',
    });
    expect(next).not.toBeNull();
    const xml = serializeItem(next as ItemDocument);
    expect(xml).toContain('<qti-catalog-info>');
    expect(xml).toContain('<qti-catalog id="glossary-average-speed">');
    expect(xml).toContain('<qti-card support="glossary-on-screen">');
    expect(xml).toContain('<qti-html-content>How far you go in one hour.</qti-html-content>');
    // XSD order: the catalog comes after the body.
    expect(xml.indexOf('<qti-item-body')).toBeLessThan(xml.indexOf('<qti-catalog-info'));
    expect(await valid(xml)).toEqual([]);
  });

  it('[info§5.29 | asi-3.0.1] a catalog in a scored item is written after the body and before the response processing; XSD-valid', async () => {
    const scored = parseItem(
      `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" adaptive="false" time-dependent="false" xml:lang="en"><qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration><qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/><qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">Yes</qti-simple-choice><qti-simple-choice identifier="B">No</qti-simple-choice></qti-choice-interaction></qti-item-body><qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/></qti-assessment-item>`,
    );
    const xml = serializeItem(
      upsertCard(scored, 'glossary-yes', {
        support: 'glossary-on-screen',
        text: 'Agreed.',
      }) as ItemDocument,
    );
    const at = (tag: string): number => xml.indexOf(`<${tag}`);
    expect(at('qti-item-body')).toBeLessThan(at('qti-catalog-info'));
    expect(at('qti-catalog-info')).toBeLessThan(at('qti-response-processing'));
    expect(await valid(xml)).toEqual([]);
  });

  it('one card per support: the second write replaces it, a second support is added', () => {
    const { item } = setup();
    let it = upsertCard(item(), 'c', {
      support: 'glossary-on-screen',
      text: 'one',
    }) as ItemDocument;
    it = upsertCard(it, 'c', { support: 'glossary-on-screen', text: 'two' }) as ItemDocument;
    it = upsertCard(it, 'c', {
      support: 'keyword-translation',
      entries: [{ lang: 'es', isDefault: true, text: 'velocidad' }],
    }) as ItemDocument;
    const cat = catalogOf(it, 'c');
    expect(cat?.cards.map((c) => [c.support, c.text])).toEqual([
      ['glossary-on-screen', 'two'],
      ['keyword-translation', ''],
    ]);
    expect(cat?.cards[1]?.entries[0]).toMatchObject({
      lang: 'es',
      isDefault: true,
      text: 'velocidad',
    });
  });

  it('[asi-3.0.1:qti-card-entry] a translation card has one entry per language with xml:lang and default (CAT-02), XSD-valid', async () => {
    const { item } = setup();
    const it = upsertCard(item(), 'glossary-x', {
      support: 'keyword-translation',
      entries: [
        { lang: 'es', isDefault: true, text: 'velocidad media' },
        { lang: 'ar', isDefault: false, text: 'السرعة' },
      ],
    }) as ItemDocument;
    const xml = serializeItem(it);
    expect(xml).toMatch(
      /<qti-card-entry[^>]*default="true"[^>]*xml:lang="es"|<qti-card-entry[^>]*xml:lang="es"[^>]*default="true"/,
    );
    expect(xml).toContain('xml:lang="ar"');
    expect(xml.match(/default="true"/g)).toHaveLength(1);
    expect(await valid(xml)).toEqual([]);
  });

  it('refuses two defaults, a missing language, the same language twice, an empty card', () => {
    const e = (lang: string, isDefault: boolean, text = 'x') => ({ lang, isDefault, text });
    const card = (entries: ReturnType<typeof e>[]) => ({ support: 'keyword-translation', entries });
    expect(cardProblem(card([e('es', true), e('ar', true)]))).toBe('twoDefaults');
    expect(cardProblem(card([e('', false)]))).toBe('noLanguage');
    expect(cardProblem(card([e('es', false), e('ES', false)]))).toBe('sameLanguage');
    expect(cardProblem({ support: 'transcript', text: '  ' })).toBe('empty');
    expect(cardProblem({ support: 'sign-language', files: [], text: '' })).toBe('file');
    expect(
      cardProblem({ support: 'sign-language', files: [{ href: 'a.mp4', mimeType: '' }] }),
    ).toBe('mimeType');
    expect(cardProblem({ support: 'nonsense', text: 'x' })).toBe('support');
    expect(upsertCard(setup().item(), 'c', { support: 'nonsense', text: 'x' })).toBeNull();
  });

  it('a file card writes qti-file-href with its mime-type', async () => {
    const { item } = setup();
    const it = upsertCard(item(), 'alt-p1', {
      support: 'sign-language',
      files: [{ href: 'media/anna-ngt.mp4', mimeType: 'video/mp4' }],
    }) as ItemDocument;
    const xml = serializeItem(it);
    expect(xml).toContain(
      '<qti-file-href mime-type="video/mp4">media/anna-ngt.mp4</qti-file-href>',
    );
    expect(await valid(xml)).toEqual([]);
  });

  it('accepts all 15 supports and ext:name, refuses ext: with a bad name', () => {
    const { item } = setup();
    for (const s of [
      'additional-directions',
      'audio-description',
      'braille',
      'glossary-on-screen',
      'high-contrast',
      'keyboard-directions',
      'keyword-translation',
      'linguistic-guidance',
      'long-description',
      'sign-language',
      'simplified-language-portions',
      'simplified-graphics',
      'spoken',
      'tactile',
      'transcript',
      'ext:picture-symbols',
    ])
      expect(
        upsertCard(item(), 'c', {
          support: s,
          text: 'x',
          ...(s === 'sign-language' ? { files: [] } : {}),
        }),
      ).not.toBeNull();
    expect(cardProblem({ support: 'ext:bad name', text: 'x' })).toBe('support');
    expect(extSupportName('Picture symbols!')).toBe('ext:picture-symbols');
    expect(extSupportName('!!!')).toBe('');
    expect(item()).toBeDefined();
  });

  it('the last card gone removes the catalog, and the last catalog removes qti-catalog-info', () => {
    const { item } = setup();
    let it = upsertCard(item(), 'c', { support: 'glossary-on-screen', text: 'a' }) as ItemDocument;
    it = upsertCard(it, 'c', {
      support: 'keyword-translation',
      entries: [{ lang: 'es', isDefault: true, text: 'b' }],
    }) as ItemDocument;
    const one = removeCard(it, 'c', 'glossary-on-screen');
    expect(one.catalogGone).toBe(false);
    expect(readCatalogs(one.item)[0]?.cards).toHaveLength(1);
    const none = removeCard(one.item, 'c', 'keyword-translation');
    expect(none.catalogGone).toBe(true);
    expect(serializeItem(none.item)).not.toContain('qti-catalog');
  });

  it('keeps what it does not edit: data-* on an entry, rich HTML when the text is unchanged', () => {
    const base = parseItem(
      `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" time-dependent="false"><qti-item-body><p data-catalog-idref="c">x</p></qti-item-body><qti-catalog-info><qti-catalog id="c"><qti-card support="transcript"><qti-card-entry xml:lang="en" data-video-label="Anna" default="true"><qti-html-content>Hello <em>there</em></qti-html-content></qti-card-entry></qti-card></qti-catalog></qti-catalog-info></qti-assessment-item>`,
    );
    const card = catalogOf(base, 'c')?.cards[0];
    expect(card?.entries[0]).toMatchObject({
      rich: true,
      text: 'Hello there',
      data: { 'data-video-label': 'Anna' },
    });
    const it = upsertCard(base, 'c', {
      support: 'transcript',
      entries: [{ from: 0, lang: 'en', isDefault: true, text: 'Hello there' }],
    }) as ItemDocument;
    const xml = serializeItem(it);
    expect(xml).toContain('data-video-label="Anna"');
    expect(xml).toContain('<em>there</em>');
  });

  it('[asi-3.0.1:qti-card-entry/@data-* | asi-3.0.1:qti-html-content/@data-*] info§5.27.3 (data extension): data-* on an entry and on its text are read, kept when the text changes, and set from a list', async () => {
    const base = parseItem(
      `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" time-dependent="false"><qti-item-body><p data-catalog-idref="c">x</p></qti-item-body><qti-catalog-info><qti-catalog id="c"><qti-card support="keyword-translation"><qti-card-entry xml:lang="es" data-who="Anna" default="true"><qti-html-content xml:lang="es" data-tone="soft">hola</qti-html-content></qti-card-entry></qti-card></qti-catalog></qti-catalog-info></qti-assessment-item>`,
    );
    expect(catalogOf(base, 'c')?.cards[0]?.entries[0]).toMatchObject({
      data: { 'data-who': 'Anna' },
      contentData: { 'data-tone': 'soft' },
    });
    // the text changes: both lists stay
    const changed = serializeItem(
      upsertCard(base, 'c', {
        support: 'keyword-translation',
        entries: [{ from: 0, lang: 'es', isDefault: true, text: 'buenas' }],
      }) as ItemDocument,
    );
    expect(changed).toContain('data-who="Anna"');
    expect(changed).toMatch(/<qti-html-content [^>]*data-tone="soft"[^>]*>buenas</);
    // the lists are replaced when they are given
    const set = serializeItem(
      upsertCard(base, 'c', {
        support: 'keyword-translation',
        entries: [
          {
            from: 0,
            lang: 'es',
            isDefault: true,
            data: { 'data-who': 'Berta', 'data-new': '1' },
            contentData: {},
          },
        ],
      }) as ItemDocument,
    );
    expect(set).toContain('data-who="Berta"');
    expect(set).toContain('data-new="1"');
    expect(set).not.toContain('data-tone');
    expect((await validateXsd({ i: set })).i).toMatchObject({ valid: true });
  });

  it('[asi-3.0.1:qti-html-content/@xml:lang] info§5.63.1 (xml:lang): the language of the text of an entry is read and kept, also when the text changes through Translate; the language of the entry is set on the card entry', async () => {
    const base = parseItem(
      `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" time-dependent="false"><qti-item-body><p data-catalog-idref="c">x</p></qti-item-body><qti-catalog-info><qti-catalog id="c"><qti-card support="keyword-translation"><qti-card-entry xml:lang="de" default="true"><qti-html-content xml:lang="de">Durchschnitt</qti-html-content></qti-card-entry></qti-card></qti-catalog></qti-catalog-info></qti-assessment-item>`,
    );
    const entry = catalogOf(base, 'c')?.cards[0]?.entries[0];
    expect(entry).toMatchObject({ lang: 'de', text: 'Durchschnitt' });
    // as the Translate dialog writes it: from, language, default, text, and the data-* lists
    for (const text of ['Durchschnitt', 'Mittelwert']) {
      const xml = serializeItem(
        upsertCard(base, 'c', {
          support: 'keyword-translation',
          entries: [
            {
              from: 0,
              lang: 'de',
              isDefault: true,
              text,
              data: entry?.data ?? {},
              contentData: entry?.contentData ?? {},
            },
          ],
        }) as ItemDocument,
      );
      expect(xml).toMatch(/<qti-html-content [^>]*xml:lang="de"[^>]*>/);
      expect(xml).toContain(text);
      expect((await validateXsd({ i: xml })).i).toMatchObject({ valid: true });
    }
  });

  it('[impl:data-reading-type] impl§5.2.7.6: the card spoken is read by the computer voice or the screen reader, or by both; the choice is one entry with data-reading-type, and Both leaves it out', async () => {
    const base = parseItem(
      `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" time-dependent="false"><qti-item-body><p data-catalog-idref="c">x</p></qti-item-body><qti-catalog-info><qti-catalog id="c"><qti-card support="spoken"><qti-html-content>km per hour</qti-html-content></qti-card></qti-catalog></qti-catalog-info></qti-assessment-item>`,
    );
    expect(catalogOf(base, 'c')?.cards[0]).toMatchObject({ entries: [], text: 'km per hour' });
    for (const type of ['computer-read-aloud', 'screen-reader']) {
      const set = upsertCard(base, 'c', {
        support: 'spoken',
        entries: [{ lang: '', isDefault: false, text: 'km per hour', readingType: type }],
      }) as ItemDocument;
      const xml = serializeItem(set);
      expect(xml).toContain(`<qti-card-entry data-reading-type="${type}">`);
      expect(xml).not.toContain('xml:lang');
      expect(catalogOf(set, 'c')?.cards[0]?.entries[0]).toMatchObject({
        readingType: type,
        text: 'km per hour',
      });
      expect((await validateXsd({ i: xml })).i).toMatchObject({ valid: true });
      // the text changes: the choice stays (the dialog passes it); Both is a plain card again
      const kept = serializeItem(
        upsertCard(set, 'c', {
          support: 'spoken',
          entries: [{ from: 0, lang: '', isDefault: false, text: 'kilometres', readingType: type }],
        }) as ItemDocument,
      );
      expect(kept).toContain(`data-reading-type="${type}"`);
      const both = serializeItem(
        upsertCard(set, 'c', { support: 'spoken', text: 'kilometres' }) as ItemDocument,
      );
      expect(both).not.toContain('data-reading-type');
      expect(both).not.toContain('qti-card-entry');
      expect((await validateXsd({ i: both })).i).toMatchObject({ valid: true });
    }
  });

  it('one entry for each reader is allowed without a language; two entries for the same reader are not', () => {
    const two = {
      support: 'spoken',
      entries: [
        { lang: '', isDefault: false, text: 'a', readingType: 'computer-read-aloud' },
        { lang: '', isDefault: false, text: 'b', readingType: 'screen-reader' },
      ],
    };
    expect(cardProblem(two)).toBeNull();
    expect(
      cardProblem({
        support: 'spoken',
        entries: [two.entries[0] as never, { ...two.entries[0], text: 'c' } as never],
      }),
    ).toBe('sameLanguage');
    expect(
      cardProblem({
        support: 'spoken',
        entries: [
          { lang: '', isDefault: false, text: 'a' },
          { lang: '', isDefault: false, text: 'b' },
        ],
      }),
    ).toBe('noLanguage');
  });

  it('ids are valid and unique, also against ids in the body', () => {
    const { item } = setup();
    expect(glossaryIdBase('Average Speed')).toBe('glossary-average-speed');
    expect(glossaryIdBase('الخط')).toBe('glossary-term');
    let it = upsertCard(item(), 'glossary-term', {
      support: 'transcript',
      text: 'x',
    }) as ItemDocument;
    expect(uniqueCatalogId(it, 'glossary-term')).toBe('glossary-term-2');
    expect(uniqueCatalogId(it, '1abc')).toBe('c-1abc');
    it = item();
    expect(uniqueCatalogId(it, 'a b')).toBe('a-b');
  });

  it('spoken card: set, read back, remove; the catalog is gone with its last card', () => {
    const { item } = setup();
    const { item: it } = setSpokenCard(item(), 'spoken-1', 'v equals s over t', 'en');
    expect(spokenCardOf(it, 'spoken-1')).toEqual({ text: 'v equals s over t', lang: 'en' });
    expect(spokenCardOf(it, 'nope')).toBeNull();
    const gone = setSpokenCard(it, 'spoken-1', '  ');
    expect(gone.catalogGone).toBe(true);
    expect(spokenCardOf(gone.item, 'spoken-1')).toBeNull();
  });
});

describe(`catalog in the body (${CAT})`, () => {
  it('the word under the cursor, trimmed, and the selected words', () => {
    const { h, select } = setup('The average speed, is fine.');
    select(7); // inside "average"
    const w = catalogWordTarget(h.view.state);
    expect(w?.text).toBe('average');
    select(5, 18); // "average speed" with a space before: trimmed
    expect(catalogWordTarget(h.view.state)?.text).toBe('average speed');
    select(1, 1); // at the start: the word "The"
    expect(catalogWordTarget(h.view.state)?.text).toBe('The');
  });

  it('a glossary word writes data-catalog-idref on one span for every place, one catalog (impl§3.7.10.2)', async () => {
    const { h, xml, item, select } = setup();
    select(5, 18);
    const w = catalogWordTarget(h.view.state);
    expect(w).not.toBeNull();
    if (!w) return;
    const places = otherWordPlaces(h.view.state.doc, w);
    expect(places).toHaveLength(1);
    const it = upsertCard(item(), 'glossary-average-speed', {
      support: 'glossary-on-screen',
      text: 'How far you go in one hour.',
    }) as ItemDocument;
    h.item = it;
    const n = linkCatalogWords(h.view, [w, ...places], 'glossary-average-speed');
    expect(n).toBe(2);
    const out = xml();
    expect(out.match(/<span data-catalog-idref="glossary-average-speed">/g)).toHaveLength(2);
    expect(out.match(/<qti-catalog /g)).toHaveLength(1);
    expect(catalogRefCount(h.view.state.doc, 'glossary-average-speed')).toBe(2);
    expect(await valid(out)).toEqual([]);
    // One undo step takes both back.
    h.undo();
    expect(xml()).not.toContain('data-catalog-idref');
  });

  it('removing the catalog takes every reference away, the span keeps other attributes', () => {
    const { h, select, xml } = setup('Say km/h twice: km/h.');
    select(5, 9);
    const w = catalogWordTarget(h.view.state);
    if (!w) throw new Error('no word');
    linkCatalogWords(h.view, [w], 'c1');
    expect(catalogRefCount(h.view.state.doc, 'c1')).toBe(1);
    expect(unlinkCatalog(h.view, 'c1')).toBe(1);
    expect(xml()).not.toContain('data-catalog-idref');
    expect(xml()).not.toContain('<span');
  });

  it('finds whole words only, any case, also with a slash', () => {
    const { h } = setup('speeding Speed speed km/h and KM/H');
    expect(wordOccurrences(h.view.state.doc, 'speed')).toHaveLength(2);
    expect(wordOccurrences(h.view.state.doc, 'km/h')).toHaveLength(2);
  });

  it('a block (alinea) gets data-catalog-idref on the p; alt-p<n> is proposed', async () => {
    const { h, xml, item } = setup();
    const block = catalogBlockAt(h.view.state.doc, 0);
    expect(block).toMatchObject({ type: 'paragraph', n: 1, idBase: 'alt-p1', idref: null });
    h.item = upsertCard(item(), 'alt-p1', {
      support: 'sign-language',
      files: [{ href: 'media/a.mp4', mimeType: 'video/mp4' }],
    }) as ItemDocument;
    expect(linkCatalogBlock(h.view, 0, 'alt-p1')).toBe(true);
    expect(xml()).toMatch(/<p data-catalog-idref="alt-p1">/);
    expect(await valid(xml())).toEqual([]);
    expect(linkCatalogBlock(h.view, 0, null)).toBe(true);
    expect(xml()).not.toContain('data-catalog-idref');
  });

  it('the catalog and a reference survive open and save', () => {
    const { h, xml, item, select } = setup();
    select(5, 18);
    const w = catalogWordTarget(h.view.state);
    if (!w) throw new Error('no word');
    h.item = upsertCard(item(), 'g', { support: 'glossary-on-screen', text: 'd' }) as ItemDocument;
    linkCatalogWords(h.view, [w], 'g');
    const once = xml();
    expect(serializeItem(parseItem(once))).toBe(once);
  });
});

describe(`Shift+F10 entries (${CAT})`, () => {
  it('words selected: glossary, translate and alternatives; each opens the catalog dialog', () => {
    const { h, select } = setup();
    select(5, 18);
    const entries = catalogEntries(h.view, h.env, 0);
    expect(entries.map((e) => e.id)).toEqual([
      'a11y.glossary',
      'a11y.translate',
      'a11y.alternatives',
    ]);
    expect(entries[2]?.params).toEqual({ name: 'editor.catalog.block.paragraph {"n":1}' });
    entries[0]?.run();
    entries[1]?.run();
    entries[2]?.run();
    expect(h.dialogs.map((d) => (d as { mode: string }).mode)).toEqual([
      'glossary',
      'translate',
      'alternative',
    ]);
  });

  it('no words under the cursor: only the alternatives of the paragraph', () => {
    const { h, select } = setup('   ');
    select(2);
    expect(catalogEntries(h.view, h.env, 0).map((e) => e.id)).toEqual(['a11y.alternatives']);
  });

  it('says edit when the word already has a glossary card', () => {
    const { h, item, select } = setup();
    select(5, 18);
    const w = catalogWordTarget(h.view.state);
    if (!w) throw new Error('no word');
    h.item = upsertCard(item(), 'g', { support: 'glossary-on-screen', text: 'd' }) as ItemDocument;
    linkCatalogWords(h.view, [w], 'g');
    const env = { ...h.env, item: () => writeItem(h.item, h.view.state.doc) };
    select(7);
    const entries = catalogEntries(h.view, env, 0);
    expect(entries[0]?.labelKey).toBe('editor.catalog.menu.glossaryEdit');
    expect(entries[1]?.labelKey).toBe('editor.catalog.menu.translate');
  });
});
