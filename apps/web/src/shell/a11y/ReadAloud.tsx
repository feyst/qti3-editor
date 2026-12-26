import {
  setSpeechMargin,
  utterancesOfSegments,
  voiceBlocks,
  type ReadMode,
  type Utterance,
} from '@qti3-editor/editor';
import type { ReadAsBlock } from '@qti3-editor/qti-model';
import { useEffect, useRef, useState } from 'react';
import { setReadAloudOpen, useReadAloudOpen } from './readAloudStore';
import './speech.css';
import { useShell, useShellState } from '../context';
import { editorT } from '../editorTexts';
import { quoted } from '@qti3-editor/editor';
import type { Doc } from '../store';
import { SpokenText } from './SpokenText';
import { speak, speechAvailable, stopSpeaking } from './webSpeech';

const T = (key: string, params?: Record<string, string | number>) => editorT(key, params);

/** One thing the voice reads: a block of the item body as `readAs` (qti-model) says it. */
interface ReadPart {
  key: number;
  say: string;
  skipped: boolean;
  quiet: readonly string[];
  fromCard: boolean;
  segments: ReadAsBlock['segments'];
}

/** The blocks a voice reads, from the item as it would be saved now, through the shared `readAs`. */
function usePartsOf(doc: Doc, mode: ReadMode): ReadPart[] {
  const { controller } = useShell();
  useShellState((s) => s.docs);
  const item = controller.page.currentItem(doc.id);
  if (!item) return [];
  return voiceBlocks(item, mode).map((b: ReadAsBlock) => ({
    segments: b.segments,
    key: b.index,
    say: b.spoken,
    skipped: b.quietBlock,
    quiet: b.quiet,
    fromCard: b.cards.some((c) => c.support === 'spoken'),
  }));
}

/** Rate and pause come with the segments of `readAs`; without segments the plain text is said. */
const utterancesOfParts = (parts: readonly ReadPart[]): Utterance[] =>
  parts
    .filter((p) => !p.skipped && p.say !== '')
    .flatMap((p) => {
      const u = utterancesOfSegments(p.segments);
      return u.length > 0 ? u : [{ text: p.say, rate: 1, pauseBefore: 0 }];
    });

/** Read aloud in the student view: one button that plays what a read-aloud tool says (Web Speech). */
export function ReadAloudButton({ doc }: { doc: Doc }) {
  const { controller } = useShell();
  const parts = usePartsOf(doc, 'tool');
  const [playing, setPlaying] = useState(false);
  const toggle = () => {
    if (playing) {
      stopSpeaking();
      setPlaying(false);
      return;
    }
    setPlaying(true);
    speak(utterancesOfParts(parts), doc.attrs['xml:lang'] || null, () => {
      setPlaying(false);
    });
    controller.page.editor(doc.id)?.announce(T('a11y.read.playing'));
  };
  if (!speechAvailable()) return null;
  return (
    <button
      type="button"
      className="qe-btn"
      data-read-aloud
      aria-pressed={playing}
      onClick={toggle}
    >
      {T(playing ? 'a11y.read.stop' : 'a11y.read.open')}
    </button>
  );
}

/**
 * The Read aloud bar (ADR 0043): what a voice says, per part, as a read-aloud tool or as a screen
 * reader, with Play and Stop on the voice of the browser. The list is always shown; Play only
 * exists when the browser has a voice.
 */
export function ReadAloudBar({ doc }: { doc: Doc }) {
  const { controller } = useShell();
  const open = useReadAloudOpen();
  const setOpen = setReadAloudOpen;
  const [mode, setMode] = useState<ReadMode>('tool');
  const [playing, setPlaying] = useState(false);
  const parts = usePartsOf(doc, mode);
  const voice = speechAvailable();
  const editor = controller.page.editor(doc.id);
  // The margin "The voice reads …" is on while the bar is open, for the chosen kind of reader.
  useEffect(() => {
    if (!editor) return undefined;
    setSpeechMargin(editor.view, open ? mode : null);
    return () => {
      if (!editor.view.isDestroyed) setSpeechMargin(editor.view, null);
    };
  }, [editor, open, mode]);
  const lang = doc.attrs['xml:lang'] || null;
  const announce = (text: string) => controller.page.editor(doc.id)?.announce(text);

  const play = (list: readonly ReadPart[]) => {
    const u = utterancesOfParts(list);
    if (u.length === 0) return;
    setPlaying(true);
    announce(T('a11y.read.playing'));
    speak(u, lang, () => {
      setPlaying(false);
    });
  };
  const stop = () => {
    stopSpeaking();
    setPlaying(false);
    announce(T('a11y.read.stopped'));
  };
  const toggleRef = useRef<HTMLButtonElement>(null);
  /** Closes the bar and puts the focus back on the button that opened it (Esc does the same). */
  const close = () => {
    stopSpeaking();
    setPlaying(false);
    setOpen(false);
    window.requestAnimationFrame(() => {
      toggleRef.current?.focus();
    });
  };

  // The quote marks of the language of the app, around words that are elements themselves.
  const [openQuote, closeQuote] = quoted(editorT, '\uE000').split('\uE000');
  return (
    <div className="qe-readaloud">
      <button
        ref={toggleRef}
        type="button"
        className="qe-btn"
        data-read-aloud-toggle
        aria-expanded={open}
        aria-controls={`qe-readbar-${doc.id}`}
        onClick={() => {
          if (open) close();
          else setOpen(true);
        }}
      >
        {T('a11y.read.open')}
      </button>
      {open ? (
        <section
          id={`qe-readbar-${doc.id}`}
          className="qe-readbar"
          aria-label={T('a11y.read.title')}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              close();
            }
          }}
        >
          <div className="qe-readbar-row">
            <label>
              <span>{T('a11y.read.as')} </span>
              <select
                className="qe-input"
                data-control-id="a11y.read.mode"
                value={mode}
                onChange={(e) => {
                  stop();
                  setMode(e.target.value as ReadMode);
                }}
              >
                <option value="tool">{T('a11y.read.as.tool')}</option>
                <option value="reader">{T('a11y.read.as.reader')}</option>
              </select>
            </label>
            {voice ? (
              <>
                <button
                  type="button"
                  className="qe-btn"
                  data-read-play
                  disabled={playing}
                  onClick={() => {
                    play(parts);
                  }}
                >
                  {T('a11y.read.play')}
                </button>
                <button
                  type="button"
                  className="qe-btn"
                  data-read-stop
                  disabled={!playing}
                  onClick={stop}
                >
                  {T('a11y.read.stop')}
                </button>
              </>
            ) : null}
            <button type="button" className="qe-btn" onClick={close}>
              {T('a11y.read.close')}
            </button>
          </div>
          {!voice ? <p className="qe-hint">{T('a11y.read.noVoice')}</p> : null}
          {parts.length === 0 ? <p className="qe-hint">{T('a11y.read.empty')}</p> : null}
          <ol className="qe-saylist" aria-label={T('a11y.read.parts')}>
            {parts.map((p) => (
              <li key={p.key} className={p.skipped ? 'qe-skipped' : undefined}>
                {p.skipped ? (
                  <i>{T('a11y.read.skipped', { why: T(`a11y.read.skippedWhy.${mode}`) })}</i>
                ) : (
                  <>
                    <span data-say>
                      {p.say === '' ? (
                        '…'
                      ) : (
                        <>
                          {openQuote}
                          <SpokenText block={{ spoken: p.say, segments: p.segments }} />
                          {closeQuote}
                        </>
                      )}
                    </span>{' '}
                    {p.quiet.map((q, i) => (
                      <small key={`q${String(i)}`} className="qe-skipped">
                        {T('a11y.read.skippedPiece', { text: q })}
                      </small>
                    ))}
                    {p.fromCard ? <small>{T('a11y.read.fromCard')}</small> : null}
                    {voice && p.say !== '' ? (
                      <button
                        type="button"
                        className="qe-btn qe-btn-small"
                        onClick={() => {
                          play([p]);
                        }}
                      >
                        {T('a11y.read.playPart')}
                      </button>
                    ) : null}
                  </>
                )}
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}
