// @vitest-environment jsdom
import { parseItem, parseXml, serializeItem } from '@qti3-editor/qti-model';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import {
  applyKeywordEmphasis,
  applyLanguage,
  applySsml,
  applySuppress,
  describeSpoken,
  otherPlaces,
  readAloudParts,
  readSsml,
  speechRange,
  speechStateOf,
  utterancesOf,
  withSsmlFunction,
  writeSsml,
} from '../../src/a11y/speech';
import { speechEntries } from '../../src/a11y/speechMenu';
import { writeItem } from '../../src/view/itemBridge';
import { runCommand } from '../../src/view/commands';
import { validateXsd } from '../helpers';
import { harness } from '../view-commands/harness';

const SSML_SPEC = 'data-ssml 1.0 §4.1, §2; info§5.20.10';
const SUPPRESS_SPEC = 'info§5.20.9, vocab§1.1.1.3';

function withText(text: string) {
  const h = harness();
  h.view.dispatch(h.view.state.tr.insertText(text, 1));
  return h;
}
const select = (h: ReturnType<typeof harness>, from: number, to = from) => {
  h.view.dispatch(h.view.state.tr.setSelection(TextSelection.create(h.view.state.doc, from, to)));
};
const xmlOf = (h: ReturnType<typeof harness>) => serializeItem(writeItem(h.item, h.view.state.doc));
const valid = async (xml: string) => {
  const r = (await validateXsd({ x: xml }))['x'];
  return r?.valid === true ? [] : (r?.errors ?? ['no result']);
};

describe(`data-ssml reading and writing (${SSML_SPEC})`, () => {
  const json = '{"sub":{"alias":"Speech Synthesis Markup Language"}}';
  const forms = [
    `<p xmlns="x"><span data-ssml='${json}'>SSML</span></p>`,
    `<p xmlns="x"><span data-ssml="{&quot;sub&quot;:{&quot;alias&quot;:&quot;Speech Synthesis Markup Language&quot;}}">SSML</span></p>`,
    `<p xmlns="x"><span data-ssml="{&#x00022;sub&#x00022;:{&#x00022;alias&#x00022;:&#x00022;Speech Synthesis Markup Language&#x00022;}}">SSML</span></p>`,
    `<p xmlns="x"><span data-ssml="{&#34;sub&#34;:{&#34;alias&#34;:&#34;Speech Synthesis Markup Language&#34;}}">SSML</span></p>`,
  ];
  it.each(forms)('reads all four escape forms to the same object (%#)', (src) => {
    const el = parseXml(src).root.children[0];
    const raw = el?.kind === 'element' ? el.attributes['data-ssml'] : undefined;
    expect(readSsml(raw)).toEqual({
      data: { sub: { alias: 'Speech Synthesis Markup Language' } },
      valid: true,
    });
  });

  it('keeps unknown keys and fields when one function changes (lossless)', () => {
    const data = { sub: { alias: 'a', future: 1 }, 'x-other': { y: true } };
    const next = withSsmlFunction(data, 'sub', { alias: 'b' });
    expect(next).toEqual({ sub: { alias: 'b', future: 1 }, 'x-other': { y: true } });
    expect(writeSsml(withSsmlFunction(next, 'sub', null))).toBe('{"x-other":{"y":true}}');
    expect(writeSsml({})).toBeNull();
  });

  it('reports a value that is not an object without turning it into something else', () => {
    expect(readSsml('not json').valid).toBe(false);
    expect(readSsml('[1]').valid).toBe(false);
    expect(readSsml(undefined)).toEqual({ data: {}, valid: true });
  });

  it('describes what a voice says: alias, pause, speed, phoneme', () => {
    const data = {
      sub: { alias: 'kilometres per hour' },
      break: { strength: 'x-strong' },
      prosody: { rate: 'x-slow' },
      phoneme: { ph: 'kɪˈlɒmɪtə', alphabet: 'ipa' },
    };
    const d = describeSpoken('km/h', data);
    expect(d.text).toBe('kilometres per hour');
    expect(d.notes.map((n) => n.kind).sort()).toEqual(['pause', 'phoneme', 'rate']);
  });
});

describe('pronunciation on the page (one transaction, same word elsewhere)', () => {
  it('[info§5.20.10] writes data-ssml in form 2, XSD-valid, for every strength of break', async () => {
    for (const strength of ['none', 'x-weak', 'weak', 'medium', 'strong', 'x-strong']) {
      const h = withText('Go to the park');
      const range = { from: 11, to: 15 };
      h.view.dispatch(applySsml(h.view.state, range, { break: { strength } }));
      const xml = xmlOf(h);
      expect(xml).toContain(
        `data-ssml="{&quot;break&quot;:{&quot;strength&quot;:&quot;${strength}&quot;}}"`,
      );
      expect(await valid(xml)).toEqual([]);
    }
  });

  it('sub, say-as, phoneme and prosody come out as the data-ssml model says', async () => {
    const h = withText('The km/h sign');
    const range = { from: 5, to: 9 };
    h.view.dispatch(
      applySsml(h.view.state, range, {
        sub: { alias: 'kilometres per hour' },
        'say-as': { 'interpret-as': 'characters' },
        phoneme: { ph: 'kɪˈlɒmɪtə', alphabet: 'ipa' },
        prosody: { rate: 'x-slow' },
        break: { time: '500ms' },
      }),
    );
    const xml = xmlOf(h);
    expect(xml).toContain('&quot;sub&quot;:{&quot;alias&quot;:&quot;kilometres per hour&quot;}');
    expect(await valid(xml)).toEqual([]);
    const state = speechStateOf(h.view.state.doc, range);
    expect(state.ssmlValid).toBe(true);
    expect(Object.keys(state.ssml).sort()).toEqual([
      'break',
      'phoneme',
      'prosody',
      'say-as',
      'sub',
    ]);
  });

  it('the same for the other places is one undo step', () => {
    const h = withText('km/h and again km/h, not km/hour');
    const range = { from: 1, to: 5 };
    const others = otherPlaces(h.view.state.doc, 'km/h', range);
    expect(others).toHaveLength(1);
    h.view.dispatch(applySsml(h.view.state, range, { sub: { alias: 'kph' } }, others));
    expect(xmlOf(h).match(/data-ssml=/g)).toHaveLength(2);
    h.undo();
    expect(xmlOf(h)).not.toContain('data-ssml');
  });

  it('changing the pronunciation again replaces it; removing it removes the span', () => {
    const h = withText('word');
    const range = { from: 1, to: 5 };
    h.view.dispatch(applySsml(h.view.state, range, { sub: { alias: 'a' } }));
    h.view.dispatch(applySsml(h.view.state, range, { sub: { alias: 'b' } }));
    expect(xmlOf(h).match(/<span/g)).toHaveLength(1);
    expect(xmlOf(h)).toContain('&quot;b&quot;');
    h.view.dispatch(applySsml(h.view.state, range, {}));
    expect(xmlOf(h)).not.toContain('<span');
  });
});

describe(`data-qti-suppress-tts (${SUPPRESS_SPEC})`, () => {
  it('writes the real values and removes the attribute for read aloud', async () => {
    for (const value of ['computer-read-aloud', 'screen-reader', 'all'] as const) {
      const h = withText('secret');
      h.view.dispatch(applySuppress(h.view.state, { from: 1, to: 7 }, value));
      const xml = xmlOf(h);
      expect(xml).toContain(`data-qti-suppress-tts="${value}"`);
      expect(await valid(xml)).toEqual([]);
      h.view.dispatch(applySuppress(h.view.state, { from: 1, to: 7 }, ''));
      expect(xmlOf(h)).not.toContain('suppress-tts');
    }
  });

  it('Don’t read aloud on a formula wraps the math in a span (ADR 0039), XSD-valid', async () => {
    const h = harness();
    runCommand(h.view, 'insert.formula', h.env, {
      mathml: '<math xmlns="http://www.w3.org/1998/Math/MathML"><mi>x</mi></math>',
    });
    let pos = -1;
    h.view.state.doc.descendants((n, p) => {
      if (n.type.name === 'math') pos = p;
    });
    expect(pos).toBeGreaterThan(-1);
    h.view.dispatch(h.view.state.tr.setSelection(NodeSelection.create(h.view.state.doc, pos)));
    const range = speechRange(h.view.state);
    expect(range?.formula).toBe(true);
    h.view.dispatch(applySuppress(h.view.state, { from: pos, to: pos + 1 }, 'computer-read-aloud'));
    const xml = xmlOf(h);
    expect(xml).toMatch(/<span data-qti-suppress-tts="computer-read-aloud"><math[^>]*>/);
    expect(xml).not.toMatch(/<math[^>]* data-qti-suppress-tts/);
    expect(await valid(xml)).toEqual([]);
  });
});

describe('key-word emphasis and language (vocab§1.1.1.1)', () => {
  it('writes the class qti-keyword-emphasis; the language comes from the author, never guessed', async () => {
    const h = withText('important word');
    h.view.dispatch(applyKeywordEmphasis(h.view.state, { from: 1, to: 10 }, true));
    h.view.dispatch(applyLanguage(h.view.state, { from: 11, to: 15 }, 'fr'));
    const xml = xmlOf(h);
    expect(xml).toContain('class="qti-keyword-emphasis"');
    expect(xml).toContain(' lang="fr"');
    expect(await valid(xml)).toEqual([]);
    h.view.dispatch(applyLanguage(h.view.state, { from: 11, to: 15 }, null));
    expect(xmlOf(h)).not.toMatch(/ lang=/);
  });
});

describe('Shift+F10 entries', () => {
  it('offers the four entries on the word under the caret', () => {
    const h = withText('Hello world');
    select(h, 3);
    const e = speechEntries(h.view, h.env, 0);
    expect(e.map((x) => x.id)).toEqual([
      'speech.sounds',
      'speech.dontRead',
      'speech.emphasise',
      'speech.language',
    ]);
    expect(e[0]?.params).toEqual({ text: 'Hello' });
  });

  it('adds the all-places entries when the word stands elsewhere, and Don’t read writes computer-read-aloud', () => {
    const h = withText('tide and tide');
    select(h, 1, 5);
    const e = speechEntries(h.view, h.env, 0);
    expect(e.map((x) => x.id)).toContain('speech.dontRead.all');
    e.find((x) => x.id === 'speech.dontRead.all')?.run();
    expect(xmlOf(h).match(/data-qti-suppress-tts="computer-read-aloud"/g)).toHaveLength(2);
    h.undo();
    expect(xmlOf(h)).not.toContain('suppress-tts');
  });

  it('opens the dialog with the range, and nothing is offered without words', () => {
    const h = withText('Hello world');
    select(h, 1, 6);
    speechEntries(h.view, h.env, 0)[0]?.run();
    expect(h.dialogs[0]).toEqual({ kind: 'speech', mode: 'sounds', from: 1, to: 6, text: 'Hello' });
    const empty = harness();
    expect(speechEntries(empty.view, empty.env, 0)).toEqual([]);
  });
});

describe(`Read aloud parts (${SUPPRESS_SPEC}, ${SSML_SPEC})`, () => {
  it('skips what a tool must not read, uses the alias and keeps screen readers apart', () => {
    const h = withText('Read km/h but not this');
    h.view.dispatch(
      applySsml(
        h.view.state,
        { from: 6, to: 10 },
        { sub: { alias: 'kilometres per hour' }, prosody: { rate: 'slow' } },
      ),
    );
    h.view.dispatch(applySuppress(h.view.state, { from: 15, to: 23 }, 'computer-read-aloud'));
    const tool = readAloudParts(h.view.state.doc, null, 'tool')[0];
    expect(tool?.say).toBe('Read kilometres per hour but');
    expect(
      utterancesOf(tool as NonNullable<typeof tool>).find((u) => u.text === 'kilometres per hour')
        ?.rate,
    ).toBe(0.75);
    const reader = readAloudParts(h.view.state.doc, null, 'reader')[0];
    expect(reader?.say).toBe('Read km/h but not this');
  });

  it('a block that is not read aloud is skipped as a whole', () => {
    const h = withText('Quiet');
    h.view.dispatch(
      h.view.state.tr.setNodeMarkup(0, undefined, {
        ...h.view.state.doc.child(0).attrs,
        data: { 'data-qti-suppress-tts': 'all' },
      }),
    );
    const part = readAloudParts(h.view.state.doc, null, 'reader')[0];
    expect(part?.skipped).toBe(true);
    expect(part?.say).toBe('');
  });
});

describe(`open and save keep data-ssml (${SSML_SPEC})`, () => {
  const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
  const value =
    '{&quot;sub&quot;:{&quot;alias&quot;:&quot;a&quot;},&quot;x-future&quot;:{&quot;k&quot;:1}}';
  const forms = [
    `data-ssml='{"sub":{"alias":"a"},"x-future":{"k":1}}'`,
    `data-ssml="${value}"`,
    `data-ssml="{&#x00022;sub&#x00022;:{&#x00022;alias&#x00022;:&#x00022;a&#x00022;},&#x00022;x-future&#x00022;:{&#x00022;k&#x00022;:1}}"`,
    `data-ssml="{&#34;sub&#34;:{&#34;alias&#34;:&#34;a&#34;},&#34;x-future&#34;:{&#34;k&#34;:1}}"`,
  ];
  it.each(forms)('reads form %# and writes form 2, with the unknown key kept', (attr) => {
    const src = `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false" xml:lang="en"><qti-item-body><p>x <span ${attr}>word</span></p></qti-item-body></qti-assessment-item>`;
    const h = harness(parseItem(src));
    const xml = xmlOf(h);
    expect(xml).toContain(`data-ssml="${value}"`);
  });
});
