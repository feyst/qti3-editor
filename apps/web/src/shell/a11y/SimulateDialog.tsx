import { SUPPORTS, readCatalogs, supportLabelKey } from '@qti3-editor/editor';
import type { ItemDocument } from '@qti3-editor/qti-model';
import { ShellDialog } from '@qti3-editor/ui';
import { useMemo, useState } from 'react';
import { useShell, useShellState } from '../context';
import { editorT } from '../editorTexts';
import type { Doc } from '../store';
import { GlossaryText, glossaryOf } from './GlossaryText';
import {
  OTHER_NEEDS,
  PRESETS,
  PRESET_IDS,
  blockText,
  changeKindOf,
  changeSentences,
  hasCardOf,
  presetOf,
  simulate,
  type PresetId,
  type SimProfile,
} from './simulate';
import './a11y.css';

const LANGS = ['en-GB', 'es', 'nl', 'de', 'fr', 'ar', 'tr'] as const;

const kindName = (support: string): string => {
  const { key, params } = supportLabelKey(support);
  return editorT(key, params);
};

const PRESET_KEY = {
  nothing: 'a11y.simulate.preset.nothing',
  signTts: 'a11y.simulate.preset.signTts',
  screenReader: 'a11y.simulate.preset.screenReader',
  secondLanguage: 'a11y.simulate.preset.secondLanguage',
  dyslexia: 'a11y.simulate.preset.dyslexia',
} as const satisfies Record<PresetId, string>;

const READER_KEY = {
  '': 'a11y.simulate.reader.none',
  'computer-read-aloud': 'a11y.simulate.reader.tts',
  'screen-reader': 'a11y.simulate.reader.screenReader',
} as const;

/** Own supports of the item (`ext:`) are offered next to the 15 fixed ones. */
const ownSupportsOf = (item: ItemDocument): string[] => [
  ...new Set(
    readCatalogs(item)
      .flatMap((c) => c.cards.map((card) => card.support))
      .filter((s) => s.startsWith('ext:')),
  ),
];

/**
 * "Simulate PNP" (ADR 0043, design variant B): tick what a student needs, or choose a profile,
 * and see what changes in this item. It reads the item as it would be saved now through
 * `readAs`; nothing is written.
 */
export function SimulateDialog({ doc, onClose }: { doc: Doc; onClose: () => void }) {
  const { controller, env } = useShell();
  useShellState((s) => s.docs);
  const [p, setP] = useState<SimProfile>(PRESETS.nothing);
  const item = controller.page.currentItem(doc.id);
  const result = useMemo(() => (item ? simulate(item, p) : null), [item, p]);
  if (!item || !result) return null;
  const preset = presetOf(p);
  const own = ownSupportsOf(item);
  const toggle = (list: readonly string[], v: string): string[] =>
    list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
  const wanted = [...p.supports, ...p.others];
  const sentences = changeSentences(result);

  return (
    <ShellDialog
      isOpen
      title={editorT('a11y.simulate.title')}
      os={env.os}
      buttons={[{ id: 'close', label: editorT('a11y.simulate.close'), role: 'default' }]}
      onClose={onClose}
      dialogId="simulate-pnp"
    >
      <div className="qe-a11y-stack" data-simulate>
        <p>{editorT('a11y.simulate.intro')}</p>
        <fieldset className="qe-a11y-fieldset">
          <legend>{editorT('a11y.simulate.presets')}</legend>
          {PRESET_IDS.map((id) => (
            <label key={id} className="qe-a11y-choice">
              <input
                type="radio"
                name="simulate-preset"
                data-simulate-preset={id}
                checked={preset === id}
                onChange={() => {
                  setP(PRESETS[id]);
                }}
              />
              {editorT(PRESET_KEY[id])}
            </label>
          ))}
          {preset === null ? (
            <p className="qe-a11y-hint">{editorT('a11y.simulate.preset.custom')}</p>
          ) : null}
        </fieldset>

        <label className="qe-field" style={{ maxWidth: '16rem' }}>
          <span className="qe-field-label">{editorT('a11y.simulate.reader')}</span>
          <select
            className="qe-input"
            data-simulate-reader
            value={p.reader}
            onChange={(e) => {
              setP({ ...p, reader: e.target.value as SimProfile['reader'] });
            }}
          >
            {(Object.keys(READER_KEY) as (keyof typeof READER_KEY)[]).map((k) => (
              <option key={k} value={k}>
                {editorT(READER_KEY[k])}
              </option>
            ))}
          </select>
        </label>
        <label className="qe-field" style={{ maxWidth: '16rem' }}>
          <span className="qe-field-label">{editorT('a11y.simulate.language')}</span>
          <select
            className="qe-input"
            data-simulate-lang
            value={p.lang}
            onChange={(e) => {
              setP({ ...p, lang: e.target.value });
            }}
          >
            <option value="">{editorT('a11y.simulate.language.none')}</option>
            {LANGS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </label>

        <fieldset className="qe-a11y-fieldset">
          <legend>{editorT('a11y.simulate.supports')}</legend>
          {[...SUPPORTS.map((s) => s.id), ...own].map((s) => (
            <label key={s} className="qe-a11y-choice">
              <input
                type="checkbox"
                data-simulate-support={s}
                checked={p.supports.includes(s)}
                onChange={() => {
                  setP({ ...p, supports: toggle(p.supports, s) });
                }}
              />
              {kindName(s)}
            </label>
          ))}
          <label className="qe-a11y-choice">
            <input
              type="checkbox"
              data-simulate-emphasis
              checked={p.emphasis}
              onChange={() => {
                setP({ ...p, emphasis: !p.emphasis });
              }}
            />
            {editorT('a11y.simulate.emphasis')}
          </label>
        </fieldset>
        <fieldset className="qe-a11y-fieldset">
          <legend>{editorT('a11y.simulate.others')}</legend>
          {OTHER_NEEDS.map((o) => (
            <label key={o} className="qe-a11y-choice">
              <input
                type="checkbox"
                data-simulate-other={o}
                checked={p.others.includes(o)}
                onChange={() => {
                  setP({ ...p, others: toggle(p.others, o) });
                }}
              />
              {editorT(`a11y.simulate.other.${o}`)}
            </label>
          ))}
        </fieldset>

        <section aria-labelledby="simulate-changes">
          <h3 id="simulate-changes">{editorT('a11y.simulate.changes')}</h3>
          {wanted.length === 0 && p.reader === '' && sentences.length === 0 ? (
            <p data-simulate-none>{editorT('a11y.simulate.changes.none')}</p>
          ) : (
            <ul data-simulate-changes>
              {p.reader !== '' ? (
                <li data-simulate-change="voice">{editorT('a11y.simulate.change.voice')}</li>
              ) : null}
              {wanted.map((s) => {
                const other = (OTHER_NEEDS as readonly string[]).includes(s);
                const key = other
                  ? 'a11y.simulate.change.nothing'
                  : s !== 'spoken' && !hasCardOf(result, s)
                    ? 'a11y.simulate.change.missing'
                    : changeKindOf(s) === 'listOnly'
                      ? 'a11y.simulate.change.listOnly'
                      : 'a11y.simulate.change.shown';
                return (
                  <li key={s} data-simulate-change={s}>
                    <strong>{other ? editorT(`a11y.simulate.other.${s}`) : kindName(s)}</strong>
                    {' — '}
                    {editorT(key)}
                  </li>
                );
              })}
              {sentences.map((t, i) => (
                <li key={`s${String(i)}`} data-simulate-sentence>
                  {t}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="simulate-student">
          <h3 id="simulate-student">{editorT('a11y.simulate.student')}</h3>
          <ol className="qe-a11y-blocks" data-simulate-blocks>
            {result.blocks.map((b) => (
              <li key={b.index} data-simulate-block={b.index}>
                <GlossaryText text={blockText(b.element)} entries={glossaryOf(b.cards)} />
                {b.cards
                  .filter((c) => !(c.support === 'glossary-on-screen' && c.word !== ''))
                  .map((c, i) => (
                    <p key={i} className="qe-a11y-hint" data-simulate-card={c.support}>
                      <strong>{kindName(c.support)}</strong>
                      {c.word !== ''
                        ? ` (${editorT('a11y.simulate.forWord', { word: c.word })})`
                        : ''}
                      {': '}
                      {c.text !== '' ? c.text : editorT('a11y.simulate.file', { file: c.file })}
                    </p>
                  ))}
                {p.reader !== '' ? (
                  <p className="qe-a11y-hint" data-simulate-spoken>
                    <strong>{editorT('a11y.simulate.spoken')}</strong>
                    {': '}
                    {b.quietBlock ? editorT('a11y.simulate.notRead') : b.spoken}
                    {b.quiet
                      .map((q) => ` ${editorT('a11y.simulate.skipped', { text: q })}`)
                      .join('')}
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
          {p.tools ? (
            <div data-simulate-tools>
              <h4>{editorT('a11y.simulate.toolsHeading')}</h4>
              {result.tools.length === 0 ? (
                <p>{editorT('a11y.simulate.change.noTools')}</p>
              ) : (
                <ul>
                  {result.tools.map((t, i) => (
                    <li key={i}>{t.detail !== '' ? t.detail : t.kind}</li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </section>
      </div>
    </ShellDialog>
  );
}
