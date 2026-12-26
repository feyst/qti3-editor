// @vitest-environment jsdom
import { parseItem } from '@qti3-editor/qti-model';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { setSpeechMargin, utterancesOfSegments, voiceBlocks } from '../../src/a11y/speech';
import type { Situation } from '../../src/page/show';
import { createPageEditor } from '../../src/view/createPageEditor';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const ssml =
  '{&quot;sub&quot;:{&quot;alias&quot;:&quot;kilometres per hour&quot;},&quot;prosody&quot;:{&quot;rate&quot;:&quot;slow&quot;}}';
const src = `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false" xml:lang="en"><qti-item-body><p>Drive <span data-ssml="${ssml}">km/h</span><span data-ssml="{&quot;break&quot;:{&quot;time&quot;:&quot;500ms&quot;}}"> now</span> end</p><p data-qti-suppress-tts="all">Quiet</p></qti-item-body></qti-assessment-item>`;

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});

const mounts: HTMLElement[] = [];
afterEach(() => {
  for (const m of mounts.splice(0)) m.remove();
});

function editor(
  situation?: Situation,
  xml = src,
  leave: (direction: 1 | -1) => void = () => undefined,
) {
  const mount = document.createElement('div');
  document.body.append(mount);
  mounts.push(mount);
  return createPageEditor(mount, {
    item: parseItem(xml),
    t: (k, p) => (p ? `${k} ${JSON.stringify(p)}` : k),
    itemLanguage: 'en',
    label: 'x',
    describedBy: 'h',
    ...(situation ? { situation } : {}),
    callbacks: {
      announce: () => undefined,
      status: () => undefined,
      onChange: () => undefined,
      onSelection: () => undefined,
      onPasteReport: () => undefined,
      requestDialog: () => undefined,
      requestBlockMenu: () => undefined,
      requestLeave: leave,
    },
  });
}

describe('voice per block (readAs, ADR 0043)', () => {
  it('gives rate and pauses to the browser voice from the segments', () => {
    const item = editor().currentItem();
    const [first] = voiceBlocks(item, 'tool');
    expect(first?.spoken).toContain('kilometres per hour');
    const u = utterancesOfSegments(first?.segments ?? []);
    expect(u.find((x) => x.text === 'kilometres per hour')?.rate).toBe(0.75);
    // readAs puts the pause after the text it belongs to.
    expect(u.find((x) => x.text === 'end')?.pauseBefore).toBe(500);
  });
});

describe('The voice reads … in the margin', () => {
  it('is off until switched on, then one note per block, quiet blocks say so', () => {
    const e = editor();
    expect(e.view.dom.querySelectorAll('.qe-voice')).toHaveLength(0);
    setSpeechMargin(e.view, 'tool');
    const notes = [...e.view.dom.querySelectorAll('.qe-voice')];
    expect(notes).toHaveLength(2);
    expect(notes[0]?.textContent).toContain('editor.speech.voice.reads');
    expect(notes[0]?.textContent).toContain('kilometres per hour');
    expect(notes[1]?.textContent).toContain('editor.speech.voice.quiet');
    expect(notes[0]?.querySelector('.qe-voice-text')?.getAttribute('aria-hidden')).toBe('true');
    setSpeechMargin(e.view, null);
    expect(e.view.dom.querySelectorAll('.qe-voice')).toHaveLength(0);
  });

  it('does not change the document', () => {
    const e = editor();
    const before = e.view.state.doc;
    setSpeechMargin(e.view, 'reader');
    expect(e.view.state.doc.eq(before)).toBe(true);
  });
});

describe('Read aloud per block in the student view of the page', () => {
  it('is a button per readable block when the browser has a voice, and none for quiet blocks', () => {
    const spoken: string[] = [];
    class Utter {
      text: string;
      rate = 1;
      lang = '';
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(t: string) {
        this.text = t;
      }
    }
    Object.assign(window, {
      SpeechSynthesisUtterance: Utter,
      speechSynthesis: { speak: (u: Utter) => spoken.push(u.text), cancel: () => undefined },
    });
    try {
      const e = editor({
        kind: 'student',
        key: 'student',
        state: 'unanswered' as never,
        question: null,
      });
      const buttons = [...e.view.dom.querySelectorAll<HTMLButtonElement>('.qe-readblock')];
      expect(buttons).toHaveLength(1);
      expect(buttons[0]?.getAttribute('aria-label')).toContain('kilometres per hour');
      buttons[0]?.click();
      expect(spoken[0]).toBe('Drive');
    } finally {
      Reflect.deleteProperty(window, 'speechSynthesis');
      Reflect.deleteProperty(window, 'SpeechSynthesisUtterance');
    }
  });

  it('the keyboard has Listen as written in the menu of the block, only while the margin is on (WCAG 2.1.1)', () => {
    const spoken: string[] = [];
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        constructor(readonly text: string) {}
      },
    );
    vi.stubGlobal('speechSynthesis', {
      speak: (u: { text: string }) => spoken.push(u.text),
      cancel: () => undefined,
      getVoices: () => [],
    });
    const e = editor();
    const listen = () => e.menuFor(0, null).find((x) => x.id === 'speech.listen');
    expect(listen()).toBeUndefined();
    setSpeechMargin(e.view, 'tool');
    listen()?.run();
    expect(spoken.join(' ')).toContain('kilometres per hour');
    // A quiet block has nothing to listen to.
    const quiet = e.view.state.doc.child(0).nodeSize;
    expect(e.menuFor(quiet, null).some((x) => x.id === 'speech.listen')).toBe(false);
    // In the student view the block has Read aloud, also with the bar closed.
    setSpeechMargin(e.view, null);
    e.setSituation({ kind: 'student', key: 'student:before' } as Situation);
    expect(e.menuFor(0, null).find((x) => x.id === 'speech.listen')?.labelKey).toBe(
      'editor.speech.voice.readBlock',
    );
    vi.unstubAllGlobals();
  });
});

describe('the Listen buttons of the margin by keyboard (WCAG 2.1.1, 2.4.3)', () => {
  const two = src.replace(
    /<qti-item-body>.*<\/qti-item-body>/,
    '<qti-item-body><p>One</p><p>Two</p></qti-item-body>',
  );
  const tab = (from: Element, shiftKey = false) =>
    from.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true }),
    );
  const voice = () => {
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        constructor(readonly text: string) {}
      },
    );
    vi.stubGlobal('speechSynthesis', { speak: () => undefined, cancel: () => undefined });
  };
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('[WCAG 2.1.1 | WCAG 2.4.3] Tab goes from the sheet along the buttons and then out; Shift+Tab back, Escape to the text', () => {
    voice();
    const leave = vi.fn();
    const e = editor(undefined, two, leave);
    setSpeechMargin(e.view, 'tool');
    const [first, second] = [...e.view.dom.querySelectorAll<HTMLButtonElement>('.qe-voice-listen')];
    e.view.focus();
    tab(e.view.dom);
    expect(document.activeElement).toBe(first);
    tab(first as Element);
    expect(document.activeElement).toBe(second);
    tab(second as Element);
    expect(leave).toHaveBeenCalledWith(1);
    tab(second as Element, true);
    expect(document.activeElement).toBe(first);
    first?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.activeElement).toBe(e.view.dom);
  });

  it('[WCAG 4.1.2] the button is not hidden from a screen reader and says which text it reads', () => {
    voice();
    const e = editor(undefined, two);
    setSpeechMargin(e.view, 'tool');
    const b = e.view.dom.querySelector('.qe-voice-listen') as HTMLElement;
    expect(b.closest('[aria-hidden="true"]')).toBeNull();
    const described = b.getAttribute('aria-describedby') ?? '';
    expect(e.view.dom.querySelector(`[id="${described}"]`)?.textContent).toContain('One');
    expect(b.tabIndex).toBe(0);
  });

  it('[WCAG 2.1.1] Tab reaches Read aloud in the student view', () => {
    voice();
    const e = editor({ kind: 'student', key: 'student' } as Situation, two);
    const first = e.view.dom.querySelector<HTMLButtonElement>('.qe-readblock');
    e.view.focus();
    tab(e.view.dom);
    expect(document.activeElement).toBe(first);
  });
});

describe('the words of a spoken card in their own language (WCAG 3.1.2, info§5.63.1)', () => {
  const card = src
    .replace(
      /<qti-item-body>.*<\/qti-item-body>/,
      '<qti-item-body><p>Go <span data-catalog-idref="c1">fast</span> now</p></qti-item-body>',
    )
    .replace(
      '<qti-item-body>',
      '<qti-catalog-info><qti-catalog id="c1"><qti-card support="spoken"><qti-html-content xml:lang="nl">snel</qti-html-content></qti-card></qti-catalog></qti-catalog-info><qti-item-body>',
    );
  const said: [string, string][] = [];
  const voice = () => {
    said.length = 0;
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        lang = '';
        rate = 1;
        onend: (() => void) | null = null;
        constructor(readonly text: string) {}
      },
    );
    vi.stubGlobal('speechSynthesis', {
      speak: (u: { text: string; lang: string; onend: (() => void) | null }) => {
        said.push([u.text, u.lang]);
        u.onend?.();
      },
      cancel: () => undefined,
      getVoices: () => [],
    });
  };
  afterEach(() => {
    vi.unstubAllGlobals();
  });
  const each = [
    ['Go', 'en'],
    ['snel', 'nl'],
    ['now', 'en'],
  ];

  it('[WCAG 3.1.2 | info§5.63.1] the margin marks the words and Listen as written gives the voice their language', () => {
    voice();
    const e = editor(undefined, card);
    setSpeechMargin(e.view, 'tool');
    const note = e.view.dom.querySelector('.qe-voice-text') as HTMLElement;
    expect(note.querySelector('[lang="nl"]')?.textContent).toBe('snel');
    (e.view.dom.querySelector('.qe-voice-listen') as HTMLButtonElement).click();
    expect(said).toEqual(each);
    said.length = 0;
    e.menuFor(0, null)
      .find((x) => x.id === 'speech.listen')
      ?.run();
    expect(said).toEqual(each);
  });

  it('[WCAG 3.1.2 | info§5.63.1] Read aloud in the student view does the same', () => {
    voice();
    const e = editor({ kind: 'student', key: 'student' } as Situation, card);
    (e.view.dom.querySelector('.qe-readblock') as HTMLButtonElement).click();
    expect(said).toEqual(each);
  });
});
