import { useState } from 'react';
import { editorT } from '../editorTexts';
import type { ControlId } from '../controls';

const COMMON = ['en', 'nl', 'de', 'fr', 'es', 'ar', 'pl', 'tr', 'uk', 'it', 'pt', 'zh'] as const;

/** The English name of a language code (names are data of the platform, not UI texts). */
export function languageName(code: string): string {
  if (code === '') return '';
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code;
  } catch {
    return code;
  }
}

const OTHER = '\u0000other';

/**
 * A language choice: the common languages, or "Other…" with a free code (BCP 47). `allowNone` adds
 * "Not set". The value is the code (`''` for none).
 */
export function LangPicker({
  controlId,
  label,
  value,
  onChange,
  allowNone,
  hideLabel,
}: {
  controlId: ControlId;
  label: string;
  value: string;
  onChange: (code: string) => void;
  allowNone?: boolean;
  hideLabel?: boolean;
}) {
  const known = value === '' || (COMMON as readonly string[]).includes(value);
  const [other, setOther] = useState(!known);
  const showOther = other || !known;
  return (
    <div className="qe-field">
      <label className="qe-field">
        <span className={hideLabel ? 'qe-sr' : 'qe-field-label'}>{label}</span>
        <select
          className="qe-input"
          data-control-id={controlId}
          value={showOther ? OTHER : value}
          onChange={(e) => {
            if (e.target.value === OTHER) {
              setOther(true);
              onChange('');
            } else {
              setOther(false);
              onChange(e.target.value);
            }
          }}
        >
          {allowNone ? (
            <option value="">{editorT('a11y.catalog.alt.noLanguage')}</option>
          ) : value === '' && !showOther ? (
            <option value="">{editorT('a11y.catalog.lang.none')}</option>
          ) : null}
          {COMMON.map((c) => (
            <option key={c} value={c}>
              {languageName(c)}
            </option>
          ))}
          <option value={OTHER}>{editorT('a11y.catalog.lang.other')}</option>
        </select>
      </label>
      {showOther ? (
        <input
          type="text"
          className="qe-input"
          aria-label={editorT('a11y.catalog.lang.otherCode')}
          value={value}
          onChange={(e) => {
            onChange(e.target.value.trim());
          }}
        />
      ) : null}
    </div>
  );
}
