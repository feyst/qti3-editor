import { describe, expect, it } from 'vitest';
import {
  parseDocument,
  parsePath,
  resolvePath,
  QTI_ASI_NAMESPACE,
  readAs,
  readAsMessagesEn,
  suppressConflicts,
  rp,
} from '../src';

const NS = QTI_ASI_NAMESPACE;
const MML = 'http://www.w3.org/1998/Math/MathML';

const item = (body: string, catalog = '', extra = ''): ReturnType<typeof parseDocument>['root'] =>
  parseDocument(
    `<qti-assessment-item xmlns="${NS}" xmlns:m="${MML}" identifier="i" title="t" time-dependent="false" xml:lang="en">
      ${extra}<qti-item-body>${body}</qti-item-body>${catalog}</qti-assessment-item>`,
  ).root;

const CATALOG = `<qti-catalog-info>
  <qti-catalog id="c1">
    <qti-card support="glossary-on-screen"><qti-card-entry xml:lang="en" default="true"><qti-html-content>A big word</qti-html-content></qti-card-entry><qti-card-entry xml:lang="nl"><qti-html-content>Een groot woord</qti-html-content></qti-card-entry></qti-card>
    <qti-card support="sign-language"><qti-card-entry xml:lang="en"><qti-file-href>sign.mp4</qti-file-href></qti-card-entry></qti-card>
    <qti-card support="spoken"><qti-card-entry xml:lang="en"><qti-html-content>H two O</qti-html-content></qti-card-entry></qti-card>
  </qti-catalog>
</qti-catalog-info>`;

const speak = (body: string, opts = {}, cat = ''): string =>
  readAs(item(body, cat), { reader: 'computer-read-aloud', ...opts })
    .blocks.map((b) => b.spoken)
    .join('|');

describe('readAs: reading aloud (info§5.20.9, info§5.20.10 data-ssml)', () => {
  it('[info§5.20.10] data-ssml is read in all four notations', () => {
    const forms = [
      `data-ssml='{"sub":{"alias":"Speech Synthesis"}}'`,
      `data-ssml="{&quot;sub&quot;:{&quot;alias&quot;:&quot;Speech Synthesis&quot;}}"`,
      `data-ssml="{&#x00022;sub&#x00022;:{&#x00022;alias&#x00022;:&#x00022;Speech Synthesis&#x00022;}}"`,
      `data-ssml="{&#34;sub&#34;:{&#34;alias&#34;:&#34;Speech Synthesis&#34;}}"`,
    ];
    for (const f of forms)
      expect(speak(`<p>say <span ${f}>SSML</span> now</p>`)).toBe('say Speech Synthesis now');
  });

  it('[info§5.20.10] say-as characters spells the word, break adds a pause, invalid JSON is ignored', () => {
    expect(
      speak(`<p><span data-ssml='{"say-as":{"interpret-as":"characters"}}'>NASA</span></p>`),
    ).toBe('N A S A');
    const r = readAs(item(`<p>a<span data-ssml='{"break":{"strength":"strong"}}'>b</span></p>`), {
      reader: 'computer-read-aloud',
    });
    expect(r.blocks[0]?.spoken).toBe('ab …');
    expect(r.changes.some((c) => c.code === 'readas.pause')).toBe(true);
    expect(speak(`<p><span data-ssml='{nope'>x</span></p>`)).toBe('x');
  });

  it('[info§5.20.9] suppression: computer-read-aloud skips for that voice, a screen reader still reads; all skips both', () => {
    const body = `<p data-qti-suppress-tts="computer-read-aloud">one</p><p data-qti-suppress-tts="screen-reader">two</p><p data-qti-suppress-tts="all">three</p><p>four</p>`;
    const say = (reader: 'computer-read-aloud' | 'screen-reader'): string[] =>
      readAs(item(body), { reader }).blocks.map((b) => b.spoken);
    expect(say('computer-read-aloud')).toEqual(['', 'two', '', 'four']);
    expect(say('screen-reader')).toEqual(['one', '', '', 'four']);
    const r = readAs(item(body), { reader: 'computer-read-aloud' });
    expect(r.blocks.map((b) => b.quietBlock)).toEqual([true, false, true, false]);
  });

  it('[info§5.20.9] a suppressed parent keeps its children quiet; only the part is reported quiet', () => {
    const r = readAs(
      item(`<div>keep <span data-qti-suppress-tts="all">skip <b>deep</b></span> end</div>`),
      { reader: 'screen-reader' },
    );
    expect(r.blocks[0]?.spoken).toBe('keep end');
    expect(r.blocks[0]?.quiet).toEqual(['skip deep']);
  });

  it('[info§5.20.9] suppression is inherited: a child contradicts when it does not cover what the ancestors suppress', () => {
    const root = item(
      `<div data-qti-suppress-tts="all"><p data-qti-suppress-tts="screen-reader">a</p><p data-qti-suppress-tts="all">b</p><p>c</p></div>`,
    );
    expect(suppressConflicts(root).map((c) => [c.value, c.ancestorValue])).toEqual([
      ['screen-reader', 'all'],
    ]);
    expect(suppressConflicts(item(`<p data-qti-suppress-tts="all">x</p>`))).toEqual([]);
    // all under one reader is a refinement; one reader under another contradicts
    expect(
      suppressConflicts(
        item(
          `<div data-qti-suppress-tts="screen-reader"><p data-qti-suppress-tts="all">a</p></div>`,
        ),
      ),
    ).toEqual([]);
    expect(
      suppressConflicts(
        item(
          `<div data-qti-suppress-tts="screen-reader"><p data-qti-suppress-tts="computer-read-aloud">a</p></div>`,
        ),
      ).map((c) => [c.value, c.ancestorValue]),
    ).toEqual([['computer-read-aloud', 'screen-reader']]);
    // the nearest ancestor does not save the innermost: reader > all > other reader
    expect(
      suppressConflicts(
        item(
          `<div data-qti-suppress-tts="computer-read-aloud"><div data-qti-suppress-tts="all"><p data-qti-suppress-tts="screen-reader">a</p></div></div>`,
        ),
      ).map((c) => [c.value, c.ancestorValue]),
    ).toEqual([['screen-reader', 'all']]);
  });

  it('[info§5.20.9 | impl§3.7.10] images read their alt text; without alt they are skipped', () => {
    const r = readAs(item(`<p>see <img src="a.png" alt="a cat"/> and <img src="b.png"/></p>`), {
      reader: 'screen-reader',
    });
    expect(r.blocks[0]?.spoken).toBe('see a cat and');
    expect(r.changes.some((c) => c.code === 'readas.image-skipped')).toBe(true);
  });
});

describe('readAs: segments with rate and pauses (data-ssml prosody, break)', () => {
  it('[info§5.20.10] prosody rate applies to the text inside; break is a pause segment; spoken stays the flat text', () => {
    const r = readAs(
      item(
        `<p>one <span data-ssml='{"prosody":{"rate":"slow"}}'>two <b>three</b></span> four<span data-ssml='{"break":{"strength":"strong","time":"500ms"}}'> five</span> six</p>`,
      ),
      { reader: 'computer-read-aloud' },
    );
    const b = r.blocks[0];
    expect(b?.segments).toEqual([
      { kind: 'text', text: 'one ' },
      { kind: 'text', text: 'two three', rate: 'slow' },
      { kind: 'text', text: ' four five' },
      { kind: 'pause', strength: 'strong', time: '500ms' },
      { kind: 'text', text: ' six' },
    ]);
    expect(b?.spoken).toBe('one two three four five … six');
  });

  it('[info§5.20.10] phoneme goes with its text; a block without a reader has no segments', () => {
    const r = readAs(
      item(
        `<p>say <span data-ssml='{"phoneme":{"ph":"təˈmɑːtoʊ","alphabet":"ipa"}}'>tomato</span></p>`,
      ),
      {
        reader: 'screen-reader',
      },
    );
    expect(r.blocks[0]?.segments).toEqual([
      { kind: 'text', text: 'say ' },
      { kind: 'text', text: 'tomato', phoneme: { ph: 'təˈmɑːtoʊ', alphabet: 'ipa' } },
    ]);
    expect(readAs(item(`<p>x</p>`)).blocks[0]?.segments).toEqual([]);
  });
});

describe('readAs: aria-label and aria-hidden for a screen reader', () => {
  const body = `<p>Points <span aria-label="A, ">A</span> and <span aria-hidden="true">hidden</span>P</p>`;

  it('[info§5.2.5 | info§5.2.11] a screen reader says the aria-label instead of the content and skips aria-hidden; the computer voice reads the text', () => {
    const sr = readAs(item(body), { reader: 'screen-reader' });
    expect(sr.blocks[0]?.spoken).toBe('Points A, and P');
    expect(sr.changes.map((c) => c.code)).toEqual(['readas.aria-label', 'readas.not-read']);
    expect(speak(body)).toBe('Points A and hiddenP');
  });

  it('[info§5.2.5] aria-label on a formula wins over alttext; a spoken card still wins over aria-label', () => {
    const m = `<p><m:math aria-label="the label" alttext="the alttext"><m:mi>x</m:mi></m:math></p>`;
    expect(readAs(item(m), { reader: 'screen-reader' }).blocks[0]?.spoken).toBe('the label');
    expect(speak(m)).toBe('the alttext');
  });
});

describe('readAs: formulas and the spoken card (ADR 0043 nr. 4)', () => {
  const math = (attrs = ''): string =>
    `<p>water <m:math ${attrs} alttext="water formula"><m:mi>H</m:mi><m:mn>2</m:mn><m:mi>O</m:mi></m:math></p>`;

  it('[info§5.28] a spoken card wins over alttext, alttext over the tokens; a card whose entry has no reading-type is for every reader (ADR 0039)', () => {
    const cat = CATALOG;
    expect(speak(math('data-catalog-idref="c1"'), { supports: ['spoken'] }, cat)).toBe(
      'water H two O',
    );
    expect(speak(math('data-catalog-idref="c1"'), { supports: [] }, cat)).toBe(
      'water water formula',
    );
    expect(
      readAs(item(math('data-catalog-idref="c1"'), cat), {
        reader: 'screen-reader',
        supports: ['spoken'],
      }).blocks[0]?.spoken,
    ).toBe('water H two O');
    expect(speak(`<p><m:math><m:mi>x</m:mi><m:mo>+</m:mo><m:mn>1</m:mn></m:math></p>`)).toBe('x+1');
  });

  it('[info§5.28] a spoken card on a word replaces the word for the voice', () => {
    const r = readAs(item(`<p>drink <span data-catalog-idref="c1">H2O</span></p>`, CATALOG), {
      reader: 'computer-read-aloud',
      supports: ['spoken'],
    });
    expect(r.blocks[0]?.spoken).toBe('drink H two O');
  });
});

describe('readAs: reading-type of a card entry (impl§5.1.1)', () => {
  const cat = `<qti-catalog-info><qti-catalog id="c1"><qti-card support="spoken">
    <qti-card-entry data-reading-type="computer-read-aloud"><qti-html-content>for the voice</qti-html-content></qti-card-entry>
  </qti-card></qti-catalog></qti-catalog-info>`;
  const body = `<p data-catalog-idref="c1">written</p>`;

  it('[impl§5.1.1] an entry with data-reading-type is for that reader only; a catalog in a rubric block is found', () => {
    expect(speak(body, { supports: ['spoken'] }, cat)).toBe('for the voice');
    const sr = readAs(item(body, cat), { reader: 'screen-reader', supports: ['spoken'] });
    expect(sr.blocks[0]?.spoken).toBe('written');
    expect(sr.blocks[0]?.cards).toEqual([]);
    const rubric = item(
      `<qti-rubric-block view="candidate"><qti-content-body><p data-catalog-idref="c1">written</p></qti-content-body>${cat}</qti-rubric-block>`,
    );
    expect(
      readAs(rubric, { reader: 'computer-read-aloud', supports: ['spoken'] }).blocks[0]?.spoken,
    ).toBe('for the voice');
  });
});

describe('readAs: supports and the catalog (info§5.20.8, info§5.28)', () => {
  const body = `<p data-catalog-idref="c1">Hello <span data-catalog-idref="c1" class="qti-keyword-emphasis">word</span></p><p>plain</p>`;

  it("only cards of the student's supports apply; the entry follows lang, then default", () => {
    const r = readAs(item(body, CATALOG), { supports: ['glossary-on-screen', 'sign-language'] });
    expect(r.blocks[0]?.cards.map((c) => [c.support, c.word, c.text || c.file])).toEqual([
      ['glossary-on-screen', '', 'A big word'],
      ['sign-language', '', 'sign.mp4'],
      ['glossary-on-screen', 'word', 'A big word'],
      ['sign-language', 'word', 'sign.mp4'],
    ]);
    expect(r.blocks[1]?.cards).toEqual([]);
    const nl = readAs(item(body, CATALOG), { supports: ['glossary-on-screen'], lang: 'nl' });
    expect(nl.blocks[0]?.cards[0]?.text).toBe('Een groot woord');
    expect(readAs(item(body, CATALOG), { supports: [] }).blocks[0]?.cards).toEqual([]);
  });

  it('without a reader there is no voice; keyword emphasis and tools are reported on request', () => {
    const r = readAs(
      item(
        body,
        CATALOG,
        `<qti-companion-materials-info><qti-calculator><qti-calculator-type>basic</qti-calculator-type></qti-calculator></qti-companion-materials-info>`,
      ),
      { keywordEmphasis: true, tools: true },
    );
    expect(r.blocks.every((b) => b.spoken === '')).toBe(true);
    expect(r.changes.some((c) => c.code === 'readas.emphasis')).toBe(true);
    expect(r.tools).toEqual([{ kind: 'calculator', detail: 'basic' }]);
    expect(readAs(item(body, CATALOG)).changes).toEqual([]);
  });

  it('every readas code has an English text', () => {
    const r = readAs(item(body, CATALOG), { supports: ['sign-language'], keywordEmphasis: true });
    for (const c of r.changes) expect(readAsMessagesEn[c.code], c.code).toBeDefined();
    expect(
      rp.formatModelMessage({ code: 'readas.pause', params: { word: 'x' } }, readAsMessagesEn),
    ).toBe('A pause after "x".');
  });
});

describe('readAs: stable path per change (ADR 0052, preview marks the block)', () => {
  const doc = parseDocument(
    `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false" xml:lang="en">
      <qti-item-body><p>One</p><p>Two <span data-ssml='{"sub":{"alias":"Speech"}}'>SSML</span> <span data-qti-suppress-tts="computer-read-aloud">quiet</span></p></qti-item-body></qti-assessment-item>`,
  );
  const result = readAs(doc.root, { reader: 'computer-read-aloud' });

  it('[info§5.20.10] the path of a change is the element of the word, blockPath the block; block stays', () => {
    const sub = result.changes.find((c) => c.code === 'readas.say-sub');
    expect(sub).toMatchObject({
      block: 1,
      path: '/qti-assessment-item[1]/qti-item-body[1]/p[2]/span[1]',
      blockPath: '/qti-assessment-item[1]/qti-item-body[1]/p[2]',
    });
    const quiet = result.changes.find((c) => c.code === 'readas.not-read');
    expect(quiet?.path).toBe('/qti-assessment-item[1]/qti-item-body[1]/p[2]/span[2]');
    expect(result.blocks.map((b) => b.path)).toEqual([
      '/qti-assessment-item[1]/qti-item-body[1]/p[1]',
      '/qti-assessment-item[1]/qti-item-body[1]/p[2]',
    ]);
  });

  it('[info§5.20.10] every path resolves back to the element with resolvePath', () => {
    for (const c of result.changes) {
      const p = parsePath(c.path);
      expect(p, c.code).toBeDefined();
      if (p) expect(resolvePath(doc, p), c.code).toBeDefined();
    }
  });

  it('a change for a block keeps its path when a block is added before it', () => {
    const more = parseDocument(
      `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false" xml:lang="en">
        <qti-item-body><p>New</p><p>One</p><p>Two <span data-ssml='{"sub":{"alias":"Speech"}}'>SSML</span></p></qti-item-body></qti-assessment-item>`,
    );
    const r = readAs(more.root, { reader: 'computer-read-aloud' });
    expect(r.changes[0]?.block).toBe(2);
    expect(r.changes[0]?.blockPath).toBe('/qti-assessment-item[1]/qti-item-body[1]/p[3]');
  });
});

describe('readAs: the language of the text of a card (info§5.63.1 xml:lang)', () => {
  const body = `<p data-catalog-idref="c1">Hello</p>`;
  const textLang = (card: string) =>
    readAs(
      item(
        body,
        `<qti-catalog-info><qti-catalog id="c1"><qti-card support="linguistic-guidance">${card}</qti-card></qti-catalog></qti-catalog-info>`,
      ),
      { supports: ['linguistic-guidance'] },
    ).blocks[0]?.cards[0]?.textLang;

  it('[info§5.63.1 | asi-3.0.1:qti-html-content/@xml:lang] the text says it itself, else the entry, else the card', () => {
    expect(textLang('<qti-html-content xml:lang="fr">x</qti-html-content>')).toBe('fr');
    expect(
      textLang(
        '<qti-card-entry default="true" xml:lang="es"><qti-html-content xml:lang="es-MX">x</qti-html-content></qti-card-entry>',
      ),
    ).toBe('es-MX');
    expect(
      textLang(
        '<qti-card-entry default="true" xml:lang="es"><qti-html-content>x</qti-html-content></qti-card-entry>',
      ),
    ).toBe('es');
    expect(textLang('<qti-html-content>x</qti-html-content>')).toBe('');
  });
});

describe('readAs: the voice says which language a spoken card is in (info§5.63.1)', () => {
  it('[info§5.63.1 | info§5.28] the words of a spoken card are a segment with its language', () => {
    const r = readAs(
      item(
        `<p>Go <span data-catalog-idref="c1">fast</span> now</p>`,
        `<qti-catalog-info><qti-catalog id="c1"><qti-card support="spoken"><qti-html-content xml:lang="nl">snel</qti-html-content></qti-card></qti-catalog></qti-catalog-info>`,
      ),
      { reader: 'computer-read-aloud', supports: ['spoken'] },
    );
    const said = (r.blocks[0]?.segments ?? []).flatMap((s) =>
      s.kind === 'text' ? [[s.text.trim(), s.lang ?? '']] : [],
    );
    expect(said).toEqual([
      ['Go', ''],
      ['snel', 'nl'],
      ['now', ''],
    ]);
  });
});
