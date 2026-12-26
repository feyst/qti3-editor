import { useShell } from '../context';
import { editorT } from '../editorTexts';
import { quoted } from '@qti3-editor/editor';
import type { ItemDocument } from '@qti3-editor/qti-model';
import { useId, useMemo } from 'react';
import type { Doc } from '../store';
import { blockText, PRESETS, simulate } from './simulate';
import { SpokenText } from './SpokenText';

/**
 * "The voice reads …" (ADR 0043): a numbered list of what a voice says for each block of the
 * item, with what it says differently ("is read as") and what it skips. Read from `readAs`,
 * as the item would be saved now; nothing is written. `reader` is the kind of voice.
 */
export function VoiceReads({
  doc,
  item: given,
  reader = 'computer-read-aloud',
  supports = PRESETS.nothing.supports,
}: {
  /** The item open in this tab; or give `item` (a question of a test in its preview). */
  doc?: Doc;
  item?: ItemDocument | null;
  reader?: 'computer-read-aloud' | 'screen-reader';
  /** The supports of the student: they decide which cards the voice reads (ADR 0043). */
  supports?: readonly string[];
}) {
  const { controller } = useShell();
  const uid = useId();
  const item = given !== undefined ? given : doc ? controller.page.currentItem(doc.id) : null;
  const result = useMemo(
    () => (item ? simulate(item, { ...PRESETS.nothing, reader, supports }) : null),
    [item, reader, supports],
  );
  // The quote marks of the language of the app, around words that are elements themselves.
  const [openQuote, closeQuote] = quoted(editorT, '\uE000').split('\uE000');
  if (!result) return null;
  return (
    <section aria-labelledby={`voice-${uid}`} data-voice-reads>
      <h3 id={`voice-${uid}`}>{editorT('a11y.voice.title')}</h3>
      {result.blocks.length === 0 ? (
        <p>{editorT('a11y.voice.none')}</p>
      ) : (
        <ol className="qe-a11y-blocks">
          {result.blocks.map((b) => {
            const written = blockText(b.element);
            return (
              <li key={b.index} data-voice-block={b.index}>
                {b.quietBlock ? (
                  <span data-voice-quiet>
                    {written} <em>({editorT('a11y.voice.notRead')})</em>
                  </span>
                ) : (
                  <>
                    {b.spoken !== '' && b.spoken !== written ? (
                      <span data-voice-differs>
                        {written} <em>{editorT('a11y.voice.isReadAs')}</em> {openQuote}
                        <SpokenText block={b} />
                        {closeQuote}
                      </span>
                    ) : (
                      <span>{b.spoken !== '' ? <SpokenText block={b} /> : written}</span>
                    )}
                    {b.quiet.map((q, i) => (
                      <span key={i} data-voice-skipped>
                        {' '}
                        <em>
                          ({editorT('a11y.voice.skipped')}: {q})
                        </em>
                      </span>
                    ))}
                  </>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
