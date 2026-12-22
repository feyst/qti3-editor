import { useId, useMemo } from 'react';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import type { ItemDocument } from '@qti3-editor/qti-model';
import type { Doc } from '../store';
import {
  OTHER_NEEDS,
  PRESETS,
  PRESET_IDS,
  presetOf,
  supportsInItem,
  type SimProfile,
} from './simulate';
import { PRESET_KEY, READER_KEY, SIM_LANGS, supportLabel } from './simulateLabels';

/** The profile that asks for nothing: the starting value of a sitting. */
export const NO_SUPPORTS: SimProfile = PRESETS.nothing;

const toggle = (list: readonly string[], v: string): string[] =>
  list.includes(v) ? list.filter((x) => x !== v) : [...list, v];

/**
 * Which supports the student of a sitting asks for (ADR 0043, decision point 5; Properties of
 * this sitting, ADR 0052): the presets and the loose supports that do something in this item.
 * The value is a plain {@link SimProfile} (stores with `JSON.stringify`); the caller keeps it.
 * No state, no heading: the group name comes from the fieldset around it.
 * `presets={false}` leaves the profiles out, for a caller that offers them itself (the one list
 * Student needs at the top of Preview settings, properties-opbouw.md §T3).
 */
export function SittingSupports({
  doc,
  items,
  value,
  onChange,
  presets = true,
}: {
  /** The item open in this tab; or give `items` (the questions of a test in its preview). */
  doc?: Doc;
  items?: readonly ItemDocument[];
  value: SimProfile;
  onChange: (next: SimProfile) => void;
  presets?: boolean;
}) {
  const { controller } = useShell();
  const uid = useId();
  const item = doc ? controller.page.currentItem(doc.id) : null;
  const inItem = useMemo(() => {
    const all = items ?? (item ? [item] : []);
    const found = all.flatMap(supportsInItem);
    return found.filter((s, i) => found.findIndex((o) => o.support === s.support) === i);
  }, [item, items]);
  const offered = [
    ...inItem.map((s) => s.support),
    ...value.supports.filter((s) => !inItem.some((i) => i.support === s)),
  ];
  const preset = presetOf(value);
  return (
    <div className="qe-a11y-stack" data-sitting-supports>
      <div role="radiogroup" aria-labelledby={`${uid}-presets`} hidden={!presets}>
        <p id={`${uid}-presets`} className="qe-field-label">
          {editorT('a11y.simulate.presets')}
        </p>
        {PRESET_IDS.map((id) => (
          <label key={id} className="qe-a11y-choice">
            <input
              type="radio"
              name={`${uid}-preset`}
              data-sitting-preset={id}
              checked={preset === id}
              onChange={() => {
                onChange(PRESETS[id]);
              }}
            />
            {editorT(PRESET_KEY[id])}
          </label>
        ))}
        {preset === null ? (
          <p className="qe-a11y-hint">{editorT('a11y.simulate.preset.custom')}</p>
        ) : null}
      </div>
      <label className="qe-field" style={{ maxWidth: '16rem' }}>
        <span className="qe-field-label">{editorT('a11y.simulate.reader')}</span>
        <select
          className="qe-input"
          data-sitting-reader
          value={value.reader}
          onChange={(e) => {
            onChange({ ...value, reader: e.target.value as SimProfile['reader'] });
          }}
        >
          {(Object.keys(READER_KEY) as (keyof typeof READER_KEY)[]).map((r) => (
            <option key={r} value={r}>
              {editorT(READER_KEY[r])}
            </option>
          ))}
        </select>
      </label>
      <label className="qe-field" style={{ maxWidth: '16rem' }}>
        <span className="qe-field-label">{editorT('a11y.simulate.language')}</span>
        <select
          className="qe-input"
          data-sitting-language
          value={value.lang}
          onChange={(e) => {
            onChange({ ...value, lang: e.target.value });
          }}
        >
          <option value="">{editorT('a11y.simulate.language.none')}</option>
          {SIM_LANGS.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <div role="group" aria-labelledby={`${uid}-supports`}>
        <p id={`${uid}-supports`} className="qe-field-label">
          {editorT('a11y.sitting.fromItem')}
        </p>
        {offered.length === 0 ? (
          <p className="qe-a11y-hint" data-sitting-none>
            {editorT('a11y.sitting.none')}
          </p>
        ) : (
          offered.map((s) => (
            <label key={s} className="qe-a11y-choice">
              <input
                type="checkbox"
                data-sitting-support={s}
                checked={value.supports.includes(s)}
                onChange={() => {
                  onChange({ ...value, supports: toggle(value.supports, s) });
                }}
              />
              {supportLabel(s)}
            </label>
          ))
        )}
        <label className="qe-a11y-choice">
          <input
            type="checkbox"
            data-sitting-emphasis
            checked={value.emphasis}
            onChange={() => {
              onChange({ ...value, emphasis: !value.emphasis });
            }}
          />
          {editorT('a11y.simulate.emphasis')}
        </label>
      </div>
      <div role="group" aria-labelledby={`${uid}-others`}>
        <p id={`${uid}-others`} className="qe-field-label">
          {editorT('a11y.simulate.others')}
        </p>
        {OTHER_NEEDS.map((o) => (
          <label key={o} className="qe-a11y-choice">
            <input
              type="checkbox"
              data-sitting-other={o}
              checked={value.others.includes(o)}
              onChange={() => {
                onChange({ ...value, others: toggle(value.others, o) });
              }}
            />
            {editorT(`a11y.simulate.other.${o}`)}
          </label>
        ))}
      </div>
    </div>
  );
}
