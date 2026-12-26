import { useId } from 'react';
import { qtiName } from './controls';
import { useShellState } from './context';
import { editorT, type AppTextKey } from './editorTexts';
import { Row } from './propsParts';

/** The roles a `qti-rubric-block` may name in `view` (info§5.160), in the order QTI lists them. */
export const RUBRIC_VIEWS = [
  'candidate',
  'author',
  'proctor',
  'scorer',
  'testConstructor',
  'tutor',
] as const;
export const RUBRIC_USES = ['instructions', 'scoring', 'navigation'] as const;

/** The tokens of a `view` value, in the order they were written. */
export const viewTokens = (value: string): string[] => value.split(/\s+/).filter(Boolean);

/**
 * Properties of instructions in an item (`qti-rubric-block`): who they are shown to (`view`, a list
 * of roles) and the kind (`use`). The teacher chooses; the QTI values show only with Show QTI names.
 */
export function RubricRows({
  view,
  use,
  onView,
  onUse,
}: {
  view: string;
  use: string;
  onView: (value: string) => void;
  onUse: (value: string | null) => void;
}) {
  const ids = useId();
  const showQti = useShellState((s) => s.showQtiNames);
  const chosen = viewTokens(view);
  const known: readonly string[] = RUBRIC_VIEWS;
  // A role this editor does not know stays as written: it is only shown, never dropped.
  const unknown = chosen.filter((v) => !known.includes(v));
  const uses: readonly string[] = RUBRIC_USES;
  const otherUse = use !== '' && !uses.includes(use) ? use : null;
  const roleText = (v: string): string => editorT(`page.props.view.${v}` as AppTextKey);
  return (
    <>
      <fieldset
        className="qe-to-fieldset"
        data-control-id="page.rubric.view"
        aria-describedby={`${ids}-hint`}
      >
        <legend>
          {editorT('page.props.view')}
          {showQti ? <code className="qe-qtiname">{qtiName('page.rubric.view')}</code> : null}
        </legend>
        {RUBRIC_VIEWS.map((role) => (
          <label key={role} className="qe-to-radio">
            <input
              type="checkbox"
              checked={chosen.includes(role)}
              data-rubric-view={role}
              onChange={(e) => {
                const next = [
                  ...RUBRIC_VIEWS.filter((v) =>
                    v === role ? e.target.checked : chosen.includes(v),
                  ),
                  ...unknown,
                ];
                // The XSD requires a role, so the last one stays ("Choose at least one.").
                if (next.length > 0) onView(next.join(' '));
              }}
            />{' '}
            {roleText(role)}
            {showQti ? <code className="qe-qtiname">{role}</code> : null}
          </label>
        ))}
        {unknown.map((v) => (
          <p key={v} className="qe-prop-hint">
            {v}
          </p>
        ))}
        <p className="qe-prop-hint" id={`${ids}-hint`}>
          {editorT('page.props.viewHint')}
        </p>
      </fieldset>
      <Row id="page.rubric.use" label={editorT('page.props.use')}>
        {(f) => (
          <select
            {...f}
            className="qe-input"
            value={use}
            onChange={(e) => {
              onUse(e.target.value === '' ? null : e.target.value);
            }}
          >
            <option value="">{editorT('page.props.use.none')}</option>
            {RUBRIC_USES.map((u) => (
              <option key={u} value={u}>
                {editorT(`page.props.use.${u}` as AppTextKey)}
                {showQti ? ` (${u})` : ''}
              </option>
            ))}
            {otherUse ? (
              <option value={otherUse}>
                {editorT('page.props.use.other', { value: otherUse })}
              </option>
            ) : null}
          </select>
        )}
      </Row>
    </>
  );
}
