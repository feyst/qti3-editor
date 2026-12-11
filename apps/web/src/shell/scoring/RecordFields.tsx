import { BASETYPES, type DeclValue } from '@qti3-editor/editor';
import { useId } from 'react';
import { CommitInput } from './CommitInput';
import { s } from './useScoring';

const FIELD = 'field-identifier';
const TYPE = 'base-type';
const NAME = /^[A-Za-z_][\w.-]*$/;

/**
 * The start value of a variable that holds a record: its fields. Each field is a `qti-value` with
 * `field-identifier` and `base-type` (info§7.46.1, info§7.46.2; the declaration itself has no
 * base-type, DECL-02). No fields means no `qti-default-value`.
 */
export function RecordFields({
  name,
  values,
  disabled,
  onChange,
}: {
  name: string;
  values: readonly DeclValue[] | null;
  disabled: boolean;
  /** The new fields; `null` when there are none. */
  onChange: (next: DeclValue[] | null) => void;
}) {
  const ids = useId();
  const fields = values ?? [];
  const put = (next: DeclValue[]) => {
    onChange(next.length > 0 ? next : null);
  };
  const change = (i: number, patch: { name?: string; type?: string; text?: string }) => {
    put(
      fields.map((f, j) => {
        if (j !== i) return f;
        const attributes = { ...f.attributes };
        if (patch.name !== undefined) attributes[FIELD] = patch.name;
        if (patch.type !== undefined) attributes[TYPE] = patch.type;
        return { text: patch.text ?? f.text, attributes };
      }),
    );
  };
  const names = fields.map((f) => f.attributes[FIELD] ?? '');
  const problems = names.flatMap((n, i) =>
    !NAME.test(n)
      ? [s('vars.record.badName', { n: i + 1 })]
      : names.indexOf(n) !== i
        ? [s('vars.record.twice', { name: n })]
        : [],
  );
  return (
    <section className="qe-sc-record" aria-labelledby={`${ids}-h`} data-scoring-record>
      <h4 className="qe-sc-h" id={`${ids}-h`}>
        {s('vars.record.title')}
      </h4>
      <p className="qe-sc-help">{s('vars.record.help')}</p>
      {fields.length === 0 ? (
        <p>{s('vars.record.none')}</p>
      ) : (
        <table className="qe-sc-table" aria-label={s('vars.record.of', { name })}>
          <thead>
            <tr>
              <th scope="col">{s('vars.record.colName')}</th>
              <th scope="col">{s('vars.record.colType')}</th>
              <th scope="col">{s('vars.record.colValue')}</th>
              <th scope="col">
                <span className="qe-sr">{s('vars.table.colActions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {fields.map((f, i) => {
              const n = i + 1;
              const fieldName = f.attributes[FIELD] ?? '';
              return (
                <tr key={i}>
                  <td>
                    <CommitInput
                      className="qe-input qe-sc-value"
                      data-control-id="scoringview.variable.record.name"
                      aria-label={s('vars.record.nameOf', { n })}
                      disabled={disabled}
                      value={fieldName}
                      problem={(t) =>
                        !NAME.test(t.trim())
                          ? s('vars.record.badName', { n })
                          : names.some((x, j) => j !== i && x === t.trim())
                            ? s('vars.record.twice', { name: t.trim() })
                            : null
                      }
                      onCommit={(v) => {
                        change(i, { name: v });
                      }}
                    />
                  </td>
                  <td>
                    <select
                      className="qe-input"
                      data-control-id="scoringview.variable.record.type"
                      aria-label={s('vars.record.typeOf', { n })}
                      disabled={disabled}
                      value={f.attributes[TYPE] ?? 'string'}
                      onChange={(e) => {
                        change(i, { type: e.target.value });
                      }}
                    >
                      {BASETYPES.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <CommitInput
                      className="qe-input qe-sc-value"
                      data-control-id="scoringview.variable.record.value"
                      aria-label={s('vars.record.valueOf', { n })}
                      disabled={disabled}
                      value={f.text}
                      onCommit={(v) => {
                        change(i, { text: v });
                      }}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="qe-btn"
                      disabled={disabled}
                      onClick={() => {
                        put(fields.filter((_, j) => j !== i));
                      }}
                    >
                      {s('vars.record.remove', { n })}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <button
        type="button"
        className="qe-btn"
        data-control-id="scoringview.variable.record.add"
        disabled={disabled}
        onClick={() => {
          let n = fields.length + 1;
          while (names.includes(`field${String(n)}`)) n += 1;
          put([
            ...fields,
            { text: '', attributes: { [FIELD]: `field${String(n)}`, [TYPE]: 'string' } },
          ]);
        }}
      >
        {s('vars.record.add')}
      </button>
      {problems.length > 0 ? (
        <ul className="qe-sc-warnings" data-scoring-record-problems>
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
