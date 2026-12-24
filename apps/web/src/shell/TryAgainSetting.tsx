import { PropertyRow } from '@qti3-editor/ui';
import { formOf, retrySetting, setRetry } from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import { useTranslation } from 'react-i18next';
import { qtiName } from './controls';
import { useShell, useShellState } from './context';
import type { Doc } from './store';

/** The limits offered for "Stop after"; none: the item ends only when all is right. */
const LIMITS = [2, 3, 4, 5, 6, 8, 10] as const;

/** The response identifiers of the questions of the item body, in document order. */
function responsesOf(root: XmlElement): string[] {
  const out: string[] = [];
  const walk = (el: XmlElement) => {
    const id = el.attributes['response-identifier'];
    if (id !== undefined && el.name.endsWith('-interaction')) out.push(id);
    for (const c of el.children) if (c.kind === 'element') walk(c);
  };
  walk(root);
  return out;
}

/**
 * "After a wrong answer, the student can try again" (ADR 0029 section 2c, ADR 0042 point 1): the
 * item becomes adaptive, the feedback about the answer shows for the last attempt only, and the
 * item ends when all is right or after the chosen number of attempts. Own rules are left alone:
 * then the setting cannot be changed here.
 */
export function TryAgainSetting({ doc }: { doc: Doc }) {
  const { t } = useTranslation();
  const { controller } = useShell();
  const show = useShellState((s) => s.showQtiNames);
  const item = controller.page.currentItem(doc.id);
  const setting = item ? retrySetting(item.root) : null;
  const own =
    item !== null &&
    setting === null &&
    formOf(item.root.children, responsesOf(item.root)) === 'custom';
  const change = (next: { limit: number | null } | null, said: string) => {
    if (controller.page.replaceItem(doc.id, (it) => setRetry(it, next), 'try-again'))
      controller.announce(said);
  };
  const ends =
    setting === null
      ? ''
      : setting.limit === null
        ? t('props.item.tryAgainEndsRight')
        : t('props.item.tryAgainEndsLimit', { count: setting.limit });
  return (
    <>
      <PropertyRow
        controlId="item.tryAgain"
        label={t('props.item.tryAgain')}
        qtiName={qtiName('item.tryAgain')}
        showQtiName={show}
        hint={
          own
            ? t('props.item.tryAgainOwnRules')
            : setting === null
              ? t('props.item.tryAgainOff')
              : `${t('props.item.tryAgainOn')} ${ends}`
        }
      >
        {(f) => (
          <input
            {...f}
            type="checkbox"
            className="qe-checkbox"
            checked={setting !== null}
            disabled={own || item === null}
            onChange={(e) => {
              if (e.target.checked) change({ limit: 3 }, t('props.item.tryAgainTurnedOn'));
              else change(null, t('props.item.tryAgainTurnedOff'));
            }}
          />
        )}
      </PropertyRow>
      {/* Greyed out while try again is off, as Word greys out an option that depends on another. */}
      <PropertyRow
        controlId="item.tryAgainLimit"
        label={t('props.item.tryAgainLimit')}
        qtiName={qtiName('item.tryAgainLimit')}
        showQtiName={show}
        {...(setting !== null && setting.limit === null
          ? { hint: t('props.item.tryAgainNoLimit') }
          : {})}
      >
        {(f) => (
          <select
            {...f}
            className="qe-input"
            disabled={setting === null}
            value={setting === null ? '3' : setting.limit === null ? '' : String(setting.limit)}
            onChange={(e) => {
              const limit = e.target.value === '' ? null : Number(e.target.value);
              change(
                { limit },
                limit === null
                  ? t('props.item.tryAgainEndsRight')
                  : t('props.item.tryAgainEndsLimit', { count: limit }),
              );
            }}
          >
            <option value="">{t('props.item.tryAgainUntilRight')}</option>
            {[
              ...LIMITS,
              ...(setting !== null &&
              setting.limit !== null &&
              !LIMITS.includes(setting.limit as never)
                ? [setting.limit]
                : []),
            ].map((n) => (
              <option key={n} value={String(n)}>
                {t('props.item.tryAgainAttempts', { count: n })}
              </option>
            ))}
          </select>
        )}
      </PropertyRow>
    </>
  );
}
