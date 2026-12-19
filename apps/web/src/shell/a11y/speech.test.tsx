// @vitest-environment jsdom
import {
  createPageEditor,
  selectionInfo,
  type DialogRequest,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TextSelection } from '@tiptap/pm/state';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CONTROLS } from '../controls';
import { ShellContextProvider } from '../context';
import { editorT } from '../editorTexts';
import { PageAccessibility } from '../PageProperties';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { ReadAloudBar } from './ReadAloud';
import { setReadAloudOpen, toggleReadAloud } from './readAloudStore';
import { SpeechDialog } from './SpeechDialog';
import { SpeechSection } from './SpeechSection';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const body = (inner: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" time-dependent="false" xml:lang="en">
<qti-item-body>${inner}</qti-item-body></qti-assessment-item>`;

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});

const cleanups: (() => void)[] = [];
afterEach(() => {
  cleanup();
  setReadAloudOpen(false);
  vi.unstubAllGlobals();
  for (const c of cleanups.splice(0)) c();
});

const announced: string[] = [];
const dialogs: DialogRequest[] = [];
const callbacks: PageEditorCallbacks = {
  announce: (t) => announced.push(t),
  status: () => undefined,
  onChange: () => undefined,
  onSelection: () => undefined,
  onPasteReport: () => undefined,
  requestDialog: (d) => dialogs.push(d),
  requestBlockMenu: () => undefined,
  requestLeave: () => undefined,
};

function setup(inner: string, from: number, to = from) {
  const mount = document.createElement('div');
  document.body.append(mount);
  const editor: PageEditor = createPageEditor(mount, {
    item: parseItem(body(inner)),
    t: editorT,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  cleanups.push(() => {
    editor.destroy();
    mount.remove();
  });
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.store.getState().newItem();
  const closed = { value: false };
  const controller = {
    page: {
      editor: () => editor,
      closeDialog: () => {
        closed.value = true;
      },
      currentItem: () => editor.currentItem(),
    },
    focusDocument: () => true,
  };
  const context = { ...runtime.context, controller } as unknown as typeof runtime.context;
  const Wrapper = ({ children }: { children: React.ReactNode }) =>
    wrapper({
      children: <ShellContextProvider value={context}>{children}</ShellContextProvider>,
    });
  editor.view.dispatch(
    editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, from, to)),
  );
  const doc = () => {
    runtime.store.getState().update(id, (d) => {
      d.page.selection = selectionInfo(editor.view.state);
    });
    const d = activeDoc(runtime.store.getState());
    if (!d) throw new Error('no doc');
    return d;
  };
  return { editor, Wrapper, doc, closed, xml: () => serializeItem(editor.currentItem()) };
}

const control = (id: string) => document.querySelector<HTMLElement>(`[data-control-id="${id}"]`);
const request = (
  from: number,
  to: number,
  text: string,
  mode: 'sounds' | 'language' = 'sounds',
): Extract<DialogRequest, { kind: 'speech' }> => ({
  kind: 'speech',
  mode,
  from,
  to,
  text,
});
const change = (id: string, value: string) => {
  fireEvent.change(control(id) as HTMLElement, { target: { value } });
};
const press = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name }));
};

describe('Reading aloud: data-qti-suppress-tts on a block (info§5.20.9)', () => {
  it('writes the four real values and no attribute for "Read aloud"', () => {
    const s = setup('<p>one</p>', 2);
    const r = render(<PageAccessibility doc={s.doc()} />, { wrapper: s.Wrapper });
    const options = [...(control('page.suppressTts') as HTMLSelectElement).options].map(
      (o) => o.value,
    );
    expect(options).toEqual(['', 'computer-read-aloud', 'screen-reader', 'all']);
    for (const v of ['computer-read-aloud', 'screen-reader', 'all']) {
      change('page.suppressTts', v);
      r.rerender(<PageAccessibility doc={s.doc()} />);
      expect(s.xml()).toContain(`data-qti-suppress-tts="${v}"`);
    }
    change('page.suppressTts', '');
    expect(s.xml()).not.toContain('suppress-tts');
  });

  it('an old value "true" is shown as invalid, not changed until the author chooses', () => {
    const s = setup('<p data-qti-suppress-tts="true">one</p>', 2);
    render(<PageAccessibility doc={s.doc()} />, { wrapper: s.Wrapper });
    const select = control('page.suppressTts') as HTMLSelectElement;
    expect(select.value).toBe('__invalid');
    expect(screen.getByText(/which QTI does not know/)).toBeTruthy();
    expect(s.xml()).toContain('data-qti-suppress-tts="true"');
    change('page.suppressTts', 'all');
    expect(s.xml()).toContain('data-qti-suppress-tts="all"');
    expect(s.xml()).not.toContain('"true"');
  });

  it('a child of a "never" parent cannot be read aloud (info§5.20.9)', () => {
    const s = setup('<blockquote data-qti-suppress-tts="all"><p>inside</p></blockquote>', 3);
    render(<PageAccessibility doc={s.doc()} />, { wrapper: s.Wrapper });
    const options = [...(control('page.suppressTts') as HTMLSelectElement).options];
    expect(options.find((o) => o.value === '')?.disabled).toBe(true);
    expect(options.find((o) => o.value === 'computer-read-aloud')?.disabled).toBe(true);
    expect(options.find((o) => o.value === 'all')?.disabled).toBe(false);
    expect(
      screen.getAllByText(/never read aloud, so this cannot be read aloud/).length,
    ).toBeGreaterThan(0);
  });

  it('every control id of the speech part is in the registry', () => {
    const s = setup('<p>Mind the km/h sign</p>', 10, 14);
    render(
      <SpeechSection sel={{ editor: s.editor, node: s.editor.view.state.doc.child(0), pos: 0 }} />,
      { wrapper: s.Wrapper },
    );
    const found = [...document.querySelectorAll('[data-control-id]')].map(
      (e) => e.getAttribute('data-control-id') ?? '',
    );
    expect(found.length).toBeGreaterThan(3);
    for (const id of found) expect(Object.keys(CONTROLS), id).toContain(id);
  });
});

describe('Speech section for selected words', () => {
  it('writes the reading choice and key-word emphasis on a span around the words', () => {
    const s = setup('<p>Mind the km/h sign</p>', 10, 14);
    const r = render(
      <SpeechSection sel={{ editor: s.editor, node: s.editor.view.state.doc.child(0), pos: 0 }} />,
      { wrapper: s.Wrapper },
    );
    change('speech.words.reading', 'computer-read-aloud');
    expect(s.xml()).toContain('<span data-qti-suppress-tts="computer-read-aloud">km/h</span>');
    r.rerender(
      <SpeechSection sel={{ editor: s.editor, node: s.editor.view.state.doc.child(0), pos: 0 }} />,
    );
    fireEvent.click(control('speech.words.keyword') as HTMLElement);
    expect(s.xml()).toContain('qti-keyword-emphasis');
  });

  it('How it sounds… and Language… open the dialog through the menu entries', () => {
    dialogs.length = 0;
    const s = setup('<p>Mind the km/h sign</p>', 10, 14);
    render(
      <SpeechSection sel={{ editor: s.editor, node: s.editor.view.state.doc.child(0), pos: 0 }} />,
      { wrapper: s.Wrapper },
    );
    fireEvent.click(control('speech.words.sounds') as HTMLElement);
    fireEvent.click(control('speech.words.language') as HTMLElement);
    expect(dialogs).toEqual([
      { kind: 'speech', mode: 'sounds', from: 10, to: 14, text: 'km/h' },
      { kind: 'speech', mode: 'language', from: 10, to: 14, text: 'km/h' },
    ]);
  });
});

describe('Pronunciations: a list with Add pronunciation… and Delete (properties-opbouw T1)', () => {
  it('lists what the words have, deletes one with its message and writes no attribute when none is left', () => {
    const s = setup('<p>Mind the km/h sign</p>', 10, 14);
    render(<SpeechDialog doc={s.doc()} request={request(10, 14, 'km/h')} />, {
      wrapper: s.Wrapper,
    });
    change('speech.say', 'sub');
    change('speech.sub.alias', 'kilometres per hour');
    press('Apply');
    cleanup();
    const sel = { editor: s.editor, node: s.editor.view.state.doc.child(0), pos: 0 };
    const r = render(<SpeechSection sel={sel} />, { wrapper: s.Wrapper });
    const list = screen.getByRole('group', { name: 'Pronunciations' });
    expect(list.textContent).toContain('Said as other words');
    expect(screen.getByRole('button', { name: 'Add pronunciation…' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Delete said as other words' }));
    r.rerender(<SpeechSection sel={sel} />);
    expect(s.xml()).not.toContain('data-ssml');
    expect(screen.queryByRole('button', { name: /^Delete said as/ })).toBeNull();
  });
});

describe('How … sounds dialog: UI to XML (data-ssml 1.0 §2; info§5.20.10)', () => {
  it('as these words: writes data-ssml form 2 and says "Will say"', () => {
    const s = setup('<p>Mind the km/h sign</p>', 10, 14);
    render(<SpeechDialog doc={s.doc()} request={request(10, 14, 'km/h')} />, {
      wrapper: s.Wrapper,
    });
    change('speech.say', 'sub');
    change('speech.sub.alias', 'kilometres per hour');
    expect(document.querySelector('[data-speech-willsay]')?.textContent).toContain(
      'Will say: “kilometres per hour”',
    );
    press('Apply');
    expect(s.xml()).toContain(
      'data-ssml="{&quot;sub&quot;:{&quot;alias&quot;:&quot;kilometres per hour&quot;}}"',
    );
    expect(s.closed.value).toBe(true);
  });

  it('say-as, phoneme (with the note about browser voices), break strengths and speed', () => {
    const s = setup('<p>Mind the km/h sign</p>', 10, 14);
    render(<SpeechDialog doc={s.doc()} request={request(10, 14, 'km/h')} />, {
      wrapper: s.Wrapper,
    });
    change('speech.say', 'characters');
    change('speech.break.strength', 'x-strong');
    change('speech.prosody.rate', 'x-slow');
    press('Apply');
    expect(s.xml()).toContain(
      '&quot;say-as&quot;:{&quot;interpret-as&quot;:&quot;characters&quot;}',
    );
    expect(s.xml()).toContain('&quot;break&quot;:{&quot;strength&quot;:&quot;x-strong&quot;}');
    expect(s.xml()).toContain('&quot;prosody&quot;:{&quot;rate&quot;:&quot;x-slow&quot;}');
    cleanup();
    const t = setup('<p>Mind the km/h sign</p>', 10, 14);
    render(<SpeechDialog doc={t.doc()} request={request(10, 14, 'km/h')} />, {
      wrapper: t.Wrapper,
    });
    change('speech.say', 'phoneme');
    expect(screen.getByText(/Browser voices ignore this/)).toBeTruthy();
    change('speech.phoneme.ph', 'kɪˈlɒmɪtə');
    change('speech.phoneme.alphabet', 'x-sampa');
    change('speech.break.strength', 'time');
    change('speech.break.time', '500ms');
    change('speech.prosody.rate', 'percent');
    change('speech.prosody.percent', '80%');
    press('Apply');
    const xml = t.xml();
    expect(xml).toContain(
      '&quot;phoneme&quot;:{&quot;ph&quot;:&quot;kɪˈlɒmɪtə&quot;,&quot;alphabet&quot;:&quot;x-sampa&quot;}',
    );
    expect(xml).toContain('&quot;break&quot;:{&quot;time&quot;:&quot;500ms&quot;}');
    expect(xml).toContain('&quot;rate&quot;:&quot;80%&quot;');
  });

  it('asks for what is missing and writes nothing', () => {
    const s = setup('<p>Mind the km/h sign</p>', 10, 14);
    render(<SpeechDialog doc={s.doc()} request={request(10, 14, 'km/h')} />, {
      wrapper: s.Wrapper,
    });
    change('speech.say', 'sub');
    press('Apply');
    expect(screen.getByRole('alert').textContent).toMatch(/Type the words/);
    expect(s.xml()).not.toContain('data-ssml');
    expect(s.closed.value).toBe(false);
  });

  it('the same for the other places is one undo step', () => {
    const s = setup('<p>km/h here and km/h there</p>', 1, 5);
    render(<SpeechDialog doc={s.doc()} request={request(1, 5, 'km/h')} />, { wrapper: s.Wrapper });
    expect(screen.getByText(/The same for the other 1 places where “km\/h” appears/)).toBeTruthy();
    change('speech.say', 'sub');
    change('speech.sub.alias', 'kph');
    press('Apply');
    expect(s.xml().match(/data-ssml=/g)).toHaveLength(2);
  });

  it('an existing value with an unknown key is kept when something else changes (lossless)', () => {
    const raw =
      '{&quot;sub&quot;:{&quot;alias&quot;:&quot;a&quot;},&quot;x-future&quot;:{&quot;k&quot;:1}}';
    const s = setup(`<p><span data-ssml="${raw}">word</span></p>`, 1, 5);
    render(<SpeechDialog doc={s.doc()} request={request(1, 5, 'word')} />, { wrapper: s.Wrapper });
    expect(screen.getByText(/x-future/)).toBeTruthy();
    change('speech.break.strength', 'weak');
    press('Apply');
    expect(s.xml()).toContain('&quot;x-future&quot;:{&quot;k&quot;:1}');
    expect(s.xml()).toContain('&quot;weak&quot;');
  });

  it('Listen needs a browser voice: off with a note when there is none, speaks when there is', () => {
    const s = setup('<p>Mind the km/h sign</p>', 10, 14);
    const r = render(<SpeechDialog doc={s.doc()} request={request(10, 14, 'km/h')} />, {
      wrapper: s.Wrapper,
    });
    expect((document.querySelector('[data-speech-listen]') as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect(screen.getByText(/no voice/)).toBeTruthy();
    r.unmount();
    const spoken: string[] = [];
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        text: string;
        rate = 1;
        lang = '';
        onend: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor(t: string) {
          this.text = t;
        }
      },
    );
    vi.stubGlobal('speechSynthesis', {
      speak: (u: { text: string }) => spoken.push(u.text),
      cancel: () => undefined,
    });
    Object.defineProperty(window, 'speechSynthesis', {
      value: (globalThis as { speechSynthesis: unknown }).speechSynthesis,
      configurable: true,
    });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: (globalThis as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance,
      configurable: true,
    });
    render(<SpeechDialog doc={s.doc()} request={request(10, 14, 'km/h')} />, {
      wrapper: s.Wrapper,
    });
    change('speech.say', 'sub');
    change('speech.sub.alias', 'kph');
    act(() => {
      fireEvent.click(document.querySelector('[data-speech-listen]') as HTMLElement);
    });
    expect(spoken).toEqual(['kph']);
  });
});

describe('Language of … dialog (ADR 0038: never guessed)', () => {
  it('starts with nothing chosen, writes lang only on Apply, and removes it again', () => {
    const s = setup('<p>Bonjour tout le monde</p>', 1, 8);
    render(<SpeechDialog doc={s.doc()} request={request(1, 8, 'Bonjour', 'language')} />, {
      wrapper: s.Wrapper,
    });
    expect((control('speech.lang') as HTMLSelectElement).value).toBe('none');
    change('speech.lang', 'fr');
    press('Apply');
    expect(s.xml()).toContain('<span lang="fr">Bonjour</span>');
    cleanup();
    render(<SpeechDialog doc={s.doc()} request={request(1, 8, 'Bonjour', 'language')} />, {
      wrapper: s.Wrapper,
    });
    expect((control('speech.lang') as HTMLSelectElement).value).toBe('fr');
    change('speech.lang', 'none');
    press('Apply');
    expect(s.xml()).not.toMatch(/ lang="fr"/);
  });

  it('another language needs a code', () => {
    const s = setup('<p>Hej</p>', 1, 4);
    render(<SpeechDialog doc={s.doc()} request={request(1, 4, 'Hej', 'language')} />, {
      wrapper: s.Wrapper,
    });
    change('speech.lang', 'other');
    press('Apply');
    expect(screen.getByRole('alert')).toBeTruthy();
    change('speech.lang.code', 'sv');
    press('Apply');
    expect(s.xml()).toContain('<span lang="sv">Hej</span>');
  });
});

describe('Read aloud bar', () => {
  it('lists what a voice says per part, with skipped parts and the alias, for both kinds of reader', () => {
    const raw = '{&quot;sub&quot;:{&quot;alias&quot;:&quot;kilometres per hour&quot;}}';
    const s = setup(
      `<p>Drive <span data-ssml="${raw}">km/h</span></p><p data-qti-suppress-tts="all">Hidden</p>`,
      2,
    );
    render(<ReadAloudBar doc={s.doc()} />, { wrapper: s.Wrapper });
    fireEvent.click(document.querySelector('[data-read-aloud-toggle]') as HTMLElement);
    // The margin "The voice reads …" is on while the bar is open, and off again when it closes.
    expect(document.querySelectorAll('.qe-voice')).toHaveLength(2);
    const say = () => [...document.querySelectorAll('.qe-saylist li')].map((li) => li.textContent);
    expect(say()[0]).toContain('Drive kilometres per hour');
    expect(say()[1]).toContain('Not read');
    change('a11y.read.mode', 'reader');
    // readAs (qti-model) is the one truth: it says the alias for both kinds of reader.
    expect(say()[0]).toContain('Drive kilometres per hour');
    expect(say()[1]).toContain('Not read');
  });
});

describe('Read aloud command', () => {
  it('the store opens and closes the bar (Ctrl+Shift+9 and the View menu use it)', () => {
    const s = setup('<p>Drive</p>', 2);
    render(<ReadAloudBar doc={s.doc()} />, { wrapper: s.Wrapper });
    expect(document.querySelector('.qe-readbar')).toBeNull();
    act(() => {
      toggleReadAloud();
    });
    expect(document.querySelector('.qe-readbar')).not.toBeNull();
    act(() => {
      toggleReadAloud();
    });
    expect(document.querySelector('.qe-readbar')).toBeNull();
  });
});
