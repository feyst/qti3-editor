import { useMemo } from 'react';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import type { Doc } from '../store';
import { blockText, PRESETS, simulate } from './simulate';

/**
 * "The voice reads …" (ADR 0043): a numbered list of what a voice says for each block of the
 * item, with what it says differently ("is read as") and what it skips. Read from `readAs`,
 * as the item would be saved now; nothing is written. `reader` is the kind of voice.
 */
export function VoiceReads({
  doc,
  reader = 'computer-read-aloud',
}: {
  doc: Doc;
  reader?: 'computer-read-aloud' | 'screen-reader';
}) {
  const { controller } = useShell();
  const item = controller.page.currentItem(doc.id);
  const result = useMemo(
    () => (item ? simulate(item, { ...PRESETS.nothing, reader }) : null),
    [item, reader],
  );
  if (!result) return null;
  return (
    <section aria-labelledby={`voice-${doc.id}`} data-voice-reads>
      <h3 id={`voice-${doc.id}`}>{editorT('a11y.voice.title')}</h3>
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
                        {written} <em>{editorT('a11y.voice.isReadAs')}</em> “{b.spoken}”
                      </span>
                    ) : (
                      <span>{b.spoken !== '' ? b.spoken : written}</span>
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
