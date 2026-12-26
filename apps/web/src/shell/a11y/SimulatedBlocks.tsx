import { useMemo } from 'react';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import type { ItemDocument } from '@qti3-editor/qti-model';
import type { Doc } from '../store';
import { GlossaryText, glossaryOf } from './GlossaryText';
import { supportLabel } from './simulateLabels';
import { blockText, PRESETS, simulate, type SimProfile } from './simulate';
import { SpokenText } from './SpokenText';

/**
 * The blocks of the item as a student with these supports gets them (ADR 0043):
 * the text of each block with the alternatives that apply, and what a voice would say. A pure
 * view on `readAs`; it keeps no state and writes nothing, so the preview can put it next to the
 * question with the supports it keeps in the sitting.
 */
export function SimulatedBlocks({
  doc,
  item: given,
  supports,
  profile,
}: {
  /** The item open in this tab; or give `item` (a question of a test in its preview). */
  doc?: Doc;
  item?: ItemDocument | null;
  supports: readonly string[];
  /** The rest of the profile (reader, language, emphasis); the supports win over its own. */
  profile?: Partial<SimProfile>;
}) {
  const { controller } = useShell();
  const item = given !== undefined ? given : doc ? controller.page.currentItem(doc.id) : null;
  const p = useMemo<SimProfile>(
    () => ({ ...PRESETS.nothing, ...profile, supports }),
    [profile, supports],
  );
  const result = useMemo(() => (item ? simulate(item, p) : null), [item, p]);
  if (!result) return null;
  return (
    <ol className="qe-a11y-blocks" data-simulated-blocks>
      {result.blocks.map((b) => (
        <li key={b.index} data-simulated-block={b.index}>
          <GlossaryText text={blockText(b.element)} entries={glossaryOf(b.cards)} />
          {b.cards
            .filter((c) => !(c.support === 'glossary-on-screen' && c.word !== ''))
            .map((c, i) => (
              <p key={i} className="qe-a11y-hint" data-simulated-card={c.support}>
                <strong>{supportLabel(c.support)}</strong>
                {c.word !== '' ? ` (${editorT('a11y.simulate.forWord', { word: c.word })})` : ''}
                {': '}
                {c.text !== '' ? (
                  <span lang={c.textLang || undefined}>{c.text}</span>
                ) : (
                  editorT('a11y.simulate.file', { file: c.file })
                )}
              </p>
            ))}
          {p.reader !== '' ? (
            <p className="qe-a11y-hint" data-simulated-spoken>
              <strong>{editorT('a11y.simulate.spoken')}</strong>
              {': '}
              {b.quietBlock ? editorT('a11y.simulate.notRead') : <SpokenText block={b} />}
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
