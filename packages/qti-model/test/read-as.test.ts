import { describe, expect, it } from 'vitest';
import {
  parseDocument,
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

describe('readAs: formulas and the spoken card (ADR 0043 nr. 4)', () => {
  const math = (attrs = ''): string =>
    `<p>water <m:math ${attrs} alttext="water formula"><m:mi>H</m:mi><m:mn>2</m:mn><m:mi>O</m:mi></m:math></p>`;

  it('[info§5.28] a spoken card wins over alttext, alttext over the tokens; not for a screen reader', () => {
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
    ).toBe('water water formula');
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
